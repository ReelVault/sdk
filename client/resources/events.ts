import { BaseResource } from "../core/base-resource";

const HTTP_PROTOCOL_REGEX = /^http/;

export class EventsClient extends BaseResource {
	/**
	 * Returns the absolute WebSocket URL for real-time events.
	 * Converts the configured `baseUrl` (http/https) to ws/wss and appends `/v1/events/ws`.
	 */
	getWebSocketUrl(query?: {
		profileId?: string | undefined;
		since?: number | undefined;
		scope?: string | undefined;
		/** Opt in to the compact envelope (no duplicated `payload` / `occurredAt`). */
		compact?: boolean | undefined;
	}): string {
		const url = this.apiUrl("/events/ws");
		url.protocol = url.protocol.replace(HTTP_PROTOCOL_REGEX, "ws");
		if (query?.profileId) {
			url.searchParams.set("profileId", query.profileId);
		}
		if (query?.since !== undefined) {
			url.searchParams.set("since", String(query.since));
		}
		if (query?.scope) {
			url.searchParams.set("scope", query.scope);
		}
		if (query?.compact === true) {
			url.searchParams.set("compact", "1");
		}

		return url.toString();
	}
}
