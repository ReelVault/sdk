import type { SuccessResponse } from "@sdk/common/api";
import type { Page } from "@sdk/common/contract/page";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type {
	Notification,
	NotificationTypesResponse,
	PushDeviceListResponse,
	PushDeviceRegistration,
	RegisterPushDeviceRequest,
} from "@sdk/common/notification.types";
import type { DeletedCountResponse, UnreadNotificationCount } from "@sdk/common/operation-results";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class NotificationsClient extends BaseResource {
	/** One page of the caller's notifications, newest first. `unreadOnly` sends `read=false`. */
	getPage(
		query: PaginationQuery & { unreadOnly?: boolean; type?: string } = {},
		requestOptions?: RequestOptions,
	): Promise<Page<Notification>> {
		const { unreadOnly, ...rest } = query;

		return this._get("/me/notifications", {
			query: { ...rest, ...(unreadOnly ? { read: false } : {}) },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The distinct types among the caller's notifications, sorted — one read instead of paging the list to dedupe. */
	getTypes(requestOptions?: RequestOptions): Promise<NotificationTypesResponse> {
		return this._get("/me/notifications/types", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The number of unread notifications: the `total` of an unread page of one. */
	async getUnreadCount(requestOptions?: RequestOptions): Promise<UnreadNotificationCount> {
		const page = await this.getPage({ page: 1, limit: 1, unreadOnly: true }, requestOptions);

		// No cursor is sent, so the offset page always carries its total.
		return { count: page.total ?? 0 };
	}

	markRead(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this._patch<void>(`/me/notifications/${this.segment(id)}`, {
			body: { read: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Marks the caller's notifications read; with `type`, only the notifications of that type. */
	markAllRead(type?: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post("/me/notifications/bulk-update", {
			body: { all: true, type, patch: { read: true } },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes one notification from the caller's list. */
	delete(id: string, requestOptions?: RequestOptions): Promise<DeletedCountResponse> {
		return this._delete(`/me/notifications/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes up to 200 notifications from the caller's list in one request. */
	deleteMany(ids: string[], requestOptions?: RequestOptions): Promise<DeletedCountResponse> {
		return this._post("/me/notifications/bulk-delete", {
			body: { ids },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Registers the phone's push token. Registering a token that already exists updates that device instead. */
	registerDevice(body: RegisterPushDeviceRequest, requestOptions?: RequestOptions): Promise<PushDeviceRegistration> {
		return this._post("/me/push-devices", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes one registered push device, so it stops receiving pushes. */
	unregisterDevice(deviceId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/push-devices/${this.segment(deviceId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The caller's registered push devices. */
	listDevices(requestOptions?: RequestOptions): Promise<PushDeviceListResponse> {
		return this._get("/me/push-devices", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
