import type { AccountRole } from "../common/auth-user";
import type { LibraryType } from "../common/library-type";
import type { CatalogMediaType } from "../common/media";
import type { MetadataCandidate } from "../common/metadata";
import type { PlaybackArtifactKind } from "../common/playback.constants";

export interface MediaRecognitionCandidate {
	type: CatalogMediaType;
	title: string;
	year?: number | undefined;
	season?: number | undefined;
	episode?: number | undefined;
	/** Last episode covered by the same file when it spans a range (S01E01-E02). */
	episodeEnd?: number | undefined;
}

export interface BeforeMediaRecognitionContext {
	readonly candidate: Readonly<MediaRecognitionCandidate>;
}

export type BeforeMediaRecognitionHook = (
	context: BeforeMediaRecognitionContext,
) => MediaRecognitionCandidate | undefined | Promise<MediaRecognitionCandidate | undefined>;

export interface ArtifactCreationCandidate {
	mediaFileId: string;
	kind: PlaybackArtifactKind;
	contentType: string;
	size: number;
}

export interface BeforeArtifactCreateContext {
	readonly candidate: Readonly<ArtifactCreationCandidate>;
}

export type BeforeArtifactCreateHook = (
	context: BeforeArtifactCreateContext,
) => ArtifactCreationCandidate | undefined | Promise<ArtifactCreationCandidate | undefined>;

export interface BeforeMetadataSaveContext {
	readonly candidate: Readonly<MetadataCandidate>;
}

export type BeforeMetadataSaveHook = (
	context: BeforeMetadataSaveContext,
) => MetadataCandidate | undefined | Promise<MetadataCandidate | undefined>;

/** How a session was authenticated. `plugin` is an authentication provider registered by a plugin. */
export type PluginLoginMethod = "password" | "quick-connect" | "api-key" | "plugin";

/** Playback mode of a stream: a direct stream of the file, or a transcode. */
export type PluginStreamMode = "direct-stream" | "transcode";

/** Candidate for `beforeUserRegister`, before the account is stored. */
export interface UserRegistrationCandidate {
	email: string;
	name: string;
	/** Client address as the server resolved it; null when unknown. */
	ip: string | null;
	/**
	 * Request headers of the registration, keyed by lower-case name. The host withholds the
	 * caller's `cookie` and `authorization` credentials, so neither is ever present here.
	 * Read-only context.
	 */
	headers: Record<string, string>;
}

export interface BeforeUserRegisterContext {
	readonly candidate: Readonly<UserRegistrationCandidate>;
}

/** May change `email` and `name` (for example to normalize them). Throw through `rejectPluginHook` to refuse the registration. */
export type BeforeUserRegisterHook = (
	context: BeforeUserRegisterContext,
) => UserRegistrationCandidate | undefined | Promise<UserRegistrationCandidate | undefined>;

/** Candidate for `beforeUserLogin`, after the credentials were verified. Read-only. */
export interface UserLoginCandidate {
	userId: string;
	email: string;
	ip: string | null;
	method: PluginLoginMethod;
}

export interface BeforeUserLoginContext {
	readonly candidate: Readonly<UserLoginCandidate>;
}

/** Read-only: the hook returns nothing, so a login can only be refused. Throw through `rejectPluginHook` to refuse it. */
export type BeforeUserLoginHook = (context: BeforeUserLoginContext) => void | Promise<void>;

/** Candidate for `beforeUserCreate` (an administrator creating an account). */
export interface UserCreationCandidate {
	email: string;
	name: string;
	role: "admin" | "user";
}

export interface BeforeUserCreateContext {
	readonly candidate: Readonly<UserCreationCandidate>;
}

/** May change `name` and `role`. Throw through `rejectPluginHook` to refuse the creation. */
export type BeforeUserCreateHook = (
	context: BeforeUserCreateContext,
) => UserCreationCandidate | undefined | Promise<UserCreationCandidate | undefined>;

/** One profile removed together with its account, as `beforeUserDelete` sees it. */
export interface UserDeletionProfile {
	id: string;
	name: string;
}

/**
 * Candidate for `beforeUserDelete`, before the account and its profiles are
 * removed. `profiles` lists every profile the deletion cascade takes with the
 * account, so a plugin can clean up profile-scoped data in the same call.
 */
export interface UserDeletionCandidate {
	userId: string;
	email: string;
	name: string;
	role: AccountRole;
	profiles: UserDeletionProfile[];
}

export interface BeforeUserDeleteContext {
	readonly candidate: Readonly<UserDeletionCandidate>;
}

/** Read-only: the hook returns nothing, so a deletion can only be refused. Throw through `rejectPluginHook` to refuse it. */
export type BeforeUserDeleteHook = (context: BeforeUserDeleteContext) => void | Promise<void>;

/** Candidate for `beforeProfileCreate`. */
export interface ProfileCreationCandidate {
	userId: string;
	name: string;
}

export interface BeforeProfileCreateContext {
	readonly candidate: Readonly<ProfileCreationCandidate>;
}

/** May change `name`. Throw through `rejectPluginHook` to refuse the profile (for example a profile quota). */
export type BeforeProfileCreateHook = (
	context: BeforeProfileCreateContext,
) => ProfileCreationCandidate | undefined | Promise<ProfileCreationCandidate | undefined>;

/**
 * The playback decision a stream starts with. `maxBitrate` is in kilobits per second.
 * `audioStreamIndex` and `subtitleId` are the tracks the stream will use.
 */
export interface StreamInitCandidate {
	profileId: string;
	mediaFileId: string;
	mode: PluginStreamMode;
	maxBitrate: number | null;
	audioStreamIndex: number | null;
	subtitleId: string | null;
}

export interface BeforeStreamInitContext {
	readonly candidate: Readonly<StreamInitCandidate>;
}

/**
 * May change `mode`, `maxBitrate`, `audioStreamIndex` and `subtitleId` within what the client can play.
 * Throw through `rejectPluginHook` to refuse the stream.
 */
export type BeforeStreamInitHook = (
	context: BeforeStreamInitContext,
) => StreamInitCandidate | undefined | Promise<StreamInitCandidate | undefined>;

/** Candidate for `beforeSeek`. `position` is in seconds. */
export interface SeekCandidate {
	sessionId: string;
	position: number;
}

export interface BeforeSeekContext {
	readonly candidate: Readonly<SeekCandidate>;
}

/** May change `position` (for example clamp it). Throw through `rejectPluginHook` to refuse the seek. */
export type BeforeSeekHook = (context: BeforeSeekContext) => SeekCandidate | undefined | Promise<SeekCandidate | undefined>;

/** Candidate for `beforeDownloadQueue`. `quality` is the requested download quality. */
export interface DownloadQueueCandidate {
	profileId: string;
	mediaFileId: string;
	quality: string;
}

export interface BeforeDownloadQueueContext {
	readonly candidate: Readonly<DownloadQueueCandidate>;
}

/** May change `quality`. Throw through `rejectPluginHook` to refuse the download (for example a quota or a schedule). */
export type BeforeDownloadQueueHook = (
	context: BeforeDownloadQueueContext,
) => DownloadQueueCandidate | undefined | Promise<DownloadQueueCandidate | undefined>;

/**
 * Candidate for `beforeNotificationCreate`. `userId` is null for a notification without a recipient, and
 * `skip: true` mutes the notification without an error.
 */
export interface NotificationCreationCandidate {
	userId: string | null;
	profileId: string | null;
	type: string;
	title: string;
	message: string | null;
	data: Record<string, unknown> | null;
	skip?: boolean | undefined;
}

export interface BeforeNotificationCreateContext {
	readonly candidate: Readonly<NotificationCreationCandidate>;
}

/** May change `title`, `message` and `data`, or set `skip` to mute it. Throw through `rejectPluginHook` to refuse it. */
export type BeforeNotificationCreateHook = (
	context: BeforeNotificationCreateContext,
) => NotificationCreationCandidate | undefined | Promise<NotificationCreationCandidate | undefined>;

/** Candidate for `beforeLibraryCreate`. `paths` are the library's root paths. */
export interface LibraryCreationCandidate {
	name: string;
	type: LibraryType;
	paths: string[];
}

export interface BeforeLibraryCreateContext {
	readonly candidate: Readonly<LibraryCreationCandidate>;
}

/** May change `name` and `paths` (for example to restrict them to allowed roots). Throw through `rejectPluginHook` to refuse the library. */
export type BeforeLibraryCreateHook = (
	context: BeforeLibraryCreateContext,
) => LibraryCreationCandidate | undefined | Promise<LibraryCreationCandidate | undefined>;

/** Candidate for `beforeSettingsUpdate`: the settings an administrator is about to change, by key. */
export interface SettingsUpdateCandidate {
	changes: Record<string, unknown>;
}

export interface BeforeSettingsUpdateContext {
	readonly candidate: Readonly<SettingsUpdateCandidate>;
}

/** May change the values of `changes` for keys the plugin owns. Throw through `rejectPluginHook` to refuse the update. */
export type BeforeSettingsUpdateHook = (
	context: BeforeSettingsUpdateContext,
) => SettingsUpdateCandidate | undefined | Promise<SettingsUpdateCandidate | undefined>;

export interface PluginHooks {
	/** May change `kind` and `contentType` (within the allowed content types), never `mediaFileId` or `size`. Throw through `rejectPluginHook` to refuse the artifact. */
	beforeArtifactCreate(handler: BeforeArtifactCreateHook): void;
	/** May change the recognized title, year and episode numbers. Throw through `rejectPluginHook` to refuse the recognition. */
	beforeMediaRecognition(handler: BeforeMediaRecognitionHook): void;
	/** May change the metadata before it is stored. Throw through `rejectPluginHook` to refuse the save. */
	beforeMetadataSave(handler: BeforeMetadataSaveHook): void;
	/** May change `email` and `name`. Throw through `rejectPluginHook` to refuse the registration. */
	beforeUserRegister(handler: BeforeUserRegisterHook): void;
	/** Read-only. Throw through `rejectPluginHook` to refuse the login; the session is not created. */
	beforeUserLogin(handler: BeforeUserLoginHook): void;
	/** May change `name` and `role`. Throw through `rejectPluginHook` to refuse the account. */
	beforeUserCreate(handler: BeforeUserCreateHook): void;
	/** Read-only. Throw through `rejectPluginHook` to refuse deleting the account and its profiles. */
	beforeUserDelete(handler: BeforeUserDeleteHook): void;
	/** May change `name`. Throw through `rejectPluginHook` to refuse the profile. */
	beforeProfileCreate(handler: BeforeProfileCreateHook): void;
	/** May change `mode`, `maxBitrate`, `audioStreamIndex` and `subtitleId`. Throw through `rejectPluginHook` to refuse the stream. */
	beforeStreamInit(handler: BeforeStreamInitHook): void;
	/** May change `position`. Throw through `rejectPluginHook` to refuse the seek. */
	beforeSeek(handler: BeforeSeekHook): void;
	/** May change `quality`. Throw through `rejectPluginHook` to refuse the download. */
	beforeDownloadQueue(handler: BeforeDownloadQueueHook): void;
	/** May change `title`, `message` and `data`, or set `skip: true` to mute the notification. */
	beforeNotificationCreate(handler: BeforeNotificationCreateHook): void;
	/** May change `name` and `paths`. Throw through `rejectPluginHook` to refuse the library. */
	beforeLibraryCreate(handler: BeforeLibraryCreateHook): void;
	/** May change the values in `changes`. Throw through `rejectPluginHook` to refuse the update. */
	beforeSettingsUpdate(handler: BeforeSettingsUpdateHook): void;
}

/** Deliberately stops the current metadata import without treating it as a plugin failure. */
export class PluginHookRejection extends Error {
	constructor(message: string) {
		super(message);
		this.name = "PluginHookRejection";
	}

	toJSON(): Record<string, unknown> {
		return { name: this.name, message: this.message };
	}
}

export function rejectPluginHook(message: string): never {
	throw new PluginHookRejection(message);
}
