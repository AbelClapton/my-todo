/**
 * Whether this install has run the onboarding flow.
 *
 * **Client-local, like the nudge ledger** (`ui/data/use-nudge-budget.ts`): the log
 * holds what the user did, and this holds whether the first-run flow has been
 * shown. The attention budget's doc already puts a client-only ledger outside the
 * event log for the same reason — firings are diagnostics, not user data — and a
 * "seen the intro" marker is the same class of fact. It also means "Reset
 * onboarding" (Settings, later) is a one-key delete rather than a log entry.
 *
 * A corrupt or unavailable store fails **open** (the flow is not shown): running the
 * intro again over someone's data is worse than missing it.
 */
const ONBOARDING_KEY = 'small-wins.onboarding';

export function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === 'done';
  } catch {
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(ONBOARDING_KEY, 'done');
  } catch {
    // The flow has just run; failing to remember it costs one repeat visit, and
    // that is preferable to blocking the landing on a storage error.
  }
}
