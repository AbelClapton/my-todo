import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';

import type { Cadence, HabitTarget, Weekday } from '@/domain/events/habit';
import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';

import { FOCUS_RING } from '@/ui/components/focus-ring';
import { ModeHeader } from '@/ui/components/mode-header';
import { Screen } from '@/ui/components/screen';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { Label } from '@/ui/components/ui/label';
import { SegmentedControl } from '@/ui/components/ui/segmented-control';
import type { AreaOption } from '@/ui/data/use-areas';
import { iconSize } from '@/ui/tokens';

import { targetFromInput, WEEKDAYS, weekdayLabel } from './habits';

/**
 * The habit form, shared by New habit and Edit habit
 * (`05-modules/habits.md` §Habit creation).
 *
 * The fields are the doc's five, in its order: **name, cadence, target
 * (optional), minimum (optional), Area**. A target is what makes the habit count
 * reps toward a goal (ADR 0040); blank means a plain check, and clearing both
 * target inputs on an edit returns a counted habit to a checkbox.
 *
 * The cadence control is the three shapes the model has, not a free-text rule:
 * daily; specific weekdays (the default is every day, so "weekly" is a narrowing
 * rather than a second concept); or an interval counted from creation.
 *
 * Editing opens on the habit's current values, and the screen appends only the
 * fields that changed — a form saved untouched writes nothing.
 */

type CadenceKind = 'daily' | 'weekly' | 'interval';

export type HabitFormValues = {
  readonly name: string;
  readonly cadence: Cadence;
  /** Absent means a plain check. */
  readonly target?: HabitTarget;
  readonly minimumViable?: string;
  readonly areaId: string;
};

type HabitFormProps = {
  readonly heading: string;
  readonly submitLabel: string;
  readonly areas: readonly AreaOption[];
  /** Present when editing. */
  readonly initial?: HabitFormValues;
  readonly busy: boolean;
  readonly onSubmit: (values: HabitFormValues) => Promise<void>;
  readonly onCancel?: () => void;
  readonly onBack?: () => void;
};

export function HabitForm({
  heading,
  submitLabel,
  areas,
  initial,
  busy,
  onSubmit,
  onCancel,
  onBack,
}: HabitFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<CadenceKind>(initial?.cadence.type ?? 'daily');
  const [days, setDays] = useState<readonly Weekday[]>(
    initial?.cadence.type === 'weekly' ? initial.cadence.days : WEEKDAYS,
  );
  const [every, setEvery] = useState(
    initial?.cadence.type === 'interval' ? String(initial.cadence.every) : '2',
  );
  const [unit, setUnit] = useState<'day' | 'week'>(
    initial?.cadence.type === 'interval' ? initial.cadence.unit : 'day',
  );
  const [targetCount, setTargetCount] = useState(
    initial?.target === undefined ? '' : String(initial.target.count),
  );
  const [targetUnit, setTargetUnit] = useState(initial?.target?.unit ?? '');
  const [minimum, setMinimum] = useState(initial?.minimumViable ?? '');
  const [areaId, setAreaId] = useState(initial?.areaId ?? BUILT_IN_AREA_IDS.inbox);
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

  const target = useMemo<HabitTarget | null | undefined>(
    () => targetFromInput(targetCount, targetUnit),
    [targetCount, targetUnit],
  );

  const canSave =
    !busy && !saving && name.trim() !== '' && cadence !== null && target !== null;

  const toggleDay = (day: Weekday): void => {
    setDays((current) =>
      current.includes(day) ? current.filter((each) => each !== day) : [...current, day],
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!canSave || cadence === null || target === null) {
      return;
    }
    setSaving(true);
    const trimmedMinimum = minimum.trim();
    try {
      await onSubmit({
        name: name.trim(),
        cadence,
        areaId,
        ...(trimmedMinimum === '' ? {} : { minimumViable: trimmedMinimum }),
        ...(target === undefined ? {} : { target }),
      });
    } finally {
      setSaving(false);
    }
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
          <Label htmlFor="habit-name">Name</Label>
          <Input
            id="habit-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            className="h-control-lg"
          />
        </div>

        <fieldset className="flex flex-col gap-space-2">
          <legend className="pb-space-2 text-type-subhead text-text-secondary">Cadence</legend>
          <SegmentedControl
            aria-label="Cadence"
            value={kind}
            onValueChange={(next) => setKind(next as CadenceKind)}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'interval', label: 'Interval' },
            ]}
          />

          {kind === 'weekly' ? (
            <div className="flex flex-wrap gap-space-2 pt-space-2">
              {WEEKDAYS.map((day) => {
                const selected = days.includes(day);
                return (
                  <Button
                    key={day}
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-pressed={selected}
                    onClick={() => toggleDay(day)}
                    className={
                      selected
                        ? 'border-accent-default bg-accent-subtle text-accent-text'
                        : undefined
                    }
                  >
                    {weekdayLabel(day)}
                  </Button>
                );
              })}
            </div>
          ) : null}

          {kind === 'interval' ? (
            <div className="flex items-center gap-space-3 pt-space-2">
              <span className="text-type-body text-text-secondary">Every</span>
              <Input
                type="number"
                min={1}
                aria-label="Interval count"
                value={every}
                onChange={(event) => setEvery(event.target.value)}
                className="h-control-lg w-space-10"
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

        <fieldset className="flex flex-col gap-space-2">
          <legend className="pb-space-2 text-type-subhead text-text-secondary">
            Target (optional)
          </legend>
          <div className="flex items-center gap-space-3">
            <Input
              type="number"
              min={1}
              max={99}
              inputMode="numeric"
              aria-label="Target count"
              placeholder="e.g. 8"
              value={targetCount}
              onChange={(event) => setTargetCount(event.target.value)}
              className="h-control-lg w-space-10"
            />
            <Input
              aria-label="Target unit"
              placeholder="cups"
              value={targetUnit}
              onChange={(event) => setTargetUnit(event.target.value)}
              className="h-control-lg flex-1"
            />
          </div>
          <span className="text-type-footnote text-text-secondary">
            How many times on each due day. Leave blank for a simple check.
          </span>
        </fieldset>

        <div className="flex flex-col gap-space-2">
          <Label htmlFor="habit-minimum">Minimum (optional)</Label>
          <Input
            id="habit-minimum"
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
            placeholder="e.g. 1 minute, 1 page, to the mailbox"
            className="h-control-lg"
          />
          <span className="text-type-footnote text-text-secondary">
            The version you can finish on a bad day.
          </span>
        </div>

        <div className="flex flex-col gap-space-2">
          <Label htmlFor="habit-area">Area</Label>
          <select
            id="habit-area"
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
        </div>

        <div className="flex gap-space-3">
          <Button type="submit" variant="primary" size="lg" disabled={!canSave} className="flex-1">
            {submitLabel}
          </Button>
          {onCancel === undefined ? null : (
            <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Screen>
  );
}
