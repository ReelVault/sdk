import type { PluginAccessContext, PluginAccessDenial, PluginAccessPolicy } from "../../plugin/access";
import { withTimeout } from "../helpers";

/** First denial wins; a throwing or slow policy fails closed, as it does in production. */
export async function checkPluginAccess(
	policies: readonly PluginAccessPolicy[],
	context: PluginAccessContext,
	timeoutMs: number,
): Promise<PluginAccessDenial | undefined> {
	const frozen = Object.freeze({ ...context });
	for (const policy of policies) {
		let denial: PluginAccessDenial | undefined;
		try {
			denial = await withTimeout(() => policy.beforeAccess(frozen), timeoutMs);
		} catch {
			return { allowed: false, code: "PLUGIN_ACCESS_UNAVAILABLE", message: "Access could not be verified" };
		}
		if (denial) return denial;
	}

	return undefined;
}
