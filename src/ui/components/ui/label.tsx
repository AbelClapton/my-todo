import * as LabelPrimitive from '@radix-ui/react-label';
import * as React from 'react';

import { cn } from '@/ui/lib/utils';

export function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex items-center gap-space-2 text-type-subhead text-text-secondary',
        'peer-disabled:cursor-not-allowed peer-disabled:text-text-disabled',
        className,
      )}
      {...props}
    />
  );
}
