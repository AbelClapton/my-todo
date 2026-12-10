import { expect, test } from '@playwright/test';

import { createHabit, openHabits, swipe } from './support';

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
  await expect(
    page.getByText('Habits appear here on the days their cadence falls on.'),
  ).toBeVisible();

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

test('a long press on the checkbox records minimum', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Read', '1 page');

  // `Cmd+Enter` is the keyboard form of the hold, and the hold is a state, not
  // a menu (ADR 0038).
  await page.getByRole('button', { name: 'Check Read' }).focus();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // The minimum counts for compliance, which is the point of having one.
  await expect(page.getByRole('button', { name: 'Uncheck Read (minimum)' })).toBeVisible();
  await expect(page.getByText('1/1')).toBeVisible();

  // A tap is the reversing affordance, exactly as for a full check.
  await page.getByRole('button', { name: 'Uncheck Read (minimum)' }).click();
  await expect(page.getByRole('button', { name: 'Check Read' })).toBeVisible();
  await expect(page.getByText('0/1')).toBeVisible();
});

test('holding the checkbox records minimum without checking full', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Stretch', '1 minute');

  const checkbox = page.getByRole('button', { name: 'Check Stretch' });
  const box = await checkbox.boundingBox();
  if (box === null) {
    throw new Error('the habit row must have a checkbox');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole('button', { name: 'Uncheck Stretch (minimum)' })).toBeVisible();
  await page.mouse.up();

  // The hold is not a tap: the click that follows the release must not undo it,
  // and nothing opened over the row.
  await expect(page.getByText('1/1')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('swipe left skips the day and swipe right checks it', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');

  // A finger swipe, dispatched as the pointer events a finger produces — the
  // row ignores a mouse on purpose. A skip is intentional and not compliance.
  await swipe(page, 'Meditate', -160);
  await expect(page.getByText('0/1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check Meditate' })).toBeVisible();

  // The same control reverses the skip, at full (ADR 0038), and the matrix's
  // right swipe is the check.
  await swipe(page, 'Meditate', 160);
  await expect(page.getByText('1/1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uncheck Meditate' })).toBeVisible();
});

test('the daily obligations card checks a habit and its dismissal lasts the day', async ({
  page,
}) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');

  // 15:00 UTC is 10:00 on the suite's own machine (EST), which is outside quiet
  // hours — the card obeys them and would wait for the next eligible open.
  await page.clock.setFixedTime(new Date('2026-09-28T15:00:00.000Z'));
  await page.getByRole('link', { name: 'Calendar' }).click();
  const card = page.getByRole('region', { name: "Today's obligations" });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Today: 1 habit');

  // Tap checks full, and the same control reverses it (ADR 0038 in its second
  // home).
  await card.getByRole('button', { name: 'Check Meditate' }).click();
  await expect(card.getByRole('button', { name: 'Uncheck Meditate' })).toBeVisible();
  await card.getByRole('button', { name: 'Uncheck Meditate' }).click();
  await expect(card.getByRole('button', { name: 'Check Meditate' })).toBeVisible();

  // A hold is minimum, and still no menu.
  const checkbox = card.getByRole('button', { name: 'Check Meditate' });
  const box = await checkbox.boundingBox();
  if (box === null) {
    throw new Error('the card must have a checkbox');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(card.getByRole('button', { name: 'Uncheck Meditate (minimum)' })).toBeVisible();
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Dismissal is permanent for the day: the card does not come back.
  await card.getByRole('button', { name: 'Dismiss' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('link', { name: 'Habits' }).click();
  await page.getByRole('heading', { name: 'Habits' }).waitFor();
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('region', { name: "Today's obligations" })).toHaveCount(0);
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

test('a counted habit records reps, completes at its target, and agrees everywhere', async ({
  page,
}) => {
  await openHabits(page);
  await createHabit(page, 'Drink water', undefined, 'Health', { count: 8, unit: 'cups' });

  // A target replaces the checkbox with a stepper, and the metadata names the unit.
  await expect(page.getByText('Daily · Health · 8 cups')).toBeVisible();
  await expect(page.getByText('0/8')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check Drink water' })).toHaveCount(0);

  const add = page.getByRole('button', { name: /^Add one Drink water,/ });
  const remove = page.getByRole('button', { name: /^Remove one Drink water,/ });
  await expect(remove).toBeDisabled();

  await add.click();
  await add.click();
  await add.click();
  await expect(page.getByText('3/8')).toBeVisible();

  // A rep is reversible, and a partial day has not met the goal yet.
  await remove.click();
  await expect(page.getByText('2/8')).toBeVisible();
  await expect(page.getByText('0/1')).toBeVisible();

  // The Day view carries the same control and the same count.
  await page.getByRole('link', { name: 'Calendar' }).click();
  const due = page.getByRole('region', { name: 'Habits due' });
  await expect(due.getByText('2/8')).toBeVisible();
  await due.getByRole('button', { name: /^Add one Drink water,/ }).click();
  await expect(due.getByText('3/8')).toBeVisible();

  // 15:00 UTC is outside quiet hours, so the daily obligations card surfaces with
  // the same stepper; a rep there is a rep everywhere.
  await page.clock.setFixedTime(new Date('2026-09-28T15:00:00.000Z'));
  await page.reload();
  const card = page.getByRole('region', { name: "Today's obligations" });
  await expect(card.getByText('3/8')).toBeVisible();
  await card.getByRole('button', { name: /^Add one Drink water,/ }).click();
  await expect(card.getByText('4/8')).toBeVisible();

  await page.goto('/habits');
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
  await expect(page.getByText('4/8')).toBeVisible();

  // Reaching the target is completion: the count stops there and the scheduled
  // day counts as compliance.
  const addAgain = page.getByRole('button', { name: /^Add one Drink water,/ });
  for (let count = 4; count < 8; count += 1) {
    await addAgain.click();
  }
  await expect(page.getByText('8/8')).toBeVisible();
  await expect(addAgain).toBeDisabled();
  await expect(page.getByText('1/1')).toBeVisible();

  await page.getByRole('button', { name: 'History' }).click();
  await expect(
    page.getByRole('img', {
      name: /1 scheduled day, 1 done, 0 skipped, 0 missed, 0 partial/,
    }),
  ).toBeVisible();

  // One rep short is partial: counted apart from both done and missed, and the
  // day's compliance goes back to 0/1.
  await page.getByRole('button', { name: 'Today' }).click();
  await page.getByRole('button', { name: /^Remove one Drink water,/ }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(
    page.getByRole('img', {
      name: /1 scheduled day, 0 done, 0 skipped, 0 missed, 1 partial/,
    }),
  ).toBeVisible();
  await expect(page.getByText('0/1')).toBeVisible();
});

test('a habit can be edited: name, cadence, target, minimum, and Area', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Drink water', undefined, 'Health', { count: 8, unit: 'cups' });
  await expect(page.getByText('Daily · Health · 8 cups')).toBeVisible();

  await page.getByRole('link', { name: 'Drink water' }).click();
  await expect(page.getByRole('heading', { name: 'Drink water' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit habit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit habit' })).toBeVisible();

  // The form opens on the habit's own values, not on the creation defaults.
  await expect(page.getByLabel('Name')).toHaveValue('Drink water');
  await expect(page.getByLabel('Target count')).toHaveValue('8');
  await expect(page.getByLabel('Target unit')).toHaveValue('cups');

  await page.getByLabel('Name').fill('Hydrate');
  await page.getByLabel('Target count').fill('10');
  await page.getByLabel('Minimum (optional)').fill('1 cup');
  await page.getByRole('button', { name: 'Interval' }).click();
  await page.getByLabel('Interval count').fill('3');
  await page.getByLabel('Area').selectOption({ label: 'Inbox' });
  await page.getByRole('button', { name: 'Save' }).click();

  // The detail reflects every changed field; the reps target is now 10.
  await expect(page.getByRole('heading', { name: 'Hydrate' })).toBeVisible();
  await expect(page.getByText('Every 3 days · Inbox · 10 cups · 1 cup')).toBeVisible();

  await page.getByRole('link', { name: 'Back to habits' }).click();
  await expect(page.getByText('Every 3 days · Inbox · 10 cups · 1 cup')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add one Hydrate,/ })).toBeVisible();
  await expect(page.getByText('0/10')).toBeVisible();

  // Clearing the target returns the habit to a plain check; the stepper goes.
  await page.getByRole('link', { name: 'Hydrate' }).click();
  await page.getByRole('link', { name: 'Edit habit' }).click();
  await page.getByLabel('Target count').fill('');
  await page.getByLabel('Target unit').fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Back to habits' }).click();
  await expect(page.getByRole('button', { name: 'Check Hydrate' })).toBeVisible();
  await expect(page.getByText('0/10')).toHaveCount(0);
});
