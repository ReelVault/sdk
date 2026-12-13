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
	CurationIgnoreResult,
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
import type {
	DeletedOrphanSidecarsResponse,
	EnqueuedCountResponse,
	GenerateTrickplayResponse,
	MovedOrphanSidecarsResponse,
	PluginArtifactStats,
} from "@sdk/common/operation-results";
import type { PaginatedResponse } from "@sdk/common/pagination";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../../core/base-resource";

export class AdminSidecarsClient extends BaseResource {
	// ─── Trickplay ────────────────────────────────────────────────────────────
	/** Removes the core trickplay previews of one media file. */
	deleteTrickplay(mediaFileId: string): Promise<TrickplayDeleteResult> {
		return this._delete(`/admin/media-files/${encodeURIComponent(mediaFileId)}/trickplay`);
	}

	/** Removes the core trickplay previews of up to 500 media files at once. */
	deleteTrickplayMany(mediaFileIds: string[], options: { dryRun?: boolean | undefined } = {}): Promise<TrickplayDeleteResult> {
		return this._post("/admin/trickplay/bulk-delete", { body: { mediaFileIds, dryRun: options.dryRun } });
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(): Promise<PluginArtifactStats> {
		return this._get("/admin/trickplay/artifacts");
	}

	getTrickplayStats(): Promise<TrickplayStats> {
		return this._get("/admin/trickplay");
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(): Promise<DerivativesSummary> {
		return this._get("/admin/derivatives");
	}

	migrateTrickplayStorage(body: TrickplayStorageMigrationRequest): Promise<TrickplayStorageMigrationResult> {
		return this._post("/admin/derivatives/trickplay/bulk-migrate", { body });
	}

	deleteOrphanTrickplayStorage(body: TrickplayOrphanDeleteRequest): Promise<TrickplayOrphanDeleteResult> {
		return this._post("/admin/derivatives/trickplay/orphans/bulk-delete", { body });
	}

	regenerateTrickplay(body: TrickplayRegenerateRequest): Promise<TrickplayRegenerationQueued> {
		return this._post("/admin/trickplay/bulk-regenerate", { body });
	}

	getTrickplayRegenerationReport(operationId: string): Promise<TrickplayRegenerationReport> {
		return this._get(`/admin/operations/${operationId}/report`);
	}

	generateAllTrickplay(): Promise<EnqueuedCountResponse> {
		return this._post("/admin/trickplay/bulk-generate", { body: undefined });
	}

	/** The server queues the sweep (202); older servers still answer with a partial count (200). */
	deleteOrphanMetadata(): Promise<OperationQueuedResponse | { count: number }> {
		return this._delete("/admin/metadata/orphans");
	}

	refreshMetadata(metadataId?: string, metadataIds?: string[]): Promise<OperationQueuedResponse> {
		const body = metadataIds ? { metadataIds } : {};
		if (!metadataIds && metadataId) {
			return this._post("/admin/refresh-metadata", { body: { metadataId } });
		}

		return this._post("/admin/refresh-metadata", { body });
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	getOrphanSidecars(query?: OrphanSidecarsQuery): Promise<PaginatedResponse<OrphanSidecar>> {
		return this._get("/admin/sidecars/orphans", { query });
	}

	deleteOrphanSidecars(body: {
		libraryId: string;
		paths: string[];
		confirm?: boolean | undefined;
	}): Promise<DeletedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-delete", { body });
	}

	moveOrphanSidecars(body: { libraryId: string; paths: string[]; targetFolder: string }): Promise<MovedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-move", { body });
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }): Promise<Response> {
		return this._requestRaw("/admin/sidecars/orphans/export", { query });
	}

	rebuildSidecars(body: SidecarRebuildBody): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", { body });
	}

	previewSidecarRebuild(body: SidecarRebuildBody): Promise<SidecarRebuildPreview> {
		return this._post("/admin/sidecars/rebuild", { body: { ...body, dryRun: true } });
	}

	saveSidecars(body: { metadataId: string; noOverwrite?: boolean | undefined }): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", { body: { metadataIds: [body.metadataId], noOverwrite: body.noOverwrite } });
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string): Promise<GenerateTrickplayResponse> {
		return this._post(`/admin/media-files/${encodeURIComponent(mediaFileId)}/trickplay`, { body: undefined });
	}

	getCurationFindings(query?: CurationFindingsQuery): Promise<PaginatedResponse<CurationFinding>> {
		return this._get("/admin/curation/findings", { query });
	}

	matchCurationFindings(body: CurationMatchBody): Promise<CurationMatchResult> {
		return this._post("/admin/curation/findings/bulk-match", { body });
	}

	blockCurationPaths(body: CurationBlockBody): Promise<CurationBlockResult> {
		return this._post("/admin/curation/findings/bulk-block", { body });
	}

	importCurationFinding(body: CurationImportBody): Promise<CurationImportResult> {
		return this._post("/admin/curation/import", { body });
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	ignoreCurationFindings(body: CurationIgnoreBody): Promise<CurationIgnoreResult> {
		return this._post("/admin/curation/findings/bulk-ignore", { body });
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	getCurationCandidates(query: CurationCandidatesQuery): Promise<CurationCandidatesResponse> {
		return this._get("/admin/curation/findings/candidates", { query });
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/audit", { body: undefined });
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/decode-check", { body });
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergePreview> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/merge`, { body: { ...body, dryRun: true } });
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergeResult> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/merge`, { body });
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitPreview> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/split`, { body: { ...body, dryRun: true } });
	}

	/** Splits one title into per-library or per-folder titles; the largest group keeps the original. */
	splitMetadata(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitResult> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/split`, { body });
	}
}
