import type { Logger } from "../../common/logger";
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
	BeforeUserLoginHook,
	BeforeUserRegisterHook,
	PluginHooks,
	UserLoginCandidate,
} from "../../plugin/hooks";
import { PluginHookRejection } from "../../plugin/hooks";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { PluginTestHostError } from "../errors";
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

	return transformed;
}
