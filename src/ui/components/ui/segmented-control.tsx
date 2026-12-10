import { motion } from 'framer-motion';
import * as React from 'react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { cn } from '@/ui/lib/utils';
import { TRANSITION_DEFAULT } from '@/ui/motion';

export type SegmentedOption<T extends string> = {
  readonly value: T;
  readonly label: React.ReactNode;
};

/**
 * The app's one scope control: a radio group drawn as a frosted segmented
 * capsule.
 *
 * **Native radios, not a dependency.** The roles are the browser's own
 * (`role="radiogroup"` / `role="radio"` + `aria-checked`), so the mode that
 * needs them does not pull a component library into its route chunk.
 *
 * **Why a radio group and not tabs.** The scopes are a filter of one list, not
 * four panels; `role="radio"` says that, and it keeps the keyboard arrows and
 * the existing tests honest.
 *
 * The selected item is a raised pill inside the glass track, and it moves
 * between items on the mode-switch beat (`duration-default`, `ease-standard`) —
 * the same shared-layout mark the dock uses, so a selected scope and a
 * selected mode read as the same kind of choice (ADR 0044).
 */
export function SegmentedControl<T extends string>({
  'aria-label': ariaLabel,
  value,
  onValueChange,
  options,
  semantics = 'pressed',
  className,
}: {
  readonly 'aria-label': string;
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly options: readonly SegmentedOption<T>[];
  /**
   * `pressed` keeps the filter-button semantics the screen tests drive;
   * `radio` is the stricter one for a mutually exclusive choice. Both draw the
   * same pill, so the visual grammar does not depend on the role.
   */
  readonly semantics?: 'pressed' | 'radio';
  readonly className?: string;
}) {
  const container = cn(
    'relative flex items-stretch gap-space-1 rounded-full border border-glass-border bg-glass-tint p-space-1 backdrop-blur-glass backdrop-saturate-glass',
    className,
  );

  const optionContent = (option: SegmentedOption<T>, selected: boolean) => (
    <>
      {selected ? (
        <motion.span
          aria-hidden
          layoutId={`scope-${ariaLabel}`}
          initial={false}
          transition={TRANSITION_DEFAULT}
          className="absolute inset-space-0 rounded-full bg-glass-accent shadow-elevation-1"
        />
      ) : null}
      <span className={cn('relative', selected ? 'text-accent-text' : undefined)}>
        {option.label}
      </span>
    </>
  );

  if (semantics === 'radio') {
    return (
      <div role="radiogroup" aria-label={ariaLabel} className={container}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onValueChange(option.value)}
              className={cn(itemClassName, selected ? 'text-text-primary' : 'text-text-secondary')}
            >
              {optionContent(option, selected)}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="group" aria-label={ariaLabel} className={container}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onValueChange(option.value)}
            className={cn(itemClassName, selected ? 'text-text-primary' : 'text-text-secondary')}
          >
            {optionContent(option, selected)}
          </button>
        );
      })}
    </div>
  );
}

const itemClassName = cn(
  'relative flex min-h-touch-min flex-1 items-center justify-center whitespace-nowrap rounded-full border border-transparent px-space-3 text-type-subhead',
  'transition-colors hover:text-text-primary',
  FOCUS_RING,
);
