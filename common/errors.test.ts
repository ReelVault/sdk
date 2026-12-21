import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { ReelVaultError } from "../client/core/errors";
import type { ApiErrorResponse, ApiProblemError } from "./api";
import type { DownloadJob } from "./downloads";
import { CataloguedErrorCodeSchema, ERROR_CODES, type ErrorCode, ErrorCodeSchema, isErrorCode } from "./errors";
import type { FfmpegDecodeTest } from "./ffmpeg-capabilities";

const common = await import("./index");

/**
 * The `ErrorCode` catalog and the schemas that must use it. The sweep walks
 * every schema exported from the `common` barrel: a field named `errorCode`
 * (or ending in `ErrorCode`, or a documented error-code alias) must use
 * `ErrorCodeSchema` — the wire schema whose static type is the exhaustive
 * `ErrorCode` union but which accepts any string at runtime, so a newer
 * server's code validates — and a field named `code` must be either a
 * converted error-code field or one of the explicitly non-error `code`
 * fields below — never a new bare `t.String()`. The strict literal union
 * lives in `CataloguedErrorCodeSchema`, for input validation.
 */

const catalogued: readonly ErrorCode[] = Object.values(ERROR_CODES);

/** `code` fields that are error codes although the name is only `code`. */
const CONVERTED_CODE_OWNERS = new Set([
	"ActionDecision",
	"AdminLiveWarning",
	"ApiErrorResponse",
	"ApiProblemError",
	"BackupTargetResult",
	"BulkItemResult",
	"PluginBulkStateItem",
	"CurationItemResult",
	"FfmpegDecodeTest",
	"FfmpegVerification",
	"PluginValidationIssue",
	"TrickplayStorageMigrationItem",
	"WorkerFailureDetails",
]);

/**
 * `code` fields that are not error codes: user-supplied codes (quick-connect,
 * two-factor, plugin auth), check identifiers a client switches on
 * (`RemoteAccessCheck`, `AdminResourceAlert`), a playback decision reason
 * (`PlaybackReason`), an audit-reason union (`MediaFileAuditReason`, already
 * a literal union), checklist item ids (literal per item), and the
 * undocumented migration-result code (`TrickplayStorageMigrationResultItemsItem`).
 */
const NON_ERROR_CODE_OWNERS = new Set([
	"AdminResourceAlert",
	"MediaFileAuditReason",
	"PlaybackReason",
	"PluginAuthCompleteRequest",
	"PreMajorChecklistItems.activeStreams",
	"PreMajorChecklistItems.backup",
	"PreMajorChecklistItems.counts",
	"PreMajorChecklistItems.diskSpace",
	"PreMajorChecklistItems.pendingMigrations",
	"PreMajorChecklistItems.watchedHistory",
	"QuickConnectAuthorizeRequest",
	"QuickConnectGenerateResponse",
	"QuickConnectInitiateResponse",
	"QuickConnectRedeemRequest",
	"QuickConnectRequestResponse",
	"RemoteAccessCheck",
	"TwoFactorConfirmRequest",
	"TwoFactorVerifyRequest",
	"WrappedInsightsViewerPersonality",
]);

/** Error-code fields under a name that is neither `code` nor `*ErrorCode`. */
const ERROR_CODE_ALIASES = new Set(["configReadError", "unwatchableCode"]);

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isErrorField(owner: string, field: string): boolean {
	return (
		field === "errorCode" ||
		field.endsWith("ErrorCode") ||
		ERROR_CODE_ALIASES.has(field) ||
		(field === "code" && CONVERTED_CODE_OWNERS.has(owner))
	);
}

function isSchema(value: unknown): value is TSchema {
	return isRecord(value);
}

/** The literal values of a schema, unwrapping the `Nullable` null branch. */
function literalValues(schema: unknown): string[] | null {
	if (!isRecord(schema)) return null;
	if (typeof schema.const === "string") return [schema.const];

	const anyOf = schema.anyOf;
	if (!(Array.isArray(anyOf) && anyOf.every(isRecord))) return null;

	const branches = anyOf.filter((branch) => branch.type !== "null");
	const [only] = branches;
	if (only !== undefined && branches.length === 1 && branches.length !== anyOf.length) return literalValues(only);

	return branches.every((branch) => typeof branch.const === "string") ? branches.map((branch) => branch.const as string) : null;
}

/**
 * True when `schema` is the `ErrorCodeSchema` wire schema, unwrapping the
 * `Optional` copy and the `Nullable` null branch `t.Optional`/`t.Nullable`
 * put around it. (`t.Optional` clones the schema, so identity does not hold;
 * the `$id` + string shape is what `ErrorCodeSchema` itself carries.)
 */
function isWireErrorCodeSchema(schema: unknown): boolean {
	if (!isRecord(schema)) return false;
	if (schema.$id === "ErrorCode" && schema.type === "string") return true;

	const anyOf = schema.anyOf;
	if (!(Array.isArray(anyOf) && anyOf.every(isRecord))) return false;
	const branches = anyOf.filter((branch) => branch.type !== "null");
	const [only] = branches;
	return only !== undefined && branches.length === 1 && branches.length !== anyOf.length && isWireErrorCodeSchema(only);
}

interface FoundField {
	owner: string;
	field: string;
	schema: TSchema;
}

function collectCodeFields(): FoundField[] {
	const found: FoundField[] = [];
	const seen = new Set<object>();

	const walk = (node: unknown, fallback: string): void => {
		if (!isRecord(node) || seen.has(node)) return;
		seen.add(node);

		const owner = typeof node.$id === "string" ? node.$id : fallback;

		if (isRecord(node.properties)) {
			for (const [field, schema] of Object.entries(node.properties)) {
				if ((field === "code" || isErrorField(owner, field)) && isSchema(schema)) found.push({ owner, field, schema });
				walk(schema, `${owner}.${field}`);
			}
		}

		for (const key of ["items", "anyOf", "oneOf", "allOf"] as const) {
			const child = node[key];
			if (Array.isArray(child)) {
				// A branch without its own `$id` belongs to the union that carries it.
				for (const schema of child) walk(schema, owner);
			} else if (child !== undefined) {
				walk(child, `${owner}.${key}`);
			}
		}

		if (isRecord(node.additionalProperties)) walk(node.additionalProperties, `${owner}.additionalProperties`);
	};

	for (const [name, exported] of Object.entries(common) as Array<[string, unknown]>) walk(exported, name);

	return found;
}

describe("error code catalog", () => {
	test("every catalogued code validates against both schemas and isErrorCode", () => {
		expect(new Set(catalogued).size).toBe(catalogued.length);
		for (const code of catalogued) {
			expect(Value.Check(ErrorCodeSchema, code), code).toBe(true);
			expect(Value.Check(CataloguedErrorCodeSchema, code), code).toBe(true);
			expect(isErrorCode(code), code).toBe(true);
		}
	});

	test("the server-emitted rotation, data-migration, playlist and profile codes are catalogued and reach ReelVaultError.code", () => {
		const serverCodes: readonly ErrorCode[] = [
			"api_key.expired",
			"api_key.rotation_conflict",
			"database.data_migration_backup_failed",
			"database.data_migration_failed",
			"database.data_migration_invalid_registry",
			"database.data_migration_verification_failed",
			"database.watchlist_copy_mismatch",
			"playlists.default_not_deletable",
			"profile.save_failed",
		];

		for (const code of serverCodes) {
			expect(isErrorCode(code), code).toBe(true);
			expect(Value.Check(CataloguedErrorCodeSchema, code), code).toBe(true);
			expect(new ReelVaultError(409, "Conflict", { code }, "http://reelvault.test/v1/x").code, code).toBe(code);
		}
	});

	// Server manifest v2 validator (manifest-v2.validator.ts validateDigest) throws
	// `plugin.${field}_invalid` with params { field } for field "checksum"/"signature"
	// (category "validation"); both codes must be catalogued so pluginErrorCode can preserve them.
	test("the plugin manifest checksum and signature codes are catalogued under their exact server strings", () => {
		expect(ERROR_CODES.pluginChecksumInvalid).toBe("plugin.checksum_invalid");
		expect(ERROR_CODES.pluginSignatureInvalid).toBe("plugin.signature_invalid");
		const serverCodes: readonly ErrorCode[] = [ERROR_CODES.pluginChecksumInvalid, ERROR_CODES.pluginSignatureInvalid];

		for (const code of serverCodes) {
			expect(isErrorCode(code), code).toBe(true);
			expect(Value.Check(CataloguedErrorCodeSchema, code), code).toBe(true);
			expect(new ReelVaultError(422, "Unprocessable Entity", { code }, "http://reelvault.test/v1/x").code, code).toBe(code);
		}
		// Distinct from the neighbouring checksum-mismatch code: format rejection is not a mismatch.
		expect(ERROR_CODES.pluginChecksumInvalid).not.toBe(ERROR_CODES.pluginChecksumMismatch);
	});

	test("CataloguedErrorCodeSchema is exactly the catalogued union and refuses uncatalogued codes", () => {
		expect((literalValues(CataloguedErrorCodeSchema) ?? []).toSorted()).toEqual(catalogued.toSorted());
		expect(Value.Check(CataloguedErrorCodeSchema, "uncatalogued.code")).toBe(false);
		expect(Value.Check(CataloguedErrorCodeSchema, 42)).toBe(false);
		expect(isErrorCode("uncatalogued.code")).toBe(false);
	});

	test("ErrorCodeSchema is the wire schema: statically ErrorCode, never rejects a server code string", () => {
		expectTypeOf<typeof ErrorCodeSchema.static>().toEqualTypeOf<ErrorCode>();
		expectTypeOf<typeof CataloguedErrorCodeSchema.static>().toEqualTypeOf<ErrorCode>();
		// A newer server may add codes: the wire schema must not refuse them.
		expect(Value.Check(ErrorCodeSchema, "uncatalogued.code")).toBe(true);
		expect(Value.Check(ErrorCodeSchema, 42)).toBe(false);
	});
});

describe("error code schema fields", () => {
	const fields = collectCodeFields();
	const errorFields = fields.filter(({ owner, field }) => isErrorField(owner, field));
	const nonErrorCodeFields = fields.filter(({ owner, field }) => field === "code" && !isErrorField(owner, field));

	test("every errorCode/`code` error field uses the ErrorCode wire schema", () => {
		expect(errorFields.length).toBeGreaterThan(0);

		for (const { owner, field, schema } of errorFields) {
			expect(isWireErrorCodeSchema(schema), `${owner}.${field} is ErrorCodeSchema`).toBe(true);
			for (const code of catalogued) expect(Value.Check(schema, code), `${owner}.${field} accepts catalogued code ${code}`).toBe(true);
		}
	});

	test("error-code fields are statically ErrorCode (direct, optional and nullable)", () => {
		expectTypeOf<ApiErrorResponse["code"]>().toEqualTypeOf<ErrorCode>();
		expectTypeOf<ApiProblemError["code"]>().toEqualTypeOf<ErrorCode | undefined>();
		expectTypeOf<DownloadJob["errorCode"]>().toEqualTypeOf<ErrorCode | null>();
		expectTypeOf<FfmpegDecodeTest["code"]>().toEqualTypeOf<ErrorCode | null>();
	});

	test("every converted `code` owner and alias is present in the sweep", () => {
		const owners = new Set(errorFields.map(({ owner }) => owner));

		for (const owner of CONVERTED_CODE_OWNERS) expect(owners.has(owner), owner).toBe(true);
		for (const alias of ERROR_CODE_ALIASES)
			expect(
				errorFields.some(({ field }) => field === alias),
				alias,
			).toBe(true);
	});

	test("every other `code` field is a classified non-error code, with no stale or new entries", () => {
		const owners = new Set(nonErrorCodeFields.map(({ owner }) => owner));

		expect([...owners].toSorted()).toEqual([...NON_ERROR_CODE_OWNERS].toSorted());
	});
});
