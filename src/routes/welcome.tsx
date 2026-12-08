import { createFileRoute } from '@tanstack/react-router';

import { OnboardingScreen } from '@/ui/onboarding/onboarding-screen';

/**
 * The first run (`06-flows/onboarding.md`).
 *
 * **The step is search state**, because the flow's pages are pages: back is
 * available on screens 2–6, and a browser's back button has to undo the same step
 * the in-flow Back control does.
 */
type WelcomeSearch = { step?: number };

export const Route = createFileRoute('/welcome')({
  validateSearch: (search: Record<string, unknown>): WelcomeSearch => {
    const raw = search['step'];
    const parsed =
      typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN;
    if (!Number.isFinite(parsed)) {
      return {};
    }
    return { step: Math.min(7, Math.max(1, Math.trunc(parsed))) };
  },
  component: WelcomeRoute,
});

function WelcomeRoute() {
  const { step } = Route.useSearch();
  return <OnboardingScreen step={step ?? 1} />;
}
