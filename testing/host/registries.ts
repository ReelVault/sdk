import type { ErrorCode } from "../../common/errors";
import type { Logger } from "../../common/logger";
import type { PluginMediaFile as CommonPluginMediaFile } from "../../common/media";
import type { MetadataItem } from "../../common/metadata";
import type { MetadataProviderStatus } from "../../common/metadata-providers";
import {
	clampPluginPageOptions,
	isReservedPluginNotificationType,
	PLUGIN_MAX_HTTP_ROUTES,
	PLUGIN_MAX_MEDIA_ANALYZERS,
	PLUGIN_MAX_PROVIDERS,
	PLUGIN_MAX_SUBTITLE_PROVIDERS,
	PLUGIN_MEDIA_DEFAULT_LIMIT,
	PLUGIN_MEDIA_MAX_LIMIT,
	PLUGIN_METADATA_DEFAULT_LIMIT,
	PLUGIN_METADATA_MAX_LIMIT,
	PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH,
	PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH,
} from "../../common/plugin-runtime-limits";
import {
	CORE_POLICY_RULE_KEYS,
	type CorePolicyRuleKey,
	type EffectiveProfilePolicy,
	type ProfilePolicyRuleValue,
} from "../../common/profile-policy.types";
import { isRecord } from "../../common/type.utils";
import type { PluginAccessPolicy } from "../../plugin/access";
import type { PluginAuthProvider } from "../../plugin/auth-providers";
import type { PluginEventHandler, PluginEventName } from "../../plugin/events";
import type { NotificationCreationCandidate } from "../../plugin/hooks";
import {
	parsePluginRoutePath,
	PLUGIN_HTTP_METHODS,
	PLUGIN_ROUTE_ACCESS_LEVEL_SET,
	type PluginHttpRoute,
	type PluginRoutePathSegment,
	pluginRouteSegmentsConflict,
} from "../../plugin/http";
import type { MediaAnalyzer } from "../../plugin/media-analysis";
import type { PluginEpisodeMediaFile, PluginMediaFileInfo, PluginMediaRevision } from "../../plugin/media-write";
import type { PluginAdminNotification, PluginNotification, PluginNotificationChannel } from "../../plugin/notifications";
import type { PluginPolicyRuleInput } from "../../plugin/profile-policies";
import type {
	MetadataAvailability,
	MetadataProvider,
	MetadataProviderContext,
	ProviderDiscoveryRequest,
	ProviderDiscoveryResult,
	ProviderMediaType,
	ProviderMetadataResult,
	ProviderResultGenre,
	ProviderSearchRequest,
	ProviderSearchResponse,
	ProviderSeasonResult,
} from "../../plugin/providers";
import type { SubtitleProvider, SubtitleProviderContext } from "../../plugin/subtitle-providers";
import { validatePluginAuthProviderRegistration, validatePluginProfilePolicyRuleDefault } from "../../plugin/validation";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { TEST_PLUGIN_ID, toError, unsupported } from "../helpers";
import type { PluginTestHostHttpCapture, PluginTestHostHttpResponder } from "../types";
import type { ErasedEventHandler } from "./events";

export type UseCapability = (capability: PluginCapabilityName) => void;
export type Gated = <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;

/**
 * The production registration gates for one entity kind, in production
 * order: the per-scope cap first (`plugin.registration_limit.*` with the
 * limit), then a well-formed entity (`plugin.entity_invalid` for a missing
 * id, name or version), then a duplicate id (`plugin.entity_duplicate`).
 */
function assertEntityRegistrable(
	registered: ReadonlyArray<{ id: string }>,
	entity: { id: string; name: string; version: string },
	limitCode: ErrorCode,
	limit: number,
): void {
	if (registered.length >= limit) {
		fail("validation", limitCode, `Plugin registration limit of ${limit} reached (${limitCode})`, { limit });
	}
	if (!(entity.id && entity.name && entity.version)) {
		fail("validation", "plugin.entity_invalid", "Plugin entity must have id, name and version");
	}
	if (registered.some((existing) => existing.id === entity.id)) {
		fail("validation", "plugin.entity_duplicate", `Plugin entity "${entity.id}" is registered more than once`, { id: entity.id });
	}
}

export async function registerMetadataProvider(
	registered: MetadataProvider[],
	requireCapability: UseCapability,
	provider: MetadataProvider,
	context: MetadataProviderContext,
): Promise<void> {
	requireCapability("metadataProvider");
	assertEntityRegistrable(registered, provider, "plugin.registration_limit.providers", PLUGIN_MAX_PROVIDERS);
	// Production initializes every registered provider before use. Initialize
	// before registering, so a failed initialization rejects the registration
	// and leaves no uninitialized provider behind for `search` to call.
	await provider.initialize(context);
	// Recheck synchronously with the push: a concurrent registration of the
	// same id (or the last free slot) may have landed while initializing.
	assertEntityRegistrable(registered, provider, "plugin.registration_limit.providers", PLUGIN_MAX_PROVIDERS);
	registered.push(provider);
}

function eligibleProviders(registered: readonly MetadataProvider[], providerId: string | undefined): MetadataProvider[] {
	return providerId === undefined ? [...registered] : registered.filter((provider) => provider.id === providerId);
}

/** Title search across the registered providers (or one `providerId`); a provider that throws is logged and skipped, as in production. */
export async function searchMetadataProviders(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	request: ProviderSearchRequest,
): Promise<ProviderSearchResponse[]> {
	return await gated("providerAccess", async () => {
		if (!request.query.trim()) return [];

		const groups: ProviderSearchResponse[] = [];
		for (const provider of eligibleProviders(registered, request.providerId)) {
			try {
				const results = await provider.search(request.type, request.query, request.year);
				// Production ranks per-provider results and drops an empty page; a provider that
				// found nothing contributes no group, so `groups.length` means "someone matched".
				if (results.length > 0) groups.push({ providerId: provider.id, results });
			} catch (error) {
				logger.error(`Provider ${provider.id} failed`, toError(error));
			}
		}

		return groups;
	});
}

/** Detail lookup in one registered provider's own id namespace; an unknown provider or a failed lookup answers `null`, as in production. */
export async function getMetadataProviderDetails(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	providerId: string,
	type: ProviderMediaType,
	externalId: string,
): Promise<ProviderMetadataResult | null> {
	return await gated("providerAccess", async () => {
		const provider = registered.find((candidate) => candidate.id === providerId);
		if (!provider) return null;

		try {
			return (await provider.getDetails(type, externalId)) ?? null;
		} catch (error) {
			logger.error(`Provider ${provider.id} failed`, toError(error));

			return null;
		}
	});
}

/** Season lookup in one registered provider's own id namespace; an unknown provider or a failed lookup answers `null`, as in production. */
export async function getMetadataProviderSeasonDetails(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	providerId: string,
	externalId: string,
	seasonNumber: number,
): Promise<ProviderSeasonResult | null> {
	return await gated("providerAccess", async () => {
		const provider = registered.find((candidate) => candidate.id === providerId);
		if (!provider) return null;

		try {
			return (await provider.getSeasonDetails(externalId, seasonNumber)) ?? null;
		} catch (error) {
			logger.error(`Provider ${provider.id} failed`, toError(error));

			return null;
		}
	});
}

/**
 * Resolves a title through each registered provider in order: the first search hit whose details load wins.
 * Deliberate simplification of the test host — production aggregates confident
 * candidates across providers and ranks them (with timeouts and a cache), so
 * a test that pins ranking behaviour must exercise production, not this helper.
 */
export async function resolveMetadataProviderDetails(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	type: ProviderMediaType,
	title: string,
	year?: number,
): Promise<ProviderMetadataResult | null> {
	return await gated("providerAccess", async () => {
		for (const provider of registered) {
			try {
				const [first] = await provider.search(type, title, year);
				if (!first) continue;

				const details = await provider.getDetails(type, first.externalId);
				if (details) return details;
			} catch (error) {
				logger.error(`Provider ${provider.id} failed`, toError(error));
			}
		}

		return null;
	});
}

/** The first registered provider (or one `providerId`) whose discovery feed yields items wins, as in production. */
export async function discoverMetadataProviders(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	request: ProviderDiscoveryRequest,
): Promise<ProviderDiscoveryResult | null> {
	return await gated("providerAccess", async () => {
		for (const provider of eligibleProviders(registered, request.providerId)) {
			if (!provider.discover) continue;

			try {
				const page = await provider.discover(request);
				if (page.items.length > 0) return { providerId: provider.id, ...page };
			} catch (error) {
				logger.error(`Provider ${provider.id} failed`, toError(error));
			}
		}

		return null;
	});
}

/** The genre catalogue of the first registered provider (or one `providerId`) that exposes one; none answering means `[]`. */
export async function getMetadataProviderGenres(
	registered: readonly MetadataProvider[],
	gated: Gated,
	logger: Logger,
	type: ProviderMediaType,
	providerId?: string,
): Promise<ProviderResultGenre[]> {
	return await gated("providerAccess", async () => {
		for (const provider of eligibleProviders(registered, providerId)) {
			if (!provider.getGenres) continue;

			try {
				const genres = await provider.getGenres(type);
				if (genres.length > 0) return genres;
			} catch (error) {
				logger.error(`Provider ${provider.id} failed`, toError(error));
			}
		}

		return [];
	});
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

export async function registerSubtitleProvider(
	registered: SubtitleProvider[],
	requireCapability: UseCapability,
	provider: SubtitleProvider,
	context: SubtitleProviderContext,
): Promise<void> {
	requireCapability("subtitleProvider");
	assertEntityRegistrable(registered, provider, "plugin.registration_limit.subtitle_providers", PLUGIN_MAX_SUBTITLE_PROVIDERS);
	// Production initializes subtitle providers in the same phase as metadata
	// providers, before either is used; a failed initialization registers nothing.
	await provider.initialize(context);
	// Recheck synchronously with the push, as for metadata providers: a
	// concurrent registration may have landed while initializing.
	assertEntityRegistrable(registered, provider, "plugin.registration_limit.subtitle_providers", PLUGIN_MAX_SUBTITLE_PROVIDERS);
	registered.push(provider);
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
		const page = clampPluginPageOptions(options, {
			defaultLimit: PLUGIN_MEDIA_DEFAULT_LIMIT,
			maxLimit: PLUGIN_MEDIA_MAX_LIMIT,
		});

		return structuredClone(seededMediaFiles.slice(page.offset, page.offset + page.limit));
	});
}

export function registerMediaAnalyzer(
	registered: MediaAnalyzer[],
	requireCapability: UseCapability,
	analyzer: MediaAnalyzer,
): Promise<void> {
	requireCapability("mediaAnalyzer");
	assertEntityRegistrable(registered, analyzer, "plugin.registration_limit.analyzers", PLUGIN_MAX_MEDIA_ANALYZERS);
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
		const page = clampPluginPageOptions(options, {
			defaultLimit: PLUGIN_METADATA_DEFAULT_LIMIT,
			maxLimit: PLUGIN_METADATA_MAX_LIMIT,
		});

		return structuredClone([...metadataItems.values()].slice(page.offset, page.offset + page.limit));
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

const PLUGIN_ROUTE_METHOD_SET: ReadonlySet<string> = new Set(PLUGIN_HTTP_METHODS);

/**
 * The production registration gates for one route, in production order — the
 * scope gate first (access, exact duplicate, registration limit), then the
 * registry gate (method, handler, path grammar through the shared SDK
 * grammar) — so a JavaScript plugin's malformed route refuses here with the
 * production code instead of registering and misbehaving at call time.
 * Returns the parsed path segments for the caller's conflict check.
 */
function assertRouteRegistrable(route: PluginHttpRoute, registered: readonly PluginHttpRoute[]): readonly PluginRoutePathSegment[] {
	if (!PLUGIN_ROUTE_ACCESS_LEVEL_SET.has(route.access)) {
		fail("validation", "plugin.route_access_invalid", "Plugin HTTP route access must be declared as 'admin', 'public' or 'user'");
	}
	if (registered.some((existing) => existing.method === route.method && existing.path === route.path)) {
		fail("validation", "plugin.route_duplicate", `Plugin HTTP route ${route.method} ${route.path} is registered more than once`, {
			method: route.method,
			path: route.path,
		});
	}
	if (registered.length >= PLUGIN_MAX_HTTP_ROUTES) {
		fail(
			"validation",
			"plugin.registration_limit.routes",
			`Plugin registration limit of ${PLUGIN_MAX_HTTP_ROUTES} reached (plugin.registration_limit.routes)`,
			{
				limit: PLUGIN_MAX_HTTP_ROUTES,
			},
		);
	}
	if (!PLUGIN_ROUTE_METHOD_SET.has(route.method)) {
		fail("validation", "plugin.route_method_unsupported", "Unsupported plugin HTTP method");
	}
	if (typeof route.handler !== "function") {
		fail("validation", "plugin.route_handler_missing", "Plugin HTTP route handler is required");
	}

	const parsed = parsePluginRoutePath(route.path);
	if (!parsed.ok) {
		fail("validation", parsed.refusal.code, parsed.refusal.message);
	}

	return parsed.segments;
}

export function registerRoute(registered: PluginHttpRoute[], requireCapability: UseCapability, route: PluginHttpRoute): Promise<void> {
	requireCapability(route.access === "public" ? "httpPublicRoute" : "httpRoute");
	const segments = assertRouteRegistrable(route, registered);
	// The conflict check runs last, as in the production registry, where a
	// malformed route refuses before it can conflict with an existing one.
	// Registered routes passed the grammar at registration, so an unparsable
	// entry here (only possible through direct array mutation) never conflicts.
	const conflicts = registered.some((existing) => {
		if (existing.method !== route.method) return false;
		const existingParsed = parsePluginRoutePath(existing.path);

		return existingParsed.ok && pluginRouteSegmentsConflict(existingParsed.segments, segments);
	});
	if (conflicts) {
		fail("validation", "plugin.route_conflict", `Plugin HTTP route conflicts with an existing route: ${route.method} ${route.path}`, {
			method: route.method,
			path: route.path,
		});
	}
	registered.push(route);

	return Promise.resolve();
}

/**
 * The production auth-provider registration gates run through the shared
 * validator (`plugin/validation.ts`), so the test host refuses exactly the
 * definitions production refuses, with the production codes and messages.
 * The stored provider is a frozen copy with trimmed id and name, as in
 * production, so later mutation of the plugin's object cannot rewrite the
 * registration. The test host stores no method descriptors, so the
 * validated (or derived) list is discarded.
 */
function checkedAuthProvider(provider: PluginAuthProvider): PluginAuthProvider {
	const validation = validatePluginAuthProviderRegistration(provider);
	if (!validation.ok) {
		fail("validation", validation.refusal.code, validation.refusal.message);
	}

	return validation.provider;
}

export function registerAuthProvider(
	registered: PluginAuthProvider[],
	declareCapability: UseCapability,
	provider: PluginAuthProvider,
): Promise<void> {
	declareCapability("authProvider");
	const checked = checkedAuthProvider(provider);
	if (registered.some((existing) => existing.id === checked.id)) {
		fail("conflict", "plugin.auth_provider_duplicate", `Plugin auth provider ${checked.id} is already registered`, {
			provider: checked.id,
		});
	}
	registered.push(checked);

	return Promise.resolve();
}

export function registerAccessPolicy(registered: PluginAccessPolicy[], requireCapability: UseCapability, policy: PluginAccessPolicy): void {
	requireCapability("accessPolicy");
	if (!policy.id.trim()) fail("validation", "plugin.access_policy_id_required", "An access policy needs a non-empty id");
	if (registered.some((registeredPolicy) => registeredPolicy.id === policy.id)) {
		fail("conflict", "plugin.access_policy_duplicate", `Access policy "${policy.id}" is already registered`, { policy: policy.id });
	}
	registered.push(policy);
}

export function registerNotificationChannel(
	registered: PluginNotificationChannel[],
	requireCapability: UseCapability,
	channel: PluginNotificationChannel,
): void {
	requireCapability("notificationChannel");
	if (registered.some((existing) => existing.id === channel.id)) {
		fail("conflict", "plugin.notification_channel.duplicate", `Notification channel '${channel.id}' is already registered`, {
			pluginId: TEST_PLUGIN_ID,
			channelId: channel.id,
		});
	}
	registered.push(channel);
}

export interface NotificationCreateContext {
	runBeforeNotificationCreate: (candidate: NotificationCreationCandidate) => Promise<NotificationCreationCandidate>;
	/** Records one stored notification against today's quota; refuses with `plugin.notifications.rate_limited` when it is spent. */
	consumeNotificationSlot: () => void;
}

/** Server notification types a plugin may not mint, using the shared SDK vocabulary and prefix rule. */
function assertPluginNotificationType(type: string): void {
	if (isReservedPluginNotificationType(type)) {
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

	if (!(isRecord(left) && isRecord(right))) return false;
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
	requireCapability: UseCapability,
	context: NotificationCreateContext,
	notification: PluginNotification,
): Promise<void> {
	requireCapability("notification");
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
	requireCapability: UseCapability,
	context: NotificationCreateContext,
	notification: PluginAdminNotification,
): Promise<void> {
	requireCapability("notification");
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
	requireCapability: UseCapability,
	event: TEvent,
	handler: PluginEventHandler<TEvent>,
): void {
	requireCapability("eventHandler");
	const handlers = eventHandlers.get(event) ?? new Set<ErasedEventHandler>();
	handlers.add(handler);
	eventHandlers.set(event, handlers);
}

/**
 * The production profile-policy rule default gates run through the shared
 * validator (`plugin/validation.ts`): the default must pass the rule's own
 * validation, in production order, and a mismatch is refused here, not at
 * first use.
 */
function assertProfilePolicyRuleDefault(rule: PluginPolicyRuleInput): void {
	const refusal = validatePluginProfilePolicyRuleDefault(rule);
	if (refusal !== null) {
		fail("validation", refusal.code, refusal.message, { key: rule.key });
	}
}

export function defineProfilePolicyRule(
	defined: PluginPolicyRuleInput[],
	requireCapability: UseCapability,
	rule: PluginPolicyRuleInput,
): string {
	requireCapability("profilePolicy");
	assertProfilePolicyRuleDefault(rule);
	if (defined.some((existing) => existing.key === rule.key)) {
		fail("validation", "profile_policy.rule_duplicate", "Profile policy rule is already defined", { key: rule.key });
	}
	const stored: PluginPolicyRuleInput = {
		...rule,
		default: Array.isArray(rule.default) ? [...rule.default] : rule.default,
		...(rule.options ? { options: [...rule.options] } : {}),
		...(rule.label ? { label: rule.label.slice(0, PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH) } : {}),
		...(rule.description ? { description: rule.description.slice(0, PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH) } : {}),
	};
	defined.push(stored);

	return `plugin.${TEST_PLUGIN_ID}.${rule.key}`;
}

/** Core rule defaults, mirroring the server registry (`profile-policy-rules.registry.ts` there). */
const CORE_PROFILE_POLICY_RULE_DEFAULTS = {
	[CORE_POLICY_RULE_KEYS.restrictRatings]: false,
	[CORE_POLICY_RULE_KEYS.allowedRatings]: [],
	[CORE_POLICY_RULE_KEYS.includeUnrated]: true,
	[CORE_POLICY_RULE_KEYS.blockPlayback]: false,
	[CORE_POLICY_RULE_KEYS.blockDownloads]: false,
	[CORE_POLICY_RULE_KEYS.blockProfileCreation]: false,
	[CORE_POLICY_RULE_KEYS.lockSwitching]: false,
} satisfies Record<CorePolicyRuleKey, ProfilePolicyRuleValue>;

export function readProfilePolicies(
	rulesByProfile: Map<string, EffectiveProfilePolicy["rules"]>,
	identitiesByProfile: ReadonlyMap<string, { id: string; name: string }>,
	defined: readonly PluginPolicyRuleInput[],
	gated: Gated,
	profileId: string,
	requestContext: () => { profileId?: string | undefined; user?: { id: string } | undefined; isPublic?: boolean | undefined } | undefined,
): Promise<EffectiveProfilePolicy> {
	return gated("profilePolicy", () => {
		// The server's request scoping: a background call (no context) is trusted
		// plugin code and may name any profile; a request-bound call must act for
		// its own profile — public, user-less or profile-less requests refuse
		// with `plugin.profile_policy_context_required`, another profile with
		// `plugin.profile_policy_profile_forbidden`.
		const context = requestContext();
		if (context !== undefined) {
			if (context.isPublic || !context.user?.id || !context.profileId) {
				fail("forbidden", "plugin.profile_policy_context_required", "Plugin profile policy requires a profile-bound request");
			}
			if (profileId !== context.profileId) {
				fail("forbidden", "plugin.profile_policy_profile_forbidden", "Plugin profile policy profile differs from the request profile");
			}
		}
		// Production resolves stored values over every defined rule's default;
		// here the core defaults seed the result, the plugin's defined rules
		// layer over them, and the seeded per-profile rules play the stored
		// values that win last. A seeded key no core or defined rule owns is
		// dropped, as production's resolve emits defined rules only; the seed
		// map itself is untouched, so defining the rule later revives it.
		const rules: EffectiveProfilePolicy["rules"] = {};
		for (const [key, value] of Object.entries(CORE_PROFILE_POLICY_RULE_DEFAULTS)) {
			rules[key] = Array.isArray(value) ? [...value] : value;
		}
		for (const rule of defined) {
			rules[`plugin.${TEST_PLUGIN_ID}.${rule.key}`] = Array.isArray(rule.default) ? [...rule.default] : rule.default;
		}
		for (const [key, value] of Object.entries(rulesByProfile.get(profileId) ?? {})) {
			if (!Object.hasOwn(rules, key)) continue;
			rules[key] = Array.isArray(value) ? [...value] : value;
		}

		const identity = identitiesByProfile.get(profileId);

		return { id: identity?.id ?? null, name: identity?.name ?? null, rules };
	});
}

/** What one `host.http.fetch` call may consult: where calls are recorded and who may answer them. */
export interface HttpFetchContext {
	captures: PluginTestHostHttpCapture[];
	responders: readonly PluginTestHostHttpResponder[];
	/** The quota/host gate, run after recording and before any responder answers — a refusal spends quota like the server. */
	assertRequestAllowed?: ((capture: PluginTestHostHttpCapture) => void) | undefined;
}

const DEFAULT_PROTOCOL_PORTS: Readonly<Record<string, string>> = { "http:": "80", "https:": "443" };
const EXPLICIT_PORT = /:\d+$/;

function effectivePort(url: URL): string {
	if (url.port !== "") return url.port;

	return DEFAULT_PROTOCOL_PORTS[url.protocol] ?? "";
}

/** One manifest host grant: a hostname, plus a scheme and/or port only when the entry writes them (the server's reading). */
function parseDeclaredHost(entry: string): { hostname: string; protocol?: string | undefined; port?: string | undefined } | undefined {
	const trimmed = entry.trim();
	if (trimmed === "") return undefined;

	const schemeEnd = trimmed.indexOf("://");
	const authority = schemeEnd === -1 ? trimmed : trimmed.slice(schemeEnd + 3);
	const hostPort = authority.split("/")[0] ?? "";

	let url: URL;
	try {
		url = new URL(schemeEnd === -1 ? `https://${trimmed}` : trimmed);
	} catch {
		return undefined;
	}

	const hostname = url.hostname.toLowerCase();
	if (hostname === "") return undefined;

	return {
		hostname,
		protocol: schemeEnd === -1 ? undefined : url.protocol,
		port: EXPLICIT_PORT.test(hostPort) ? effectivePort(url) : undefined,
	};
}

/**
 * Whether `url` is covered by the declared hosts, with the server's matching:
 * a grant covers its hostname and subdomains; a written scheme or port must
 * match (an omitted port reads as the scheme default), an omitted one matches
 * any. An empty list grants nothing; a malformed entry grants nothing.
 */
export function isDeclaredHttpHostAllowed(url: URL, declaredHosts: readonly string[]): boolean {
	if (declaredHosts.length === 0) return false;

	const hostname = url.hostname.toLowerCase();
	const port = effectivePort(url);

	return declaredHosts.some((entry) => {
		const declared = parseDeclaredHost(entry);
		if (!declared) return false;
		if (!(hostname === declared.hostname || hostname.endsWith(`.${declared.hostname}`))) return false;
		if (declared.protocol !== undefined && declared.protocol !== url.protocol) return false;

		return declared.port === undefined || declared.port === port;
	});
}

/** The caller's body as capture text; a stream is left unconsumed (and reads empty) rather than drained here. */
async function httpCaptureBody(body: BodyInit): Promise<string> {
	if (typeof body === "string") return body;
	if (body instanceof URLSearchParams) return body.toString();
	if (body instanceof ReadableStream) return "";

	return await new Response(body).text();
}

async function resolveHttpCapture(input: RequestInfo | URL, init: RequestInit | undefined): Promise<PluginTestHostHttpCapture> {
	const fromRequest = input instanceof Request ? input : undefined;
	let url: string;
	if (fromRequest) url = fromRequest.url;
	else if (input instanceof URL) url = input.href;
	else if (typeof input === "string") url = input;
	else url = input.url;
	const method = (init?.method ?? fromRequest?.method ?? "GET").toUpperCase();
	const headers = new Headers(fromRequest?.headers);
	for (const [name, value] of new Headers(init?.headers).entries()) headers.set(name, value);

	let body = "";
	const initBody = init?.body;
	if (initBody !== undefined && initBody !== null) {
		body = await httpCaptureBody(initBody);
	} else if (fromRequest) {
		try {
			body = await fromRequest.clone().text();
		} catch {
			body = "";
		}
	}

	return { url, method, headers: Object.fromEntries(headers.entries()), body };
}

function abortReason(signal: AbortSignal): unknown {
	return signal.reason ?? new DOMException("Request aborted", "AbortError");
}

/** The signal a `fetch` call actually runs with: the init signal wins, else the `Request`'s own. */
function fetchSignal(input: RequestInfo | URL, init: RequestInit | undefined): AbortSignal | undefined {
	return init?.signal ?? (input instanceof Request ? input.signal : undefined);
}

/**
 * Races one responder against the caller's abort, like production `fetch`:
 * an aborted signal rejects with its reason instead of answering.
 */
async function answerUnlessAborted<T>(signal: AbortSignal | undefined, answer: Promise<T>): Promise<T> {
	if (signal?.aborted) throw abortReason(signal);
	if (!signal) return answer;

	let onAbort: (() => void) | undefined;
	const aborted = new Promise<never>((_resolve, reject) => {
		onAbort = () => reject(abortReason(signal));
		signal.addEventListener("abort", onAbort, { once: true });
	});
	try {
		return await Promise.race([answer, aborted]);
	} finally {
		if (onAbort) signal.removeEventListener("abort", onAbort);
	}
}

/**
 * Records every outbound call, then answers it from the first matching
 * programmed responder. An unprogrammed call rejects instead of inventing an
 * empty success, so a broken url or credential fails the test here — and the
 * recorded call still shows what was attempted. Like production `fetch`, an
 * aborted signal rejects with its reason: already aborted it never reaches
 * the network, so nothing is recorded; aborted mid-flight the recorded call
 * stays (the attempt happened) and the answer is dropped.
 */
export async function fetchHttp(gated: Gated, context: HttpFetchContext, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	const signal = fetchSignal(input, init);
	if (signal?.aborted) throw abortReason(signal);

	const capture = await gated("httpFetch", () => resolveHttpCapture(input, init));
	if (signal?.aborted) throw abortReason(signal);

	context.captures.push(capture);
	context.assertRequestAllowed?.(capture);
	for (const responder of context.responders) {
		if (signal?.aborted) throw abortReason(signal);

		const answer = await answerUnlessAborted(signal, Promise.resolve(responder(capture)));
		if (answer === undefined) continue;
		if (answer instanceof Response) {
			try {
				return answer.clone();
			} catch {
				return answer;
			}
		}

		return new Response(answer.body ?? null, {
			status: answer.status ?? 200,
			...(answer.headers === undefined ? {} : { headers: answer.headers }),
		});
	}

	return unsupported("httpFetch");
}
