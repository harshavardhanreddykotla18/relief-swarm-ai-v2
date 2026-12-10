import React from 'react';
import { AlertTriangle, CheckCircle2, CloudRain, ShieldAlert } from 'lucide-react';
import type { RiskLevel } from '@/domain/types';

interface RiskBadgeProps {
  readonly level: RiskLevel;
  readonly score?: number;
}

const BADGE_CONFIG: Readonly<
  Record<RiskLevel, { label: string; classes: string; Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }> }>
> = {
  low: {
    label: 'Low Risk',
    classes: 'border-signal-emerald/60 bg-signal-emerald/15 text-text-primary',
    Icon: CheckCircle2,
  },
  moderate: {
    label: 'Moderate',
    classes: 'border-signal-teal/60 bg-signal-teal/15 text-text-primary',
    Icon: CloudRain,
  },
  high: {
    label: 'High Risk',
    classes: 'border-signal-amber/70 bg-signal-amber/15 text-text-primary',
    Icon: AlertTriangle,
  },
  critical: {
    label: 'Critical',
    classes: 'border-signal-coral/80 bg-signal-coral/20 text-text-primary',
    Icon: ShieldAlert,
  },
};

/**
 * Accessible risk badge combining colour, icon, and explicit text (never colour alone).
 */
export function RiskBadge({ level, score }: RiskBadgeProps): React.JSX.Element {
  const { label, classes, Icon } = BADGE_CONFIG[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{score !== undefined ? `${label} (${score})` : label}</span>
    </span>
  );
}
