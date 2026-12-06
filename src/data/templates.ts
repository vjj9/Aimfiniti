import { EnergyRequirement, PillarIconName, RecurrenceRule } from '../types/goals';

export interface OnboardingPillarPreset {
  key: string;
  name: string;
  colorHex: string;
  iconName: PillarIconName;
  tagline: string;
  defaultSelected: boolean;
}

export const ONBOARDING_PILLAR_PRESETS: OnboardingPillarPreset[] = [
  {
    key: 'spirituality',
    name: 'Spirituality',
    colorHex: '#7C5891',
    iconName: 'sunrise',
    tagline: 'Stillness, prayer, meditation & inner peace',
    defaultSelected: true,
  },
  {
    key: 'health',
    name: 'Health & Vitality',
    colorHex: '#2F7D63',
    iconName: 'heart',
    tagline: 'Movement, nutrition, sleep & sustainable energy',
    defaultSelected: true,
  },
  {
    key: 'family',
    name: 'Family & Presence',
    colorHex: '#B25E4A',
    iconName: 'users',
    tagline: 'Unhurried rituals & meaningful relationships',
    defaultSelected: true,
  },
  {
    key: 'career',
    name: 'Craft & Career',
    colorHex: '#2F5E7A',
    iconName: 'briefcase',
    tagline: 'Deep work, mastery & meaningful contribution',
    defaultSelected: true,
  },
  {
    key: 'finance',
    name: 'Financial Calm',
    colorHex: '#A67538',
    iconName: 'wallet',
    tagline: 'Savings runway, mindful spending & clarity',
    defaultSelected: false,
  },
  {
    key: 'growth',
    name: 'Personal Growth',
    colorHex: '#2E7D8B',
    iconName: 'sprout',
    tagline: 'Reading, curiosity & lifelong learning',
    defaultSelected: true,
  },
  {
    key: 'adventure',
    name: 'Fun & Adventure',
    colorHex: '#4E6E4F',
    iconName: 'mountain',
    tagline: 'Nature, play, travel & creative joy',
    defaultSelected: false,
  },
  {
    key: 'home',
    name: 'Home & Sanctuary',
    colorHex: '#4F5A8A',
    iconName: 'home',
    tagline: 'Peaceful spaces & simple household rhythms',
    defaultSelected: false,
  },
];

export interface GoalStarterTemplate {
  id: string;
  pillarKey: string;
  pillarName: string;
  pillarColorHex: string;
  pillarIconName: PillarIconName;
  title: string;
  description: string;
  longTermTitle: string;
  targetMonthsAhead: number;
  longTermOutcome?: { targetValue: number; unit: string };
  monthlyTitle: string;
  monthlyOutcome?: { targetValue: number; unit: string };
  weeklyTitle: string;
  dailyTitle: string;
  dailyEnergy: EnergyRequirement;
  dailyRecurrence?: RecurrenceRule;
  dailyTime?: string;
  suggestedCommitment?: string;
}

export const GOAL_STARTER_TEMPLATES: GoalStarterTemplate[] = [
  {
    id: 'tpl-spirituality-stillness',
    pillarKey: 'spirituality',
    pillarName: 'Spirituality',
    pillarColorHex: '#7C5891',
    pillarIconName: 'sunrise',
    title: 'Daily Stillness & Gratitude',
    description: 'Build a peaceful morning rhythm of prayer, meditation, or quiet reflection.',
    longTermTitle: 'Cultivate a grounded daily spiritual & stillness practice',
    targetMonthsAhead: 12,
    longTermOutcome: { targetValue: 100, unit: 'quiet mornings' },
    monthlyTitle: 'Practice 20 unhurried mornings of stillness and gratitude',
    monthlyOutcome: { targetValue: 20, unit: 'mornings' },
    weeklyTitle: 'Complete 5 ten-minute morning stillness sessions',
    dailyTitle: '10 minutes of quiet morning stillness & gratitude',
    dailyEnergy: 'low',
    dailyRecurrence: 'daily',
    dailyTime: '06:45',
    suggestedCommitment: 'Begin each morning with 5 quiet minutes before checking my phone',
  },
  {
    id: 'tpl-health-energy',
    pillarKey: 'health',
    pillarName: 'Health & Vitality',
    pillarColorHex: '#2F7D63',
    pillarIconName: 'heart',
    title: 'Become Healthier & Energized',
    description: 'Sustainable daily movement and mobility without burnout.',
    longTermTitle: 'Build a steady, energized fitness routine for the year',
    targetMonthsAhead: 9,
    longTermOutcome: { targetValue: 120, unit: 'active sessions' },
    monthlyTitle: 'Complete 16 movement sessions plus gentle daily walking',
    monthlyOutcome: { targetValue: 16, unit: 'sessions' },
    weeklyTitle: 'Move intentionally 4 times this week',
    dailyTitle: '30-minute brisk walk or steady workout',
    dailyEnergy: 'medium',
    dailyRecurrence: 'weekdays',
    dailyTime: '07:30',
    suggestedCommitment: 'Step outside into natural daylight before noon',
  },
  {
    id: 'tpl-growth-reading',
    pillarKey: 'growth',
    pillarName: 'Personal Growth',
    pillarColorHex: '#2E7D8B',
    pillarIconName: 'sprout',
    title: 'Read 12 Books This Year',
    description: 'Turn 10 calm pages a day into a lasting reading habit.',
    longTermTitle: 'Read 12 thoughtful books this year',
    targetMonthsAhead: 12,
    longTermOutcome: { targetValue: 12, unit: 'books' },
    monthlyTitle: 'Finish one complete book & jot down 5 key takeaways',
    monthlyOutcome: { targetValue: 250, unit: 'pages' },
    weeklyTitle: 'Read 70 pages across calm evening sessions',
    dailyTitle: 'Read 10 pages before sleep',
    dailyEnergy: 'low',
    dailyRecurrence: 'daily',
    dailyTime: '21:15',
  },
  {
    id: 'tpl-family-presence',
    pillarKey: 'family',
    pillarName: 'Family & Presence',
    pillarColorHex: '#B25E4A',
    pillarIconName: 'users',
    title: 'Be More Present with Family',
    description: 'Protect distraction-free meals and unhurried weekend time.',
    longTermTitle: 'Protect meaningful weekly rituals with family',
    targetMonthsAhead: 12,
    monthlyTitle: 'Host four screen-free family dinners & weekend outings',
    monthlyOutcome: { targetValue: 4, unit: 'unplugged evenings' },
    weeklyTitle: 'Share one unhurried family walk & screen-free dinner',
    dailyTitle: 'Put phone away during family dinner',
    dailyEnergy: 'low',
    dailyRecurrence: 'daily',
    dailyTime: '18:30',
    suggestedCommitment: 'Keep phones in another room during family meals',
  },
  {
    id: 'tpl-career-skill',
    pillarKey: 'career',
    pillarName: 'Craft & Career',
    pillarColorHex: '#2F5E7A',
    pillarIconName: 'briefcase',
    title: 'Master a New Career Skill',
    description: 'Structured learning turned into real weekly output.',
    longTermTitle: 'Build mastery in a high-leverage skill & ship 3 projects',
    targetMonthsAhead: 6,
    longTermOutcome: { targetValue: 3, unit: 'projects' },
    monthlyTitle: 'Complete core module and build one practical milestone',
    weeklyTitle: 'Dedicate 3 focused 45-minute study blocks this week',
    dailyTitle: '45 minutes of focused skill practice',
    dailyEnergy: 'high',
    dailyRecurrence: 'weekdays',
    dailyTime: '09:00',
  },
  {
    id: 'tpl-finance-calm',
    pillarKey: 'finance',
    pillarName: 'Financial Calm',
    pillarColorHex: '#A67538',
    pillarIconName: 'wallet',
    title: 'Improve Financial Calm',
    description: 'Clear visibility, steady savings, and zero money stress.',
    longTermTitle: 'Build a calm emergency cushion & simplified budget',
    targetMonthsAhead: 12,
    longTermOutcome: { targetValue: 6, unit: 'months cushion' },
    monthlyTitle: 'Automate monthly savings & review recurring expenses',
    weeklyTitle: 'Complete a 15-minute calm money check-in',
    dailyTitle: 'Review weekly spending & confirm savings transfer',
    dailyEnergy: 'low',
    dailyRecurrence: 'weekly',
  },
  {
    id: 'tpl-spirituality-scripture',
    pillarKey: 'spirituality',
    pillarName: 'Spirituality',
    pillarColorHex: '#7C5891',
    pillarIconName: 'sunrise',
    title: 'Reflective & Sacred Reading',
    description: 'Slow, contemplative reading of wisdom or spiritual texts.',
    longTermTitle: 'Complete a year of contemplative spiritual study & notes',
    targetMonthsAhead: 12,
    longTermOutcome: { targetValue: 52, unit: 'reflections' },
    monthlyTitle: 'Read 4 chapters slowly and journal one insight each week',
    weeklyTitle: 'Read one chapter slowly & write a brief reflection',
    dailyTitle: 'Read 15 minutes of contemplative text in quiet',
    dailyEnergy: 'low',
    dailyRecurrence: 'weekly',
  },
  {
    id: 'tpl-adventure-nature',
    pillarKey: 'adventure',
    pillarName: 'Fun & Adventure',
    pillarColorHex: '#4E6E4F',
    pillarIconName: 'mountain',
    title: 'Explore Nature Every Weekend',
    description: 'Step away from screens and recharge outdoors.',
    longTermTitle: 'Explore 24 trails, parks, or scenic places this year',
    targetMonthsAhead: 12,
    longTermOutcome: { targetValue: 24, unit: 'outings' },
    monthlyTitle: 'Visit two new outdoor spots or trails this month',
    monthlyOutcome: { targetValue: 2, unit: 'outings' },
    weeklyTitle: 'Plan and enjoy one unhurried weekend outdoor trip',
    dailyTitle: 'Pick trail & pack water for weekend outdoor walk',
    dailyEnergy: 'low',
    dailyRecurrence: 'weekly',
  },
];
