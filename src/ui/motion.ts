import type { Transition } from 'framer-motion';

/**
 * Framer Motion's numeric form of the motion tokens
 * (`03-experience/motion-vocabulary.md`).
 *
 * The CSS tokens are strings for stylesheets; Framer wants a cubic-bezier
 * tuple and a duration in seconds. These are the same two values, in the shape
 * the library reads — and every transition in the app is a tween, never a
 * spring, because the vocabulary has no springs in it.
 */

/** `ease-standard`: cubic-bezier(0.2, 0, 0, 1). */
export const EASE_STANDARD: [number, number, number, number] = [0.2, 0, 0, 1];

/** `duration-default` (200ms) — the indicator slide and the content cross-fade. */
export const TRANSITION_DEFAULT: Transition = {
  type: 'tween',
  duration: 0.2,
  ease: EASE_STANDARD,
};
