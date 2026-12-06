import React from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  Feather,
  Heart,
  Home,
  Mountain,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Users,
  Wallet,
} from 'lucide-react';
import { PillarIconName } from '../types/goals';

export const PILLAR_ICON_OPTIONS: Array<{ name: PillarIconName; label: string }> = [
  { name: 'heart', label: 'Vitality' },
  { name: 'sunrise', label: 'Spirituality' },
  { name: 'briefcase', label: 'Craft' },
  { name: 'users', label: 'Family' },
  { name: 'wallet', label: 'Finance' },
  { name: 'sprout', label: 'Growth' },
  { name: 'book', label: 'Learning' },
  { name: 'feather', label: 'Creative' },
  { name: 'sparkles', label: 'Mindfulness' },
  { name: 'home', label: 'Home' },
  { name: 'compass', label: 'Direction' },
  { name: 'sun', label: 'Rest' },
  { name: 'mountain', label: 'Adventure' },
];

interface PillarIconProps {
  name: PillarIconName;
  size?: number;
  className?: string;
  color?: string;
}

export const PillarIcon: React.FC<PillarIconProps> = ({
  name,
  size = 16,
  className = '',
  color,
}) => {
  const props = {
    size,
    className,
    style: color ? { color } : undefined,
    strokeWidth: 1.85,
  };

  switch (name) {
    case 'heart':
      return <Heart {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'feather':
      return <Feather {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'sprout':
      return <Sprout {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'sunrise':
      return <Sunrise {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'mountain':
      return <Mountain {...props} />;
    case 'compass':
    default:
      return <Compass {...props} />;
  }
};
