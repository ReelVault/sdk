import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";

export const NotificationSchema = EntitySchema(
	t.Object({
		id: t.String(),
		userId: t.String(),
		profileId: t.Nullable(t.String()),
		type: t.String(),
		title: t.String(),
		message: t.Nullable(t.String()),
		data: t.Record(t.String(), t.Unknown()),
		link: t.Nullable(t.String()),
		readAt: t.Nullable(WireTimestamp),
	}),
	"Notification",
);

export type Notification = typeof NotificationSchema.static;

/** The distinct notification types among the caller's notifications, sorted. Scoped to the caller like the notification list. */
export const NotificationTypesResponseSchema = t.Object({ types: t.Array(t.String()) }, { $id: "NotificationTypesResponse" });

export type NotificationTypesResponse = typeof NotificationTypesResponseSchema.static;

export const NotificationUnreadCountSchema = t.Object({ count: t.Integer({ minimum: 0 }) }, { $id: "NotificationUnreadCount" });

export type NotificationUnreadCount = typeof NotificationUnreadCountSchema.static;

export const CreateNotificationSchema = t.Object(
	{
		userId: t.String(),
		profileId: t.Optional(t.String()),
		type: t.String({ minLength: 1 }),
		title: t.String({ minLength: 1 }),
		message: t.Optional(t.String()),
		data: t.Optional(t.Record(t.String(), t.Unknown())),
		link: t.Optional(t.String()),
	},
	{ $id: "CreateNotification" },
);

export type CreateNotification = typeof CreateNotificationSchema.static;

/** The phone platforms that can hold a push registration. The TV build never registers one. */
export const PushDevicePlatformSchema = t.Union([t.Literal("android"), t.Literal("ios")], { $id: "PushDevicePlatform" });

export type PushDevicePlatform = typeof PushDevicePlatformSchema.static;

/** An Expo push token: `ExpoPushToken[...]` or `ExponentPushToken[...]`. */
const EXPO_PUSH_TOKEN_PATTERN = "^Expo(nent)?PushToken\\[[^\\]]+\\]$";

/** A registered push device. The token itself is never returned. */
export const PushDeviceSchema = t.Object(
	{
		id: t.String(),
		platform: PushDevicePlatformSchema,
		appVersion: t.Nullable(t.String()),
		deviceName: t.Nullable(t.String()),
		/** The profile the device receives profile-scoped notifications for; null for account-level delivery. */
		profileId: t.Nullable(t.String()),
		createdAt: WireTimestamp,
		lastSeenAt: WireTimestamp,
	},
	{ $id: "PushDevice" },
);

export type PushDevice = typeof PushDeviceSchema.static;

export const RegisterPushDeviceRequestSchema = t.Object(
	{
		token: t.String({ minLength: 1, maxLength: 256, pattern: EXPO_PUSH_TOKEN_PATTERN }),
		platform: PushDevicePlatformSchema,
		appVersion: t.Optional(t.String({ minLength: 1, maxLength: 64 })),
		deviceName: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
		profileId: t.Optional(t.String({ minLength: 1 })),
	},
	{ $id: "RegisterPushDeviceRequest" },
);

export type RegisterPushDeviceRequest = typeof RegisterPushDeviceRequestSchema.static;

/** Reply to a registration. `created` is false when the same token was already registered and only updated. */
export const PushDeviceRegistrationSchema = t.Object(
	{
		device: PushDeviceSchema,
		created: t.Boolean(),
	},
	{ $id: "PushDeviceRegistration" },
);

export type PushDeviceRegistration = typeof PushDeviceRegistrationSchema.static;

export const PushDeviceListResponseSchema = t.Object(
	{
		data: t.Array(PushDeviceSchema),
	},
	{ $id: "PushDeviceListResponse" },
);

export type PushDeviceListResponse = typeof PushDeviceListResponseSchema.static;
