import { useNavigate } from '@tanstack/react-router';

import { cadencesEqual } from '@/domain/cadence';

import { useAreas } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { MissingHabit } from './habit-detail-screen';
import { HabitForm, type HabitFormValues } from './habit-form';
import { targetsEqual } from './habits';
import { useHabitDetail } from './use-habits';

/**
 * Edit habit (`05-modules/habits.md` §Habit detail).
 *
 * **A save appends only what changed.** Each field has its own event — `renamed`,
 * `cadence_changed`, `target_changed`, `minimum_changed`, `reassigned_area` —
 * so an untouched form writes nothing and a one-word rename does not restate the
 * cadence. That is the same rule the Task writes follow: the log records the
 * facts that happened, not a snapshot of the form.
 *
 * A cleared minimum or target is sent as the payload's absent field, which the
 * fold reads as absent rather than as an empty string.
 */
export function HabitEditScreen({ habitId }: { readonly habitId: string }) {
  const { append, status } = useLog();
  const { areas } = useAreas();
  const navigate = useNavigate();
  const detail = useHabitDetail(habitId);

  if (detail.plan === undefined) {
    return status === 'ready' ? <MissingHabit /> : <main className="min-h-dvh" />;
  }

  const { habit } = detail.plan;
  const back = (): void => {
    void navigate({ to: '/habits/$habitId', params: { habitId } });
  };

  const submit = async (values: HabitFormValues): Promise<void> => {
    if (values.name !== habit.name) {
      await append({
        type: 'habit.renamed',
        actor: { type: 'user' },
        payload: { habit_id: habit.id, name: values.name },
      });
    }

    if (!cadencesEqual(values.cadence, habit.cadence)) {
      await append({
        type: 'habit.cadence_changed',
        actor: { type: 'user' },
        payload: { habit_id: habit.id, cadence: values.cadence },
      });
    }

    if (!targetsEqual(values.target, habit.target)) {
      await append({
        type: 'habit.target_changed',
        actor: { type: 'user' },
        payload: {
          habit_id: habit.id,
          ...(values.target === undefined ? {} : { target: values.target }),
        },
      });
    }

    // The form trims the minimum and sends the empty string as absent, so a
    // cleared field is comparable to the atom's absent one.
    if ((values.minimumViable ?? '') !== (habit.minimum_viable ?? '')) {
      await append({
        type: 'habit.minimum_changed',
        actor: { type: 'user' },
        payload: {
          habit_id: habit.id,
          ...(values.minimumViable === undefined
            ? {}
            : { minimum_viable: values.minimumViable }),
        },
      });
    }

    if (values.areaId !== habit.area_id) {
      await append({
        type: 'habit.reassigned_area',
        actor: { type: 'user' },
        payload: { habit_id: habit.id, area_id: values.areaId },
      });
    }

    await navigate({ to: '/habits/$habitId', params: { habitId } });
  };

  return (
    <HabitForm
      heading="Edit habit"
      submitLabel="Save"
      areas={areas}
      initial={{
        name: habit.name,
        cadence: habit.cadence,
        areaId: habit.area_id,
        ...(habit.target === undefined ? {} : { target: habit.target }),
        ...(habit.minimum_viable === undefined
          ? {}
          : { minimumViable: habit.minimum_viable }),
      }}
      busy={status !== 'ready'}
      onCancel={back}
      onBack={back}
      onSubmit={submit}
    />
  );
}
