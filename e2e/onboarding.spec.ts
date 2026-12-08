import { expect, test } from '@playwright/test';

import { FIXED_NOW } from './support';

/**
 * The first run (`06-flows/onboarding.md`).
 *
 * Two claims are tested here that nothing else can: **the flow ends with a
 * completed task**, and **skipping lands on the Day with the setup seeded**. The
 * entries each screen writes are unit-tested in `ui/onboarding/batches.test.ts`;
 * these tests are about what the user sees.
 */

test('the first run ends with a completed task, and lands on the Day', async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/');

  // The identity sentence is the whole first screen.
  await expect(
    page.getByRole('heading', {
      name: 'A system for running small experiments on your own life.',
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Get started' }).click();

  // Four preselected Areas, and Inbox shown rather than silent.
  await expect(
    page.getByRole('heading', { name: 'Which parts of your life do you want to track?' }),
  ).toBeVisible();
  await expect(page.getByText('Inbox · always on')).toBeVisible();
  for (const name of ['Health', 'Work', 'Home', 'Learning']) {
    await expect(page.getByRole('button', { name, pressed: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Next' }).click();

  // One habit, from the doc's eight.
  await page.getByRole('button', { name: /^Walk/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  // The task, captured literally — Tier 1 is Phase 3.
  await page
    .getByRole('textbox', { name: 'One thing to do today' })
    .fill("Reply to Mark's email");
  await page.getByRole('button', { name: 'Add it' }).click();

  // The first win: complete it, and the row stays checked.
  await expect(page.getByRole('heading', { name: 'That’s the loop.' })).toBeVisible();
  await page.getByRole('button', { name: "Complete Reply to Mark's email" }).click();
  await expect(page.getByRole('status')).toContainText('Completed. Undo?');
  await expect(page.getByRole('button', { name: "Reply to Mark's email is done" })).toBeVisible();

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(
    page.getByRole('heading', { name: 'Want to connect your calendar?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();

  // Landed on the Day, where the completed task is part of the day.
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Completed' })).toBeVisible();
  await expect(page.getByText("Reply to Mark's email")).toBeVisible();

  // The setup flow was the day's ritual, so the morning plan does not greet.
  await expect(page.getByRole('link', { name: 'Plan' })).toHaveCount(0);
});

test('skipping seeds the setup and never runs the flow again', async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/');

  await page.getByRole('button', { name: 'Just let me in' }).click();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();

  // The marker is per install, so a reload does not reopen the flow.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Just let me in' })).toHaveCount(0);
});

test('the progress indicator stays seven segments, and back walks the flow', async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/');

  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('progressbar', { name: 'Step 2 of 7' })).toBeVisible();

  await page.getByRole('button', { name: 'Back' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'A system for running small experiments on your own life.',
    }),
  ).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Step 1 of 7' })).toBeVisible();
});
