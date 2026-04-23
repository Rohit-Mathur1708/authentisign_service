import React from 'react';
import { cn } from '@/lib/cn';

const variants: Record<string, string> = {
  default: 'bg-purple-500/10 text-purple-300',
  primary: 'bg-purple-500/15 text-purple-300',
  success: 'bg-emerald-500/15 text-emerald-400',
  warning: 'bg-amber-500/15 text-amber-400',
  danger: 'bg-red-500/15 text-red-400',
  info: 'bg-blue-500/15 text-blue-400',
  // Envelope statuses
  DRAFT: 'bg-purple-500/10 text-purple-300',
  SENT: 'bg-blue-500/15 text-blue-400',
  DELIVERED: 'bg-blue-500/15 text-blue-400',
  IN_PROGRESS: 'bg-amber-500/15 text-amber-400',
  COMPLETED: 'bg-emerald-500/15 text-emerald-400',
  DECLINED: 'bg-red-500/15 text-red-400',
  VOIDED: 'bg-red-500/15 text-red-400',
  EXPIRED: 'bg-purple-500/10 text-purple-300/50',
  // Template statuses
  PUBLISHED: 'bg-emerald-500/15 text-emerald-400',
  ARCHIVED: 'bg-purple-500/10 text-purple-300/50',
  // User statuses
  ACTIVE: 'bg-emerald-500/15 text-emerald-400',
  INVITED: 'bg-amber-500/15 text-amber-400',
  DISABLED: 'bg-red-500/15 text-red-400',
  PENDING: 'bg-amber-500/15 text-amber-400',
};

interface BadgeProps {
  variant?: string;
  className?: string;
  children: React.ReactNode;
}

export function Badge({ variant = 'default', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[variant] || variants.default,
        className,
      )}
    >
      {children}
    </span>
  );
}
