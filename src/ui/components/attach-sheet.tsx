import { Sheet } from './sheet';
import { FOCUS_RING } from './focus-ring';

import { useAreas } from '@/ui/data/use-areas';
import { usePeople } from '@/ui/modes/notes/use-notes';

/**
 * "Attach" — the one picker a capture and a task share
 * (`06-flows/capture.md` §The sort ritual).
 *
 * The doc's list is *"Person, Area, Goal, or an existing task"*. Areas and
 * People exist; Goals are M4 and a parent task has no picker anywhere, so this
 * offers the two that lead somewhere rather than four of which two dead-end.
 *
 * The current Area is not offered: choosing it would be a write that changes
 * nothing, and for a capture that is the Inbox the task already sits in.
 */
export type AttachSheetProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** The Area the thing is in now, which the sheet leaves out. */
  readonly currentAreaId?: string;
  readonly onPickArea: (areaId: string) => void;
  readonly onPickPerson: (personId: string) => void;
};

export function AttachSheet({
  open,
  onOpenChange,
  currentAreaId,
  onPickArea,
  onPickPerson,
}: AttachSheetProps) {
  const { areas } = useAreas();
  const people = usePeople();
  const offered = areas.filter((area) => area.id !== currentAreaId);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Attach to"
      description="Give it a home, or someone to talk to about it."
    >
      <div className="flex flex-col gap-space-4 px-space-5 pb-space-6">
        <section aria-label="Area" className="flex flex-col gap-space-2">
          <h3 className="text-type-footnote text-text-secondary">Area</h3>
          <div className="flex flex-wrap gap-space-1">
            {offered.map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => onPickArea(area.id)}
                className={`min-h-control-sm rounded-md border border-border-default px-space-3 text-type-footnote text-text-primary ${FOCUS_RING}`}
              >
                {area.name}
              </button>
            ))}
          </div>
        </section>

        {people.length === 0 ? null : (
          <section aria-label="Person" className="flex flex-col gap-space-2">
            <h3 className="text-type-footnote text-text-secondary">Person</h3>
            <div className="flex flex-wrap gap-space-1">
              {people.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onPickPerson(person.id)}
                  className={`min-h-control-sm rounded-md border border-border-default px-space-3 text-type-footnote text-text-primary ${FOCUS_RING}`}
                >
                  {person.name}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </Sheet>
  );
}
