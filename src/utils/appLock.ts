const LOCK_STORAGE_KEY = 'aimfiniti_app_lock_v1';
const PBKDF2_ITERATIONS = 100000;
const MAX_FAILED_ATTEMPTS = 5;
const COOLDOWN_MS = 30000; // 30s gentle cooldown after 5 wrong attempts

export type AutoLockMinutes = 0 | 1 | 5 | -1; // 0 = immediate, -1 = manual only

export interface AppLockConfig {
  enabled: boolean;
  pinHash: string;
  salt: string;
  kdf?: 'pbkdf2-v2' | 'sha256-v1';
  failedAttempts?: number;
  lockedUntil?: number;
  autoLockMinutes: AutoLockMinutes;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

async function legacySha256Hash(pin: string, salt: string): Promise<string> {
  const payload = `aimfiniti:${salt}:${pin}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback
  }
  return fallbackHash(payload);
}

async function derivePbkdf2Hash(pin: string, salt: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(`aimfiniti:${pin}`),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(salt),
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256',
        },
        baseKey,
        256
      );
      return Array.from(new Uint8Array(bits))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back gracefully if WebCrypto PBKDF2 is unavailable
  }
  return legacySha256Hash(pin, salt);
}

function createSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function loadAppLockConfig(): AppLockConfig | null {
  try {
    const raw = window.localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppLockConfig>;
    if (!parsed.enabled || !parsed.pinHash || !parsed.salt) return null;
    return {
      enabled: true,
      pinHash: parsed.pinHash,
      salt: parsed.salt,
      kdf: parsed.kdf === 'pbkdf2-v2' ? 'pbkdf2-v2' : 'sha256-v1',
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : undefined,
      autoLockMinutes:
        parsed.autoLockMinutes === 0 ||
        parsed.autoLockMinutes === 1 ||
        parsed.autoLockMinutes === 5 ||
        parsed.autoLockMinutes === -1
          ? parsed.autoLockMinutes
          : 1,
      biometricEnabled: Boolean(parsed.biometricEnabled),
      biometricCredentialId: parsed.biometricCredentialId,
    };
  } catch {
    return null;
  }
}

function saveAppLockConfig(config: AppLockConfig | null): void {
  try {
    if (!config) {
      window.localStorage.removeItem(LOCK_STORAGE_KEY);
    } else {
      window.localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors
  }
}

export function getRemainingCooldownSeconds(): number {
  const config = loadAppLockConfig();
  if (!config?.lockedUntil) return 0;
  const diff = config.lockedUntil - Date.now();
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export async function enablePinLock(
  pin: string,
  autoLockMinutes: AutoLockMinutes = 1
): Promise<AppLockConfig> {
  const existing = loadAppLockConfig();
  const salt = createSalt();
  const pinHash = await derivePbkdf2Hash(pin, salt);
  const config: AppLockConfig = {
    enabled: true,
    pinHash,
    salt,
    kdf: 'pbkdf2-v2',
    failedAttempts: 0,
    lockedUntil: undefined,
    autoLockMinutes,
    biometricEnabled: existing?.biometricEnabled ?? false,
    biometricCredentialId: existing?.biometricCredentialId,
  };
  saveAppLockConfig(config);
  return config;
}

export async function verifyPinWithStatus(
  pin: string
): Promise<{ ok: boolean; cooldownSeconds?: number; attemptsRemaining?: number }> {
  const config = loadAppLockConfig();
  if (!config) return { ok: true };

  if (config.lockedUntil && Date.now() < config.lockedUntil) {
    return {
      ok: false,
      cooldownSeconds: Math.ceil((config.lockedUntil - Date.now()) / 1000),
    };
  }

  let matched = false;
  if (config.kdf === 'pbkdf2-v2') {
    const candidateHash = await derivePbkdf2Hash(pin, config.salt);
    matched = candidateHash === config.pinHash;
  } else {
    // Backward-compatible verification for v1 SHA-256 PINs + seamless upgrade to PBKDF2
    const legacyHash = await legacySha256Hash(pin, config.salt);
    matched = legacyHash === config.pinHash;
    if (matched) {
      const upgradedSalt = createSalt();
      const upgradedHash = await derivePbkdf2Hash(pin, upgradedSalt);
      saveAppLockConfig({
        ...config,
        salt: upgradedSalt,
        pinHash: upgradedHash,
        kdf: 'pbkdf2-v2',
        failedAttempts: 0,
        lockedUntil: undefined,
      });
      return { ok: true };
    }
  }

  if (matched) {
    if (config.failedAttempts || config.lockedUntil) {
      saveAppLockConfig({
        ...config,
        failedAttempts: 0,
        lockedUntil: undefined,
      });
    }
    return { ok: true };
  }

  const nextAttempts = (config.failedAttempts || 0) + 1;
  if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + COOLDOWN_MS;
    saveAppLockConfig({
      ...config,
      failedAttempts: 0,
      lockedUntil,
    });
    return { ok: false, cooldownSeconds: Math.ceil(COOLDOWN_MS / 1000) };
  }

  saveAppLockConfig({
    ...config,
    failedAttempts: nextAttempts,
    lockedUntil: undefined,
  });
  return { ok: false, attemptsRemaining: MAX_FAILED_ATTEMPTS - nextAttempts };
}

export async function verifyPin(pin: string): Promise<boolean> {
  const res = await verifyPinWithStatus(pin);
  return res.ok;
}

export function disablePinLock(): void {
  saveAppLockConfig(null);
}

export function updateAutoLockMinutes(minutes: AutoLockMinutes): AppLockConfig | null {
  const config = loadAppLockConfig();
  if (!config) return null;
  const updated: AppLockConfig = { ...config, autoLockMinutes: minutes };
  saveAppLockConfig(updated);
  return updated;
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.PublicKeyCredential === 'undefined' ||
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
    ) {
      return false;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export async function registerLocalBiometric(): Promise<{ ok: boolean; config: AppLockConfig | null }> {
  const config = loadAppLockConfig();
  if (!config) return { ok: false, config: null };
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'aimfiniti (Local Lock)' },
        user: {
          id: userId,
          name: 'aimfiniti-local-owner',
          displayName: 'aimfiniti Device Owner',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) return { ok: false, config };
    const updated: AppLockConfig = {
      ...config,
      biometricEnabled: true,
      biometricCredentialId: bufferToBase64Url(credential.rawId),
    };
    saveAppLockConfig(updated);
    return { ok: true, config: updated };
  } catch {
    return { ok: false, config };
  }
}

export function disableLocalBiometric(): AppLockConfig | null {
  const config = loadAppLockConfig();
  if (!config) return null;
  const updated: AppLockConfig = {
    ...config,
    biometricEnabled: false,
    biometricCredentialId: undefined,
  };
  saveAppLockConfig(updated);
  return updated;
}

export async function authenticateLocalBiometric(): Promise<boolean> {
  const config = loadAppLockConfig();
  if (!config || !config.biometricEnabled || !config.biometricCredentialId) return false;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const credId = base64UrlToUint8Array(config.biometricCredentialId);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: credId.buffer as ArrayBuffer,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}
