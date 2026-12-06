/**
 * One access decision. The expected pairs are `stream` with `play`, `download` with `download` and `subtitle` with
 * `read`. The action type is wider than those pairs so that older contexts (`download` with `play`) stay valid.
 */
export interface PluginAccessContext {
	userId: string;
	profileId?: string | undefined;
	resource: "stream" | "download" | "subtitle";
	action: "play" | "download" | "read";
	mediaFileId?: string | undefined;
}

export interface PluginAccessDenial {
	allowed: false;
	code: string;
	message: string;
}

export interface PluginAccessPolicy {
	id: string;
	beforeAccess(context: Readonly<PluginAccessContext>): PluginAccessDenial | undefined | Promise<PluginAccessDenial | undefined>;
}

export interface PluginAccess {
	register(policy: PluginAccessPolicy): void;
}
