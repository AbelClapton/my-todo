import { Link } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { Calendar, FlaskConical, Repeat, SquareCheck, StickyNote } from 'lucide-react';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/ui/components/ui/tooltip';
import { cn } from '@/ui/lib/utils';
import { TRANSITION_DEFAULT } from '@/ui/motion';
import { iconSize } from '@/ui/tokens';

/**
 * The mode navigation (`03-experience/app-shell.md` §The mode navigation).
 *
 * **Two forms of one navigation.** A glass rail at the leading edge from `md`
 * up, and a floating glass dock at the bottom edge below it. The rail carries
 * the brand mark at its head; the dock carries the four labels, because a phone
 * has the width for them and a 64px rail does not.
 *
 * The active mark is the same rule in both: 3px of `accent-default` on the
 * rail's leading edge, and a frosted pill behind the dock's icon and label
 * (ADR 0044). The dock's pill is a shared layout, so switching modes slides it
 * between items at `duration-default`, `ease-standard` — the mode-switch beat.
 *
 * The icons are the doc's four modes in its order. Nothing dead is rendered: a
 * mode whose route does not exist is not a mode yet.
 */

const MODES = [
  // The Calendar's route is `/`, which is a prefix of every other mode, so it
  // alone matches exactly. The other three stay active on their detail screens:
  // a Task detail is still in the Tasks mode.
  { to: '/', label: 'Calendar', Icon: Calendar, exact: true },
  { to: '/tasks', label: 'Tasks', Icon: SquareCheck, exact: false },
  { to: '/habits', label: 'Habits', Icon: Repeat, exact: false },
  { to: '/notes', label: 'Notes', Icon: StickyNote, exact: false },
] as const;

const ICON_SIZE = iconSize['icon-md'];

export function ModeNav() {
  return (
    <>
      <TooltipProvider delayDuration={300}>
        <nav
          aria-label="Modes"
          className="fixed bottom-space-0 left-space-0 top-space-0 z-30 hidden w-space-10 flex-col items-center border-r border-glass-border bg-glass-tint py-space-5 backdrop-blur-glass backdrop-saturate-glass md:flex"
        >
          <Link
            to="/"
            aria-label="Small Wins"
            className={cn(
              'flex h-touch-comfortable w-touch-comfortable items-center justify-center rounded-md border border-glass-border bg-surface-1 text-accent-text shadow-elevation-1',
              FOCUS_RING,
            )}
          >
            <FlaskConical size={iconSize['icon-lg']} aria-hidden />
          </Link>

          <ul className="mt-space-8 flex flex-col items-center gap-space-2">
            {MODES.map(({ to, label, Icon, exact }) => (
              <li key={to}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      to={to}
                      aria-label={label}
                      activeOptions={{ exact }}
                      activeProps={{ 'aria-current': 'page' }}
                      className={cn(
                        'relative flex h-touch-comfortable w-touch-comfortable items-center justify-center rounded-md text-text-secondary',
                        'hover:bg-surface-2 hover:text-text-primary',
                        FOCUS_RING,
                      )}
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={isActive ? 'text-accent-text' : undefined}
                            size={ICON_SIZE}
                            aria-hidden
                          />
                          <span
                            aria-hidden
                            className={
                              isActive
                                ? 'absolute left-space-0 top-1/2 h-space-8 w-space-1 -translate-y-1/2 rounded-full bg-accent-default'
                                : 'hidden'
                            }
                          />
                        </>
                      )}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right">{label}</TooltipContent>
                </Tooltip>
              </li>
            ))}
          </ul>
        </nav>
      </TooltipProvider>

      <nav
        aria-label="Modes"
        className="fixed inset-x-space-4 bottom-space-0 z-30 md:hidden"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
      >
        <div className="rounded-xl border border-glass-border bg-glass-tint p-space-1 shadow-elevation-float backdrop-blur-glass backdrop-saturate-glass">
          <ul className="flex w-full items-stretch justify-around">
            {MODES.map(({ to, label, Icon, exact }) => (
              <li key={to} className="flex flex-1">
                <Link
                  to={to}
                  activeOptions={{ exact }}
                  activeProps={{ 'aria-current': 'page' }}
                  className={cn(
                    'group relative flex min-h-touch-comfortable flex-1 flex-col items-center justify-center rounded-lg border border-transparent px-space-2 py-space-2',
                    FOCUS_RING,
                  )}
                >
                  {({ isActive }) => (
                    <>
                      {isActive ? (
                        <motion.span
                          aria-hidden
                          layoutId="dock-indicator"
                          initial={false}
                          transition={TRANSITION_DEFAULT}
                          className="absolute inset-space-0 rounded-lg bg-glass-accent shadow-elevation-1"
                        />
                      ) : null}
                      <span
                        className={cn(
                          'relative flex flex-col items-center gap-space-1 transition-colors duration-duration-instant',
                          isActive
                            ? 'text-accent-text'
                            : 'text-text-secondary group-hover:text-text-primary group-active:text-text-primary',
                        )}
                      >
                        <Icon size={ICON_SIZE} aria-hidden />
                        <span className="text-type-caption">{label}</span>
                      </span>
                    </>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </>
  );
}
