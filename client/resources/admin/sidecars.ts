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
			requestOptions,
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
			requestOptions,
		});
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(requestOptions?: RequestOptions): Promise<PluginArtifactStats> {
		return this._get("/admin/trickplay/artifacts", {
			requestOptions,
		});
	}

	getTrickplayStats(requestOptions?: RequestOptions): Promise<TrickplayStats> {
		return this._get("/admin/trickplay", {
			requestOptions,
		});
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(requestOptions?: RequestOptions): Promise<DerivativesSummary> {
		return this._get("/admin/derivatives", {
			requestOptions,
		});
	}

	bulkMigrateTrickplayStorage(
		body: TrickplayStorageMigrationRequest,
		requestOptions?: RequestOptions,
	): Promise<TrickplayStorageMigrationResult> {
		return this._post("/admin/derivatives/trickplay/bulk-migrate", {
			body,
			requestOptions,
		});
	}

	bulkDeleteOrphanTrickplayStorage(
		body: TrickplayOrphanDeleteRequest,
		requestOptions?: RequestOptions,
	): Promise<TrickplayOrphanDeleteResult> {
		return this._post("/admin/derivatives/trickplay/orphans/bulk-delete", {
			body,
			requestOptions,
		});
	}

	bulkRegenerateTrickplay(body: TrickplayRegenerateRequest, requestOptions?: RequestOptions): Promise<TrickplayRegenerationQueued> {
		return this._post("/admin/trickplay/bulk-regenerate", {
			body,
			requestOptions,
		});
	}

	getTrickplayRegenerationReport(operationId: string, requestOptions?: RequestOptions): Promise<TrickplayRegenerationReport> {
		return this._get(`/admin/operations/${this.segment(operationId)}/report`, {
			requestOptions,
		});
	}

	bulkGenerateTrickplay(requestOptions?: RequestOptions): Promise<EnqueuedCountResponse> {
		return this._post("/admin/trickplay/bulk-generate", {
			body: undefined,
			requestOptions,
		});
	}

	/** The server queues the sweep and answers with the queued operation (202). */
	deleteOrphanMetadata(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._delete("/admin/metadata/orphans", {
			requestOptions,
		});
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	listOrphanSidecars(query?: OrphanSidecarsQuery, requestOptions?: RequestOptions): Promise<Page<OrphanSidecar>> {
		return this._get("/admin/sidecars/orphans", {
			query,
			requestOptions,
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
			requestOptions,
		});
	}

	bulkMoveOrphanSidecars(
		body: { libraryId: string; paths: string[]; targetFolder: string },
		requestOptions?: RequestOptions,
	): Promise<MovedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-move", {
			body,
			requestOptions,
		});
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/admin/sidecars/orphans/export", {
			query,
			requestOptions,
		});
	}

	rebuildSidecars(body: Omit<SidecarRebuildBody, "dryRun">, requestOptions?: RequestOptions): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", {
			body: { ...body, dryRun: false },
			requestOptions,
		});
	}

	previewSidecarRebuild(body: SidecarRebuildBody, requestOptions?: RequestOptions): Promise<SidecarRebuildPreview> {
		return this._post("/admin/sidecars/rebuild", {
			body: { ...body, dryRun: true },
			requestOptions,
		});
	}

	saveSidecars(
		body: { metadataId: string; noOverwrite?: boolean | undefined },
		requestOptions?: RequestOptions,
	): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", {
			body: { metadataIds: [body.metadataId], noOverwrite: body.noOverwrite },
			requestOptions,
		});
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string, requestOptions?: RequestOptions): Promise<GenerateTrickplayResponse> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/trickplay`, {
			body: undefined,
			requestOptions,
		});
	}

	listCurationFindings(query?: CurationFindingsQuery, requestOptions?: RequestOptions): Promise<Page<CurationFinding>> {
		return this._get("/admin/curation/findings", {
			query,
			requestOptions,
		});
	}

	bulkMatchCurationFindings(body: CurationMatchBody, requestOptions?: RequestOptions): Promise<CurationMatchResult> {
		return this._post("/admin/curation/findings/bulk-match", {
			body,
			requestOptions,
		});
	}

	bulkBlockCurationPaths(body: CurationBlockBody, requestOptions?: RequestOptions): Promise<CurationBlockResult> {
		return this._post("/admin/curation/findings/bulk-block", {
			body,
			requestOptions,
		});
	}

	importCurationFinding(body: CurationImportBody, requestOptions?: RequestOptions): Promise<CurationImportResult> {
		return this._post("/admin/curation/import", {
			body,
			requestOptions,
		});
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	bulkIgnoreCurationFindings(body: CurationIgnoreBody, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/admin/curation/findings/bulk-ignore", {
			body,
			requestOptions,
		});
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	listCurationCandidates(query: CurationCandidatesQuery, requestOptions?: RequestOptions): Promise<CurationCandidatesResponse> {
		return this._get("/admin/curation/findings/candidates", {
			query,
			requestOptions,
		});
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/audit", {
			body: undefined,
			requestOptions,
		});
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/decode-check", {
			body,
			requestOptions,
		});
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergePreview> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body: { ...body, dryRun: true },
			requestOptions,
		});
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergeResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body,
			requestOptions,
		});
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody, requestOptions?: RequestOptions): Promise<MetadataSplitPreview> {
		return this._post(`/metadata/${this.segment(metadataId)}/split`, {
			body: { ...body, dryRun: true },
			requestOptions,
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
			requestOptions,
		});
	}
}
