import { describe, expect, it } from 'vitest';

import { unparsedNote } from '@/domain/capture';
import { BUILT_IN_AREA_IDS } from '@/domain/layers/area';
import { createTestLog, taskIdFor, type TestLog } from '@/test-support/log';

import { applyInboxEntry, computeInbox, emptyInbox, selectInbox, type InboxState } from './inbox';

const DAY = '2026-09-28';

async function createdTask(log: TestLog, n: number, title: string): Promise<string> {
  const taskId = taskIdFor(n);
  await log.append({
    type: 'task.created',
    actor: { type: 'user' },
    payload: { task_id: taskId, title, area_id: BUILT_IN_AREA_IDS.inbox, source: 'user' },
  });
  return taskId;
}

async function createdNote(log: TestLog, n: number): Promise<string> {
  const noteId = taskIdFor(500 + n);
  await log.append({
    type: 'note.created',
    actor: { type: 'user' },
    payload: unparsedNote(`Note ${n}`, noteId, DAY),
  });
  return noteId;
}

describe('inbox', () => {
  it('holds a captured task until something classifies it', async () => {
    const log = createTestLog();
    await createdTask(log, 1, 'Capture 1');
    expect(computeInbox(log.entries()).tasks.map((task) => task.title)).toEqual(['Capture 1']);
  });

  it('holds an unparsed note and not a written one', async () => {
    const log = createTestLog();
    await createdNote(log, 1);
    await log.append({
      type: 'note.created',
      actor: { type: 'user' },
      payload: {
        note_id: taskIdFor(600),
        body: 'Felt sharp this morning.',
        title: 'Morning',
        attached_to: { type: 'day', id: DAY },
      },
    });

    expect(computeInbox(log.entries()).notes.map((note) => note.title)).toEqual([
      '[unparsed] Note 1',
    ]);
  });

  it('lists each kind oldest first', async () => {
    const log = createTestLog();
    await createdTask(log, 1, 'First');
    await createdTask(log, 2, 'Second');
    await createdNote(log, 1);
    await createdNote(log, 2);

    const inbox = computeInbox(log.entries());
    expect(inbox.tasks.map((task) => task.title)).toEqual(['First', 'Second']);
    expect(inbox.notes.map((note) => note.created_at)).toEqual([
      '2026-09-28T09:00:02.000Z',
      '2026-09-28T09:00:03.000Z',
    ]);
  });

  it('drops a task once it is scheduled', async () => {
    const log = createTestLog();
    const taskId = await createdTask(log, 1, 'Call the dentist');
    await log.append({
      type: 'task.scheduled_to_day',
      actor: { type: 'user' },
      payload: { task_id: taskId, day: DAY },
    });
    expect(computeInbox(log.entries()).tasks).toEqual([]);
  });

  it('drops a task once it is dated, completed, archived, or someday', async () => {
    const log = createTestLog();
    await createdTask(log, 1, 'A');
    await createdTask(log, 2, 'B');
    await createdTask(log, 3, 'C');
    await createdTask(log, 4, 'D');

    await log.append({
      type: 'task.rescheduled',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(1), due: '2026-10-01' },
    });
    await log.append({
      type: 'task.completed',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(2), completed_at: '2026-09-28T10:00:00.000Z' },
    });
    await log.append({
      type: 'task.archived',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(3) },
    });
    await log.append({
      type: 'task.marked_someday',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(4) },
    });

    expect(computeInbox(log.entries()).tasks).toEqual([]);
  });

  it('drops a task once it is attached to an Area, a Person, or a parent', async () => {
    const log = createTestLog();
    await createdTask(log, 1, 'A');
    await createdTask(log, 2, 'B');
    await createdTask(log, 3, 'C');

    await log.append({
      type: 'task.reassigned_area',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(1), area_id: BUILT_IN_AREA_IDS.health },
    });
    await log.append({
      type: 'task.linked_person',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(2), person_id: taskIdFor(90) },
    });
    await log.append({
      type: 'task.set_parent',
      actor: { type: 'user' },
      payload: { task_id: taskIdFor(3), parent_task_id: taskIdFor(91) },
    });

    expect(computeInbox(log.entries()).tasks).toEqual([]);
  });

  it('drops a note once it is deleted', async () => {
    const log = createTestLog();
    const noteId = await createdNote(log, 1);
    await log.append({
      type: 'note.deleted',
      actor: { type: 'user' },
      payload: { note_id: noteId },
    });
    expect(computeInbox(log.entries()).notes).toEqual([]);
  });

  it('apply agrees with a fresh fold', async () => {
    const log = createTestLog();
    await createdTask(log, 1, 'A');
    const noteId = await createdNote(log, 1);
    await log.append({
      type: 'note.deleted',
      actor: { type: 'user' },
      payload: { note_id: noteId },
    });

    const incremental = log.entries().reduce<InboxState>(applyInboxEntry, emptyInbox());
    expect(selectInbox(incremental)).toEqual(computeInbox(log.entries()));
  });
});
