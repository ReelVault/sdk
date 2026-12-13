import type { Static } from "@sinclair/typebox";
import { t } from "./schema-t";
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

/** Persisted phase of a library scan, from queueing through discovery and enqueueing to a terminal state. */
export const ScanPhaseSchema = t.Union(
	[
		t.Literal("queued"),
		t.Literal("discovering"),
		t.Literal("enqueueing"),
		t.Literal("completed"),
		t.Literal("failed"),
		t.Literal("cancelled"),
		t.Literal("timed_out"),
	],
	{ $id: "ScanPhase" },
);

export type ScanPhase = typeof ScanPhaseSchema.static;

/**
 * One library whose scan is queued (`pending`) or running. `progressPercent` is null while the scan discovers
 * files; once it enqueues the work it is the share of that work already handed to the queues.
 * `phase` and the file counters are additive; older servers omit them.
 */
export const LibraryScanProgressSchema = t.Object(
	{
		libraryId: t.String(),
		status: t.Union([t.Literal("pending"), t.Literal("running")]),
		progressPercent: t.Nullable(t.Integer({ minimum: 0, maximum: 100 })),
		phase: t.Optional(ScanPhaseSchema),
		totalFiles: t.Optional(t.Integer({ minimum: 0 })),
		analyzedFiles: t.Optional(t.Integer({ minimum: 0 })),
		changedFiles: t.Optional(t.Integer({ minimum: 0 })),
		skippedFiles: t.Optional(t.Integer({ minimum: 0 })),
		failedFiles: t.Optional(t.Integer({ minimum: 0 })),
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
