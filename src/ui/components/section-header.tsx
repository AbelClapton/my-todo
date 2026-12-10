import type { ReactNode } from 'react';

import { cn } from '@/ui/lib/utils';

/**
 * A ruled section label: the lab notebook's index line.
 *
 * The number is the section's position in the screen, typed in mono and
 * tabular; the title is a spaced small cap; the rule takes the rest of the
 * line. It is chrome, so it never carries a control that changes data.
 */
export function SectionHeader({
  index,
  title,
  suffix,
  aside,
  className,
}: {
  readonly index?: string;
  readonly title: string;
  /** Text that belongs to the heading's name, such as a count. */
  readonly suffix?: ReactNode;
  readonly aside?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-space-3', className)}>
      {index === undefined ? null : (
        <span aria-hidden className="font-mono text-type-footnote tabular-nums text-text-secondary">
          {index}
        </span>
      )}
      <h2 className="font-mono text-type-footnote tracking-widest text-text-secondary">
        {title}
        {suffix === undefined ? null : <span className="text-text-secondary"> · {suffix}</span>}
      </h2>
      <span aria-hidden className="h-px flex-1 bg-border-subtle" />
      {aside === undefined ? null : <div className="shrink-0">{aside}</div>}
    </div>
  );
}
