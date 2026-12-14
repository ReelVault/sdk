import { BaseResource } from "../core/base-resource";
import { ReelVaultValidationError } from "../core/errors";

const HTTP_PROTOCOL_REGEX = /^http/;

export class EventsClient extends BaseResource {
	/**
	 * Returns the absolute WebSocket URL for real-time events.
	 * Converts the configured `baseUrl` (http/https) to ws/wss and appends `/v1/events/ws`.
	 * The socket always negotiates the compact envelope (`compact=1`), so frames
	 * carry only `data` / `timestamp`.
	 * The URL carries no credentials: a browser socket can set no headers and
	 * relies on the same-origin session cookie, while a native caller must
	 * attach the `Cookie` header itself when opening the socket.
	 *
	 * A non-finite `since` (`NaN`/`Infinity`) refuses with
	 * `ReelVaultValidationError` (path `since`) instead of going out as
	 * `since=NaN`: silently dropping the resync cursor would replay from the
	 * start or skip the gap without the caller noticing.
	 */
	getWebSocketUrl(query?: { profileId?: string | undefined; since?: number | undefined; scope?: string | undefined }): string {
		const url = this.apiUrl("/events/ws");
		url.protocol = url.protocol.replace(HTTP_PROTOCOL_REGEX, "ws");
		if (query?.since !== undefined && !Number.isFinite(query.since)) {
			throw new ReelVaultValidationError(
				[{ path: "since", message: 'Query parameter "since" must be a finite number', value: query.since }],
				{ url: url.toString() },
			);
		}
		if (query?.profileId) {
			url.searchParams.set("profileId", query.profileId);
		}
		if (query?.since !== undefined) {
			url.searchParams.set("since", String(query.since));
		}
		if (query?.scope) {
			url.searchParams.set("scope", query.scope);
		}
		url.searchParams.set("compact", "1");

		return url.toString();
	}
}
