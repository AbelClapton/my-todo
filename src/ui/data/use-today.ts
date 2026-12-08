import { useMemo } from 'react';

import { DEFAULT_DAY_BOUNDARY_HOUR, dayAt } from '@/domain/day';
import type { DateString } from '@/domain/ids';

/** The Day it is right now, for the screens that must name one. */
export function useToday(): DateString {
  const tzOffsetMinutes = useMemo(() => -new Date().getTimezoneOffset(), []);
  return useMemo(
    () => dayAt(new Date().toISOString(), tzOffsetMinutes, DEFAULT_DAY_BOUNDARY_HOUR),
    [tzOffsetMinutes],
  );
}
