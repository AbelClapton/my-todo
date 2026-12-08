import { useMemo } from 'react';

import { computeInbox, type InboxView } from '@/projections/inbox';

import { useLog } from '@/ui/data/use-log';

/** The `inbox` projection, folded once per log change. */
export type UseInbox = {
  readonly inbox: InboxView;
  readonly canWrite: boolean;
};

export function useInbox(): UseInbox {
  const { entries, status } = useLog();
  const inbox = useMemo(() => computeInbox(entries), [entries]);
  return { inbox, canWrite: status === 'ready' };
}
