import { createFileRoute } from '@tanstack/react-router';

import { InboxScreen } from '@/ui/modes/inbox/inbox-screen';

/**
 * The inbox (`06-flows/capture.md` §The inbox) — a route rather than a mode,
 * because it is where captures rest and not a place the dock names.
 */
export const Route = createFileRoute('/inbox/')({
  component: InboxScreen,
});
