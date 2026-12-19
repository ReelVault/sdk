import type { Logger } from "../../common/logger";
import { isRecord } from "../../common/type.utils";
import type {
	BeforeArtifactCreateHook,
	BeforeDownloadQueueHook,
	BeforeLibraryCreateHook,
	BeforeMediaRecognitionHook,
	BeforeMetadataSaveHook,
	BeforeNotificationCreateHook,
	BeforeProfileCreateHook,
	BeforeSeekHook,
	BeforeSettingsUpdateHook,
	BeforeStreamInitHook,
	BeforeUserCreateHook,
	BeforeUserDeleteHook,
	BeforeUserLoginHook,
	BeforeUserRegisterHook,
	PluginHooks,
	UserDeletionCandidate,
	UserLoginCandidate,
} from "../../plugin/hooks";
import { PluginHookRejection } from "../../plugin/hooks";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail, PluginTestHostError } from "../errors";
import { deepFreeze, TEST_PLUGIN_ID, toError, withTimeout } from "../helpers";

/** One candidate handed to a hook, frozen and cloned before it is seen. */
export type Hook<TCandidate> = (context: {
	readonly candidate: Readonly<TCandidate>;
}) => TCandidate | undefined | Promise<TCandidate | undefined>;

export interface HooksCapabilityContext {
	useCapability(capability: PluginCapabilityName): void;
	beforeArtifactCreateHooks: Set<BeforeArtifactCreateHook>;
	beforeMediaRecognitionHooks: Set<BeforeMediaRecognitionHook>;
	beforeMetadataSaveHooks: Set<BeforeMetadataSaveHook>;
	beforeUserRegisterHooks: Set<BeforeUserRegisterHook>;
	beforeUserLoginHooks: Set<Hook<UserLoginCandidate>>;
	beforeUserCreateHooks: Set<BeforeUserCreateHook>;
	beforeUserDeleteHooks: Set<Hook<UserDeletionCandidate>>;
	beforeProfileCreateHooks: Set<BeforeProfileCreateHook>;
	beforeStreamInitHooks: Set<BeforeStreamInitHook>;
	beforeSeekHooks: Set<BeforeSeekHook>;
	beforeDownloadQueueHooks: Set<BeforeDownloadQueueHook>;
	beforeNotificationCreateHooks: Set<BeforeNotificationCreateHook>;
	beforeLibraryCreateHooks: Set<BeforeLibraryCreateHook>;
	beforeSettingsUpdateHooks: Set<BeforeSettingsUpdateHook>;
}

export function createHooksCapability(context: HooksCapabilityContext): PluginHooks {
	return {
		beforeArtifactCreate: (handler: BeforeArtifactCreateHook): void => {
			context.useCapability("eventHandler");
			context.beforeArtifactCreateHooks.add(handler);
		},
		beforeMediaRecognition: (handler: BeforeMediaRecognitionHook): void => {
			context.useCapability("eventHandler");
			context.beforeMediaRecognitionHooks.add(handler);
		},
		beforeMetadataSave: (handler: BeforeMetadataSaveHook): void => {
			context.useCapability("eventHandler");
			context.beforeMetadataSaveHooks.add(handler);
		},
		beforeUserRegister: (handler: BeforeUserRegisterHook): void => {
			context.useCapability("eventHandler");
			context.beforeUserRegisterHooks.add(handler);
		},
		beforeUserLogin: (handler: BeforeUserLoginHook): void => {
			context.useCapability("eventHandler");
			// A read-only hook returns nothing; the adapter hands the same candidate back, so it is unchanged.
			context.beforeUserLoginHooks.add(async ({ candidate }) => {
				await handler({ candidate });

				return candidate;
			});
		},
		beforeUserCreate: (handler: BeforeUserCreateHook): void => {
			context.useCapability("eventHandler");
			context.beforeUserCreateHooks.add(handler);
		},
		beforeUserDelete: (handler: BeforeUserDeleteHook): void => {
			context.useCapability("eventHandler");
			// A read-only hook returns nothing; the adapter hands the same candidate back, so it is unchanged.
			context.beforeUserDeleteHooks.add(async ({ candidate }) => {
				await handler({ candidate });

				return candidate;
			});
		},
		beforeProfileCreate: (handler: BeforeProfileCreateHook): void => {
			context.useCapability("eventHandler");
			context.beforeProfileCreateHooks.add(handler);
		},
		beforeStreamInit: (handler: BeforeStreamInitHook): void => {
			context.useCapability("eventHandler");
			context.beforeStreamInitHooks.add(handler);
		},
		beforeSeek: (handler: BeforeSeekHook): void => {
			context.useCapability("eventHandler");
			context.beforeSeekHooks.add(handler);
		},
		beforeDownloadQueue: (handler: BeforeDownloadQueueHook): void => {
			context.useCapability("eventHandler");
			context.beforeDownloadQueueHooks.add(handler);
		},
		beforeNotificationCreate: (handler: BeforeNotificationCreateHook): void => {
			context.useCapability("eventHandler");
			context.beforeNotificationCreateHooks.add(handler);
		},
		beforeLibraryCreate: (handler: BeforeLibraryCreateHook): void => {
			context.useCapability("eventHandler");
			context.beforeLibraryCreateHooks.add(handler);
		},
		beforeSettingsUpdate: (handler: BeforeSettingsUpdateHook): void => {
			context.useCapability("eventHandler");
			context.beforeSettingsUpdateHooks.add(handler);
		},
	};
}

/**
 * Fields each hook may change, mirroring the production call sites'
 * `assertHookChangesAllowed` lists (`plugin.hooks.ts` on the server).
 * `beforeArtifactCreate` and `beforeNotificationCreate` are absent on
 * purpose: the test host already refuses their forbidden changes with the
 * production-shaped controls in `artifacts.ts` and `registries.ts`.
 *
 * Refusals carry the production code of the hook's call site where one
 * exists: `beforeMetadataSave` answers `metadata.identity_change` when the
 * candidate's `type`, or its identity's `providerId`/`externalId`, changed
 * and `metadata.invalid_candidate` for any other forbidden change —
 * including a change confined to `identity.entityType`, as in production —
 * and `beforeLibraryCreate` answers `plugin.library_candidate_invalid`.
 * Hooks without a production code keep the generic
 * `plugin.hook_candidate_invalid`. One deliberate deviation:
 * `beforeMediaRecognition` throws here, where production drops the
 * recognition instead of failing it (see `runBeforeMediaRecognition`).
 */

/** Whether a changed `identity` moves the candidate to another external title, as production decides it. */
function isMetadataIdentityChange(original: unknown, changed: unknown): boolean {
	if (!(isRecord(original) && isRecord(changed))) return true;

	return original.providerId !== changed.providerId || original.externalId !== changed.externalId;
}

/** The production refusal code for a forbidden change by one hook, where its call site defines one. */
function hookRefusalCode(hook: string, field: string, originalIdentity?: unknown, changedIdentity?: unknown) {
	if (hook === "beforeMetadataSave") {
		if (field === "type") return "metadata.identity_change";
		if (field === "identity" && isMetadataIdentityChange(originalIdentity, changedIdentity)) return "metadata.identity_change";

		return "metadata.invalid_candidate";
	}
	if (hook === "beforeLibraryCreate") return "plugin.library_candidate_invalid";

	return "plugin.hook_candidate_invalid";
}

const HOOK_MUTABLE_FIELDS: Readonly<Record<string, readonly string[]>> = {
	beforeMetadataSave: ["title", "originalTitle", "overview", "tagline", "releaseDate", "artwork"],
	beforeMediaRecognition: ["title", "year", "season", "episode", "episodeEnd"],
	beforeUserRegister: ["email", "name"],
	beforeUserLogin: [],
	beforeUserCreate: ["name", "role"],
	beforeUserDelete: [],
	beforeProfileCreate: ["name"],
	beforeStreamInit: ["mode", "maxBitrate", "audioStreamIndex", "subtitleId"],
	beforeSeek: ["position"],
	beforeDownloadQueue: ["quality"],
	beforeLibraryCreate: ["name", "paths"],
	beforeSettingsUpdate: ["changes"],
};

/** Runs every registered hook in order; a failing or hanging hook is logged and skipped, as in production. */
export async function runPluginHook<TCandidate>(
	name: string,
	hooks: ReadonlySet<Hook<TCandidate>>,
	candidate: TCandidate,
	options: { timeoutMs: number; logger: Logger },
): Promise<TCandidate> {
	let transformed = candidate;
	for (const hook of hooks) {
		const frozen = deepFreeze(structuredClone(transformed));
		try {
			const result = await withTimeout(() => hook({ candidate: frozen }), options.timeoutMs);
			if (result !== undefined) transformed = result;
		} catch (error) {
			if (error instanceof PluginHookRejection) {
				throw new PluginTestHostError("forbidden", "plugin.hook_rejected", error.message, error, {
					hook: name,
					plugin: TEST_PLUGIN_ID,
				});
			}
			options.logger.error(`Plugin ${name} hook failed`, toError(error));
		}
	}

	const mutableFields = HOOK_MUTABLE_FIELDS[name];
	if (mutableFields !== undefined) assertHookChangesAllowed(name, candidate, transformed, mutableFields);

	return transformed;
}

/** Refuses a hook result that changed any field outside `mutableFields`, as the production call sites do. */
function assertHookChangesAllowed(hook: string, original: unknown, changed: unknown, mutableFields: readonly string[]): void {
	if (changed === original) return;
	if (typeof original !== "object" || original === null || typeof changed !== "object" || changed === null) return;

	const refuse = (field: string): never =>
		fail(
			"validation",
			hookRefusalCode(hook, field, Reflect.get(original, field), Reflect.get(changed, field)),
			`Plugin ${hook} hook returned an invalid ${field}`,
			{ hook, field },
		);

	// Production decides the metadata identity (`type`, then the identity's
	// providerId/externalId) before every other field, so a hook that changed
	// both `type` and `identity.entityType` refuses as an identity change,
	// whatever order the candidate's keys are in here.
	if (hook === "beforeMetadataSave") {
		for (const field of ["type", "identity"]) {
			if (mutableFields.includes(field)) continue;
			if (valuesEqual(Reflect.get(original, field), Reflect.get(changed, field))) continue;

			refuse(field);
		}
	}

	for (const field of Object.keys(original)) {
		if (mutableFields.includes(field)) continue;
		if (valuesEqual(Reflect.get(original, field), Reflect.get(changed, field))) continue;

		refuse(field);
	}

	for (const field of Object.keys(changed)) {
		if (Object.hasOwn(original, field) || mutableFields.includes(field)) continue;
		if (Reflect.get(changed, field) === undefined) continue;

		refuse(field);
	}
}

/** Deep equality for the plain-data candidates hooks receive (hooks run on clones, so identity never proves "unchanged"). */
function valuesEqual(left: unknown, right: unknown, seen = new WeakMap<object, WeakSet<object>>()): boolean {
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
			left.every((value, index) => valuesEqual(value, right[index], seen))
		);
	}

	if (!(isRecord(left) && isRecord(right))) return false;

	return (
		Object.keys(left).length === Object.keys(right).length &&
		Object.keys(left).every((key) => Object.hasOwn(right, key) && valuesEqual(left[key], right[key], seen))
	);
}
