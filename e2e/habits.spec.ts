import { expect, test } from '@playwright/test';

import { createHabit, openHabits } from './support';

/**
 * Habits mode, Today (`05-modules/habits.md`).
 *
 * The claim: **a habit can be created and checked off, and the Day view agrees** —
 * which is also the first time the Day's habit rows are reachable at all. The
 * compliance arithmetic is unit-tested in `projections/habit-compliance.test.ts`;
 * this is about what the user sees.
 */

test('a habit is created, checked off, and the Day view agrees', async ({ page }) => {
  await openHabits(page);

  // Today's empty state: the cause and the action.
  await expect(page.getByRole('heading', { name: 'Nothing due today.' })).toBeVisible();
  await expect(page.getByText('Habits appear here on the days their cadence falls on.')).toBeVisible();

  await page.getByRole('link', { name: 'New habit' }).click();
  await expect(page.getByRole('heading', { name: 'New habit' })).toBeVisible();

  await page.getByLabel('Name').fill('Meditate');
  // Daily is the default, and the minimum is the doc's own example.
  await page.getByLabel('Minimum (optional)').fill('1 minute');
  await page.getByRole('button', { name: 'Add habit' }).click();

  // Back in Today, with the row and its denominator — one scheduled day, since
  // the habit was created today.
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
  await expect(page.getByText('Meditate')).toBeVisible();
  await expect(page.getByText('Daily · Inbox · 1 minute')).toBeVisible();
  await expect(page.getByText('0/1')).toBeVisible();

  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await expect(page.getByRole('button', { name: 'Uncheck Meditate' })).toBeVisible();
  await expect(page.getByText('1/1')).toBeVisible();

  // Unchecking is the reversing affordance: no toast, and the count goes back.
  await page.getByRole('button', { name: 'Uncheck Meditate' }).click();
  await expect(page.getByRole('button', { name: 'Check Meditate' })).toBeVisible();
  await expect(page.getByText('0/1')).toBeVisible();

  // Checked again, and the Day view draws the same fact.
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('heading', { name: 'Habits due' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uncheck Meditate' })).toBeVisible();
});

test('the checkbox menu records minimum and skip', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Read', '1 page');

  // `Cmd+Enter` is the keyboard form of long-press.
  await page.getByRole('button', { name: 'Check Read' }).focus();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Minimum' }).click();

  // The minimum counts for compliance, which is the point of having one.
  await expect(page.getByText('1/1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uncheck Read' })).toBeVisible();

  // Skip replaces the day's entry: intentional, and not compliance.
  await page.getByRole('button', { name: 'Uncheck Read' }).focus();
  await page.keyboard.press('Control+Enter');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('0/1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check Read' })).toBeVisible();

  // A skip is reversed by the same menu, which no longer offers Skip.
  await page.getByRole('button', { name: 'Check Read' }).focus();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Full' }).click();
  await expect(page.getByText('1/1')).toBeVisible();
});

test('a long press opens the menu without checking the day', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Stretch', '1 minute');

  const checkbox = page.getByRole('button', { name: 'Check Stretch' });
  const box = await checkbox.boundingBox();
  if (box === null) {
    throw new Error('the habit row must have a checkbox');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.up();

  // The hold is not a tap: the day is still unchecked behind the menu.
  await expect(page.getByText('0/1')).toBeVisible();
  await page.getByRole('button', { name: 'Minimum' }).click();
  await expect(page.getByText('1/1')).toBeVisible();
});

test('All groups every habit by Area, and offers no checkbox', async ({ page }) => {
  await openHabits(page);

  // Nothing tracked yet: the All scope's own empty state.
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page).toHaveURL(/scope=all/);
  await expect(page.getByRole('heading', { name: 'Nothing tracked.' })).toBeVisible();

  await page.getByRole('button', { name: 'Today' }).click();
  await createHabit(page, 'Meditate', '1 minute');
  await createHabit(page, 'Stretch', undefined, 'Health');

  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.getByRole('heading', { name: 'Health' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible();
  await expect(page.getByText('Meditate')).toBeVisible();
  await expect(page.getByText('Stretch')).toBeVisible();

  // All is a browsing list: a check there would land on a day the cadence did
  // not schedule, and the denominator is the scheduled days.
  await expect(page.getByRole('button', { name: 'Check Meditate' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Check Stretch' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByRole('button', { name: 'Check Meditate' })).toBeVisible();
});

test('History draws a strip per habit, and the window changes', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await expect(page.getByText('1/1')).toBeVisible();

  await page.getByRole('button', { name: 'History' }).click();
  await expect(page).toHaveURL(/scope=history/);

  // The strip is one sentence to a screen reader, not a cell per day.
  await expect(
    page.getByRole('img', { name: /1 scheduled day, 1 done, 0 skipped, 0 missed/ }),
  ).toBeVisible();
  await expect(page.getByText('1/1')).toBeVisible();

  // A habit created today has one scheduled day in every window.
  await page.getByRole('button', { name: '90 days' }).click();
  await expect(page.getByRole('img', { name: /1 scheduled day, 1 done/ })).toBeVisible();

  // Custom reveals the two dates, prefilled with the window in view.
  await page.getByRole('button', { name: 'Custom' }).click();
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('2026-07-01');
  await expect(page.getByLabel('To', { exact: true })).toHaveValue('2026-09-28');
});

test('a habit opens its detail with the chart and streaks', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await expect(page.getByText('1/1')).toBeVisible();

  await page.getByRole('link', { name: 'Meditate' }).click();
  await expect(page.getByRole('heading', { name: 'Meditate' })).toBeVisible();
  await expect(page.getByText('Daily · Inbox · 1 minute')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Last 28 days' })).toBeVisible();
  await expect(page.getByText('1 full · 0 minimum · 0 repair · 0 skip · 0 missed')).toBeVisible();
  await expect(page.getByRole('img', { name: /1 scheduled day, 1 done/ })).toBeVisible();

  // A habit created and checked today is a streak of one.
  await expect(page.getByRole('heading', { name: 'Streaks' })).toBeVisible();
  await expect(page.getByRole('definition').first()).toHaveText('1');
  await expect(page.getByRole('definition').nth(1)).toHaveText('1');

  await page.getByRole('link', { name: 'Back to habits' }).click();
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
});

test('a weekly habit is only due on its days', async ({ page }) => {
  await openHabits(page);

  await page.getByRole('link', { name: 'New habit' }).click();
  await page.getByLabel('Name').fill('Volunteer');
  await page.getByRole('button', { name: 'Weekly' }).click();
  // Mondays only — the fixed clock is Monday 28 September 2026.
  for (const day of ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
    await page.getByRole('button', { name: day, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Add habit' }).click();

  await expect(page.getByText('Volunteer')).toBeVisible();
  await expect(page.getByText('Mon · Inbox')).toBeVisible();
  // The denominator starts at creation, so it is today's one Monday, not four.
  await expect(page.getByText('0/1')).toBeVisible();

  // The next day is a Tuesday: the habit is not due, and Today says so.
  await page.clock.setFixedTime(new Date('2026-09-29T09:00:00.000Z'));
  await page.goto('/habits');
  await expect(page.getByRole('heading', { name: 'Nothing due today.' })).toBeVisible();
});
