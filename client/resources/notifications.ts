import type { SuccessResponse } from "@sdk/common/api";
import type {
	Notification,
	PushDeviceListResponse,
	PushDeviceRegistration,
	RegisterPushDeviceRequest,
} from "@sdk/common/notification.types";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import { BaseResource } from "../core/base-resource";

export class NotificationsClient extends BaseResource {
	getPage(query: PaginationQuery & { unreadOnly?: boolean; type?: string } = {}): Promise<PaginatedResponse<Notification>> {
		return this._get("/notifications/page", { query });
	}

	getAll(query: { unreadOnly?: boolean } = {}): Promise<Notification[]> {
		return this._get("/notifications", { query });
	}

	getUnreadCount(): Promise<{ count: number }> {
		return this._get("/notifications/unread-count");
	}

	markRead(id: string): Promise<{ success: true }> {
		return this._patch(`/notifications/${id}`, { body: { read: true } });
	}

	/** Marks the caller's notifications read; with `type`, only the notifications of that type. */
	markAllRead(type?: string): Promise<{ success: true }> {
		return this._patch("/notifications", { body: { all: true, type } });
	}

	/** Removes one notification from the caller's list. */
	delete(id: string): Promise<{ deleted: number }> {
		return this._delete(`/notifications/${id}`);
	}

	/** Removes up to 200 notifications from the caller's list in one request. */
	deleteMany(ids: string[]): Promise<{ deleted: number }> {
		return this._post("/notifications/delete", { body: { ids } });
	}

	/** Registers the phone's push token. Registering a token that already exists updates that device instead. */
	registerDevice(body: RegisterPushDeviceRequest): Promise<PushDeviceRegistration> {
		return this._post("/notifications/devices", { body });
	}

	/** Removes one registered push device, so it stops receiving pushes. */
	unregisterDevice(deviceId: string): Promise<SuccessResponse> {
		return this._delete(`/notifications/devices/${deviceId}`);
	}

	/** The caller's registered push devices. */
	listDevices(): Promise<PushDeviceListResponse> {
		return this._get("/notifications/devices");
	}
}
