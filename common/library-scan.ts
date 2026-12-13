import type { Static } from "@sinclair/typebox";
import { t } from "elysia/type-system";
export const LibraryScanAllResponseQueuedItemSchema = t.Object(
	{ libraryId: t.String(), operationId: t.String() },
	{ $id: "LibraryScanAllResponseQueuedItem" },
);

export type LibraryScanAllResponseQueuedItem = typeof LibraryScanAllResponseQueuedItemSchema.static;

/** `POST /libraries/bulk-scan` — one scan queued per library, in library order; the scan worker runs them one at a time. */
export const LibraryScanAllResponseSchema = t.Object(
	{
		queued: t.Array(LibraryScanAllResponseQueuedItemSchema),
	},
	{ $id: "LibraryScanAllResponse" },
);

export type LibraryScanAllResponse = Static<typeof LibraryScanAllResponseSchema>;

/** `DELETE /libraries/:libraryId/scan` — how many of the library's scans were cancelled. */
export const LibraryScanCancelResponseSchema = t.Object(
	{
		cancelled: t.Integer({ minimum: 0 }),
	},
	{ $id: "LibraryScanCancelResponse" },
);

export type LibraryScanCancelResponse = Static<typeof LibraryScanCancelResponseSchema>;

/**
 * One library whose scan is queued (`pending`) or running. `progressPercent` is null while the scan discovers
 * files; once it enqueues the work it is the share of that work already handed to the queues.
 */
export const LibraryScanProgressSchema = t.Object(
	{
		libraryId: t.String(),
		status: t.Union([t.Literal("pending"), t.Literal("running")]),
		progressPercent: t.Nullable(t.Integer({ minimum: 0, maximum: 100 })),
	},
	{ $id: "LibraryScanProgress" },
);

export type LibraryScanProgress = Static<typeof LibraryScanProgressSchema>;

/** `GET /libraries/scan-progress` — the libraries with a queued or running scan; empty when none is active. */
export const LibraryScanProgressResponseSchema = t.Object(
	{
		data: t.Array(LibraryScanProgressSchema),
	},
	{ $id: "LibraryScanProgressResponse" },
);

export type LibraryScanProgressResponse = Static<typeof LibraryScanProgressResponseSchema>;
