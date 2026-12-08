import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';

import '@/ui/app.css';
import { LogProvider } from '@/ui/data/log-provider';
import { useLog } from '@/ui/data/use-log';
import { ModeNav } from '@/ui/modes/mode-nav';
import { hasSeenOnboarding } from '@/ui/onboarding/seen';
import { THEME_STYLE_ID, tokenStyleSheet } from '@/ui/theme';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Small Wins' },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

/**
 * The first-run gate (`06-flows/onboarding.md`).
 *
 * **The marker is client-local** (`ui/onboarding/seen.ts`), like the nudge ledger:
 * the log records what the user did, and this records that the intro has been
 * shown on this install. It is read in an effect, per location, rather than once
 * at mount — the flow sets it *while* the app is running, and a cached `false`
 * would send the user straight back to screen 1 after they finished.
 *
 * The redirect **replaces** the history entry, so the back button cannot return to
 * a screen the gate would immediately leave again.
 */
function FirstRunGate({ children }: Readonly<{ children: ReactNode }>) {
  const { status } = useLog();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    if (status !== 'ready' || pathname === '/welcome' || hasSeenOnboarding()) {
      return;
    }
    void navigate({ to: '/welcome', replace: true });
  }, [navigate, pathname, status]);

  return <>{children}</>;
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const onboarding = pathname === '/welcome';

  /**
   * **The routes render after mount, not on the server.**
   *
   * Everything these screens show is a *client* fact: the log lives in this
   * browser (`02-architecture/local-first.md`), and the Day comes from this
   * device's clock and timezone. A server-rendered guess at either is wrong by
   * construction, and React then has to throw the tree away — which is what a
   * fixed-clock test caught as a hydration error on the Day view, and what a user
   * in any timezone but the server's would have met on every first load. The shell
   * (head, tokens, body classes) still comes from the server.
   */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  /**
   * Dark mode follows the platform until the `theme` setting is wired
   * (`system.settings_changed { key: 'theme' }`), which flips exactly this
   * class. It is applied in an effect rather than during render so the server
   * and the first client paint agree.
   */
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.classList.toggle('dark', media.matches);
    };
    apply();
    media.addEventListener('change', apply);
    return () => {
      media.removeEventListener('change', apply);
    };
  }, []);

  return (
    <html lang="en">
      <head>
        {/* The token variables, generated from `tokens.ts` — see `ui/theme.ts`. */}
        <style id={THEME_STYLE_ID}>{tokenStyleSheet()}</style>
        <HeadContent />
      </head>
      <body className="bg-bg-base font-sans text-text-primary text-type-body">
        <LogProvider>
          <FirstRunGate>
            {/* The dock is fixed, so the content clears it once, here, rather than
                every screen remembering to. Onboarding replaces the shell, so its
                pages carry neither the clearance nor the dock
                (`03-experience/app-shell.md`). */}
            <div className={onboarding ? undefined : 'pb-space-10'}>
              {mounted ? children : null}
            </div>
          </FirstRunGate>
          {onboarding ? null : <ModeNav />}
        </LogProvider>
        <Scripts />
      </body>
    </html>
  );
}
