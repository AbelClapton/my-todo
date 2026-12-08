import { useCallback, useMemo } from 'react';

import { BUILT_IN_AREA_IDS, SEEDED_AREAS } from '@/domain/layers/area';

import { useLog } from './use-log';

/**
 * The Areas the log knows, for a picker.
 *
 * The five built-ins are seeded on first launch (`05-modules/areas-and-goals.md`),
 * and onboarding writes them as `area.created`; the built-in names are the
 * fallback so a picker reads correctly before the entries land, exactly as the
 * task row's did.
 *
 * Archived Areas stop appearing as filters, so they stop appearing here too —
 * a new habit cannot be filed into one.
 */
export type AreaOption = { readonly id: string; readonly name: string };

const BUILT_IN_AREAS: readonly AreaOption[] = [
  { id: BUILT_IN_AREA_IDS.inbox, name: 'Inbox' },
  ...SEEDED_AREAS,
];

export type UseAreas = {
  readonly areas: readonly AreaOption[];
  readonly nameOf: (areaId: string) => string;
};

export function useAreas(): UseAreas {
  const { entries } = useLog();

  const areas = useMemo<readonly AreaOption[]>(() => {
    const byId = new Map<string, AreaOption>(BUILT_IN_AREAS.map((area) => [area.id, area]));
    const archived = new Set<string>();
    for (const entry of entries) {
      if (entry.type === 'area.created' || entry.type === 'area.renamed') {
        byId.set(entry.payload.area_id, { id: entry.payload.area_id, name: entry.payload.name });
      }
      if (entry.type === 'area.archived') {
        archived.add(entry.payload.area_id);
      }
      if (entry.type === 'area.unarchived') {
        archived.delete(entry.payload.area_id);
      }
    }
    return [...byId.values()].filter((area) => !archived.has(area.id));
  }, [entries]);

  const nameOf = useCallback(
    (areaId: string): string => areas.find((area) => area.id === areaId)?.name ?? 'Inbox',
    [areas],
  );

  return { areas, nameOf };
}
