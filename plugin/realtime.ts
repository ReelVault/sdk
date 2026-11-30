/** A room member as observed by the plugin. `online` reflects live sockets at read time. */
export interface PluginRoomMember {
	readonly userId: string;
	readonly profileId?: string | undefined;
	/** ISO timestamp of membership, stable for the lifetime of the room entry. */
	readonly joinedAt: string;
	readonly online: boolean;
}

/** Bounds and durable state for a room. Rooms themselves are never persisted. */
export interface PluginRoomOptions {
	readonly maxMembers?: number | undefined;
	readonly metadata?: Record<string, unknown> | undefined;
}

/**
 * The payload of every room message. Messages travel on the fixed realtime
 * event `plugin:<pluginId>:room` (never on a plugin-chosen event name).
 */
export interface PluginRoomMessage {
	readonly roomId: string;
	readonly type: string;
	readonly data: unknown;
}

/**
 * One plugin-owned room. `send` fans out on the fixed realtime type
 * `plugin:<pluginId>:room` with payload `{ roomId, type, data }`, to every
 * socket of the room's current members. There is no path to target a user
 * outside the membership list.
 */
export interface PluginRoom {
	readonly id: string;
	addMember(member: { userId: string; profileId?: string | undefined }): void;
	removeMember(userId: string): void;
	members(): readonly PluginRoomMember[];
	/** Emits `{ roomId, type, data }` as `plugin:<pluginId>:room`. */
	send(type: string, payload: unknown): void;
	close(reason?: string): void;
}

/**
 * In-memory room registry scoped by plugin id. Rooms are bounded and expire;
 * durable room state belongs in `host.storage`.
 */
export interface PluginRealtimeRooms {
	/** Idempotent for the same id; conflicting options raise a conflict error. */
	open(id: string, options?: PluginRoomOptions): PluginRoom;
	get(id: string): PluginRoom | undefined;
	list(): readonly PluginRoom[];
}

export interface PluginRealtime {
	broadcast(type: string, payload: unknown): void;
	sendToUser(userId: string, type: string, payload: unknown): void;
	sendToProfile(profileId: string, type: string, payload: unknown): void;
	sendToSession(sessionId: string, type: string, payload: unknown): void;
	/** Room primitive for watch-together plugins; requires the `realtimeRooms` capability. */
	readonly rooms: PluginRealtimeRooms;
}
