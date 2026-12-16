import type { MetadataItem } from "../../common/metadata";
import type { PluginAuthProvider, PluginAuthProviders } from "../../plugin/auth-providers";
import type {
	PluginHistory,
	PluginHistoryEntry,
	PluginMediaWrite,
	PluginMetadataWrite,
	PluginPlaybackAuthorization,
} from "../../plugin/media-write";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { unsupportedMediaWrite, unsupportedMetadataWrite, withTimeout } from "../helpers";
import type { PluginTestHostPlaybackOptions } from "../types";
import { createHistoryCapability } from "./history";
import { registerAuthProvider } from "./registries";

/** The host state the capability wiring reads and the optional capabilities it fills. */
export interface CapabilityWiringContext {
	/** Whether the manifest declares the capability (grant or not — the gated calls refuse an ungranted one like the server). */
	declaresCapability(capability: PluginCapabilityName): boolean;
	useCapability(capability: PluginCapabilityName): void;
	registeredAuthProviders: PluginAuthProvider[];
	playbackAuthorizations: Array<{ sessionId: string; allowed: boolean }>;
	playbackTerminations: Array<{ sessionId: string; reason?: string | undefined }>;
	mediaWrite?: PluginMediaWrite | undefined;
	metadataWrite?: PluginMetadataWrite | undefined;
	history?: PluginHistory | undefined;
	authProviders?: PluginAuthProviders | undefined;
	playback?: PluginPlaybackAuthorization | undefined;
}

/** What the wiring needs beyond the host's public state (history entries are private to the host). */
export interface CapabilityWiringDeps {
	gated: <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;
	historyEntries: PluginHistoryEntry[];
	/** The shared simulated request context, read live so `setRequestContext`/`setRequestProfile` can rebind or clear it. */
	requestContext: () => { profileId?: string | undefined; isPublic?: boolean | undefined } | undefined;
	/** Runs `work` with the simulated request context suspended (`undefined`), restoring it afterwards — the production playback bus's `runWithoutPluginRequestContext`. */
	runWithoutRequestContext: <T>(work: () => Promise<T>) => Promise<T>;
	/** Programmed playback outcomes from `options.playback`; unset keeps the allow/no-termination defaults. */
	playbackOptions?: PluginTestHostPlaybackOptions | undefined;
	/** Budget for one programmed playback authorization, the production access-policy budget the playback bus runs under. */
	accessPolicyTimeoutMs: number;
	metadataItems: ReadonlyMap<string, MetadataItem>;
}

/** Installs the capabilities that exist only when the manifest declares them. */
export function wireCapabilities(context: CapabilityWiringContext, deps: CapabilityWiringDeps): void {
	if (context.declaresCapability("mediaWrite")) context.mediaWrite = unsupportedMediaWrite();
	if (context.declaresCapability("metadataWrite")) context.metadataWrite = unsupportedMetadataWrite();
	if (context.declaresCapability("historyRead")) {
		context.history = createHistoryCapability({
			gated: deps.gated,
			entries: deps.historyEntries,
			requestContext: deps.requestContext,
			metadataItems: deps.metadataItems,
		});
	}
	if (context.declaresCapability("authProvider")) {
		context.authProviders = {
			register: (provider: PluginAuthProvider): Promise<void> =>
				registerAuthProvider(context.registeredAuthProviders, (capability) => context.useCapability(capability), provider),
		};
	}
	if (context.declaresCapability("playbackAuthorize")) {
		let terminateIndex = 0;
		context.playback = {
			authorize: async (authorizeContext) => {
				// Inside the gate on purpose: a throwing or slow programmed authorizer
				// fails closed as `PLUGIN_AUTHORIZE_UNAVAILABLE`, the production bus's
				// denial, while a capability refusal from the gate still rejects.
				const result = await deps.gated("playbackAuthorize", async () => {
					const programmed = deps.playbackOptions?.authorize;
					if (typeof programmed !== "function") return { allowed: true };

					try {
						// Like production, the authorizer runs without the caller's
						// request context (the route's, when called from a handler);
						// the timeout stays inside the suspension so a timed-out
						// authorizer does not leave the context suspended.
						return await deps.runWithoutRequestContext(() => withTimeout(() => programmed(authorizeContext), deps.accessPolicyTimeoutMs));
					} catch {
						return { allowed: false, code: "PLUGIN_AUTHORIZE_UNAVAILABLE" };
					}
				});
				context.playbackAuthorizations.push({ sessionId: authorizeContext.sessionId, allowed: result.allowed });

				return result;
			},
			terminate: (sessionId, reason) =>
				deps.gated("playbackAuthorize", () => {
					context.playbackTerminations.push({ sessionId, reason });
					// Read per call, like `authorize` above, so replacing the
					// programmed queue after construction takes effect; the
					// index still counts calls, and an unset, non-array or
					// exhausted queue keeps the `false` default.
					const terminateResults: readonly boolean[] = Array.isArray(deps.playbackOptions?.terminateResults)
						? deps.playbackOptions.terminateResults
						: [];

					return terminateResults[terminateIndex++] ?? false;
				}),
		};
	}
}
