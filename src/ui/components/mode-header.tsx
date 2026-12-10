import type { ReactNode } from 'react';

import { cn } from '@/ui/lib/utils';

/**
 * The shell header (`03-experience/app-shell.md` §The header).
 *
 * One row, three slots: leading (title or back affordance), the mode's own
 * control beneath it, and trailing actions. It is sticky and **glass**
 * (ADR 0044): the content scrolls under a blurred pane rather than under a
 * painted bar, which is what keeps the ambient wash visible as the page moves.
 *
 * The `-mx-space-5` extends the header's ground to the screen edge while the
 * content stays on the inset, so a scrolled list passes *under* a rule rather
 * than under floating text.
 */
export function ModeHeader({
  title,
  subtitle,
  leading,
  center,
  trailing,
  className,
}: {
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  readonly leading?: ReactNode;
  readonly center?: ReactNode;
  readonly trailing?: ReactNode;
  readonly className?: string;
}) {
  return (
    <header
      className={cn(
        'sticky top-space-0 z-20 -mx-space-5 border-b border-glass-border bg-glass-tint-strong px-space-5 pb-space-4 pt-space-5 backdrop-blur-glass backdrop-saturate-glass',
        className,
      )}
    >
      <div className="flex min-h-touch-comfortable items-center justify-between gap-space-3">
        <div className="flex min-w-0 items-center gap-space-2">
          {leading}
          <div className="flex min-w-0 items-baseline gap-space-3">
            <h1 className="min-w-0 text-type-title-1 text-text-primary">{title}</h1>
            {subtitle === undefined ? null : (
              <p className="truncate font-mono text-type-caption uppercase tracking-widest text-text-secondary">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {trailing === undefined ? null : (
          <div className="flex shrink-0 items-center gap-space-1">{trailing}</div>
        )}
      </div>
      {center === undefined ? null : <div className="pt-space-3">{center}</div>}
    </header>
  );
}
