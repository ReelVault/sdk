import type {
	DerivativesSummary,
	TrickplayDeleteResult,
	TrickplayOrphanDeleteRequest,
	TrickplayOrphanDeleteResult,
	TrickplayRegenerateRequest,
	TrickplayRegenerationQueued,
	TrickplayRegenerationReport,
	TrickplayStats,
	TrickplayStorageMigrationRequest,
	TrickplayStorageMigrationResult,
} from "@sdk/common/admin";
import type {
	OrphanSidecar,
	OrphanSidecarsQuery,
	SidecarRebuildBody,
	SidecarRebuildPreview,
	SidecarRebuildResult,
} from "@sdk/common/admin-client-contracts";
import type {
	CurationBlockBody,
	CurationBlockResult,
	CurationCandidatesQuery,
	CurationCandidatesResponse,
	CurationDecodeCheckBody,
	CurationFinding,
	CurationFindingsQuery,
	CurationIgnoreBody,
	CurationImportBody,
	CurationImportResult,
	CurationMatchBody,
	CurationMatchResult,
} from "@sdk/common/admin-curation";
import type {
	MetadataMergePreview,
	MetadataMergeResult,
	MetadataSplitBody,
	MetadataSplitPreview,
	MetadataSplitResult,
} from "@sdk/common/admin-merge-split";
import type { BulkResult } from "@sdk/common/contract/bulk";
import type { Page } from "@sdk/common/contract/page";
import type {
	DeletedOrphanSidecarsResponse,
	EnqueuedCountResponse,
	GenerateTrickplayResponse,
	MovedOrphanSidecarsResponse,
	PluginArtifactStats,
} from "@sdk/common/operation-results";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminSidecarsClient extends BaseResource {
	// ─── Trickplay ────────────────────────────────────────────────────────────
	/** Removes the core trickplay previews of one media file. */
	deleteTrickplay(mediaFileId: string, requestOptions?: RequestOptions): Promise<TrickplayDeleteResult> {
		return this._delete(`/media-files/${this.segment(mediaFileId)}/trickplay`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes the core trickplay previews of up to 500 media files at once. */
	bulkDeleteTrickplay(
		mediaFileIds: string[],
		options: { dryRun?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<TrickplayDeleteResult> {
		return this._post("/admin/trickplay/bulk-delete", {
			body: { ids: mediaFileIds, dryRun: options.dryRun },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(requestOptions?: RequestOptions): Promise<PluginArtifactStats> {
		return this._get("/admin/trickplay/artifacts", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getTrickplayStats(requestOptions?: RequestOptions): Promise<TrickplayStats> {
		return this._get("/admin/trickplay", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(requestOptions?: RequestOptions): Promise<DerivativesSummary> {
		return this._get("/admin/derivatives", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkMigrateTrickplayStorage(
		body: TrickplayStorageMigrationRequest,
		requestOptions?: RequestOptions,
	): Promise<TrickplayStorageMigrationResult> {
		return this._post("/admin/derivatives/trickplay/bulk-migrate", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkDeleteOrphanTrickplayStorage(
		body: TrickplayOrphanDeleteRequest,
		requestOptions?: RequestOptions,
	): Promise<TrickplayOrphanDeleteResult> {
		return this._post("/admin/derivatives/trickplay/orphans/bulk-delete", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkRegenerateTrickplay(body: TrickplayRegenerateRequest, requestOptions?: RequestOptions): Promise<TrickplayRegenerationQueued> {
		return this._post("/admin/trickplay/bulk-regenerate", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getTrickplayRegenerationReport(operationId: string, requestOptions?: RequestOptions): Promise<TrickplayRegenerationReport> {
		return this._get(`/admin/operations/${this.segment(operationId)}/report`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkGenerateTrickplay(requestOptions?: RequestOptions): Promise<EnqueuedCountResponse> {
		return this._post("/admin/trickplay/bulk-generate", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The server queues the sweep and answers with the queued operation (202). */
	deleteOrphanMetadata(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._delete("/admin/metadata/orphans", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshMetadata(metadataId: string, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/refresh-metadata", {
			body: { metadataId },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkRefreshMetadata(metadataIds: string[], requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/refresh-metadata", {
			body: { metadataIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues a refresh of every title (empty body on the same route). */
	refreshAllMetadata(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/refresh-metadata", {
			body: {},
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	listOrphanSidecars(query?: OrphanSidecarsQuery, requestOptions?: RequestOptions): Promise<Page<OrphanSidecar>> {
		return this._get("/admin/sidecars/orphans", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkDeleteOrphanSidecars(
		body: {
			libraryId: string;
			paths: string[];
			confirm?: boolean | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<DeletedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-delete", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkMoveOrphanSidecars(
		body: { libraryId: string; paths: string[]; targetFolder: string },
		requestOptions?: RequestOptions,
	): Promise<MovedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-move", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/admin/sidecars/orphans/export", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	rebuildSidecars(body: Omit<SidecarRebuildBody, "dryRun">, requestOptions?: RequestOptions): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", {
			body: { ...body, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewSidecarRebuild(body: SidecarRebuildBody, requestOptions?: RequestOptions): Promise<SidecarRebuildPreview> {
		return this._post("/admin/sidecars/rebuild", {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	saveSidecars(
		body: { metadataId: string; noOverwrite?: boolean | undefined },
		requestOptions?: RequestOptions,
	): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", {
			body: { metadataIds: [body.metadataId], noOverwrite: body.noOverwrite },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string, requestOptions?: RequestOptions): Promise<GenerateTrickplayResponse> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/trickplay`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listCurationFindings(query?: CurationFindingsQuery, requestOptions?: RequestOptions): Promise<Page<CurationFinding>> {
		return this._get("/admin/curation/findings", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkMatchCurationFindings(body: CurationMatchBody, requestOptions?: RequestOptions): Promise<CurationMatchResult> {
		return this._post("/admin/curation/findings/bulk-match", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkBlockCurationPaths(body: CurationBlockBody, requestOptions?: RequestOptions): Promise<CurationBlockResult> {
		return this._post("/admin/curation/findings/bulk-block", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	importCurationFinding(body: CurationImportBody, requestOptions?: RequestOptions): Promise<CurationImportResult> {
		return this._post("/admin/curation/import", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	bulkIgnoreCurationFindings(body: CurationIgnoreBody, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/admin/curation/findings/bulk-ignore", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	listCurationCandidates(query: CurationCandidatesQuery, requestOptions?: RequestOptions): Promise<CurationCandidatesResponse> {
		return this._get("/admin/curation/findings/candidates", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/audit", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/decode-check", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergePreview> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergeResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody, requestOptions?: RequestOptions): Promise<MetadataSplitPreview> {
		return this._post(`/metadata/${this.segment(metadataId)}/split`, {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Splits one title into per-library or per-folder titles; the largest group keeps the original. */
	splitMetadata(
		metadataId: string,
		body: Omit<MetadataSplitBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<MetadataSplitResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/split`, {
			body: { ...body, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
