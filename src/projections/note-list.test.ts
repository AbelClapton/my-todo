import { describe, expect, it } from 'vitest';

import type { LogEntry } from '@/domain/events';
import type { DateString } from '@/domain/ids';
import { INBOX_AREA_ID } from '@/domain/layers/area';
import { createTestLog, taskIdFor, type TestLog } from '@/test-support/log';

import {
  applyNoteListEntry,
  computeNoteList,
  computeNoteListState,
  RECENT_WINDOW_DAYS,
  type NoteListState,
} from './note-list';

const TODAY: DateString = '2026-09-28';
const HEALTH = taskIdFor(900);
const WORK = taskIdFor(901);
const PERSON = taskIdFor(902);

type Fixture = { readonly log: TestLog; readonly noteId: (n: number) => string };

/** One task in Health, one habit in Work, one person, and a few notes. */
async function seed(startAt = '2026-09-28T09:00:00.000Z'): Promise<Fixture> {
  const log = createTestLog({ startAt });
  const noteId = (n: number): string => taskIdFor(100 + n);

  const task = taskIdFor(1);
  await log.append({
    type: 'task.created',
    actor: { type: 'user' },
    payload: {
      task_id: task,
      title: 'Plan the walk',
      area_id: HEALTH,
      source: 'user',
    },
  });
  await log.append({
    type: 'task.linked_person',
    actor: { type: 'user' },
    payload: { task_id: task, person_id: PERSON },
  });
  await log.append({
    type: 'habit.created',
    actor: { type: 'user' },
    payload: { habit_id: taskIdFor(2), name: 'Read', cadence: { type: 'daily' }, area_id: WORK },
  });
  await log.append({
    type: 'person.created',
    actor: { type: 'user' },
    payload: { person_id: PERSON, name: 'Sarah', source: 'manual' },
  });

  return { log, noteId };
}

async function createOnTask(fixture: Fixture, n: number, body: string): Promise<string> {
  const id = fixture.noteId(n);
  await fixture.log.append({
    type: 'note.created',
    actor: { type: 'user' },
    payload: { note_id: id, body, attached_to: { type: 'task', id: taskIdFor(1) } },
  });
  return id;
}

describe('note_list', () => {
  it('excludes a capture on today from Daily, and includes it in Recent', async () => {
    const fixture = await seed();
    const capture = fixture.noteId(1);
    await fixture.log.append({
      type: 'note.created',
      actor: { type: 'user' },
      payload: {
        note_id: capture,
        body: 'The thing with the stuff',
        attached_to: { type: 'day', id: TODAY },
      },
    });

    const entries = fixture.log.entries();
    expect(computeNoteList(entries, { scope: 'daily', today: TODAY })).toEqual([]);
    expect(computeNoteList(entries, { scope: 'recent', today: TODAY }).map((row) => row.note.id)).toEqual([
      capture,
    ]);
  });

  it('shows the Daily Note under the Day that designates it', async () => {
    const fixture = await seed();
    const daily = fixture.noteId(1);
    await fixture.log.append({
      type: 'note.created',
      actor: { type: 'system' },
      payload: {
        note_id: daily,
        title: 'Mon, Sep 28',
        body: '',
        attached_to: { type: 'day', id: TODAY },
      },
    });
    await fixture.log.append({
      type: 'day.note_created',
      actor: { type: 'system' },
      payload: { note_id: daily, day: TODAY },
    });

    const rows = computeNoteList(fixture.log.entries(), { scope: 'daily', today: TODAY });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.note.id).toBe(daily);
    expect(rows[0]?.day).toBe(TODAY);
  });

  it('keeps one Daily row per Day when two designations exist', async () => {
    const fixture = await seed();
    const first = fixture.noteId(1);
    const second = fixture.noteId(2);
    for (const id of [first, second]) {
      await fixture.log.append({
        type: 'note.created',
        actor: { type: 'system' },
        payload: { note_id: id, body: '', attached_to: { type: 'day', id: TODAY } },
      });
      await fixture.log.append({
        type: 'day.note_created',
        actor: { type: 'system' },
        payload: { note_id: id, day: TODAY },
      });
    }

    const rows = computeNoteList(fixture.log.entries(), { scope: 'daily', today: TODAY });
    expect(rows.map((row) => row.note.id)).toEqual([second]);
  });

  it('drops a note edited outside the recent window', async () => {
    const fixture = await seed('2026-08-01T09:00:00.000Z');
    const old = await createOnTask(fixture, 1, 'Written last month');

    const entries = fixture.log.entries();
    expect(computeNoteList(entries, { scope: 'recent', today: TODAY })).toEqual([]);
    expect(computeNoteList(entries, { scope: 'all', today: TODAY }).map((row) => row.note.id)).toEqual([
      old,
    ]);
    expect(RECENT_WINDOW_DAYS).toBe(14);
  });

  it('inherits the attachment’s Area and Person for the filters', async () => {
    const fixture = await seed();
    const onTask = await createOnTask(fixture, 1, 'Bring the leash');
    const onHabit = fixture.noteId(2);
    await fixture.log.append({
      type: 'note.created',
      actor: { type: 'user' },
      payload: {
        note_id: onHabit,
        body: 'Chapter three is slow',
        attached_to: { type: 'habit', id: taskIdFor(2) },
      },
    });
    const onPerson = fixture.noteId(3);
    await fixture.log.append({
      type: 'note.created',
      actor: { type: 'user' },
      payload: {
        note_id: onPerson,
        body: 'Prefers tea',
        attached_to: { type: 'person', id: PERSON },
      },
    });

    const entries = fixture.log.entries();
    const ids = (params: { area_id?: string; person_id?: string; attachment?: 'task' | 'habit' }) =>
      computeNoteList(entries, { scope: 'all', today: TODAY, ...params }).map((row) => row.note.id);

    expect(ids({ area_id: HEALTH })).toEqual([onTask]);
    expect(ids({ area_id: WORK })).toEqual([onHabit]);
    expect(ids({ person_id: PERSON })).toEqual([onPerson, onTask]);
    expect(ids({ attachment: 'habit' })).toEqual([onHabit]);
  });

  it('agrees with a fresh fold when applied incrementally', async () => {
    const fixture = await seed();
    await createOnTask(fixture, 1, 'One');
    const entries = fixture.log.entries();

    const incremental = entries.reduce<NoteListState>(
      (state, entry: LogEntry) => applyNoteListEntry(state, entry),
      computeNoteListState([]),
    );
    expect(incremental).toEqual(computeNoteListState(entries));
  });

  it('leaves a note with no Area out of an Area filter but in the unfiltered list', async () => {
    const fixture = await seed();
    const capture = fixture.noteId(1);
    await fixture.log.append({
      type: 'note.created',
      actor: { type: 'user' },
      payload: { note_id: capture, body: 'loose', attached_to: { type: 'day', id: TODAY } },
    });

    const entries = fixture.log.entries();
    expect(computeNoteList(entries, { scope: 'all', today: TODAY })).toHaveLength(1);
    expect(computeNoteList(entries, { scope: 'all', today: TODAY, area_id: INBOX_AREA_ID })).toEqual(
      [],
    );
  });
});
