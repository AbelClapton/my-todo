import { describe, expect, it } from 'vitest';

import { lockAxis, resolveDirection, revealOffset, swipeTriggerAt } from './swipe';

/**
 * The row is 332px wide at 390px — the measurement `task-row.tsx` records — so
 * the 120px ceiling is the half of the rule that binds on a phone.
 */
const ROW_WIDTH = 332;
const ROW_HEIGHT = 72;

describe('swipeTriggerAt', () => {
  it('takes 40% of the extent when that is the smaller half', () => {
    expect(swipeTriggerAt(200)).toBe(80);
  });

  it('caps at 120px, which is what a phone row uses', () => {
    expect(swipeTriggerAt(ROW_WIDTH)).toBe(120);
  });
});

describe('resolveDirection', () => {
  it('commits right and left at the threshold', () => {
    expect(resolveDirection(120, 0, ROW_WIDTH, ROW_HEIGHT)).toBe('right');
    expect(resolveDirection(-120, 0, ROW_WIDTH, ROW_HEIGHT)).toBe('left');
  });

  it('commits up and down against the height', () => {
    expect(resolveDirection(0, -120, ROW_WIDTH, ROW_HEIGHT)).toBe('up');
    expect(resolveDirection(0, 120, ROW_WIDTH, ROW_HEIGHT)).toBe('down');
  });

  it('means nothing one pixel short of the threshold', () => {
    expect(resolveDirection(119, 0, ROW_WIDTH, ROW_HEIGHT)).toBeNull();
    expect(resolveDirection(0, -28, ROW_WIDTH, ROW_HEIGHT)).toBeNull();
  });

  it('means nothing for no movement', () => {
    expect(resolveDirection(0, 0, ROW_WIDTH, ROW_HEIGHT)).toBeNull();
  });

  it('is one gesture, not two: the dominant axis decides', () => {
    expect(resolveDirection(130, 100, ROW_WIDTH, ROW_HEIGHT)).toBe('right');
    // 80 of 72 is past the vertical trigger, and it is the larger travel.
    expect(resolveDirection(10, 80, ROW_WIDTH, ROW_HEIGHT)).toBe('down');
  });
});

describe('lockAxis', () => {
  it('stays undecided inside the slop', () => {
    expect(lockAxis(3, -4)).toBe('undecided');
  });

  it('locks horizontal when the drag is mostly sideways', () => {
    expect(lockAxis(14, 6)).toBe('horizontal');
  });

  it('locks vertical so a scroll is never stolen by a row', () => {
    expect(lockAxis(4, -18)).toBe('vertical');
  });
});

describe('revealOffset', () => {
  it('follows the finger below the trigger', () => {
    expect(revealOffset(60, ROW_WIDTH)).toBe(60);
  });

  it('locks just past the trigger rather than following further', () => {
    expect(revealOffset(300, ROW_WIDTH)).toBe(128);
    expect(revealOffset(-300, ROW_WIDTH)).toBe(-128);
  });
});
