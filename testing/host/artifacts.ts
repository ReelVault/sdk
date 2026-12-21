import type { ErrorCode } from "../../common/errors";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../../common/playback";
import { playbackArtifactKinds } from "../../common/playback.constants";
import {
	PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES,
	PLUGIN_MAX_ARTIFACT_BYTES as MAX_ARTIFACT_BYTES,
	PLUGIN_MAX_ARTIFACT_TOTAL_BYTES as MAX_ARTIFACT_TOTAL_BYTES,
} from "../../common/plugin-runtime-limits";
import type { ArtifactCreationCandidate } from "../../plugin/hooks";
import { fail } from "../errors";
import { TEST_PLUGIN_ID } from "../helpers";

const VALID_ARTIFACT_KINDS: ReadonlySet<string> = new Set(playbackArtifactKinds);

function assertArtifactContentType(contentType: string): void {
	if (!PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES.includes(contentType)) {
		fail("validation", "artifact.invalid_content_type", `Content type "${contentType}" is not allowed`);
	}
}

export interface ArtifactsCapabilityContext {
	storedArtifacts: Map<string, PlaybackArtifact[]>;
	artifactContents: Map<string, Uint8Array>;
	runBeforeArtifactCreate: (candidate: ArtifactCreationCandidate) => Promise<ArtifactCreationCandidate>;
	assertKnownMediaFile: (mediaFileId: string, code?: ErrorCode) => void;
	emitArtifactCreated: (artifact: PlaybackArtifact) => void;
}

export async function writeArtifact(context: ArtifactsCapabilityContext, artifact: PlaybackArtifactWrite): Promise<PlaybackArtifact> {
	const size = artifact.content instanceof Blob ? artifact.content.size : artifact.content.byteLength;
	if (!(artifact.mediaFileId && VALID_ARTIFACT_KINDS.has(artifact.kind))) {
		fail("validation", "artifact.invalid_request", "An artifact needs a media file and a supported kind");
	}
	assertArtifactContentType(artifact.contentType);
	if (size > MAX_ARTIFACT_BYTES) fail("validation", "artifact.too_large", `Artifact must not exceed ${MAX_ARTIFACT_BYTES} bytes`);
	// Gates run before hooks, so a refused write has no hook side effects.
	const storedBytes = [...context.artifactContents.values()].reduce((total, bytes) => total + bytes.byteLength, 0);
	if (storedBytes + size > MAX_ARTIFACT_TOTAL_BYTES) {
		fail("validation", "plugin.artifact.quota_exceeded", "Plugin artifact quota exceeded");
	}
	const candidate = await context.runBeforeArtifactCreate({
		mediaFileId: artifact.mediaFileId,
		kind: artifact.kind,
		contentType: artifact.contentType,
		size,
	});
	// A hook may rename the kind to another valid one, but not move the
	// artifact or change its size — the same rule the store applies.
	if (candidate.mediaFileId !== artifact.mediaFileId || candidate.size !== size || !VALID_ARTIFACT_KINDS.has(candidate.kind)) {
		fail("validation", "plugin.artifact_candidate_invalid", "A hook may not change an artifact's file, size or kind");
	}
	assertArtifactContentType(candidate.contentType);
	context.assertKnownMediaFile(candidate.mediaFileId, "artifact.not_found");
	const content =
		artifact.content instanceof Blob ? new Uint8Array(await artifact.content.arrayBuffer()) : new Uint8Array(artifact.content);
	const id = crypto.randomUUID();
	const storedArtifact: PlaybackArtifact = {
		id,
		mediaFileId: candidate.mediaFileId,
		pluginId: TEST_PLUGIN_ID,
		kind: candidate.kind,
		url: `/v1/media-files/${candidate.mediaFileId}/artifacts/${id}`,
		contentType: candidate.contentType,
		createdAt: new Date().toISOString(),
	};
	context.artifactContents.set(storedArtifact.id, content);
	const mediaArtifacts = context.storedArtifacts.get(candidate.mediaFileId) ?? [];
	mediaArtifacts.push(storedArtifact);
	context.storedArtifacts.set(candidate.mediaFileId, mediaArtifacts);
	context.emitArtifactCreated(storedArtifact);

	return storedArtifact;
}

export function deleteArtifactsByKind(
	storedArtifacts: Map<string, PlaybackArtifact[]>,
	artifactContents: Map<string, Uint8Array>,
	mediaFileId: string,
	kind: string,
): number {
	const kept: PlaybackArtifact[] = [];
	const removedIds: string[] = [];
	for (const artifact of storedArtifacts.get(mediaFileId) ?? []) {
		if (artifact.pluginId === TEST_PLUGIN_ID && artifact.kind === kind) removedIds.push(artifact.id);
		else kept.push(artifact);
	}
	for (const id of removedIds) artifactContents.delete(id);
	if (kept.length === 0) storedArtifacts.delete(mediaFileId);
	else storedArtifacts.set(mediaFileId, kept);

	return removedIds.length;
}
