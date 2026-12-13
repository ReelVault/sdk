import type { Announcement } from "@sdk/common/announcement";
import { BaseResource } from "../core/base-resource";
import { ReelVaultError } from "../core/errors";

export class AnnouncementClient extends BaseResource {
	/** Public: the active announcement, or `null` when none is published (the server answers `404`). */
	async get(): Promise<Announcement | null> {
		try {
			return await this._get<Announcement>("/announcement");
		} catch (error) {
			if (error instanceof ReelVaultError && error.status === 404) return null;
			throw error;
		}
	}
}
