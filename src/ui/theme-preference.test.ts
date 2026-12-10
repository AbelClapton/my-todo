import { describe, expect, it } from 'vitest';

import {
  applyTheme,
  isThemePreference,
  readThemePreference,
  resolveTheme,
  THEME_PREFERENCE_KEY,
  writeThemePreference,
} from './theme-preference';

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: (key: string): string | null => {
      void key;
      return value;
    },
    setItem: (_key: string, next: string): void => {
      value = next;
    },
  };
}

function fakeRoot() {
  const classes = new Set<string>();
  return {
    classes,
    root: {
      classList: {
        toggle: (token: string, force?: boolean): boolean => {
          if (force === true) {
            classes.add(token);
            return true;
          }
          if (force === false) {
            classes.delete(token);
            return false;
          }
          const had = classes.has(token);
          if (had) {
            classes.delete(token);
          } else {
            classes.add(token);
          }
          return !had;
        },
      },
    } as unknown as Pick<HTMLElement, 'classList'>,
  };
}

describe('the theme preference', () => {
  it('accepts only its three values', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it('defaults to system on a first run and on a junk value', () => {
    expect(readThemePreference(memoryStorage())).toBe('system');
    expect(readThemePreference(memoryStorage('sepia'))).toBe('system');
    expect(readThemePreference(memoryStorage('dark'))).toBe('dark');
  });

  it('writes under the documented key', () => {
    const storage = memoryStorage();
    writeThemePreference('light', storage);
    expect(storage.getItem(THEME_PREFERENCE_KEY)).toBe('light');
  });

  it('survives storage that throws', () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error('denied');
      },
      setItem: (): void => {
        throw new Error('denied');
      },
    };
    expect(readThemePreference(blocked)).toBe('system');
    expect(() => writeThemePreference('dark', blocked)).not.toThrow();
  });

  it('resolves system against the platform and pins the other two', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('applies the dark class and removes it again', () => {
    const { classes, root } = fakeRoot();

    expect(applyTheme('dark', root)).toBe('dark');
    expect(classes.has('dark')).toBe(true);

    expect(applyTheme('light', root)).toBe('light');
    expect(classes.has('dark')).toBe(false);
  });
});
