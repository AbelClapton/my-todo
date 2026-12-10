import { expect, test, type Page } from '@playwright/test';

import {
  captureNote,
  createHabit,
  openCalendar,
  openDeferSheet,
  openHabits,
  openInbox,
  openMonth,
  openNotes,
  openTasks,
  openWeek,
  openYear,
  rowFor,
  seed,
  writeNote,
} from './support';

/**
 * Every screen, at every viewport and mode the config names — *"Screenshots are
 * compared against a committed baseline. Any diff fails CI. Baselines are
 * updated manually (never auto-accepted)"* (`10-engineering/testing.md`).
 *
 * **The baselines are platform-specific**, because font rasterisation is. They
 * were generated on Windows; a CI runner on Linux must regenerate them once on
 * its own image before the comparison means anything. That is the cost the doc's
 * "never auto-accepted" rule buys, and it is cheaper than a suite that compares
 * nothing.
 *
 * The toast is waited out rather than excluded, because a screenshot with a
 * consequence surface over it is not a screenshot of the screen.
 */

async function settle(page: Page): Promise<void> {
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 10_000 });
}

test('the Calendar Day view', async ({ page }) => {
  await openCalendar(page);
  await expect(page).toHaveScreenshot('calendar-day.png');
});

test('the Calendar Day view, with the obligations card', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  // Outside quiet hours, which the card obeys.
  await page.clock.setFixedTime(new Date('2026-09-28T15:00:00.000Z'));
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('region', { name: "Today's obligations" })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('calendar-obligations.png');
});

test('the Calendar Week view', async ({ page }) => {
  await openWeek(page);
  await expect(page).toHaveScreenshot('calendar-week.png');
});

test('the Calendar Month view', async ({ page }) => {
  await openMonth(page);
  await expect(page).toHaveScreenshot('calendar-month.png');
});

test('the Calendar Year view', async ({ page }) => {
  await openYear(page);
  await expect(page).toHaveScreenshot('calendar-year.png');
});

test('the Tasks screen, empty', async ({ page }) => {
  await openTasks(page);
  await settle(page);
  await expect(page).toHaveScreenshot('tasks-empty.png');
});

test('the Tasks screen, with rows', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['File Q4 taxes', 'Call contractor', 'Buy groceries']);
  await settle(page);
  await expect(page).toHaveScreenshot('tasks-rows.png');
});

test('the Task detail screen', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['File Q4 taxes']);
  await settle(page);
  await rowFor(page, 'File Q4 taxes').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'File Q4 taxes' })).toBeVisible();
  await expect(page).toHaveScreenshot('task-detail.png');
});

test('the defer sheet', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Call contractor']);
  await settle(page);
  await openDeferSheet(page, 'Call contractor');
  await expect(page).toHaveScreenshot('defer-sheet.png');
});

test('the Habits screen, empty', async ({ page }) => {
  await openHabits(page);
  await settle(page);
  await expect(page).toHaveScreenshot('habits-empty.png');
});

test('the Habits screen, with a habit', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await settle(page);
  await expect(page).toHaveScreenshot('habits-rows.png');
});

test('the New habit screen', async ({ page }) => {
  await openHabits(page);
  await page.getByRole('link', { name: 'New habit' }).click();
  await expect(page.getByRole('heading', { name: 'New habit' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('new-habit.png');
});

test('the Edit habit screen', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Drink water', undefined, 'Health', { count: 8, unit: 'cups' });
  await page.getByRole('link', { name: 'Drink water' }).click();
  await page.getByRole('link', { name: 'Edit habit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit habit' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('edit-habit.png');
});

test('the Habits screen, All scope', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await createHabit(page, 'Stretch', undefined, 'Health');
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.getByRole('heading', { name: 'Health' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('habits-all.png');
});

test('the Habits screen, History scope', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByRole('img')).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('habits-history.png');
});

test('the habit detail screen', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await page.getByRole('link', { name: 'Meditate' }).click();
  await expect(page.getByRole('heading', { name: 'Meditate' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('habit-detail.png');
});

test('the Inbox screen, empty', async ({ page }) => {
  await openInbox(page);
  await settle(page);
  await expect(page).toHaveScreenshot('inbox-empty.png');
});

test('the Inbox screen, with captures', async ({ page }) => {
  await openInbox(page);
  await page.keyboard.press('c');
  await captureNote(page, 'Standing desk under $500');
  await settle(page);
  await expect(page).toHaveScreenshot('inbox-captures.png');
});

test('the sort ritual', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Call contractor']);
  await page.goto('/inbox/sort');
  await expect(page.getByRole('region', { name: 'Next capture' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('inbox-sort.png');
});

test('the Notes screen, Recent', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, '## Measurements\n\nWidth is **92cm** at the turn.');
  await settle(page);
  await expect(page).toHaveScreenshot('notes-recent.png');
});

test('the Notes screen, Daily', async ({ page }) => {
  await openNotes(page);
  await page.getByRole('button', { name: 'Daily' }).click();
  await settle(page);
  await expect(page).toHaveScreenshot('notes-daily.png');
});

test('the note editor', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  await page.getByRole('link', { name: /Felt sharp this morning/ }).click();
  await expect(page.getByRole('textbox', { name: 'Body' })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('note-editor.png');
});
