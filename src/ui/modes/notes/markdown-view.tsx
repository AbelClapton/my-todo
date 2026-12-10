import type { ReactNode } from 'react';

import { parseInline, parseMarkdown, type Block, type InlineToken } from './markdown';
import { usePeople } from './use-notes';

/**
 * The note body, rendered from the Markdown subset.
 *
 * Auto-linking is decided by `parseInline` and by nothing here: this file draws
 * what the parser returns, so the rules in ADR 0039 are tested without a DOM.
 *
 * **A person mention is drawn as a link and is not one yet.** People has no
 * screen until Phase 4 (`09-roadmap/build-order.md`), so an `href` would be a
 * 404 in a wordmark's clothing; the mention carries the link's treatment and a
 * title, and Phase 4 gives it its door.
 */
export function MarkdownView({ body }: { readonly body: string }) {
  const people = usePeople();
  const blocks = parseMarkdown(body);

  return (
    <div className="flex max-w-prose flex-col gap-space-3 text-type-body text-text-primary">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} people={people} />
      ))}
    </div>
  );
}

function BlockView({
  block,
  people,
}: {
  readonly block: Block;
  readonly people: ReturnType<typeof usePeople>;
}) {
  switch (block.kind) {
    case 'heading': {
      const className =
        block.level === 1
          ? 'text-type-title-2'
          : block.level === 2
            ? 'text-type-title-3'
            : 'text-type-body-emphasis';
      return (
        <p className={`${className} text-text-primary`}>
          {inline(block.text, people, true)}
        </p>
      );
    }
    case 'paragraph':
      return <p className="text-type-body text-text-primary">{inline(block.text, people, true)}</p>;
    case 'quote':
      return (
        <blockquote className="border-l-2 border-border-strong pl-space-4 text-type-body text-text-secondary">
          {inline(block.text, people, true)}
        </blockquote>
      );
    case 'code':
      return (
        <pre className="overflow-x-auto rounded-sm bg-surface-2 p-space-4 text-type-mono text-text-primary">
          <code>{block.text}</code>
        </pre>
      );
    case 'list': {
      const items = block.items.map((item, index) => (
        <li key={index} className="flex items-start gap-space-2">
          {item.checked === undefined ? (
            <span aria-hidden className="shrink-0 text-text-muted">
              {block.ordered ? `${index + 1}.` : '•'}
            </span>
          ) : (
            <span
              aria-hidden
              className="mt-space-1 flex h-control-xs w-control-xs shrink-0 items-center justify-center rounded-sm border border-border-strong text-text-primary"
            >
              {item.checked ? '✓' : ''}
            </span>
          )}
          <span className="min-w-0">{inline(item.text, people, true)}</span>
          {item.checked === undefined ? null : (
            <span className="sr-only">{item.checked ? 'done' : 'not done'}</span>
          )}
        </li>
      ));
      return block.ordered ? (
        <ol className="flex flex-col gap-space-1">{items}</ol>
      ) : (
        <ul className="flex flex-col gap-space-1">{items}</ul>
      );
    }
  }
}

function inline(
  text: string,
  people: ReturnType<typeof usePeople>,
  atSentenceStart: boolean,
): readonly ReactNode[] {
  return parseInline(text, { people, atSentenceStart }).map((token, index) => (
    <TokenView key={index} token={token} />
  ));
}

function TokenView({ token }: { readonly token: InlineToken }) {
  switch (token.kind) {
    case 'text':
      return token.text;
    case 'strong':
      return <strong className="text-type-body-emphasis">{token.text}</strong>;
    case 'em':
      return <em>{token.text}</em>;
    case 'strike':
      return <s>{token.text}</s>;
    case 'code':
      return <code className="rounded-xs bg-surface-2 px-space-1 text-type-mono">{token.text}</code>;
    case 'link':
      return (
        <a
          href={token.href}
          target="_blank"
          rel="noreferrer"
          className="text-accent-text underline"
        >
          {token.text}
        </a>
      );
    case 'person':
      // See the header: Phase 4 gives this its door.
      return (
        <span className="text-accent-text underline decoration-dotted" title={token.text}>
          {token.text}
        </span>
      );
  }
}
