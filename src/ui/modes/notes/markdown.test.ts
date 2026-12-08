import { describe, expect, it } from 'vitest';

import { parseInline, parseMarkdown, plainText, type PersonName } from './markdown';

const MARK: PersonName = { id: 'person-mark', name: 'Mark' };

function peopleOf(...names: PersonName[]): readonly PersonName[] {
  return names;
}

describe('parseMarkdown', () => {
  it('reads the supported subset and stops at the unsupported one', () => {
    const blocks = parseMarkdown(
      [
        '# Title',
        '',
        'Some **bold** text.',
        '',
        '- one',
        '- [ ] two',
        '- [x] three',
        '',
        '> a quote',
        '',
        '```',
        'code',
        '```',
        '',
        '| a | b |',
      ].join('\n'),
    );

    expect(blocks.map((block) => block.kind)).toEqual([
      'heading',
      'paragraph',
      'list',
      'quote',
      'code',
      'paragraph',
    ]);
    expect(blocks[2]).toEqual({
      kind: 'list',
      ordered: false,
      items: [
        { text: 'one' },
        { text: 'two', checked: false },
        { text: 'three', checked: true },
      ],
    });
    // A table line has no branch, so it degrades to a paragraph rather than a
    // rendered table — which is what "not supported" has to mean in practice.
    expect(blocks[5]).toEqual({ kind: 'paragraph', text: '| a | b |' });
  });

  it('keeps an unclosed fence as code to the end', () => {
    expect(parseMarkdown('```\nhalf typed')).toEqual([{ kind: 'code', text: 'half typed' }]);
  });
});

describe('parseInline', () => {
  it('links a mid-sentence name and leaves a sentence-initial one plain', () => {
    const mid = parseInline('Ask Mark about the deck', { people: peopleOf(MARK), atSentenceStart: true });
    expect(mid.filter((token) => token.kind === 'person')).toEqual([
      { kind: 'person', text: 'Mark', personId: 'person-mark' },
    ]);

    const start = parseInline('Mark the checkbox as done', {
      people: peopleOf(MARK),
      atSentenceStart: true,
    });
    expect(start.every((token) => token.kind !== 'person')).toBe(true);
  });

  it('does not link a name two People share', () => {
    const tokens = parseInline('Ask Sarah about the deck', {
      people: peopleOf({ id: 'a', name: 'Sarah' }, { id: 'b', name: 'Sarah' }),
      atSentenceStart: true,
    });
    expect(tokens.some((token) => token.kind === 'person')).toBe(false);
  });

  it('resumes linking after a full stop', () => {
    const tokens = parseInline('Done. Ask Mark about it', {
      people: peopleOf(MARK),
      atSentenceStart: true,
    });
    expect(tokens.filter((token) => token.kind === 'person')).toHaveLength(1);
  });

  it('still parses emphasis alongside auto-linking', () => {
    const tokens = parseInline('**Ask Mark** and `code`', {
      people: peopleOf(MARK),
      atSentenceStart: true,
    });
    expect(tokens[0]).toEqual({ kind: 'strong', text: 'Ask Mark' });
    expect(tokens[tokens.length - 1]).toEqual({ kind: 'code', text: 'code' });
  });
});

describe('plainText', () => {
  it('drops markers so a row preview reads as prose', () => {
    expect(plainText('## Head\n\n**Bold** line')).toBe('Head\nBold line');
  });
});
