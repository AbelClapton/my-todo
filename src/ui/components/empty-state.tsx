import type { ReactNode } from 'react';

import { cn } from '@/ui/lib/utils';

/**
 * The empty state's form (`03-experience/states.md`): a `type-display`
 * headline, one line in `text-secondary`, and one action that repairs the
 * cause of the emptiness.
 *
 * It is a **glass panel** (ADR 0044): the one card a screen shows when it has
 * nothing else, so it earns the material rather than a dashed rule on the
 * page. The copy is unchanged — a rule with nothing written on it yet, not a
 * card asking to be filled.
 */
export function EmptyState({
  headline,
  detail,
  action,
  className,
}: {
  readonly headline: string;
  readonly detail: string;
  readonly action?: ReactNode;
  readonly className?: string;
}) {
  return (
    <section
      className={cn(
        'flex w-full max-w-xl flex-col items-start gap-space-3 rounded-xl border border-glass-border bg-glass-tint px-space-6 py-space-8 shadow-elevation-glass backdrop-blur-glass backdrop-saturate-glass',
        className,
      )}
    >
      <span className="font-mono text-type-caption uppercase tracking-widest text-text-secondary">
        No entries
      </span>
      <h2 className="text-type-display text-text-primary">{headline}</h2>
      <p className="max-w-prose text-type-body text-text-secondary">{detail}</p>
      {action}
    </section>
  );
}
