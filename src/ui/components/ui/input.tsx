import * as React from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { cn } from '@/ui/lib/utils';

/**
 * The shadcn Input, on the token set.
 *
 * The input well is `bg-sunken` with `border-default`; focus swaps the border
 * to `border-focus` and draws the 2px `border-strong` ring, which is the
 * two-part ring in `03-experience/design-tokens.md`.
 */
export function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type ?? 'text'}
      data-slot="input"
      className={cn(
        'h-control-md w-full rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary',
        'placeholder:text-text-muted disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface-2 disabled:text-text-disabled',
        FOCUS_RING,
        className,
      )}
      {...props}
    />
  );
}
