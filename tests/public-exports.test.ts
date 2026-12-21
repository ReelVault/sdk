import { expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	BaseResource,
	type HeadersInput,
	HttpClient,
	type HttpRequestSpec,
	isRetryableError,
	isRetryableStatus,
	type QueryParams,
	type RequestInterceptor,
	type RequestOptions,
	type ResponseInterceptor,
	type ValidationFieldError,
} from "../client";
import { BoundedInteger, EMAIL_PATTERN, EntitySchema, isValidEmail } from "../common";
import {
	assertJoinedPaths,
	defineFields,
	type FieldPath,
	type FieldsConfig,
	type FieldsQuery,
	type JoinPaths,
	type RequireFields,
	type SelectFields,
} from "../common/fields";
import { t } from "../common/schema-t";
import type { PluginEventPayload, PluginLocalizedText, ProviderImageType } from "../plugin";
import type { code as codeBuilder } from "../ui";
import type { IsAssignable } from "./helpers/is-assignable";

// Type probes: `bun run check-types` fails when one of these names stops being exported.
interface FieldRow {
	id: string;
	title: string;
	genres: Array<{ id: string; name: string }>;
}

const _entryProbes: [
	IsAssignable<JoinPaths<["id", "genres.name"]>, "id,genres.name">,
	IsAssignable<"id,genres.name", JoinPaths<["id", "genres.name"]>>,
	IsAssignable<FieldPath<FieldRow>, "id" | "title" | "genres" | "genres.id" | "genres.name">,
	IsAssignable<"id" | "title" | "genres" | "genres.id" | "genres.name", FieldPath<FieldRow>>,
	IsAssignable<SelectFields<FieldRow, "id">, { id: string }>,
	IsAssignable<{ id: string }, SelectFields<FieldRow, "id">>,
	IsAssignable<RequireFields<FieldRow, "id">, { id: string }>,
	IsAssignable<{ id: string }, RequireFields<FieldRow, "id">>,
	IsAssignable<FieldsConfig, { fields: string[]; relations: Record<string, string[]> }>,
	IsAssignable<{ fields: string[]; relations: Record<string, string[]> }, FieldsConfig>,
	IsAssignable<FieldsQuery<"id,title">, { fields?: "id,title" | undefined }>,
	IsAssignable<ProviderImageType, "poster" | "backdrop" | "logo">,
	IsAssignable<PluginEventPayload<"user.logged-in">["userId"], string>,
	IsAssignable<Record<string, string>, HeadersInput>,
	IsAssignable<QueryParams, object>,
	IsAssignable<(url: string, options: RequestInit) => { url: string; options: RequestInit }, RequestInterceptor>,
	IsAssignable<(response: Response) => Response, ResponseInterceptor>,
	IsAssignable<ValidationFieldError, { path: string; message: string; value: unknown }>,
	IsAssignable<HttpRequestSpec, object>,
	IsAssignable<RequestOptions, { signal?: AbortSignal | undefined; timeoutMs?: number | undefined }>,
	IsAssignable<typeof codeBuilder, (value: PluginLocalizedText) => unknown>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];

test("the client entry exposes its extension points and retry helpers", () => {
	expect(typeof BaseResource).toBe("function");
	expect(typeof HttpClient).toBe("function");
	expect(isRetryableStatus(503)).toBe(true);
	expect(isRetryableStatus(404)).toBe(false);
	expect(isRetryableError(new Error("boom"))).toBe(false);
});

test("the fields entry exposes the pure field helpers without the common barrel", () => {
	expect(typeof defineFields).toBe("function");
	expect(typeof assertJoinedPaths).toBe("function");
	expect(defineFields<FieldRow>()("id", "genres.name")).toBe("id,genres.name");
});

test("the root entry exposes the common contracts and error codes, not the client", async () => {
	const root = await import("../index");

	expect(typeof root.API_CONTRACT_VERSION).toBe("string");
	expect(root.API_CONTRACT_VERSION.length).toBeGreaterThan(0);
	expect(root.ERROR_CODES.notFound).toBe("not_found");
	expect(typeof root.defineFields).toBe("function");
	expect(root.EMAIL_PATTERN.test("user@example.com")).toBe(true);
	expect(root.isValidEmail("user@example.com")).toBe(true);
	for (const clientExport of ["ReelVaultClient", "BaseResource", "HttpClient", "ReelVaultError"]) {
		expect(Object.hasOwn(root, clientExport)).toBe(false);
	}
});

test("the common entry exposes the schema helpers", () => {
	const entity = EntitySchema(t.Object({ id: t.String() }));

	expect(Value.Check(entity, { id: "a", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" })).toBe(true);
	expect(Value.Check(entity, { id: "a" })).toBe(false);
	expect(Value.Check(BoundedInteger(1, 5, 3), 3)).toBe(true);
	expect(Value.Check(BoundedInteger(1, 5, 3), 9)).toBe(false);
	expect(Value.Check(BoundedInteger(1, 5, 3), 0)).toBe(false);
	expect(EMAIL_PATTERN.test("user+tag@sub.example.pl")).toBe(true);
	expect(isValidEmail("user@localhost")).toBe(false);
});
