import type { ReactNode } from 'react';

import { cn } from '@/ui/lib/utils';

/**
 * The content column every shell screen shares.
 *
 * The old screens each declared their own `min-h-dvh` and the dock's clearance
 * was added again by the root, so every page scrolled by exactly the dock
 * height even when it was empty. The column now fills what the shell leaves and
 * the root owns the safe-area clearance, once.
 */
export function Screen({
  children,
  className,
  width = 'default',
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly width?: 'narrow' | 'default' | 'wide';
}) {
  return (
    <main
      className={cn(
        'mx-auto flex w-full flex-1 flex-col gap-space-7 px-space-5 pb-space-9 pt-space-5',
        width === 'narrow' ? 'max-w-md' : width === 'wide' ? 'max-w-3xl' : 'max-w-2xl',
        className,
      )}
    >
      {children}
    </main>
  );
}
