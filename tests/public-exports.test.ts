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
import { BoundedInteger, EntitySchema } from "../common";
import { t } from "../common/schema-t";
import type { PluginEventPayload, PluginLocalizedText, ProviderImageType } from "../plugin";
import type { code as codeBuilder } from "../ui";
import type { IsAssignable } from "./helpers/is-assignable";

// Type probes: `bun run check-types` fails when one of these names stops being exported.
const _entryProbes: [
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
] = [true, true, true, true, true, true, true, true, true, true];

test("the client entry exposes its extension points and retry helpers", () => {
	expect(typeof BaseResource).toBe("function");
	expect(typeof HttpClient).toBe("function");
	expect(isRetryableStatus(503)).toBe(true);
	expect(isRetryableStatus(404)).toBe(false);
	expect(isRetryableError(new Error("boom"))).toBe(false);
});

test("the common entry exposes the schema helpers", () => {
	const entity = EntitySchema(t.Object({ id: t.String() }));

	expect(Value.Check(entity, { id: "a", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" })).toBe(true);
	expect(Value.Check(entity, { id: "a" })).toBe(false);
	expect(Value.Check(BoundedInteger(1, 5, 3), 3)).toBe(true);
	expect(Value.Check(BoundedInteger(1, 5, 3), 9)).toBe(false);
	expect(Value.Check(BoundedInteger(1, 5, 3), 0)).toBe(false);
});
