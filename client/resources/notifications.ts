import type { SuccessResponse } from "@sdk/common/api";
import type {
	Notification,
	NotificationTypesResponse,
	PushDeviceListResponse,
	PushDeviceRegistration,
	RegisterPushDeviceRequest,
} from "@sdk/common/notification.types";
import type { DeletedCountResponse, UnreadNotificationCount } from "@sdk/common/operation-results";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import { BaseResource } from "../core/base-resource";

export class NotificationsClient extends BaseResource {
	/** One page of the caller's notifications, newest first. `unreadOnly` sends `read=false`. */
	getPage(query: PaginationQuery & { unreadOnly?: boolean; type?: string } = {}): Promise<PaginatedResponse<Notification>> {
		const { unreadOnly, ...rest } = query;

		return this._get("/me/notifications", { query: { ...rest, ...(unreadOnly ? { read: false } : {}) } });
	}

	/** The distinct types among the caller's notifications, sorted — one read instead of paging the list to dedupe. */
	getTypes(): Promise<NotificationTypesResponse> {
		return this._get("/me/notifications/types");
	}

	/** The number of unread notifications: the `total` of an unread page of one. */
	async getUnreadCount(): Promise<UnreadNotificationCount> {
		const page = await this.getPage({ page: 1, limit: 1, unreadOnly: true });

		return { count: page.total };
	}

	markRead(id: string): Promise<void> {
		return this._patch<void>(`/me/notifications/${this.segment(id)}`, { body: { read: true } });
	}

	/** Marks the caller's notifications read; with `type`, only the notifications of that type. */
	markAllRead(type?: string): Promise<SuccessResponse> {
		return this._post("/me/notifications/bulk-update", { body: { all: true, type, patch: { read: true } } });
	}

	/** Removes one notification from the caller's list. */
	delete(id: string): Promise<DeletedCountResponse> {
		return this._delete(`/me/notifications/${this.segment(id)}`);
	}

	/** Removes up to 200 notifications from the caller's list in one request. */
	deleteMany(ids: string[]): Promise<DeletedCountResponse> {
		return this._post("/me/notifications/bulk-delete", { body: { ids } });
	}

	/** Registers the phone's push token. Registering a token that already exists updates that device instead. */
	registerDevice(body: RegisterPushDeviceRequest): Promise<PushDeviceRegistration> {
		return this._post("/me/push-devices", { body });
	}

	/** Removes one registered push device, so it stops receiving pushes. */
	unregisterDevice(deviceId: string): Promise<void> {
		return this._delete<void>(`/me/push-devices/${this.segment(deviceId)}`);
	}

	/** The caller's registered push devices. */
	listDevices(): Promise<PushDeviceListResponse> {
		return this._get("/me/push-devices");
	}
}
