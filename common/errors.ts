import { ERROR_CODES, type ErrorCode } from "./errors.constants";
import { t } from "./schema-t";

export { ERROR_CODES, type ErrorCode, isErrorCode } from "./errors.constants";

const ERROR_CODE_VALUES: readonly ErrorCode[] = Object.values(ERROR_CODES);

/**
 * The strict literal union of every catalogued {@link ErrorCode}. Use it where
 * a code is *input* — it accepts exactly the codes this SDK version knows and
 * refuses everything else, including codes a newer server may have added.
 *
 * Response and other wire schemas use {@link ErrorCodeSchema} instead: its
 * static type is still the exhaustive `ErrorCode` union, but at runtime it is
 * a plain string schema. That keeps type inference in consumers (Elysia route
 * response types collapse a ~943-member literal union built with `.map()` to
 * `never`) and stays forward compatible with codes added by newer servers.
 * Branch on catalogue membership with {@link isErrorCode} when strictness
 * matters.
 */
export const CataloguedErrorCodeSchema = t.Union(
	ERROR_CODE_VALUES.map((code) => t.Literal(code)),
	{
		$id: "CataloguedErrorCode",
	},
);

/**
 * Wire schema for an {@link ErrorCode} field: statically the exhaustive
 * `ErrorCode` union, at runtime any string (see {@link CataloguedErrorCodeSchema}
 * for the strict form). A newer server's uncatalogued code therefore validates
 * instead of being refused by response schemas.
 */
export const ErrorCodeSchema = t.Unsafe<ErrorCode>(
	t.String({
		$id: "ErrorCode",
		description: "Stable error code: one of the catalogued `ErrorCode` values (a newer server may add codes).",
	}),
);
