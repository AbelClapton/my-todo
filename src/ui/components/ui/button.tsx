import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { cn } from '@/ui/lib/utils';

/**
 * The shadcn Button, reskinned onto the app's tokens.
 *
 * The behaviour (asChild, disabled handling, focus ring) is shadcn's; every
 * visual value is a token. Variants name roles rather than colours:
 * `primary` is the one action a screen is for, `secondary` is a bordered
 * action, `ghost` is chrome, and `link` is a navigation affordance sitting in
 * body copy.
 */
const buttonVariants = cva(
  `inline-flex shrink-0 items-center justify-center gap-space-2 whitespace-nowrap rounded-md border border-transparent text-type-subhead transition-colors disabled:pointer-events-none disabled:border-border-subtle disabled:bg-surface-2 disabled:text-text-disabled ${FOCUS_RING}`,
  {
    variants: {
      variant: {
        primary: 'bg-accent-default text-on-fill hover:bg-accent-hover active:bg-accent-active',
        secondary:
          'border-border-default bg-surface-1 text-text-primary hover:bg-surface-2 active:bg-surface-3',
        ghost:
          'bg-transparent text-text-secondary hover:bg-surface-2 hover:text-text-primary active:bg-surface-3',
        danger: 'bg-danger-default text-on-fill hover:bg-danger-text active:bg-danger-text',
        link: 'border-transparent bg-transparent px-space-0 text-accent-text hover:text-accent-hover hover:underline hover:underline-offset-4',
      },
      size: {
        sm: 'h-control-sm px-space-3 text-type-footnote',
        md: 'h-control-md px-space-4',
        lg: 'h-control-lg px-space-5',
        icon: 'h-control-md w-control-md px-space-0',
        'icon-sm': 'h-control-sm w-control-sm px-space-0',
        'icon-lg': 'h-control-lg w-control-lg px-space-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { readonly asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
