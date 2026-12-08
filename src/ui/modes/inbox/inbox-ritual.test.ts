import { describe, expect, it } from 'vitest';

import { inboxRitualDue, INBOX_RITUAL_THRESHOLD } from './inbox-ritual';

describe('inboxRitualDue', () => {
  it('fires only once the inbox has passed the threshold', () => {
    expect(inboxRitualDue(INBOX_RITUAL_THRESHOLD, true)).toBe(false);
    expect(inboxRitualDue(INBOX_RITUAL_THRESHOLD + 1, true)).toBe(true);
  });

  it('never fires while the budget or the context says no', () => {
    expect(inboxRitualDue(40, false)).toBe(false);
  });
});
