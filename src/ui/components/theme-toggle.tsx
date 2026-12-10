import { Monitor, Moon, Sun } from 'lucide-react';

import { Button } from '@/ui/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';
import { iconSize } from '@/ui/tokens';
import { useTheme } from '@/ui/theme-provider';
import type { ThemePreference } from '@/ui/theme-preference';

const ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

const LABELS: Readonly<Record<ThemePreference, string>> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

/**
 * The theme control sits in the header's trailing slot, where the app shell
 * puts the gear (`03-experience/app-shell.md`). It opens the three-value
 * preference rather than flipping a boolean, because "follow the platform" is a
 * real answer and the one the app starts on.
 */
export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  const Icon = ICONS[preference];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Theme">
          <Icon size={iconSize['icon-md']} aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-space-10">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={preference}
          onValueChange={(next) => setPreference(next as ThemePreference)}
        >
          {(['system', 'light', 'dark'] as const).map((option) => {
            const OptionIcon = ICONS[option];
            return (
              <DropdownMenuRadioItem key={option} value={option}>
                <OptionIcon size={iconSize['icon-sm']} aria-hidden />
                {LABELS[option]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
