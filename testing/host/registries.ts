import type { PluginMediaFile as CommonPluginMediaFile } from "../../common/media";
import type { MetadataItem } from "../../common/metadata";
import type { MetadataProviderStatus } from "../../common/metadata-providers";
import type { EffectiveProfilePolicy } from "../../common/profile-policy.types";
import type { PluginAccessPolicy } from "../../plugin/access";
import type { PluginEventHandler, PluginEventName } from "../../plugin/events";
import type { NotificationCreationCandidate } from "../../plugin/hooks";
import type { PluginHttpRoute } from "../../plugin/http";
import type { PluginScheduledTaskDefinition } from "../../plugin/jobs";
import type { MediaAnalyzer } from "../../plugin/media-analysis";
import type { PluginEpisodeMediaFile, PluginMediaFileInfo, PluginMediaRevision } from "../../plugin/media-write";
import type { PluginAdminNotification, PluginNotification, PluginNotificationChannel } from "../../plugin/notifications";
import type { PluginPolicyRuleInput } from "../../plugin/profile-policies";
import type { MetadataAvailability, MetadataProvider, ProviderMediaType } from "../../plugin/providers";
import type { SubtitleProvider } from "../../plugin/subtitle-providers";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { TEST_PLUGIN_ID } from "../helpers";
import type { ErasedEventHandler } from "./events";

export type UseCapability = (capability: PluginCapabilityName) => void;
export type Gated = <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;

export function registerMetadataProvider(
	registered: MetadataProvider[],
	useCapability: UseCapability,
	provider: MetadataProvider,
): Promise<void> {
	useCapability("metadataProvider");
	registered.push(provider);

	return Promise.resolve();
}

export function listMetadataProviders(registered: readonly MetadataProvider[], gated: Gated): Promise<MetadataProviderStatus[]> {
	return gated("providerAccess", () =>
		registered.map((provider) => ({
			id: provider.id,
			name: provider.name,
			version: provider.version,
			pluginId: TEST_PLUGIN_ID,
		})),
	);
}

export function registerSubtitleProvider(
	registered: SubtitleProvider[],
	useCapability: UseCapability,
	provider: SubtitleProvider,
): Promise<void> {
	useCapability("subtitleProvider");
	registered.push(provider);

	return Promise.resolve();
}

export function getMediaFile(
	mediaFiles: Map<string, CommonPluginMediaFile>,
	gated: Gated,
	mediaFileId: string,
): Promise<CommonPluginMediaFile | null> {
	return gated("mediaRead", () => mediaFiles.get(mediaFileId) ?? null);
}

export function getMediaRevision(
	mediaRevisions: Map<string, PluginMediaRevision | null>,
	gated: Gated,
	mediaFileId: string,
): Promise<PluginMediaRevision | null> {
	return gated("mediaRead", () => structuredClone(mediaRevisions.get(mediaFileId) ?? null));
}

export function listEpisodeFilesBySeason(
	seededEpisodeFiles: Map<string, PluginEpisodeMediaFile[]>,
	gated: Gated,
): Promise<Map<string, PluginEpisodeMediaFile[]>> {
	return gated("mediaRead", () => structuredClone(seededEpisodeFiles));
}

export function listAllMediaFiles(
	seededMediaFiles: PluginMediaFileInfo[],
	gated: Gated,
	options?: { limit?: number; offset?: number },
): Promise<PluginMediaFileInfo[]> {
	return gated("mediaRead", () => {
		const offset = options?.offset ?? 0;
		const end = options?.limit === undefined ? undefined : offset + options.limit;

		return structuredClone(seededMediaFiles.slice(offset, end));
	});
}

export function registerMediaAnalyzer(registered: MediaAnalyzer[], useCapability: UseCapability, analyzer: MediaAnalyzer): Promise<void> {
	useCapability("mediaAnalyzer");
	registered.push(analyzer);

	return Promise.resolve();
}

export function getMetadataItem(metadataItems: Map<string, MetadataItem>, gated: Gated, metadataId: string): Promise<MetadataItem | null> {
	return gated("metadataRead", () => metadataItems.get(metadataId) ?? null);
}

export function listMetadataItems(
	metadataItems: Map<string, MetadataItem>,
	gated: Gated,
	options: { limit?: number; offset?: number },
): Promise<MetadataItem[]> {
	return gated("metadataRead", () => {
		const offset = options.offset ?? 0;
		const end = options.limit === undefined ? undefined : offset + options.limit;

		return structuredClone([...metadataItems.values()].slice(offset, end));
	});
}

export function findMetadataAvailability(
	metadataItems: Map<string, MetadataItem>,
	mediaFiles: Map<string, CommonPluginMediaFile>,
	providerId: string,
	externalId: string,
	type: ProviderMediaType,
): MetadataAvailability | null {
	for (const metadata of metadataItems.values()) {
		if (metadata.type !== type) continue;

		const matches = metadata.externalIds.some(
			(identity) => identity.providerId === providerId && identity.entityType === type && identity.externalId === externalId,
		);
		if (!matches) continue;

		const fileCount = [...mediaFiles.values()].filter((file) => file.metadataId === metadata.id).length;

		return { externalId, metadataId: metadata.id, title: metadata.title, type, hasFiles: fileCount > 0, fileCount };
	}

	return null;
}

export function findManyMetadataAvailability(
	metadataItems: Map<string, MetadataItem>,
	mediaFiles: Map<string, CommonPluginMediaFile>,
	gated: Gated,
	providerId: string,
	externalIds: readonly string[],
	type: ProviderMediaType,
): Promise<MetadataAvailability[]> {
	return gated("metadataRead", () =>
		externalIds
			.map((externalId) => findMetadataAvailability(metadataItems, mediaFiles, providerId, externalId, type))
			.filter((availability): availability is MetadataAvailability => availability !== null),
	);
}

export function registerScheduledTask(
	registered: PluginScheduledTaskDefinition[],
	useCapability: UseCapability,
	task: PluginScheduledTaskDefinition,
): Promise<void> {
	useCapability("jobs");
	registered.push(task);

	return Promise.resolve();
}

/**
 * Two routes conflict when one request could match both: same method and
 * segment count, and every position is a parameter on either side or the same
 * literal — parameter names do not differ. Mirrors the production registry.
 */
function routesConflict(left: PluginHttpRoute, right: PluginHttpRoute): boolean {
	if (left.method !== right.method) return false;
	const leftSegments = left.path.split("/").filter(Boolean);
	const rightSegments = right.path.split("/").filter(Boolean);
	if (leftSegments.length !== rightSegments.length) return false;

	return leftSegments.every((segment, index) => {
		const other = rightSegments[index];

		return other !== undefined && (segment.startsWith(":") || other.startsWith(":") || segment === other);
	});
}

export function registerRoute(registered: PluginHttpRoute[], useCapability: UseCapability, route: PluginHttpRoute): Promise<void> {
	useCapability(route.access === "public" ? "httpPublicRoute" : "httpRoute");
	if (registered.some((existing) => routesConflict(existing, route))) {
		fail("validation", "plugin.route_conflict", `Plugin HTTP route conflicts with an existing route: ${route.method} ${route.path}`, {
			method: route.method,
			path: route.path,
		});
	}
	registered.push(route);

	return Promise.resolve();
}

export function registerAccessPolicy(registered: PluginAccessPolicy[], useCapability: UseCapability, policy: PluginAccessPolicy): void {
	useCapability("accessPolicy");
	if (!policy.id.trim()) fail("validation", "plugin.access_policy_id_required", "An access policy needs a non-empty id");
	if (registered.some((registeredPolicy) => registeredPolicy.id === policy.id)) {
		fail("conflict", "plugin.access_policy_duplicate", `Access policy "${policy.id}" is already registered`);
	}
	registered.push(policy);
}

export function registerNotificationChannel(
	registered: PluginNotificationChannel[],
	useCapability: UseCapability,
	channel: PluginNotificationChannel,
): void {
	useCapability("notificationChannel");
	registered.push(channel);
}

export interface NotificationCreateContext {
	runBeforeNotificationCreate: (candidate: NotificationCreationCandidate) => Promise<NotificationCreationCandidate>;
	/** Records one stored notification against today's quota; refuses with `plugin.notifications.rate_limited` when it is spent. */
	consumeNotificationSlot: () => void;
}

/** Server notification types a plugin may not mint, mirroring the production categories policy. */
const NOTIFICATION_CRITICAL_TYPES = new Set([
	"update_failed",
	"worker_failed",
	"resource_alert",
	"backup_verification_failed",
	"backup_stale",
	"notification_channel_failed",
]);

function assertPluginNotificationType(type: string): void {
	if (type.startsWith("security") || type.startsWith("auth") || NOTIFICATION_CRITICAL_TYPES.has(type)) {
		fail("validation", "plugin.notification_type_reserved", "A plugin cannot emit a reserved notification type", { type });
	}
}

/** A hook may change `title`, `message` and `data` (and mute with `skip`); recipient and type stay as the caller set them. */
function assertNotificationCandidate(candidate: NotificationCreationCandidate, original: NotificationCreationCandidate): void {
	for (const field of ["userId", "profileId", "type"] as const) {
		if (candidate[field] !== original[field]) {
			fail("validation", "plugin.hook_candidate_invalid", `Plugin beforeNotificationCreate hook returned an invalid ${field}`, {
				hook: "beforeNotificationCreate",
				field,
			});
		}
	}
}

function isRecordValue(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep equality for notification `data` against the pre-hook snapshot. Hooks
 * run on a clone, so an unchanged candidate never shares identity with the
 * original and an identity check would always read as a change.
 */
function notificationDataEquals(left: unknown, right: unknown, seen = new WeakMap<object, WeakSet<object>>()): boolean {
	if (Object.is(left, right)) return true;
	if (left instanceof Date || right instanceof Date) {
		return left instanceof Date && right instanceof Date && left.getTime() === right.getTime();
	}
	if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) return false;

	const seenForLeft = seen.get(left);
	if (seenForLeft?.has(right)) return true;
	const paired = seenForLeft ?? new WeakSet<object>();
	paired.add(right);
	seen.set(left, paired);

	if (Array.isArray(left) || Array.isArray(right)) {
		return (
			Array.isArray(left) &&
			Array.isArray(right) &&
			left.length === right.length &&
			left.every((value, index) => notificationDataEquals(value, right[index], seen))
		);
	}

	if (!(isRecordValue(left) && isRecordValue(right))) return false;
	const leftKeys = Object.keys(left);

	return (
		leftKeys.length === Object.keys(right).length &&
		leftKeys.every((key) => Object.hasOwn(right, key) && notificationDataEquals(left[key], right[key], seen))
	);
}

/**
 * Applies the hook's candidate to the captured notification. Title always
 * follows the candidate; message/data follow only where the hook changed
 * them, so a key the plugin never set stays absent from the capture.
 */
function applyNotificationCandidate<T extends PluginAdminNotification>(
	notification: T,
	original: NotificationCreationCandidate,
	candidate: NotificationCreationCandidate,
	originalData: Record<string, unknown> | null,
): T {
	const stored = structuredClone(notification);
	stored.title = candidate.title;
	if (candidate.message !== original.message) {
		stored.message = candidate.message ?? undefined;
	}
	if (!notificationDataEquals(candidate.data, originalData)) {
		stored.data = candidate.data === null ? undefined : structuredClone(candidate.data);
	}

	return stored;
}

/**
 * Production order for a plugin notification: reserved types are refused,
 * then `beforeNotificationCreate` runs (a `skip` mutes the notification
 * without consuming quota), then one slot of the daily quota is spent.
 * Profile ownership is not checked: the test host seeds no users or
 * profiles, so there is nothing to check against.
 */
export async function createPluginNotification(
	created: PluginNotification[],
	useCapability: UseCapability,
	context: NotificationCreateContext,
	notification: PluginNotification,
): Promise<void> {
	useCapability("notification");
	assertPluginNotificationType(notification.type);
	const original: NotificationCreationCandidate = {
		userId: notification.userId,
		profileId: notification.profileId ?? null,
		type: notification.type,
		title: notification.title,
		message: notification.message ?? null,
		data: notification.data ?? {},
	};
	const originalData = structuredClone(original.data);
	const candidate = await context.runBeforeNotificationCreate(original);
	assertNotificationCandidate(candidate, original);
	if (candidate.skip === true) return;
	context.consumeNotificationSlot();
	created.push(applyNotificationCandidate(notification, original, candidate, originalData));
}

export async function createAdminNotification(
	created: PluginAdminNotification[],
	useCapability: UseCapability,
	context: NotificationCreateContext,
	notification: PluginAdminNotification,
): Promise<void> {
	useCapability("notification");
	assertPluginNotificationType(notification.type);
	const original: NotificationCreationCandidate = {
		userId: null,
		profileId: null,
		type: notification.type,
		title: notification.title,
		message: notification.message ?? null,
		data: notification.data ?? {},
	};
	const originalData = structuredClone(original.data);
	const candidate = await context.runBeforeNotificationCreate(original);
	assertNotificationCandidate(candidate, original);
	if (candidate.skip === true) return;
	// Production counts one slot per administrator recipient; the test host
	// seeds no administrators, so one broadcast counts once.
	context.consumeNotificationSlot();
	created.push(applyNotificationCandidate(notification, original, candidate, originalData));
}

export function registerEventHandler<TEvent extends PluginEventName>(
	eventHandlers: Map<PluginEventName, Set<ErasedEventHandler>>,
	useCapability: UseCapability,
	event: TEvent,
	handler: PluginEventHandler<TEvent>,
): void {
	useCapability("eventHandler");
	const handlers = eventHandlers.get(event) ?? new Set<ErasedEventHandler>();
	handlers.add(handler);
	eventHandlers.set(event, handlers);
}

export function defineProfilePolicyRule(
	defined: PluginPolicyRuleInput[],
	useCapability: UseCapability,
	rule: PluginPolicyRuleInput,
): string {
	useCapability("profilePolicy");
	defined.push(rule);

	return `plugin.${TEST_PLUGIN_ID}.${rule.key}`;
}

export function readProfilePolicies(
	rulesByProfile: Map<string, EffectiveProfilePolicy["rules"]>,
	gated: Gated,
	profileId: string,
): Promise<{ id: null; name: null; rules: EffectiveProfilePolicy["rules"] }> {
	return gated("profilePolicy", () => ({ id: null, name: null, rules: { ...rulesByProfile.get(profileId) } }));
}

export function fetchHttp(gated: Gated): Promise<Response> {
	return gated("httpFetch", () => new Response(""));
}
