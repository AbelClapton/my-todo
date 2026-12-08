/**
 * The sort ritual's trigger (`06-flows/capture.md` §The sort ritual).
 *
 * *"When the inbox holds more than 10 captures, a nudge fires (subject to the
 * attention budget)."* The count is of **unclassified tasks**, not of everything
 * the inbox holds: the ritual's four gestures are task-shaped and a note has no
 * `someday` and no removal state (ADR 0016), so a note cannot be a subject of it.
 * Counting notes would fire a nudge whose action cannot act on most of what it
 * counted.
 */

/** "more than 10" — so the eleventh capture is the one that fires it. */
export const INBOX_RITUAL_THRESHOLD = 10;

export function inboxRitualDue(unclassifiedTasks: number, maySurface: boolean): boolean {
  return maySurface && unclassifiedTasks > INBOX_RITUAL_THRESHOLD;
}
