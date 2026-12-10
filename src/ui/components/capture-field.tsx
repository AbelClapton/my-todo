import { Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';

import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { iconSize } from '@/ui/tokens';

/**
 * The capture field (`06-flows/capture.md` §The capture field).
 *
 * **One field, and no type picker.** Tier 1 is Phase 3, so the surface decides
 * what a capture becomes — a task on the Tasks list, an unparsed note everywhere
 * else — and the user is never asked to choose. The field itself is identical in
 * both places, which is what lets the gesture mean the same thing on five lists.
 *
 * The reveal is the matrix's **pull ↓**, and `C` is its keyboard equivalent
 * (`03-experience/gesture-vocabulary.md`). `Esc` — the map's Back — puts it away.
 */

/**
 * How far a pull must travel to commit.
 *
 * The docs fix the *swipe* threshold (40% of the row, or 120px) and say nothing
 * about the pull's, because a pull reveals a field rather than acting on a row.
 * 72px is a deliberate pull on a phone that no scroll gesture produces.
 */
export const PULL_TRIGGER_PX = 72;

export type CaptureFieldProps = {
  readonly label: string;
  readonly disabled: boolean;
  readonly onSubmit: (text: string) => void;
  /** Called by `Esc`. Absent when the field cannot be dismissed (the Tasks list). */
  readonly onDismiss?: () => void;
  /**
   * A counter: every change focuses the field. The hook bumps it, so a pull or
   * `C` focuses a field that is already mounted (Tasks) as well as one it has
   * just revealed.
   */
  readonly focusKey?: number;
};

export function CaptureField({ label, disabled, onSubmit, onDismiss, focusKey = 0 }: CaptureFieldProps) {
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, [focusKey]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (text === '' || disabled) {
      return;
    }
    // Cleared **before** the await, the rule the Tasks field already follows: a
    // field that emptied itself after the write resolved would swallow whatever
    // was typed while the write was in flight.
    setDraft('');
    onSubmit(text);
  };

  return (
    <form onSubmit={submit} className="flex items-center gap-space-3">
      <div className="relative min-w-0 flex-1">
        <Input
          ref={input}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && onDismiss !== undefined) {
              event.preventDefault();
              onDismiss();
            }
          }}
          aria-label={label}
          placeholder="Capture something"
          disabled={disabled}
          className="h-control-lg rounded-full border-glass-border bg-glass-tint pl-space-9 pr-space-5 shadow-elevation-1 backdrop-blur-glass backdrop-saturate-glass md:pr-space-10"
        />
        <Plus
          aria-hidden
          size={iconSize['icon-sm']}
          className="pointer-events-none absolute left-space-4 top-1/2 -translate-y-1/2 text-text-secondary"
        />
        {/*
          The hint is drawn only where there is a keyboard to press: the dock
          breakpoint, below which the app is the mobile layout
          (`03-experience/app-shell.md`). The field still answers `C` everywhere
          (`03-experience/gesture-vocabulary.md` §Keyboard equivalents); it just
          does not promise a key a touch screen does not have.
        */}
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-space-3 top-1/2 hidden -translate-y-1/2 rounded-sm border border-border-default bg-surface-2 px-space-1 py-space-1 font-mono text-type-caption text-text-secondary md:inline"
        >
          C
        </kbd>
      </div>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="rounded-full"
        disabled={disabled || draft.trim() === ''}
      >
        Add
      </Button>
    </form>
  );
}

export type CaptureReveal = {
  /** True once the field is revealed. A list that always shows one ignores this. */
  readonly open: boolean;
  /** Opens and focuses — `C`, and the first pull. */
  readonly reveal: () => void;
  /** Closes — `Esc`, and a second pull. */
  readonly dismiss: () => void;
  readonly focusKey: number;
  /**
   * Spread on the list's background. A drag that starts on a row is the row's
   * gesture and never reaches capture
   * (`gesture-vocabulary.md` §Swipe down against pull down).
   */
  readonly pullProps: {
    readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerUp: () => void;
    readonly onPointerCancel: () => void;
  };
};

export function useCaptureReveal(): CaptureReveal {
  const [open, setOpen] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const drag = useRef<{ readonly y: number } | null>(null);

  const reveal = useCallback(() => {
    setOpen(true);
    setFocusKey((key) => key + 1);
  }, []);

  const dismiss = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key.toLowerCase() !== 'c') {
        return;
      }
      const target = event.target;
      // `C` in a field is a letter, not a gesture.
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      event.preventDefault();
      reveal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reveal]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    // Mouse never gestures: on the web the keyboard and the field itself are the
    // path (`gesture-vocabulary.md` §Platform notes).
    if (event.pointerType === 'mouse') {
      return;
    }
    if (window.scrollY > 0) {
      return;
    }
    const target = event.target;
    if (target instanceof Element && target.closest('li') !== null) {
      return;
    }
    drag.current = { y: event.clientY };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    if (start === null || start === undefined) {
      return;
    }
    if (event.clientY - start.y <= PULL_TRIGGER_PX) {
      return;
    }
    drag.current = null;
    if (open) {
      dismiss();
    } else {
      reveal();
    }
  };

  return {
    open,
    reveal,
    dismiss,
    focusKey,
    pullProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: () => {
        drag.current = null;
      },
      onPointerCancel: () => {
        drag.current = null;
      },
    },
  };
}
