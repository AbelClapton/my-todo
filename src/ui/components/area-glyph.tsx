import { BookOpen, Briefcase, HeartPulse, House } from 'lucide-react';
import type { ComponentType } from 'react';

import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';

/**
 * The Area glyphs (`03-experience/components.md` §The glyph inventory).
 *
 * **Only the four seeded Areas draw a glyph**, and they bind to **ids** rather
 * than names, which is what makes a rename safe (ADR 0022). Inbox and every
 * user-created Area are name-only — and Inbox is where capture puts everything,
 * so the glyphless case is the common one.
 *
 * Shared rather than local to the task row because onboarding shows the same four
 * glyphs on its Areas screen: the iconography is learnt there rather than met for
 * the first time in a list (`06-flows/onboarding.md` §Screen 2).
 */

export type Glyph = ComponentType<{
  readonly className?: string;
  readonly size?: number;
  readonly role?: string;
  readonly 'aria-label'?: string;
  readonly 'aria-hidden'?: boolean;
}>;

export const AREA_GLYPHS: ReadonlyMap<string, Glyph> = new Map<string, Glyph>([
  [BUILT_IN_AREA_IDS.health, HeartPulse],
  [BUILT_IN_AREA_IDS.work, Briefcase],
  [BUILT_IN_AREA_IDS.home, House],
  [BUILT_IN_AREA_IDS.learning, BookOpen],
]);
