import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { MotionConfig, motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';

import '@/ui/app.css';
import { LogProvider } from '@/ui/data/log-provider';
import { useLog } from '@/ui/data/use-log';
import { ModeNav } from '@/ui/modes/mode-nav';
import { TRANSITION_DEFAULT } from '@/ui/motion';
import { hasSeenOnboarding } from '@/ui/onboarding/seen';
import { registerServiceWorker } from '@/ui/pwa';
import { THEME_STYLE_ID, tokenStyleSheet } from '@/ui/theme';
import { ThemeProvider } from '@/ui/theme-provider';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Small Wins' },
      /**
       * One bar colour, matching the manifest. Two `theme-color` metas (one per
       * scheme) would be the richer answer, but the head de-duplicates metas on
       * `name` and keeps only the last, so a media-paired pair collapses to one
       * anyway. Teal is the accent and reads in both modes (ADR 0045).
       */
      { name: 'theme-color', content: '#0F766E' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Small Wins' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    ],
    links: [
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', type: 'image/svg+xml', href: '/icons/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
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
 * shown on this install. It is read per render, per location, rather than once
 * at mount — the flow sets it *while* the app is running, and a cached `false`
 * would send the user straight back to screen 1 after they finished.
 *
 * **The route does not render while the gate is about to leave it.** A redirect
 * in an effect is one commit too late to stop a screen mounting: the Day view
 * ran its rollover for a visit the user never made, and the onboarding detour
 * then mounted it a second time — which is where two Daily Notes came from.
 * Returning `null` for that commit is what makes it "go to onboarding" instead
 * of "open the Day, then go to onboarding". It is gated on `status` so the
 * server and the first client paint agree (the log is not open on either).
 *
 * The redirect **replaces** the history entry, so the back button cannot return to
 * a screen the gate would immediately leave again.
 */
function FirstRunGate({ children }: Readonly<{ children: ReactNode }>) {
  const { status } = useLog();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const unseen = status === 'ready' && pathname !== '/welcome' && !hasSeenOnboarding();

  useEffect(() => {
    if (!unseen) {
      return;
    }
    void navigate({ to: '/welcome', replace: true });
  }, [navigate, unseen]);

  if (unseen) {
    return null;
  }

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
  useEffect(() => {
    setMounted(true);
    registerServiceWorker();
  }, []);

  return (
    <html lang="en">
      <head>
        {/* The token variables, generated from `tokens.ts` — see `ui/theme.ts`. */}
        <style id={THEME_STYLE_ID}>{tokenStyleSheet()}</style>
        <HeadContent />
      </head>
      <body className="relative flex min-h-dvh flex-col bg-bg-base font-sans text-text-primary text-type-body">
        {/* The ambient wash (ADR 0044): a fixed layer so the glow stays put
            while a long list scrolls under the glass chrome. It sits behind
            everything, so the toast keeps its `z-50` above the dock. */}
        <div aria-hidden className="pointer-events-none fixed inset-space-0 -z-10 bg-ambient" />
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <LogProvider>
              <FirstRunGate>
                {/* The dock and rail are fixed, so the content clears them once,
                    here, rather than every screen remembering to. Onboarding
                    replaces the shell, so its pages carry neither the clearance nor
                    the navigation (`03-experience/app-shell.md`). */}
                <div
                  className={
                    onboarding
                      ? 'flex flex-1 flex-col'
                      : 'flex flex-1 flex-col pb-space-10 md:pb-space-0 md:pl-space-10'
                  }
                >
                  {/* Content cross-fades on a mode switch — no horizontal slide
                      (`03-experience/motion-vocabulary.md`). Opacity only, so
                      the fixed toast keeps the viewport as its containing
                      block. */}
                  <motion.div
                    key={pathname}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={TRANSITION_DEFAULT}
                    className="flex flex-1 flex-col"
                  >
                    {mounted ? children : null}
                  </motion.div>
                </div>
              </FirstRunGate>
              {onboarding ? null : <ModeNav />}
            </LogProvider>
          </ThemeProvider>
        </MotionConfig>
        <Scripts />
      </body>
    </html>
  );
}
