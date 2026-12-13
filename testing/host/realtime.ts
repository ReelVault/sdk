import {
	PLUGIN_ROOM_MAX_MEMBERS,
	PLUGIN_ROOM_MAX_MESSAGE_BYTES,
	PLUGIN_ROOM_MAX_PER_PLUGIN,
	PLUGIN_ROOM_MESSAGES_PER_MINUTE,
	PLUGIN_ROOM_TTL_MS,
} from "../../common/plugin-runtime-limits";
import type { PluginRealtime, PluginRealtimeRooms, PluginRoom, PluginRoomMember, PluginRoomOptions } from "../../plugin/realtime";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { TEST_PLUGIN_ID, toError } from "../helpers";
import type { PluginRealtimeCapture, PluginRoomCapture } from "../types";

const ROOM_RATE_WINDOW_MS = 60_000;
const utf8 = new TextEncoder();

interface TestRoomMember {
	readonly userId: string;
	readonly profileId?: string | undefined;
	readonly joinedAt: string;
}

export interface TestRoomEntry {
	readonly id: string;
	readonly optionsKey: string;
	readonly maxMembers: number;
	readonly members: Map<string, TestRoomMember>;
	readonly api: PluginRoom;
	closed: boolean;
	lastActiveAt: number;
	windowStart: number;
	windowCount: number;
}

/** Stable comparison for idempotent `open`, independent of metadata key order. */
function roomOptionsKey(options: PluginRoomOptions | undefined): string {
	const metadata = Object.entries(options?.metadata ?? {}).toSorted(([left], [right]) => left.localeCompare(right));
	let key: string | undefined;
	try {
		key = JSON.stringify({ maxMembers: options?.maxMembers ?? null, metadata });
	} catch (cause) {
		fail("validation", "plugin.room.invalid_options", "Plugin room metadata must be JSON-serializable", toError(cause));
	}

	return key;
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
	now: () => number;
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

/**
 * In-memory room registry with the same wire shape, limits and error codes as
 * the production host: bounded rooms, members, message size and rate, a
 * sliding inactivity expiry, and one serialization of every message before
 * it is captured (captured payloads are parsed back from that serialization,
 * so they match the wire form and are never the caller's object).
 */
function createRoomCapability(context: RealtimeCapabilityContext): PluginRealtimeRooms {
	const purgeExpired = (): void => {
		const now = context.now();
		for (const [roomId, room] of context.rooms) {
			if (now - room.lastActiveAt < PLUGIN_ROOM_TTL_MS) continue;
			room.closed = true;
			context.rooms.delete(roomId);
		}
	};
	const liveRoom = (id: string): TestRoomEntry => {
		purgeExpired();
		const room = context.rooms.get(id);
		if (!room || room.closed) {
			fail("not_found", "plugin.room_closed", `Room "${id}" is not open`, { pluginId: TEST_PLUGIN_ID, roomId: id });
		}

		return room;
	};
	return {
		open: (id, options) => {
			context.useCapability("realtimeRooms");
			if (!id.trim()) fail("validation", "plugin.room_id_required", "A room needs a non-empty id");
			const maxMembers = options?.maxMembers ?? PLUGIN_ROOM_MAX_MEMBERS;
			if (!Number.isInteger(maxMembers) || maxMembers < 1 || maxMembers > PLUGIN_ROOM_MAX_MEMBERS) {
				fail("validation", "plugin.room.max_members_invalid", `A room allows 1..${PLUGIN_ROOM_MAX_MEMBERS} members`, {
					maxMembers,
				});
			}
			const optionsKey = roomOptionsKey(options);
			purgeExpired();
			const existing = context.rooms.get(id);
			if (existing && !existing.closed) {
				if (existing.optionsKey !== optionsKey) {
					fail("conflict", "plugin.room.options_conflict", `Room "${id}" is open with different options`, { roomId: id });
				}

				return existing.api;
			}
			if (context.rooms.size >= PLUGIN_ROOM_MAX_PER_PLUGIN) {
				fail("validation", "plugin.room.limit_reached", "Plugin room limit reached", {
					pluginId: TEST_PLUGIN_ID,
					limit: PLUGIN_ROOM_MAX_PER_PLUGIN,
				});
			}

			const now = context.now();
			const entry: TestRoomEntry = {
				id,
				optionsKey,
				maxMembers,
				members: new Map(),
				closed: false,
				lastActiveAt: now,
				windowStart: now,
				windowCount: 0,
				api: {
					id,
					addMember: (member) => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						const joinedAt = context.now();
						room.lastActiveAt = joinedAt;
						if (!member.userId.trim()) fail("validation", "plugin.room_user_required", "A room member needs a user id");
						if (room.members.has(member.userId)) return;
						if (room.members.size >= room.maxMembers) {
							fail("validation", "plugin.room.member_limit", `Room "${id}" is full`, { roomId: id, limit: room.maxMembers });
						}
						room.members.set(member.userId, {
							userId: member.userId,
							...(member.profileId === undefined ? {} : { profileId: member.profileId }),
							joinedAt: new Date(joinedAt).toISOString(),
						});
					},
					removeMember: (userId) => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						room.lastActiveAt = context.now();
						room.members.delete(userId);
					},
					members: () => {
						context.useCapability("realtimeRooms");
						const room = liveRoom(id);
						room.lastActiveAt = context.now();

						return [...room.members.values()].map(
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
						const sentAt = context.now();
						room.lastActiveAt = sentAt;
						// Serialize the whole room message once, like production; the
						// prefix built from the fixed fields bounds the `data` slice.
						let payloadJson: string;
						let dataPrefix: string;
						let data: unknown;
						try {
							payloadJson = JSON.stringify({ roomId: id, type, data: payload });
							dataPrefix = `${JSON.stringify({ roomId: id, type }).slice(0, -1)},"data":`;
							// Capture the wire form, not the caller's object: fields a
							// serialization drops (functions, undefined) stay dropped and
							// dates arrive as strings, exactly as production sends them.
							data = JSON.parse(payloadJson.slice(dataPrefix.length, -1)) as unknown;
						} catch (cause) {
							fail("validation", "plugin.room.invalid_message", "Plugin room message must be JSON-serializable", toError(cause));
						}
						if (!payloadJson.startsWith(dataPrefix)) {
							fail("validation", "plugin.room.invalid_message", "Plugin room message must be JSON-serializable");
						}
						const dataBytes = utf8.encode(payloadJson).length - utf8.encode(dataPrefix).length - 1;
						if (dataBytes > PLUGIN_ROOM_MAX_MESSAGE_BYTES) {
							fail("validation", "plugin.room.message_too_large", "Plugin room message exceeds the size limit", {
								limit: PLUGIN_ROOM_MAX_MESSAGE_BYTES,
							});
						}
						if (sentAt - room.windowStart >= ROOM_RATE_WINDOW_MS) {
							room.windowStart = sentAt;
							room.windowCount = 0;
						}
						if (room.windowCount >= PLUGIN_ROOM_MESSAGES_PER_MINUTE) {
							fail("too_many_requests", "plugin.room.rate_limited", "Plugin room message rate limit reached", {
								limit: PLUGIN_ROOM_MESSAGES_PER_MINUTE,
							});
						}
						room.windowCount++;
						context.roomSends.push({
							type: pluginRealtimeType("room"),
							payload: { roomId: id, type, data },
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
			purgeExpired();
			const room = context.rooms.get(id);

			return room && !room.closed ? room.api : undefined;
		},
		list: () => {
			context.useCapability("realtimeRooms");
			purgeExpired();

			return [...context.rooms.values()].filter((room) => !room.closed).map((room) => room.api);
		},
	};
}
