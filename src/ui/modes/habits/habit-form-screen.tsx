import { useNavigate } from '@tanstack/react-router';
import { ulid } from 'ulid';

import { useAreas } from '@/ui/data/use-areas';
import { useLog } from '@/ui/data/use-log';

import { HabitForm } from './habit-form';

/**
 * Manual habit creation (`05-modules/habits.md` §Habit creation, path 2).
 *
 * The form itself lives in `habit-form.tsx` because Edit habit renders the same
 * fields; this screen only decides what the first save writes. The two other
 * entrances — capture and a protocol's adoption — belong to Tier 1 and Phase 4.
 */
export function HabitFormScreen() {
  const { append, status } = useLog();
  const { areas } = useAreas();
  const navigate = useNavigate();

  return (
    <HabitForm
      heading="New habit"
      submitLabel="Add habit"
      areas={areas}
      busy={status !== 'ready'}
      onBack={() => {
        void navigate({ to: '/habits' });
      }}
      onSubmit={async (values) => {
        await append({
          type: 'habit.created',
          actor: { type: 'user' },
          payload: {
            habit_id: ulid(),
            name: values.name,
            cadence: values.cadence,
            area_id: values.areaId,
            ...(values.minimumViable === undefined
              ? {}
              : { minimum_viable: values.minimumViable }),
            ...(values.target === undefined ? {} : { target: values.target }),
          },
        });
        await navigate({ to: '/habits' });
      }}
    />
  );
}
