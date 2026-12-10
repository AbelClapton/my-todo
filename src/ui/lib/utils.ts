import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * shadcn's class composer (`components.json` points here).
 *
 * Project rule: `cn` resolves conflicts between utilities, but it never
 * introduces a value. Every class passed to a primitive is still a token
 * (`03-experience/design-tokens.md`).
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
