import { createFileRoute } from '@tanstack/react-router';

import { InboxSortScreen } from '@/ui/modes/inbox/sort-screen';

/** The sort ritual (`06-flows/capture.md` §The sort ritual). */
export const Route = createFileRoute('/inbox/sort')({
  component: InboxSortScreen,
});
