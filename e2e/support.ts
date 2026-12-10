import { expect, type Locator, type Page } from '@playwright/test';

/**
 * What every spec in `e2e/` needs: an app whose clock is stopped, a log with
 * something in it, and a way to swipe a row.
 *
 * **The clock is fixed, not faked.** `setFixedTime` overrides `Date` and leaves
 * timers alone, which is the combination these tests need: the Tasks mode reads
 * the clock once, at mount, to decide which Day it is showing — so a screenshot
 * of the defer sheet would otherwise change every day of the year — while the
 * toast's countdown and the completion sequence still run in real time.
 *
 * **A swipe is dispatched, not dragged.** The row ignores `pointerType: 'mouse'`
 * on purpose (desktop has no touch gestures), and Playwright's mouse cannot claim
 * to be a finger — so the gesture is sent as the pointer events a finger
 * produces, from the coordinates the hit test would use.
 */

/** A Monday at 09:00 UTC — the same Day in every timezone within ±14h of it. */
export const FIXED_NOW = new Date('2026-09-28T09:00:00.000Z');

/** The Day before it, for an install whose onboarding landed yesterday. */
const DAY_BEFORE = new Date('2026-09-27T09:00:00.000Z');

/**
 * Go to a URL, stepping past the first run if this install has not seen it.
 *
 * Onboarding is the app's first page (`06-flows/onboarding.md`), so every spec
 * that assumes a working app starts by declining it — which seeds the Areas and
 * lands on the Day, exactly as a real skip does.
 */
async function startAt(page: Page, url: string): Promise<void> {
  await page.goto(url);
  const seen = await page.evaluate(
    () => window.localStorage.getItem('small-wins.onboarding') === 'done',
  );
  if (seen) {
    return;
  }
  await page.waitForURL((candidate) => new URL(candidate).pathname === '/welcome', {
    timeout: 5_000,
  });
  await page.getByRole('button', { name: 'Just let me in' }).click();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await page.goto(url);
}

export async function openCalendar(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
}

/** The Week, reached the way the query string reaches it. */
export async function openWeek(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/?view=week');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(page.getByText(/^Week \d+ ·/)).toBeVisible();
}

/** The Month, reached the same way. */
export async function openMonth(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/?view=month');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(page.getByText(/^[A-Z][a-z]+ \d{4}$/)).toBeVisible();
}

/** The Year, reached the same way, and it prints the year and nothing else. */
export async function openYear(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/?view=year');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await expect(page.getByText(/^20\d{2}$/)).toBeVisible();
}

/**
 * A Day view for an install that onboarded **yesterday**.
 *
 * Onboarding suppresses the ritual on the day it lands (`06-flows/onboarding.md`
 * §Screen 7), so a spec about the morning plan has to arrive after that Day. The
 * skip writes a `day.plan_skipped` for the 27th; the Day under test is the 28th.
 */
export async function openCalendarTheDayAfterOnboarding(page: Page): Promise<void> {
  await page.clock.setFixedTime(DAY_BEFORE);
  await startAt(page, '/');
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
}

export async function openHabits(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/habits');
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
}

/** Create a habit through the form, which is the only entrance built. */
export async function createHabit(
  page: Page,
  name: string,
  minimum?: string,
  area?: string,
  target?: { readonly count: number; readonly unit?: string },
): Promise<void> {
  await page.getByRole('link', { name: 'New habit' }).click();
  await expect(page.getByRole('heading', { name: 'New habit' })).toBeVisible();
  await page.getByLabel('Name').fill(name);
  if (target !== undefined) {
    await page.getByLabel('Target count').fill(String(target.count));
    if (target.unit !== undefined) {
      await page.getByLabel('Target unit').fill(target.unit);
    }
  }
  if (minimum !== undefined) {
    await page.getByLabel('Minimum (optional)').fill(minimum);
  }
  if (area !== undefined) {
    await page.getByLabel('Area').selectOption({ label: area });
  }
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
}

export async function openTasks(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  // The Calendar is the entry route now; Tasks is a place you navigate to.
  await startAt(page, '/tasks');
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  // The capture field is enabled only once the log has opened, which is the
  // app's own signal that a write will survive.
  await expect(page.getByRole('textbox', { name: 'Capture a task' })).toBeEnabled();
}

export async function capture(page: Page, title: string): Promise<void> {
  const input = page.getByRole('textbox', { name: 'Capture a task' });
  const add = page.getByRole('button', { name: 'Add' });
  await input.fill(title);
  // The value has to have reached React before the click, or the button is
  // still disabled from the field being empty and the click waits on nothing.
  await expect(input).toHaveValue(title);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page.getByRole('status')).toContainText('Captured to Inbox');
}

/** Every scope, because capture puts a task in Inbox and Inbox is not a scope. */
export async function showAll(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'All' }).click();
}

export function rowFor(page: Page, title: string): Locator {
  return page.locator('ul > li', { hasText: title });
}

export async function seed(page: Page, titles: readonly string[]): Promise<void> {
  for (const title of titles) {
    await capture(page, title);
  }
  await showAll(page);
}

function pointer(clientX: number, clientY: number): Record<string, unknown> {
  return {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX,
    clientY,
  };
}

/**
 * Swipe a row by `dx` pixels — positive right, negative left. The surface is the
 * row's first child; the `<li>` is only its box.
 */
export async function swipe(page: Page, title: string, dx: number): Promise<void> {
  const row = rowFor(page, title);
  const surface = row.locator(':scope > div').first();
  const box = await row.boundingBox();
  if (box === null) {
    throw new Error(`no row to swipe for “${title}”`);
  }

  const y = box.y + box.height / 2;
  const startX = dx > 0 ? box.x + 40 : box.x + box.width - 40;

  await surface.dispatchEvent('pointerdown', pointer(startX, y));
  // Past the axis lock's slop, so the gesture is horizontal before it travels.
  await surface.dispatchEvent('pointermove', pointer(startX + Math.sign(dx) * 30, y));
  await surface.dispatchEvent('pointermove', pointer(startX + dx, y));
  await surface.dispatchEvent('pointerup', pointer(startX + dx, y));
}

/** The defer sheet, opened the way a finger opens it. */
export async function openDeferSheet(page: Page, title: string): Promise<void> {
  await swipe(page, title, -160);
  await expect(page.getByRole('dialog')).toBeVisible();
}

export async function openNotes(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/notes');
  await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible();
}

export async function openInbox(page: Page): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  await startAt(page, '/inbox');
  await expect(page.getByRole('heading', { name: 'Inbox', exact: true })).toBeVisible();
}

/** A swipe in any direction on any element, dispatched as a finger's events. */
export async function swipeBy(page: Page, target: Locator, dx: number, dy: number): Promise<void> {
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error('no element to swipe');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await target.dispatchEvent('pointerdown', pointer(x, y));
  await target.dispatchEvent('pointermove', pointer(x + dx, y + dy));
  await target.dispatchEvent('pointerup', pointer(x + dx, y + dy));
}

/** A pull down on a list's background — the reveal gesture
 * (`03-experience/gesture-vocabulary.md` §Gesture-to-surface matrix).
 *
 * Dispatched rather than dragged for the same reason `swipe` is: the app ignores
 * a mouse on purpose, and Playwright's mouse cannot claim to be a finger.
 */
export async function pullDown(page: Page, target: Locator, distance = 100): Promise<void> {
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error('no element to pull on');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await target.dispatchEvent('pointerdown', pointer(x, y));
  await target.dispatchEvent('pointermove', pointer(x, y + distance));
  await target.dispatchEvent('pointerup', pointer(x, y + distance));
}

/** Type a capture into the revealed field and submit it. */
export async function captureNote(page: Page, text: string): Promise<void> {
  const field = page.getByRole('textbox', { name: 'Capture a note' });
  await expect(field).toBeEnabled();
  await field.fill(text);
  await expect(field).toHaveValue(text);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Captured to Inbox');
}

/**
 * A note written through the editor and closed, which is the only entrance built.
 *
 * The closing click is what flushes the session (ADR 0035), so the assertion
 * after it is the first moment the note is in the log at all.
 */
export async function writeNote(page: Page, body: string, title?: string): Promise<void> {
  await page.getByRole('link', { name: 'New note' }).click();
  const editorBody = page.getByRole('textbox', { name: 'Body' });
  // The fields enable once the log has opened, which is the app's own signal
  // that a write will survive — the same rule the Tasks capture field follows.
  await expect(editorBody).toBeEnabled();
  if (title !== undefined) {
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
  }
  await editorBody.fill(body);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible();
}
