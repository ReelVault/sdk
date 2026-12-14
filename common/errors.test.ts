import { describe, expect, test } from "bun:test";
import type { TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { ERROR_CODES, type ErrorCode, ErrorCodeSchema, isErrorCode } from "./errors";

const common = await import("./index");

/**
 * The `ErrorCode` catalog and the schemas that must use it. The sweep walks
 * every schema exported from the `common` barrel: a field named `errorCode`
 * (or ending in `ErrorCode`, or a documented error-code alias) must be
 * exactly the catalogued union, and a field named `code` must be either a
 * converted error-code field or one of the explicitly non-error `code`
 * fields below — never a new bare `t.String()`.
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
	test("every catalogued code validates and an uncatalogued one does not", () => {
		expect(new Set(catalogued).size).toBe(catalogued.length);
		for (const code of catalogued) {
			expect(Value.Check(ErrorCodeSchema, code)).toBe(true);
			expect(isErrorCode(code)).toBe(true);
		}
		expect(Value.Check(ErrorCodeSchema, "uncatalogued.code")).toBe(false);
		expect(isErrorCode("uncatalogued.code")).toBe(false);
	});
});

describe("error code schema fields", () => {
	const fields = collectCodeFields();
	const errorFields = fields.filter(({ owner, field }) => isErrorField(owner, field));
	const nonErrorCodeFields = fields.filter(({ owner, field }) => field === "code" && !isErrorField(owner, field));

	test("every errorCode/`code` error field is exactly the catalogued union", () => {
		expect(errorFields.length).toBeGreaterThan(0);

		for (const { owner, field, schema } of errorFields) {
			expect([owner, field, (literalValues(schema) ?? []).toSorted()]).toEqual([owner, field, catalogued.toSorted()]);
			expect(Value.Check(schema, "validation.failed"), `${owner}.${field} accepts a catalogued code`).toBe(true);
			expect(Value.Check(schema, "uncatalogued.code"), `${owner}.${field} refuses an uncatalogued code`).toBe(false);
		}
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
