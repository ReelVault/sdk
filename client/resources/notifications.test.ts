import { describe, expect, test } from "bun:test";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the notification methods without a pin yet (`getPage`,
 * `markAllRead`, `delete`, `deleteMany` and the push-device methods are pinned
 * in their own files).
 */

describe("notification reads and marks", () => {
	test("getTypes reads the caller's distinct types route", async () => {
		const { client, sent } = recordingClient({ types: ["new_episode", "security"] });

		const result = await client.notifications.getTypes();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/notifications/types`, body: undefined }]);
		expect(result.types).toEqual(["new_episode", "security"]);
	});

	test("getUnreadCount maps the total of an unread page of one to the count", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 1, total: 7, totalPages: 7, hasMore: true });

		const result = await client.notifications.getUnreadCount();

		const url = new URL(sent[0]?.url ?? "");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/notifications");
		expect(url.searchParams.get("page")).toBe("1");
		expect(url.searchParams.get("limit")).toBe("1");
		expect(url.searchParams.get("read")).toBe("false");
		expect(result).toEqual({ count: 7 });
	});

	test("markRead patches the encoded notification route with read true", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.markRead("n/1");

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/notifications/n%2F1`, body: { read: true } }]);
	});
});
