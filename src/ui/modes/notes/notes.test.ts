import { describe, expect, it } from 'vitest';

import type { Note } from '@/domain/atoms/note';

import { editedStamp, noteRowText } from './notes';

function note(overrides: Partial<Note>): Note {
  return {
    id: 'note-1',
    body: '',
    attached_to: { type: 'day', id: '2026-09-28' },
    deleted: false,
    created_at: '2026-09-28T09:00:00.000Z',
    edited_at: '2026-09-28T09:00:00.000Z',
    ...overrides,
  };
}

describe('noteRowText', () => {
  it('uses the first body line as the title and previews the next two', () => {
    const row = noteRowText(note({ body: 'Buy the desk\nUnder $500\nAsk about delivery\nLater' }));
    expect(row.title).toBe('Buy the desk');
    expect(row.preview).toBe('Under $500 · Ask about delivery');
  });

  it('prefers an explicit title and previews from the top', () => {
    const row = noteRowText(note({ title: 'Desk', body: 'Under $500\nAsk about delivery' }));
    expect(row.title).toBe('Desk');
    expect(row.preview).toBe('Under $500 · Ask about delivery');
  });

  it('falls back rather than drawing a blank row', () => {
    expect(noteRowText(note({ body: '   ' })).title).toBe('Untitled note');
  });

  it('strips markdown markers from the title', () => {
    expect(noteRowText(note({ body: '## Plan\nrest' })).title).toBe('Plan');
  });
});

describe('editedStamp', () => {
  const now = Date.parse('2026-09-28T12:00:00.000Z');

  it('reads relative inside the Recent window', () => {
    expect(editedStamp('2026-09-28T11:59:40.000Z', now)).toBe('Edited just now');
    expect(editedStamp('2026-09-28T11:30:00.000Z', now)).toBe('Edited 30m ago');
    expect(editedStamp('2026-09-28T09:00:00.000Z', now)).toBe('Edited 3h ago');
    expect(editedStamp('2026-09-26T12:00:00.000Z', now)).toBe('Edited 2d ago');
  });

  it('switches to a date once the note is old', () => {
    expect(editedStamp('2026-08-01T12:00:00.000Z', now)).toBe('Edited 1 Aug');
  });
});
