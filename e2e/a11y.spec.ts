import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  captureNote,
  createHabit,
  openCalendar,
  openDeferSheet,
  openHabits,
  openInbox,
  openNotes,
  openTasks,
  openYear,
  rowFor,
  seed,
  writeNote,
} from './support';

/**
 * axe against every screen, at every viewport and mode — *"Failures block the
 * PR"* (`10-engineering/testing.md`).
 *
 * The doc lists what it expects to catch: contrast at WCAG AA, form labels,
 * heading hierarchy, ARIA roles, keyboard reachability, and visible focus. Only
 * the first four are mechanical — axe cannot press keys — so the keyboard
 * requirements are covered by `flows.spec.ts`, which drives the row by keyboard
 * and asserts the sheet opens and closes.
 *
 * Tag set: `wcag2a`/`wcag2aa` are the floor the doc names. The 2.1 tags are
 * included because every browser this ships to implements 2.1, and a rule that
 * only exists in 2.1 (like a keyboard-trap check) is still a real defect.
 */

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const summarised = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }));

  expect(summarised).toEqual([]);
}

test('the Calendar Day view', async ({ page }) => {
  await openCalendar(page);
  await expectNoViolations(page);
});

test('the Calendar Year view', async ({ page }) => {
  await openYear(page);
  await expectNoViolations(page);
});

test('the Tasks screen, empty', async ({ page }) => {
  await openTasks(page);
  await expectNoViolations(page);
});

test('the Tasks screen, with rows', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['File Q4 taxes', 'Call contractor']);
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 10_000 });
  await expectNoViolations(page);
});

test('the Task detail screen', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['File Q4 taxes']);
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 10_000 });
  await rowFor(page, 'File Q4 taxes').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'File Q4 taxes' })).toBeVisible();
  await expectNoViolations(page);
});

test('the defer sheet', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Call contractor']);
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 10_000 });
  await openDeferSheet(page, 'Call contractor');
  await expectNoViolations(page);
});

test('the Habits screen, empty', async ({ page }) => {
  await openHabits(page);
  await expectNoViolations(page);
});

test('the Habits screen, with a habit', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await expectNoViolations(page);
});

test('the Habits screen, with a counted habit', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Drink water', undefined, 'Health', { count: 8, unit: 'cups' });
  await page.getByRole('button', { name: /^Add one Drink water,/ }).click();
  await expectNoViolations(page);
});

test('the New habit screen', async ({ page }) => {
  await openHabits(page);
  await page.getByRole('link', { name: 'New habit' }).click();
  await expect(page.getByRole('heading', { name: 'New habit' })).toBeVisible();
  await expectNoViolations(page);
});

test('the Edit habit screen', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Drink water', undefined, 'Health', { count: 8, unit: 'cups' });
  await page.getByRole('link', { name: 'Drink water' }).click();
  await page.getByRole('link', { name: 'Edit habit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit habit' })).toBeVisible();
  await expectNoViolations(page);
});

test('the Habits screen, a minimum check', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  // `Cmd+Enter` on the checkbox is the hold's keyboard form (ADR 0038).
  await page.getByRole('button', { name: 'Check Meditate' }).focus();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('button', { name: 'Uncheck Meditate (minimum)' })).toBeVisible();
  await expectNoViolations(page);
});

test('the daily obligations card', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  // Outside quiet hours, which the card obeys.
  await page.clock.setFixedTime(new Date('2026-09-28T15:00:00.000Z'));
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('region', { name: "Today's obligations" })).toBeVisible();
  await expectNoViolations(page);
});

test('the Habits screen, All scope', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await createHabit(page, 'Stretch', undefined, 'Health');
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.getByRole('heading', { name: 'Health' })).toBeVisible();
  await expectNoViolations(page);
});

test('the Habits screen, History scope', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByRole('img')).toBeVisible();
  await expectNoViolations(page);
});

test('the habit detail screen', async ({ page }) => {
  await openHabits(page);
  await createHabit(page, 'Meditate', '1 minute');
  await page.getByRole('button', { name: 'Check Meditate' }).click();
  await page.getByRole('link', { name: 'Meditate' }).click();
  await expect(page.getByRole('heading', { name: 'Meditate' })).toBeVisible();
  await expectNoViolations(page);
});

test('the Inbox screen', async ({ page }) => {
  await openInbox(page);
  await expectNoViolations(page);
});

test('the Inbox screen, with a capture', async ({ page }) => {
  await openInbox(page);
  await page.keyboard.press('c');
  await captureNote(page, 'The thing with the stuff');
  await expectNoViolations(page);
});

test('the sort ritual', async ({ page }) => {
  await openTasks(page);
  await seed(page, ['Call contractor']);
  await page.goto('/inbox/sort');
  await expect(page.getByRole('region', { name: 'Next capture' })).toBeVisible();
  await expectNoViolations(page);
});

test('the Notes screen', async ({ page }) => {
  await openNotes(page);
  await expectNoViolations(page);
});

test('the Notes screen, with a note', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  await expectNoViolations(page);
});

test('the Notes screen, All scope', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.getByRole('group', { name: 'Attachment' })).toBeVisible();
  await expectNoViolations(page);
});

test('the note editor', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  await page.getByRole('link', { name: /Felt sharp this morning/ }).click();
  await expect(page.getByRole('textbox', { name: 'Body' })).toBeVisible();
  await expectNoViolations(page);
});

test('the attachment picker', async ({ page }) => {
  await openNotes(page);
  await writeNote(page, 'Felt sharp this morning.');
  await page.getByRole('link', { name: /Felt sharp this morning/ }).click();
  await page.getByRole('button', { name: /^→ / }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoViolations(page);
});
