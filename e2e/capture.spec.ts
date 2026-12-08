import { expect, test } from '@playwright/test';

import { captureNote, openHabits, openInbox, openNotes, openTasks, pullDown } from './support';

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
