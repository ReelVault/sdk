import type { TSchema } from "@sinclair/typebox";
import { PaginationMetaSchema } from "./contract/pagination";
import { t } from "./schema-t";

/**
 * Response schemas are unprojected: core properties are required and only
 * `include` fragments are optional. A `fields` projection is expressed in the
 * query contract (`FieldsQuerySchema`) and, for typed clients, by
 * `SelectFields` — never by deep-partialling the response model itself.
 */

/** One member of the RFC 9457 `errors` extension returned by the server. */
export const ApiProblemErrorSchema = t.Object(
	{
		pointer: t.Optional(t.String()),
		parameter: t.Optional(t.String()),
		code: t.Optional(t.String()),
		detail: t.Optional(t.String()),
	},
	{ $id: "ApiProblemError" },
);

export type ApiProblemError = typeof ApiProblemErrorSchema.static;

/**
 * Error envelope. `code` is a stable machine identifier and `params` carries the
 * interpolation values; the frontend owns all translated text. There is
 * deliberately no user-facing `message` field. The RFC 9457 members `type`
 * and `status` are required — the server always sends the full problem
 * envelope — while `statusCode` stays as the compat field it also emits.
 */
export const ApiErrorResponseSchema = t.Object(
	{
		statusCode: t.Optional(t.Integer({ minimum: 400, maximum: 599 })),
		code: t.String(),
		params: t.Optional(t.Record(t.String(), t.Union([t.String(), t.Number(), t.Boolean(), t.Null()]))),
		requestId: t.Optional(t.String()),
		details: t.Optional(t.Unknown()),
		type: t.String(),
		title: t.Optional(t.String()),
		status: t.Number(),
		detail: t.Optional(t.String()),
		instance: t.Optional(t.String()),
		errors: t.Optional(t.Array(ApiProblemErrorSchema)),
	},
	{ $id: "ApiErrorResponse" },
);

export type ApiErrorResponse = typeof ApiErrorResponseSchema.static;

export const SuccessResponseSchema = t.Object(
	{
		success: t.Boolean(),
	},
	{ $id: "SuccessResponse" },
);

export type SuccessResponse = typeof SuccessResponseSchema.static;

export const PaginatedResponseSchema = <T extends TSchema>(item: T) =>
	t.Object({
		...PaginationMetaSchema.properties,
		nextCursor: t.Optional(t.String()),
		data: t.Array(item, { default: [] }),
	});
