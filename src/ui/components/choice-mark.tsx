import { cn } from '@/ui/lib/utils';

/** Row chrome for a one-of list: flush rows separated by hairlines. */
export const CHOICE_ROW =
  'justify-start gap-space-3 rounded-none border-x-0 border-t-0 border-b border-border-subtle px-space-3 last:border-b-0';

/**
 * The selection mark for the app's one-of lists (the Event form's "When", the
 * first run's habit picker). The surrounding control carries the semantics —
 * `aria-pressed` on a button — so the mark itself is decorative.
 */
export function ChoiceMark({ selected }: { readonly selected: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-space-4 w-space-4 shrink-0 items-center justify-center rounded-full border',
        selected ? 'border-accent-default bg-accent-default' : 'border-border-strong bg-surface-1',
      )}
    >
      {selected ? <span className="h-space-2 w-space-2 rounded-full bg-on-fill" /> : null}
    </span>
  );
}
