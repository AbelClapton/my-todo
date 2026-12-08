/**
 * The Markdown subset (`05-modules/notes.md` §Markdown).
 *
 * Supported: headings, emphasis, lists, links, quotes, code and checkboxes.
 * **Not** supported: tables, images and embeds, which the doc rules out, so the
 * parser has no branch for them.
 *
 * Parsing is pure and separate from rendering so the rules the doc states — the
 * subset, and the three conditions on auto-linking (ADR 0039) — are tested
 * without a DOM.
 */

export type InlineToken =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'strong'; readonly text: string }
  | { readonly kind: 'em'; readonly text: string }
  | { readonly kind: 'strike'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'link'; readonly text: string; readonly href: string }
  | { readonly kind: 'person'; readonly text: string; readonly personId: string };

export type ListItem = {
  readonly text: string;
  /** Present only for a checkbox item: `- [ ]` is `false`, `- [x]` is `true`. */
  readonly checked?: boolean;
};

export type Block =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly ListItem[] }
  | { readonly kind: 'quote'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string };

/** A linkable person: the name exactly as People stores it (ADR 0039 condition 1). */
export type PersonName = { readonly id: string; readonly name: string };

const FENCE = /^```/;
const HEADING = /^(#{1,3})\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const CHECKBOX = /^[-*+]\s+\[( |x|X)\]\s+(.*)$/;
const BULLET = /^[-*+]\s+(.*)$/;
const ORDERED = /^\d+[.)]\s+(.*)$/;

export function parseMarkdown(body: string): readonly Block[] {
  const lines = body.split(/\r?\n/);
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: ListItem[] } | null = null;
  let quote: string[] = [];
  let code: string[] | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
      paragraph = [];
    }
  };
  const flushList = (): void => {
    if (list !== null) {
      blocks.push({ kind: 'list', ordered: list.ordered, items: list.items });
      list = null;
    }
  };
  const flushQuote = (): void => {
    if (quote.length > 0) {
      blocks.push({ kind: 'quote', text: quote.join(' ') });
      quote = [];
    }
  };
  const flushAll = (): void => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (const line of lines) {
    if (code !== null) {
      if (FENCE.test(line)) {
        blocks.push({ kind: 'code', text: code.join('\n') });
        code = null;
      } else {
        code.push(line);
      }
      continue;
    }
    if (FENCE.test(line)) {
      flushAll();
      code = [];
      continue;
    }
    if (line.trim() === '') {
      flushAll();
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading !== null) {
      flushAll();
      const hashes = heading[1] ?? '#';
      blocks.push({
        kind: 'heading',
        level: hashes.length as 1 | 2 | 3,
        text: heading[2] ?? '',
      });
      continue;
    }

    const quoted = QUOTE.exec(line);
    if (quoted !== null) {
      flushParagraph();
      flushList();
      quote.push(quoted[1] ?? '');
      continue;
    }

    const checkbox = CHECKBOX.exec(line);
    if (checkbox !== null) {
      flushParagraph();
      flushQuote();
      if (list === null || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push({
        text: checkbox[2] ?? '',
        checked: (checkbox[1] ?? ' ').toLowerCase() === 'x',
      });
      continue;
    }

    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    if (bullet !== null || ordered !== null) {
      flushParagraph();
      flushQuote();
      const isOrdered = ordered !== null;
      if (list === null || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      list.items.push({ text: (bullet?.[1] ?? ordered?.[1]) ?? '' });
      continue;
    }

    flushList();
    flushQuote();
    paragraph.push(line.trim());
  }

  if (code !== null) {
    // An unclosed fence is a code block to the end of the note rather than an
    // error: a note is written by hand and half-typed text must still render.
    blocks.push({ kind: 'code', text: code.join('\n') });
  }
  flushAll();
  return blocks;
}

/** Inline markers, in the order they are tried. */
const INLINE =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|~~[^~]+~~|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

export type InlineOptions = {
  readonly people?: readonly PersonName[];
  /** True when this text begins a sentence, which is where names do not link. */
  readonly atSentenceStart: boolean;
};

export function parseInline(text: string, options: InlineOptions): readonly InlineToken[] {
  const tokens: InlineToken[] = [];
  const linkable = uniquePeople(options.people ?? []);
  let last = 0;

  const pushText = (run: string, runStart: number): void => {
    tokens.push(...textTokens(run, runStart, text, linkable, options.atSentenceStart));
  };

  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) {
      pushText(text.slice(last, index), last);
    }
    tokens.push(markerToken(match[0]));
    last = index + match[0].length;
  }
  if (last < text.length) {
    pushText(text.slice(last), last);
  }
  return tokens;
}

function markerToken(raw: string): InlineToken {
  const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(raw);
  if (link !== null) {
    return { kind: 'link', text: link[1] ?? '', href: link[2] ?? '' };
  }
  if (raw.startsWith('**') || raw.startsWith('__')) {
    return { kind: 'strong', text: raw.slice(2, -2) };
  }
  if (raw.startsWith('~~')) {
    return { kind: 'strike', text: raw.slice(2, -2) };
  }
  if (raw.startsWith('`')) {
    return { kind: 'code', text: raw.slice(1, -1) };
  }
  return { kind: 'em', text: raw.slice(1, -1) };
}

/**
 * Title Case, exactly as People stores it, and only for a name that is unique
 * (ADR 0039 conditions 1 and 2). A shared name is not linked, because a
 * visual-only mention has nowhere to record which Sarah was chosen.
 */
function uniquePeople(people: readonly PersonName[]): readonly PersonName[] {
  const counts = new Map<string, number>();
  for (const person of people) {
    counts.set(person.name, (counts.get(person.name) ?? 0) + 1);
  }
  return people.filter((person) => counts.get(person.name) === 1);
}

function textTokens(
  run: string,
  runStart: number,
  whole: string,
  people: readonly PersonName[],
  atSentenceStart: boolean,
): readonly InlineToken[] {
  if (people.length === 0) {
    return [{ kind: 'text', text: run }];
  }

  const names = [...people].sort((a, b) => b.name.length - a.name.length);
  const tokens: InlineToken[] = [];
  let cursor = 0;

  while (cursor < run.length) {
    const found = names
      .map((person) => ({ person, at: run.indexOf(person.name, cursor) }))
      .filter((candidate) => candidate.at !== -1)
      .sort((a, b) => a.at - b.at)[0];

    if (found === undefined) {
      tokens.push({ kind: 'text', text: run.slice(cursor) });
      break;
    }

    const before = run.slice(cursor, found.at);
    if (before !== '') {
      tokens.push({ kind: 'text', text: before });
    }

    // Condition 3: a name that opens a sentence does not link, because English
    // sentence-initial position is dominated by imperatives ("Mark the
    // checkbox") and the app does not parse grammar to tell them apart.
    if (isSentenceStart(whole, runStart + found.at, atSentenceStart)) {
      tokens.push({ kind: 'text', text: found.person.name });
    } else {
      tokens.push({ kind: 'person', text: found.person.name, personId: found.person.id });
    }
    cursor = found.at + found.person.name.length;
  }

  return tokens;
}

function isSentenceStart(whole: string, index: number, atSentenceStart: boolean): boolean {
  if (index === 0) {
    return atSentenceStart;
  }
  return /(^|[.!?]\s+|\n)\s*$/.test(whole.slice(0, index));
}

/** The plain text of a body: markers removed, one line per block. */
export function plainText(body: string): string {
  return parseMarkdown(body)
    .map((block) => {
      switch (block.kind) {
        case 'heading':
        case 'paragraph':
        case 'quote':
        case 'code':
          return block.text;
        case 'list':
          return block.items.map((item) => item.text).join('\n');
      }
    })
    .join('\n')
    .replace(/\*\*|__|~~|`/g, '')
    .replace(/^#{1,3}\s+/gm, '');
}
