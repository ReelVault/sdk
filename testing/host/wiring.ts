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
import { unsupportedMediaWrite, unsupportedMetadataWrite } from "../helpers";
import { createHistoryCapability } from "./history";
import { registerAuthProvider } from "./registries";

/** The host state the capability wiring reads and the optional capabilities it fills. */
export interface CapabilityWiringContext {
	hasCapability(capability: PluginCapabilityName): boolean;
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
	/** The profile bound to the simulated request, read live so `setRequestProfile` can rebind or clear it. */
	historyRequestProfile: () => string | undefined;
	metadataItems: ReadonlyMap<string, MetadataItem>;
}

/** Installs the capabilities that exist only when the manifest declares them. */
export function wireCapabilities(context: CapabilityWiringContext, deps: CapabilityWiringDeps): void {
	if (context.hasCapability("mediaWrite")) context.mediaWrite = unsupportedMediaWrite();
	if (context.hasCapability("metadataWrite")) context.metadataWrite = unsupportedMetadataWrite();
	if (context.hasCapability("historyRead")) {
		context.history = createHistoryCapability({
			gated: deps.gated,
			entries: deps.historyEntries,
			requestProfile: deps.historyRequestProfile,
			metadataItems: deps.metadataItems,
		});
	}
	if (context.hasCapability("authProvider")) {
		context.authProviders = {
			register: (provider: PluginAuthProvider): Promise<void> =>
				registerAuthProvider(context.registeredAuthProviders, (capability) => context.useCapability(capability), provider),
		};
	}
	if (context.hasCapability("playbackAuthorize")) {
		context.playback = {
			authorize: (authorizeContext) =>
				deps.gated("playbackAuthorize", () => {
					context.playbackAuthorizations.push({ sessionId: authorizeContext.sessionId, allowed: true });

					return { allowed: true };
				}),
			terminate: (sessionId, reason) =>
				deps.gated("playbackAuthorize", () => {
					context.playbackTerminations.push({ sessionId, reason });

					return false;
				}),
		};
	}
}
