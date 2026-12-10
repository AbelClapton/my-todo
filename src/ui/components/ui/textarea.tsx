import * as React from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { cn } from '@/ui/lib/utils';

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-row-hero w-full resize-none rounded-md border border-border-default bg-bg-sunken px-space-4 py-space-3 text-type-body text-text-primary',
        'placeholder:text-text-muted disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface-2 disabled:text-text-disabled',
        FOCUS_RING,
        className,
      )}
      {...props}
    />
  );
}
