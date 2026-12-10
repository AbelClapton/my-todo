import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';

import { addDays } from '@/domain/day';
import type { DateString } from '@/domain/ids';

import { CHOICE_ROW, ChoiceMark } from '@/ui/components/choice-mark';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { Label } from '@/ui/components/ui/label';
import { clockLabel, formatDay } from '@/ui/format';
import { cn } from '@/ui/lib/utils';
import { iconSize } from '@/ui/tokens';

/**
 * The Event form, shared by New event and Edit event
 * (`05-modules/calendar.md` §Surfaces — New event).
 *
 * **A screen, not a sheet**, for the doc's reason: two of its fields would open an
 * overlay of their own, and `03-experience/app-shell.md` allows at most one sheet
 * at a time, so a sheet-hosted form would have each field replace the form it
 * belongs to.
 *
 * **"When" is not a picker** on creation. *"Three canned answers cover the common
 * case in one tap and only "Other…" opens the date picker"* — and every row shows
 * the moment it resolves to, the same rule the defer sheet follows, so the promise
 * is on screen rather than in the reader's head. The doc does not name its three
 * answers, so they are the three a person makes from a calendar: **now**, **in an
 * hour**, **tomorrow at this time**.
 *
 * **Editing opens on "Other…"**, prefilled with the event's current moment, because
 * an edit is about a specific time and the canned answers would overwrite it.
 */

type WhenKey = 'now' | 'in-an-hour' | 'tomorrow' | 'other';

export type Moment = { readonly day: DateString; readonly time: string };

export type EventFormValues = {
  readonly title: string;
  readonly day: DateString;
  readonly time: string;
};

/** The next quarter hour, because a start at 15:07 is nobody's intent. */
function nextQuarter(now: Date): Moment {
  const rounded = new Date(now.getTime());
  rounded.setSeconds(0, 0);
  rounded.setMinutes(Math.ceil((rounded.getMinutes() + 0.001) / 15) * 15);

  const offset = -now.getTimezoneOffset();
  const local = new Date(rounded.getTime() + offset * 60_000);
  return {
    day: local.toISOString().slice(0, 10) as DateString,
    time: clockLabel(local.getUTCHours(), local.getUTCMinutes()),
  };
}

function momentsFrom(
  now: Date,
): readonly { readonly key: WhenKey; readonly label: string; readonly at: Moment }[] {
  const first = nextQuarter(now);
  const hourLater = nextQuarter(new Date(now.getTime() + 60 * 60_000));
  const tomorrow = { day: addDays(first.day, 1), time: first.time };
  return [
    { key: 'now', label: 'Now', at: first },
    { key: 'in-an-hour', label: 'In an hour', at: hourLater },
    { key: 'tomorrow', label: 'Tomorrow', at: tomorrow },
  ];
}

type EventFormProps = {
  readonly heading: string;
  readonly submitLabel: string;
  /** Present when editing: the event's title and the local moment it starts at. */
  readonly initial?: { readonly title: string; readonly when: Moment };
  readonly busy: boolean;
  readonly onSubmit: (values: EventFormValues) => Promise<void>;
  readonly onBack?: () => void;
};

export function EventForm({ heading, submitLabel, initial, busy, onSubmit, onBack }: EventFormProps) {
  const now = useMemo(() => new Date(), []);
  const moments = useMemo(() => momentsFrom(now), [now]);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [when, setWhen] = useState<WhenKey>(initial === undefined ? 'now' : 'other');
  const [other, setOther] = useState<{ readonly day: string; readonly time: string }>({
    day: initial?.when.day ?? '',
    time: initial?.when.time ?? '09:00',
  });

  const chosen =
    when === 'other'
      ? { day: other.day as DateString, time: other.time }
      : moments.find((moment) => moment.key === when)?.at;

  const canSave =
    !busy &&
    title.trim() !== '' &&
    chosen !== undefined &&
    chosen.day !== '' &&
    /^\d{2}:\d{2}$/.test(chosen.time);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || chosen === undefined) {
      return;
    }
    await onSubmit({ title: title.trim(), day: chosen.day, time: chosen.time });
  };

  return (
    <Screen>
      <ModeHeader
        title={heading}
        {...(onBack === undefined
          ? {}
          : {
              leading: (
                <Button type="button" variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
                  <ArrowLeft size={iconSize['icon-md']} aria-hidden />
                </Button>
              ),
            })}
      />

      <form onSubmit={submit} className="flex flex-col gap-space-7">
        <div className="flex flex-col gap-space-2">
          <Label htmlFor="event-title">Title</Label>
          <Input
            id="event-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            autoFocus
            className="h-control-lg"
          />
        </div>

        <fieldset className="flex flex-col gap-space-2">
          <legend className="pb-space-2 text-type-subhead text-text-secondary">When</legend>
          <div className="flex flex-col overflow-hidden rounded-lg border border-border-default">
            {initial === undefined
              ? moments.map((moment) => (
                  <Button
                    key={moment.key}
                    type="button"
                    variant="ghost"
                    onClick={() => setWhen(moment.key)}
                    aria-pressed={when === moment.key}
                    className={cn(CHOICE_ROW, when === moment.key && 'bg-surface-2')}
                  >
                    <ChoiceMark selected={when === moment.key} />
                    <span className="flex-1 text-left text-type-body text-text-primary">
                      {moment.label}
                    </span>
                    <span className="text-type-footnote tabular-nums text-text-secondary">
                      {formatDay(moment.at.day)} · {moment.at.time}
                    </span>
                  </Button>
                ))
              : null}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setWhen('other')}
              aria-pressed={when === 'other'}
              className={cn(CHOICE_ROW, when === 'other' && 'bg-surface-2')}
            >
              <ChoiceMark selected={when === 'other'} />
              <span className="flex-1 text-left text-type-body text-text-primary">Other…</span>
            </Button>
          </div>
          {when === 'other' ? (
            <div className="flex gap-space-3 pt-space-1">
              <Input
                type="date"
                aria-label="Date"
                value={other.day}
                onChange={(event) =>
                  setOther((current) => ({ ...current, day: event.target.value }))
                }
                className="h-control-lg flex-1"
              />
              <Input
                type="time"
                aria-label="Time"
                value={other.time}
                onChange={(event) =>
                  setOther((current) => ({ ...current, time: event.target.value }))
                }
                className="h-control-lg"
              />
            </div>
          ) : null}
        </fieldset>

        <Button type="submit" variant="primary" size="lg" disabled={!canSave}>
          {submitLabel}
        </Button>
      </form>
    </Screen>
  );
}
