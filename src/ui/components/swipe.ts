/**
 * The arithmetic of a row swipe, apart from the pointer plumbing.
 *
 * `03-experience/gesture-vocabulary.md` §Swipe thresholds and feel gives three
 * rules, and all three are here:
 *
 * - *"Swipe to trigger: 40% of row width, or 120px, whichever is less."*
 * - *"Beyond the trigger point, the action 'locks in' and releasing commits
 *   it. Before the trigger point, releasing snaps back."*
 * - A swipe has four directions, and the matrix gives each surface its own
 *   meaning — complete/defer/attach/someday on a task row, check/skip/… on a
 *   habit row.
 *
 * The 40% rule is written for a row's **width**, so the vertical directions
 * apply it to the element's height instead: the sentence is about how far the
 * thing you are dragging has to travel, and a card is as tall as it is wide.
 *
 * A direction is all this module knows; what right and left *mean* belongs to
 * the surface.
 *
 * Kept pure so the threshold can be tested without a pointer event: a gesture
 * that only exists inside a `onPointerMove` is a gesture nothing can check.
 */

/** The ceiling in the doc's "40% of row width, or 120px, whichever is less". */
export const SWIPE_TRIGGER_MAX_PX = 120;

/** The fraction in the same sentence. */
export const SWIPE_TRIGGER_FRACTION = 0.4;

/**
 * How far a swipe must travel before releasing commits it.
 *
 * A 332px content box at 390px triggers at 120px — the ceiling, not the
 * fraction — so the "or 120px" half is the one that binds on a phone, which is
 * what the doc's measurement implies.
 */
export function swipeTriggerAt(extent: number): number {
  return Math.min(extent * SWIPE_TRIGGER_FRACTION, SWIPE_TRIGGER_MAX_PX);
}

export type SwipeDirection = 'right' | 'left' | 'up' | 'down';

/**
 * Which direction a released drag committed, given how far it travelled.
 *
 * The dominant axis decides, and only that axis is compared: a diagonal flick
 * is one gesture, not two. A drag that did not reach the threshold means
 * nothing, which is the snap-back case rather than an error.
 */
export function resolveDirection(
  dx: number,
  dy: number,
  width: number,
  height: number,
): SwipeDirection | null {
  if (Math.abs(dx) >= Math.abs(dy)) {
    const trigger = swipeTriggerAt(width);
    if (dx >= trigger) {
      return 'right';
    }
    if (dx <= -trigger) {
      return 'left';
    }
    return null;
  }

  const trigger = swipeTriggerAt(height);
  if (dy <= -trigger) {
    return 'up';
  }
  if (dy >= trigger) {
    return 'down';
  }
  return null;
}

export type SwipeAxis = 'undecided' | 'horizontal' | 'vertical';

/**
 * How far a pointer may travel before it is a drag and not a press.
 *
 * Shared with the habit checkbox's hold, which has to give way to a swipe that
 * starts on it rather than checking minimum behind the drag.
 */
export const DRAG_SLOP_PX = 8;

/**
 * Which axis a drag belongs to.
 *
 * A list row must not steal a vertical scroll, and it must not commit a
 * horizontal action from a diagonal flick. So the axis is decided once, by the
 * first movement past `slop`, and then never revisited for that drag.
 */
export function lockAxis(dx: number, dy: number, slop = DRAG_SLOP_PX): SwipeAxis {
  if (Math.abs(dx) < slop && Math.abs(dy) < slop) {
    return 'undecided';
  }
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}

/**
 * Where the row draws while the finger is down.
 *
 * Past the trigger the row stops following: *"the action locks in"*, so there
 * is nothing left for further travel to express. The extra 8px is what makes
 * the lock legible as a stop rather than an elastic wall — enough to feel like
 * a detent, small enough that the row is not visibly shoved.
 */
export function revealOffset(travel: number, extent: number): number {
  const trigger = swipeTriggerAt(extent);
  const limit = trigger + 8;
  return Math.max(-limit, Math.min(limit, travel));
}
