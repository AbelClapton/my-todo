import { Archive, CalendarClock, Check, Clock, Minus, Paperclip } from 'lucide-react';
import {
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { iconSize, duration, easing } from '@/ui/tokens';
import { usePrefersReducedMotion } from '@/ui/use-reduced-motion';

import { lockAxis, resolveDirection, revealOffset, swipeTriggerAt, type SwipeAxis, type SwipeDirection } from './swipe';

/**
 * A surface that follows the finger, with the reveal coloured by direction.
 *
 * The surface owns the *direction* and the feel; each list assigns the meaning:
 *
 * | Variant | → | ← | ↑ | ↓ |
 * |---|---|---|---|---|
 * | `task` | complete | defer | attach | someday |
 * | `habit` | check | skip | attach | archive |
 * | `card` | today | someday | attach | remove |
 *
 * `03-experience/gesture-vocabulary.md` §Swipe thresholds and feel is the whole
 * specification: the surface slides, *"actions are color-coded on reveal:
 * complete is `accent-subtle` … defer, remove, and attach are `surface-3`"*, and
 * *"no swipe is ever `danger-subtle`, because no swipe is destructive"*.
 *
 * **A direction the caller did not claim is not a gesture.** With no vertical
 * handler the drag is handed back to the list untouched — which is what keeps a
 * row from stealing a scroll — and the surface advertises `touch-pan-y` so the
 * browser owns that pan. A surface that *does* claim the vertical directions
 * (the ritual's card, which has no list to scroll) advertises `touch-none`
 * instead, because a pan the browser has started cannot be taken back.
 *
 * **Mouse never swipes.** *"Desktop. No touch gestures. Keyboard and mouse
 * only"*, and dragging a row with a mouse is a thing this app does not do. The
 * keyboard equivalents live on the row itself, because they are the primary path
 * on the web and the only path without a pointer.
 */

const MARK_SIZE = iconSize['icon-xs'];

type Drag = {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly width: number;
  readonly height: number;
  axis: SwipeAxis;
};

export type SwipeVariant = 'task' | 'habit' | 'card';

export type SwipeSurfaceProps = {
  readonly children: ReactNode;
  readonly onSwipeRight?: () => void;
  readonly onSwipeLeft?: () => void;
  /** Claiming the vertical directions takes the pan away from the browser. */
  readonly onSwipeUp?: () => void;
  readonly onSwipeDown?: () => void;
  /** Which marks the reveal draws. Defaults to the task row's four. */
  readonly variant?: SwipeVariant;
  /** True while the row is leaving: a commit must not be started twice. */
  readonly disabled?: boolean;
};

export function SwipeSurface({
  children,
  onSwipeRight,
  onSwipeLeft,
  onSwipeUp,
  onSwipeDown,
  variant = 'task',
  disabled = false,
}: SwipeSurfaceProps) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [following, setFollowing] = useState(false);

  const claimsVertical = onSwipeUp !== undefined || onSwipeDown !== undefined;

  const reset = () => {
    drag.current = null;
    setFollowing(false);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.pointerType === 'mouse') {
      return;
    }
    const box = ref.current?.getBoundingClientRect();
    if (box === undefined || box.width === 0 || box.height === 0) {
      return;
    }
    moved.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      width: box.width,
      height: box.height,
      axis: 'undecided',
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (current === null || current.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;

    if (current.axis === 'undecided') {
      const axis = lockAxis(dx, dy);
      if (axis === 'undecided') {
        return;
      }
      const claimed =
        axis === 'horizontal'
          ? onSwipeLeft !== undefined || onSwipeRight !== undefined
          : onSwipeUp !== undefined || onSwipeDown !== undefined;
      current.axis = axis;
      if (!claimed) {
        // Not our gesture. Hand the drag back to the list untouched.
        drag.current = null;
        return;
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Capture needs a live pointer, and a synthesised event has none. The
        // gesture still works without it; it just ends early if the finger
        // leaves the surface.
      }
      setFollowing(true);
    }

    moved.current = true;
    setOffset(
      current.axis === 'horizontal'
        ? { x: revealOffset(dx, current.width), y: 0 }
        : { x: 0, y: revealOffset(dy, current.height) },
    );
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (current === null || current.pointerId !== event.pointerId) {
      return;
    }
    drag.current = null;
    setFollowing(false);

    const dx = current.axis === 'horizontal' ? event.clientX - current.startX : 0;
    const dy = current.axis === 'vertical' ? event.clientY - current.startY : 0;
    const direction = resolveDirection(dx, dy, current.width, current.height);

    if (direction === null) {
      setOffset({ x: 0, y: 0 });
      return;
    }

    // A task row leaves the list on a completion, so it holds its reveal for the
    // exit animation. Every other commit leaves the surface in place, drawing
    // its new state — a habit's day, a card's next capture, a note's new home.
    setOffset(
      direction === 'right' && variant === 'task'
        ? { x: swipeTriggerAt(current.width), y: 0 }
        : { x: 0, y: 0 },
    );

    switch (direction) {
      case 'right':
        onSwipeRight?.();
        break;
      case 'left':
        onSwipeLeft?.();
        break;
      case 'up':
        onSwipeUp?.();
        break;
      case 'down':
        onSwipeDown?.();
        break;
    }
  };

  /** A drag that committed must not also be a tap on the link underneath it. */
  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (moved.current) {
      moved.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const active: SwipeDirection | null =
    offset.x > 0
      ? 'right'
      : offset.x < 0
        ? 'left'
        : offset.y > 0
          ? 'down'
          : offset.y < 0
            ? 'up'
            : null;

  const style: CSSProperties = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
    // `duration-default` / `ease-standard` — the surface reveal's own entry in
    // the transition catalog (`03-experience/motion-vocabulary.md`).
    transition:
      following || reduced
        ? 'none'
        : `transform ${duration['duration-default']} ${easing['ease-standard']}`,
  };

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={{ touchAction: claimsVertical ? 'none' : 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={reset}
      onClickCapture={handleClickCapture}
    >
      <div
        aria-hidden
        className={[
          'absolute inset-space-0 flex px-space-4',
          revealPlacement(active),
          active === 'right'
            ? 'bg-accent-subtle text-accent-default'
            : 'bg-surface-3 text-text-secondary',
        ].join(' ')}
      >
        {active === null ? null : <RevealMark variant={variant} direction={active} />}
      </div>
      <div className="relative bg-bg-base" style={style}>
        {children}
      </div>
    </div>
  );
}

function revealPlacement(direction: SwipeDirection | null): string {
  switch (direction) {
    case 'right':
      return 'items-center justify-start';
    case 'left':
      return 'items-center justify-end';
    case 'up':
      // The finger went up, so the revealed ground is below the content.
      return 'items-end justify-center pb-space-3';
    case 'down':
      return 'items-start justify-center pt-space-3';
    default:
      return 'items-center';
  }
}

function RevealMark({
  variant,
  direction,
}: {
  readonly variant: SwipeVariant;
  readonly direction: SwipeDirection;
}) {
  switch (direction) {
    case 'right':
      return <Check size={MARK_SIZE} />;
    case 'left':
      return variant === 'habit' ? <Minus size={MARK_SIZE} /> : <Clock size={MARK_SIZE} />;
    case 'up':
      return <Paperclip size={MARK_SIZE} />;
    case 'down':
      return variant === 'task' ? <CalendarClock size={MARK_SIZE} /> : <Archive size={MARK_SIZE} />;
  }
}
