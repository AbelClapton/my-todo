import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ulid } from 'ulid';

import type { Cadence, Weekday } from '@/domain/events/habit';
import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { useAreas } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { WEEKDAYS, weekdayLabel } from './habits';

/**
 * Manual habit creation (`05-modules/habits.md` §Habit creation, path 2).
 *
 * The form is the doc's four fields in its order: **name, cadence, minimum
 * (optional), Area**. The two other entrances — capture and a protocol's adoption
 * — belong to Tier 1 and Phase 4.
 *
 * The cadence control is the three shapes the model has, not a free-text rule:
 * daily; specific weekdays (the default is every day, so "weekly" is a narrowing
 * rather than a second concept); or an interval counted from today.
 */

type CadenceKind = 'daily' | 'weekly' | 'interval';

export function HabitFormScreen() {
  const { append, status } = useLog();
  const { areas } = useAreas();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [kind, setKind] = useState<CadenceKind>('daily');
  const [days, setDays] = useState<readonly Weekday[]>(WEEKDAYS);
  const [every, setEvery] = useState('2');
  const [unit, setUnit] = useState<'day' | 'week'>('day');
  const [minimum, setMinimum] = useState('');
  const [areaId, setAreaId] = useState(BUILT_IN_AREA_IDS.inbox);
  const [saving, setSaving] = useState(false);

  const cadence = useMemo<Cadence | null>(() => {
    if (kind === 'daily') {
      return { type: 'daily' };
    }
    if (kind === 'weekly') {
      return days.length === 0 ? null : { type: 'weekly', days: [...days] };
    }
    const parsed = Number(every);
    return Number.isInteger(parsed) && parsed >= 1
      ? { type: 'interval', every: parsed, unit }
      : null;
  }, [days, every, kind, unit]);

  const canSave = status === 'ready' && !saving && name.trim() !== '' && cadence !== null;

  const toggleDay = (day: Weekday): void => {
    setDays((current) =>
      current.includes(day) ? current.filter((each) => each !== day) : [...current, day],
    );
  };

  const submit = async (): Promise<void> => {
    if (!canSave || cadence === null) {
      return;
    }
    setSaving(true);
    const trimmedMinimum = minimum.trim();
    await append({
      type: 'habit.created',
      actor: { type: 'user' },
      payload: {
        habit_id: ulid(),
        name: name.trim(),
        cadence,
        area_id: areaId,
        ...(trimmedMinimum === '' ? {} : { minimum_viable: trimmedMinimum }),
      },
    });
    await navigate({ to: '/habits' });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-space-7 px-space-5 py-space-8">
      <h1 className="text-type-title-1 text-text-primary">New habit</h1>

      <div className="flex flex-col gap-space-7">
        <label className="flex flex-col gap-space-2">
          <span className="text-type-subhead text-text-secondary">Name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-5 text-type-body text-text-primary ${FOCUS_RING}`}
          />
        </label>

        <fieldset className="flex flex-col gap-space-2">
          <legend className="pb-space-2 text-type-subhead text-text-secondary">Cadence</legend>
          <div className="flex gap-space-2">
            {(
              [
                { key: 'daily', label: 'Daily' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'interval', label: 'Interval' },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={kind === option.key}
                onClick={() => setKind(option.key)}
                className={`min-h-control-md flex-1 rounded-md border px-space-3 text-type-subhead ${FOCUS_RING} ${
                  kind === option.key
                    ? 'border-accent-default bg-accent-subtle text-accent-text'
                    : 'border-border-default text-text-secondary'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {kind === 'weekly' ? (
            <div className="flex flex-wrap gap-space-2 pt-space-2">
              {WEEKDAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  aria-pressed={days.includes(day)}
                  onClick={() => toggleDay(day)}
                  className={`min-h-control-md rounded-md border px-space-3 text-type-subhead ${FOCUS_RING} ${
                    days.includes(day)
                      ? 'border-accent-default bg-accent-subtle text-accent-text'
                      : 'border-border-default text-text-secondary'
                  }`}
                >
                  {weekdayLabel(day)}
                </button>
              ))}
            </div>
          ) : null}

          {kind === 'interval' ? (
            <div className="flex items-center gap-space-3 pt-space-2">
              <span className="text-type-body text-text-secondary">Every</span>
              <input
                type="number"
                min={1}
                aria-label="Interval count"
                value={every}
                onChange={(event) => setEvery(event.target.value)}
                className={`h-control-lg w-space-10 rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
              />
              <select
                aria-label="Interval unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value === 'week' ? 'week' : 'day')}
                className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
              >
                <option value="day">days</option>
                <option value="week">weeks</option>
              </select>
            </div>
          ) : null}
        </fieldset>

        <label className="flex flex-col gap-space-2">
          <span className="text-type-subhead text-text-secondary">Minimum (optional)</span>
          <input
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
            placeholder="e.g. 1 minute, 1 page, to the mailbox"
            className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-5 text-type-body text-text-primary ${FOCUS_RING}`}
          />
          <span className="text-type-footnote text-text-secondary">
            The version you can finish on a bad day.
          </span>
        </label>

        <label className="flex flex-col gap-space-2">
          <span className="text-type-subhead text-text-secondary">Area</span>
          <select
            value={areaId}
            onChange={(event) => setAreaId(event.target.value)}
            className={`h-control-lg rounded-md border border-border-default bg-bg-sunken px-space-4 text-type-body text-text-primary ${FOCUS_RING}`}
          >
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => void submit()}
          disabled={!canSave}
          className={`min-h-control-lg rounded-lg bg-accent-default px-space-5 text-type-subhead text-on-fill disabled:opacity-40 ${FOCUS_RING}`}
        >
          Add habit
        </button>
      </div>
    </main>
  );
}
