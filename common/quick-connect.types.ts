import { AuthUserSchema } from "./auth-user";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const QuickConnectInitiateResponseSchema = t.Object(
	{
		code: t.String(),
		secret: t.String(),
		expiresIn: t.Number(),
		/** The link that encodes the code for a QR scan, when the server sends one. See `buildQuickConnectUrl`. */
		url: t.Optional(t.String({ minLength: 1 })),
	},
	{ $id: "QuickConnectInitiateResponse" },
);

export type QuickConnectInitiateResponse = typeof QuickConnectInitiateResponseSchema.static;

export const QuickConnectCheckResponseSchema = t.Object(
	{
		authenticated: t.Boolean(),
		token: t.Optional(t.String()),
		user: t.Optional(AuthUserSchema),
		redirect: t.Optional(t.Boolean()),
	},
	{ $id: "QuickConnectCheckResponse" },
);

export type QuickConnectCheckResponse = typeof QuickConnectCheckResponseSchema.static;

export const QuickConnectAuthorizeRequestSchema = t.Object(
	{
		code: t.String({ minLength: 4, maxLength: 32 }),
	},
	{ $id: "QuickConnectAuthorizeRequest" },
);

/** The device that started a quick connect request. Shown to the user who authorizes the code, so they can tell which device is asking. */
export const QuickConnectInitiatorSchema = t.Object(
	{
		/** The initiating device's user agent, or null when it sent none. */
		userAgent: t.Nullable(t.String()),
		/** The initiating device's client address, or null when the server does not know it. */
		address: t.Nullable(t.String()),
		/** When the device initiated the request. */
		initiatedAt: WireTimestamp,
	},
	{ $id: "QuickConnectInitiator" },
);

export type QuickConnectInitiator = typeof QuickConnectInitiatorSchema.static;

/** `POST /auth/quick-connect/request`: what a user reads about a code before authorizing it. `initiator` is absent from servers that do not send it. */
export const QuickConnectRequestResponseSchema = t.Object(
	{
		code: t.String(),
		initiator: t.Optional(QuickConnectInitiatorSchema),
	},
	{ $id: "QuickConnectRequestResponse" },
);

export type QuickConnectRequestResponse = typeof QuickConnectRequestResponseSchema.static;

export const QuickConnectGenerateResponseSchema = t.Object(
	{
		code: t.String(),
		expiresIn: t.Number(),
	},
	{ $id: "QuickConnectGenerateResponse" },
);

export type QuickConnectGenerateResponse = typeof QuickConnectGenerateResponseSchema.static;

export const QuickConnectRedeemRequestSchema = t.Object(
	{
		code: t.String({ minLength: 4, maxLength: 32 }),
	},
	{ $id: "QuickConnectRedeemRequest" },
);
