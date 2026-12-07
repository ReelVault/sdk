import { expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { t } from "elysia";
import {
	BaseResource,
	canRetry,
	type HeadersInput,
	HttpClient,
	type HttpRequestSpec,
	isRetryableError,
	isRetryableStatus,
	type QueryParams,
	type RequestInterceptor,
	type ResponseInterceptor,
	type RetryDecision,
	type ValidationFieldError,
} from "../client";
import { ClampedInteger, EntitySchema } from "../common";
import type { PluginEventPayload, PluginLocalizedText, ProviderImageType } from "../plugin";
import type { code as codeBuilder } from "../ui";
import type { IsAssignable } from "./helpers/is-assignable";

// Type probes: `bun run check-types` fails when one of these names stops being exported.
const _entryProbes: [
	IsAssignable<ProviderImageType, "poster" | "backdrop">,
	IsAssignable<PluginEventPayload<"user.logged-in">["userId"], string>,
	IsAssignable<Record<string, string>, HeadersInput>,
	IsAssignable<QueryParams, object>,
	IsAssignable<(url: string, options: RequestInit) => { url: string; options: RequestInit }, RequestInterceptor>,
	IsAssignable<(response: Response) => Response, ResponseInterceptor>,
	IsAssignable<RetryDecision["headers"], HeadersInput | undefined>,
	IsAssignable<ValidationFieldError, { path: string; message: string; value: unknown }>,
	IsAssignable<HttpRequestSpec, object>,
	IsAssignable<typeof codeBuilder, (value: PluginLocalizedText) => unknown>,
] = [true, true, true, true, true, true, true, true, true, true];

test("the client entry exposes its extension points and retry helpers", () => {
	expect(typeof BaseResource).toBe("function");
	expect(typeof HttpClient).toBe("function");
	expect(isRetryableStatus(503)).toBe(true);
	expect(isRetryableStatus(404)).toBe(false);
	expect(isRetryableError(new Error("boom"))).toBe(false);
	expect(canRetry(new Error("boom"), { enableRetry: true, retriesLeft: 1, method: "GET" })).toBe(false);
});

test("the common entry exposes the schema helpers", () => {
	const entity = EntitySchema(t.Object({ id: t.String() }));

	expect(Value.Check(entity, { id: "a", createdAt: new Date(), updatedAt: new Date() })).toBe(true);
	expect(Value.Check(entity, { id: "a" })).toBe(false);
	expect(Value.Check(ClampedInteger(1, 5, 3), 9)).toBe(true);
});
