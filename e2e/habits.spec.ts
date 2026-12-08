import { expect, test } from '@playwright/test';

import { openHabits } from './support';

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
