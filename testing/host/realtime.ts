import type { PluginRealtime, PluginRealtimeRooms, PluginRoom, PluginRoomMember, PluginRoomOptions } from "../../plugin/realtime";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { TEST_PLUGIN_ID } from "../helpers";
import type { PluginRealtimeCapture, PluginRoomCapture } from "../types";

interface TestRoomMember {
	readonly userId: string;
	readonly profileId?: string | undefined;
	readonly joinedAt: string;
}

export interface TestRoomEntry {
	readonly id: string;
	readonly optionsKey: string;
	readonly members: Map<string, TestRoomMember>;
	readonly api: PluginRoom;
	closed: boolean;
}

/** Stable comparison for idempotent `open`, independent of metadata key order. */
function roomOptionsKey(options: PluginRoomOptions | undefined): string {
	const metadata = Object.entries(options?.metadata ?? {}).toSorted(([left], [right]) => left.localeCompare(right));

	return JSON.stringify({ maxMembers: options?.maxMembers ?? null, metadata });
}

export interface RealtimeCapabilityContext {
	useCapability(capability: PluginCapabilityName): void;
	broadcasts: PluginRealtimeCapture[];
	toUsers: PluginRealtimeCapture[];
	toProfiles: PluginRealtimeCapture[];
	toSessions: PluginRealtimeCapture[];
	roomSends: PluginRoomCapture[];
	roomClosures: Array<{ roomId: string; reason?: string | undefined }>;
	rooms: Map<string, TestRoomEntry>;
	onlineUsers: Set<string>;
}

/** Production namespaces every plugin realtime event with its plugin id. */
function pluginRealtimeType(type: string): string {
	return `plugin:${TEST_PLUGIN_ID}:${type}`;
}

export function createRealtimeCapability(context: RealtimeCapabilityContext): PluginRealtime {
	return {
		broadcast: (type: string, payload: unknown): void => {
			context.useCapability("eventHandler");
			context.broadcasts.push({ type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToUser: (userId: string, type: string, payload: unknown): void => {
			context.useCapability("eventHandler");
			context.toUsers.push({ target: userId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToProfile: (profileId: string, type: string, payload: unknown): void => {
			context.useCapability("eventHandler");
			context.toProfiles.push({ target: profileId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToSession: (sessionId: string, type: string, payload: unknown): void => {
			context.useCapability("eventHandler");
			context.toSessions.push({ target: sessionId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		rooms: createRoomCapability(context),
	};
}

/** In-memory room registry with the same wire shape as the production host. */
function createRoomCapability(context: RealtimeCapabilityContext): PluginRealtimeRooms {
	const liveRoom = (id: string): TestRoomEntry => {
		const room = context.rooms.get(id);
		if (!room || room.closed) fail("not_found", "plugin.room_not_found", `Room "${id}" is not open`, { roomId: id });

		return room;
	};
	return {
		open: (id, options) => {
			context.useCapability("realtimeRooms");
			if (!id.trim()) fail("validation", "plugin.room_id_required", "A room needs a non-empty id");
			const optionsKey = roomOptionsKey(options);
			const existing = context.rooms.get(id);
			if (existing && !existing.closed) {
				if (existing.optionsKey !== optionsKey) {
					fail("conflict", "plugin.room_options_conflict", `Room "${id}" is open with different options`, { roomId: id });
				}

				return existing.api;
			}

			const entry: TestRoomEntry = {
				id,
				optionsKey,
				members: new Map(),
				closed: false,
				api: {
					id,
					addMember: (member) => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						if (!member.userId.trim()) fail("validation", "plugin.room_user_required", "A room member needs a user id");
						if (room.members.has(member.userId)) return;
						room.members.set(member.userId, {
							userId: member.userId,
							...(member.profileId === undefined ? {} : { profileId: member.profileId }),
							joinedAt: new Date().toISOString(),
						});
					},
					removeMember: (userId) => {
						context.useCapability("realtimeRooms");
						liveRoom(id).members.delete(userId);
					},
					members: () => {
						context.useCapability("realtimeRooms");

						return [...liveRoom(id).members.values()].map(
							(member): PluginRoomMember => ({
								userId: member.userId,
								...(member.profileId === undefined ? {} : { profileId: member.profileId }),
								joinedAt: member.joinedAt,
								online: context.onlineUsers.has(member.userId),
							}),
						);
					},
					send: (type, payload) => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						context.roomSends.push({
							type: pluginRealtimeType("room"),
							payload: { roomId: id, type, data: payload },
							targets: [...room.members.keys()],
						});
					},
					close: (reason) => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						room.closed = true;
						context.rooms.delete(id);
						context.roomClosures.push({ roomId: id, ...(reason === undefined ? {} : { reason }) });
					},
				},
			};
			context.rooms.set(id, entry);

			return entry.api;
		},
		get: (id) => {
			context.useCapability("realtimeRooms");
			const room = context.rooms.get(id);

			return room && !room.closed ? room.api : undefined;
		},
		list: () => {
			context.useCapability("realtimeRooms");

			return [...context.rooms.values()].filter((room) => !room.closed).map((room) => room.api);
		},
	};
}
