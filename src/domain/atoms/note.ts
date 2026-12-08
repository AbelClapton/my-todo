import type { AttachmentTarget } from '../events/note';
import type { Instant } from '../ids';

/**
 * The Note atom (`02-architecture/object-model.md`): anything with a body.
 *
 * `attached_to` is edge 11 and it is exactly one target — a Note cannot attach
 * to two and cannot be unattached, only reattached. There is no removal state
 * (ADR 0016), so `deleted` is the only lifecycle flag.
 *
 * `created_at` and `edited_at` are the entry timestamps, not payload fields:
 * the log already records when each write happened, and the Recent scope and
 * the row's stamp are questions about that (`05-modules/notes.md`).
 */
export type Note = {
  readonly id: string;
  readonly title?: string;
  /** Markdown. */
  readonly body: string;
  readonly attached_to: AttachmentTarget;
  readonly deleted: boolean;
  readonly created_at: Instant;
  readonly edited_at: Instant;
};
