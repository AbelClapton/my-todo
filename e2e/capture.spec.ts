import { expect, test } from '@playwright/test';

import {
  captureNote,
  createHabit,
  openHabits,
  openInbox,
  openNotes,
  openTasks,
  pullDown,
  seed,
  swipeBy,
  writeNote,
} from './support';

/**
 * Capture and the inbox (`06-flows/capture.md`).
 *
 * The claim the docs make: **capture never asks for a type, and nothing captured
 * is lost** — so with Tier 1 still a Phase 3 item, every capture that is not made
 * in the Tasks list becomes an unparsed note on today's Day, and the inbox is
 * where the ones nothing classified are found.
 */

test('C on the Habits list captures an unparsed note onto today', async ({ page }) => {
  await openHabits(page);

  await page.keyboard.press('c');
  await captureNote(page, 'The thing with the stuff');

  await page.getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible();
  await expect(page.getByText('[unparsed] The thing with the stuff')).toBeVisible();
});

test('a pull down on a list background reveals the field, and a second pull puts it away', async ({
  page,
}) => {
  await openHabits(page);

  const background = page.getByRole('heading', { name: 'Nothing due today.' }).locator('..');
  await pullDown(page, background);

  const field = page.getByRole('textbox', { name: 'Capture a note' });
  await expect(field).toBeVisible();

  await pullDown(page, background);
  await expect(field).toHaveCount(0);
});

test('C on the Notes list captures, and the note is not in Daily', async ({ page }) => {
  await openNotes(page);
  await page.keyboard.press('c');
  await captureNote(page, 'Idea: try morning walks');

  // A day-attached note lives in Recent and All, never in Daily (ADR 0036).
  await expect(page.getByText('[unparsed] Idea: try morning walks')).toBeVisible();
  await page.getByRole('button', { name: 'Daily' }).click();
  await expect(page.getByText('[unparsed] Idea: try morning walks')).toHaveCount(0);
});

test('the inbox holds an unclassified task and an unparsed note', async ({ page }) => {
  await openTasks(page);

  // The Tasks list is the one surface that decides: its field makes a task.
  const field = page.getByRole('textbox', { name: 'Capture a task' });
  await field.fill('File Q4 taxes');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('status')).toContainText('Captured to Inbox');

  // Everything else captures raw text, which becomes a note.
  await page.getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible();
  await page.keyboard.press('c');
  await captureNote(page, 'Standing desk under $500');

  await openInbox(page);
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'File Q4 taxes' })).toBeVisible();
  await expect(page.getByRole('link', { name: '[unparsed] Standing desk under $500' })).toBeVisible();
});

test('a capture opened from the inbox shows its raw text in the editor', async ({ page }) => {
  await openInbox(page);
  await page.keyboard.press('c');
  await captureNote(page, 'Book the dentist');
  await expect(page.getByRole('link', { name: '[unparsed] Book the dentist' })).toBeVisible();

  // The note opens in the editor, where editing is its classification path.
  await page.getByRole('link', { name: '[unparsed] Book the dentist' }).click();
  await expect(page.getByRole('textbox', { name: 'Body' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Body' })).toHaveValue('Book the dentist');
});

test('eleven captures fire the inbox ritual, and the sweep classifies one', async ({ page }) => {
  await openTasks(page);
  await seed(
    page,
    Array.from({ length: 11 }, (_, index) => `Capture ${index + 1}`),
  );

  // 15:00: neither ritual is due, so the inbox is the surface the budget can
  // spend the hour on (`03-experience/attention-budget.md`).
  await page.clock.setFixedTime(new Date('2026-09-28T15:00:00.000Z'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();

  const card = page.getByRole('region', { name: 'Sort the inbox' });
  await expect(card).toContainText('11 captures in your inbox. Sort now?');

  await card.getByRole('link', { name: 'Sort' }).click();
  await expect(page.getByRole('heading', { name: 'Sort the inbox' })).toBeVisible();
  await expect(page.getByText('11 left')).toBeVisible();
  // Oldest first: the sweep drains a queue.
  await expect(page.getByRole('region', { name: 'Next capture' })).toContainText('Capture 1');

  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByRole('status')).toContainText('Scheduled for today. Undo?');
  await expect(page.getByText('10 left')).toBeVisible();

  // Every choice is reversible in the same surface (Invariant 1).
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('11 left')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Next capture' })).toContainText('Capture 1');
});

test('A on a note row opens its attach picker', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');

  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  const row = page.locator('ul > li', { hasText: 'Felt sharp this morning.' });
  await row.getByRole('link').first().focus();
  await page.keyboard.press('a');

  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Meditate' }).click();
  await expect(page.getByRole('status')).toContainText('Attached. Undo?');
});

test('the ritual card takes the four swipes', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Swipe one', 'Swipe two']);
  await page.goto('/inbox/sort');

  const card = page.getByRole('region', { name: 'Next capture' });
  await expect(card).toContainText('Swipe one');

  // Right is Today; the card stays and the next capture takes its place.
  await swipeBy(page, card, 160, 0);
  await expect(page.getByRole('status')).toContainText('Scheduled for today. Undo?');
  await expect(card).toContainText('Swipe two');

  // Down is Remove — an archive, never a delete.
  await swipeBy(page, card, 0, 160);
  await expect(page.getByRole('status')).toContainText('Removed from Inbox. Undo?');
  await expect(page.getByRole('heading', { name: 'The inbox is sorted.' })).toBeVisible();
});

test('Attach gives a capture an Area, which is a classification', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Attach me']);
  await page.goto('/inbox/sort');
  await expect(page.getByRole('region', { name: 'Next capture' })).toContainText('Attach me');

  await page.keyboard.press('a');
  await expect(page.getByRole('dialog')).toBeVisible();
  // The sheet leaves the Area the capture is already in out of the list.
  await expect(page.getByRole('button', { name: 'Inbox' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Health' }).click();

  await expect(page.getByRole('status')).toContainText('Attached to an Area. Undo?');
  await expect(page.getByRole('heading', { name: 'The inbox is sorted.' })).toBeVisible();
});

test('the sweep takes the direction keys as well as the buttons', async ({ page }) => {  await openTasks(page);  await seed(page, ['Sort one', 'Sort two']);

  await page.goto('/inbox/sort');
  await expect(page.getByRole('region', { name: 'Next capture' })).toContainText('Sort one');

  // `D` is swipe left, which the ritual means by Someday.
  await page.keyboard.press('d');
  await expect(page.getByRole('status')).toContainText('Moved to Someday. Undo?');
  await expect(page.getByRole('region', { name: 'Next capture' })).toContainText('Sort two');

  // `X` is swipe down, which the ritual means by Remove — an archive, never a
  // delete (ADR 0011, ADR 0016).
  await page.keyboard.press('x');
  await expect(page.getByRole('status')).toContainText('Removed from Inbox. Undo?');
  await expect(page.getByRole('heading', { name: 'The inbox is sorted.' })).toBeVisible();
});
