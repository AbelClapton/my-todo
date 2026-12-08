import { describe, expect, it } from 'vitest';

import { unparsedNote, UNPARSED_PREFIX } from './capture';

const NOTE_ID = '01J0N0TE0' + '0'.repeat(17);
const DAY = '2026-09-28';

describe('unparsedNote', () => {
  it('attaches to the Day it is captured on', () => {
    const payload = unparsedNote('The thing with the stuff', NOTE_ID, DAY);
    expect(payload.attached_to).toEqual({ type: 'day', id: DAY });
  });

  it('titles the note with the prefix the inbox reads', () => {
    const payload = unparsedNote('  The thing with the stuff  ', NOTE_ID, DAY);
    expect(payload.title).toBe(`${UNPARSED_PREFIX} The thing with the stuff`);
  });

  it('keeps the whole text as the body, and titles on the first line', () => {
    const payload = unparsedNote('Buy milk\nand the standing desk', NOTE_ID, DAY);
    expect(payload.title).toBe(`${UNPARSED_PREFIX} Buy milk`);
    expect(payload.body).toBe('Buy milk\nand the standing desk');
  });

  it('truncates the title to the schema ceiling rather than failing the write', () => {
    const long = 'a'.repeat(600);
    const payload = unparsedNote(long, NOTE_ID, DAY);
    expect(payload.title).toHaveLength(500);
    expect(payload.body).toBe(long);
  });
});
