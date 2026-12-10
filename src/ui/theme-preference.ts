/**
 * The theme preference (`05-modules/settings.md` names the `theme` setting).
 *
 * Three values, not two: `system` is the default and the honest one for a
 * local-first app, while `light` and `dark` let a user pin the palette. The
 * preference is client-local, like the onboarding marker and the nudge ledger,
 * because it is a fact about this install rather than a fact about the user's
 * log.
 */

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_PREFERENCE_KEY = 'sw-theme-preference';

const PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (PREFERENCES as readonly string[]).includes(value);
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function storageOrNull(storage?: StorageLike): StorageLike | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    return window.localStorage;
  } catch {
    // A browser that denies access to local storage still gets a theme; it
    // just follows the platform every launch.
    return null;
  }
}

export function readThemePreference(storage?: StorageLike): ThemePreference {
  try {
    const raw = storageOrNull(storage)?.getItem(THEME_PREFERENCE_KEY);
    return isThemePreference(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePreference(preference: ThemePreference, storage?: StorageLike): void {
  try {
    storageOrNull(storage)?.setItem(THEME_PREFERENCE_KEY, preference);
  } catch {
    // The setting is a convenience; a write that fails must not break the screen.
  }
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return preference;
}

/** Applies the resolved theme and returns it, so a caller can mirror the state. */
export function applyTheme(
  theme: ResolvedTheme,
  root: Pick<HTMLElement, 'classList'> = document.documentElement,
): ResolvedTheme {
  root.classList.toggle('dark', theme === 'dark');
  return theme;
}
