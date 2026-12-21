import { describe, expect, test } from "bun:test";
import { join } from "node:path";

import type { TSchema } from "@sinclair/typebox";
import { TypeCompiler } from "@sinclair/typebox/compiler";
import {
	TransformDecode,
	TransformDecodeCheckError,
	TransformDecodeError,
	TransformEncode,
	TransformEncodeCheckError,
	TransformEncodeError,
	ValueErrorType,
} from "@sinclair/typebox/value";

import { OrphanSidecarsQuerySchema } from "./admin-client-contracts";
import { SubtitleDelayMsSchema } from "./media-chapters";
import { MaxAgeDaysSchema } from "./next-up";
import { EMAIL_PATTERN, isValidEmail, t } from "./schema-t";
import { BoundedInteger } from "./schema-utils";

const SDK_ROOT = join(import.meta.dir, "..");

describe("EMAIL_PATTERN", () => {
	test("accepts plain, dotted, tagged and sub-domain addresses, in any case", () => {
		for (const address of [
			"user@example.com",
			"user+tag@sub.example.pl",
			"first.last+tag@mail.example.co.uk",
			"USER@EXAMPLE.COM",
			"user_name@my-domain.org",
			"a@b.co",
			"user!#$%&'*+/=?^_`{|}~-@example.com",
		]) {
			expect(EMAIL_PATTERN.test(address)).toBe(true);
		}
	});

	test("refuses missing parts, dot damage, spaces and hyphen-edged domain labels", () => {
		for (const address of [
			"plain",
			"user@",
			"@example.com",
			"user@example",
			"user@localhost",
			" user@example.com ",
			"user..name@example.com",
			".user@example.com",
			"user.@example.com",
			"user@exam ple.com",
			"user@example..com",
			"user@-example.com",
			"user@example-.com",
			"user@example.com.",
			"user@@example.com",
			"user@exam_ple.com",
		]) {
			expect(EMAIL_PATTERN.test(address)).toBe(false);
		}
	});
});

describe("isValidEmail", () => {
	test("accepts plain and tagged sub-domain addresses", () => {
		expect(isValidEmail("user@example.com")).toBe(true);
		expect(isValidEmail("user+tag@sub.example.pl")).toBe(true);
	});

	test("rejects single-label domains and untrimmed whitespace like the server format", () => {
		expect(isValidEmail("user@localhost")).toBe(false);
		expect(isValidEmail(" user@example.com ")).toBe(false);
		expect(isValidEmail("")).toBe(false);
	});

	test("stays stateless across repeated calls", () => {
		expect(isValidEmail("user@example.com")).toBe(true);
		expect(isValidEmail("user@example.com")).toBe(true);
	});
});

describe("t.IntegerString", () => {
	test("keeps the $id on the outer schema only", () => {
		const schema = t.IntegerString({ minimum: 0, maximum: 10, $id: "BoundedId" });
		expect(schema.$id).toBe("BoundedId");
		const nestedIds: unknown[] = [];
		const walk = (node: unknown): void => {
			if (!node || typeof node !== "object") return;
			for (const [key, value] of Object.entries(node)) {
				if (key === "$id") nestedIds.push(value);
				else walk(value);
			}
		};
		walk({ ...schema, $id: undefined });
		expect(nestedIds).toEqual([]);
	});

	test("t.Integer is the plain wire integer, not a transform", () => {
		expect(t.Integer({ minimum: 0 })).toMatchObject({ type: "integer", minimum: 0 });
	});

	test("compiles to a check that terminates and still enforces the bounds", () => {
		const compiled = TypeCompiler.Compile(SubtitleDelayMsSchema);
		expect(compiled.Check(100)).toBe(true);
		expect(compiled.Check(20_000)).toBe(false);
	});

	test("every named bounded integer compiles", () => {
		for (const schema of [SubtitleDelayMsSchema, MaxAgeDaysSchema]) {
			const compiled = TypeCompiler.Compile(schema);
			expect(compiled.Check(schema.minimum ?? 0)).toBe(true);
		}
	});
});

// `TransformDecode`/`TransformEncode` run the schema's own decode/encode callback without
// TypeBox's pre-check — the path Elysia takes after coercion. TypeBox wraps whatever the
// callback throws in `TransformDecodeError`/`TransformEncodeError`; Elysia rethrows the
// wrapped error, so the inner error is what a server's `onError` sees.
const decodeFailure = (schema: TSchema, value: unknown): TransformDecodeCheckError => {
	try {
		TransformDecode(schema, [], value);
	} catch (error) {
		expect(error).toBeInstanceOf(TransformDecodeError);
		if (error instanceof TransformDecodeError) {
			expect(error.error).toBeInstanceOf(TransformDecodeCheckError);
			if (error.error instanceof TransformDecodeCheckError) return error.error;
		}
		throw error;
	}
	throw new Error("expected decode to throw");
};

const encodeFailure = (schema: TSchema, value: unknown): TransformEncodeCheckError => {
	try {
		TransformEncode(schema, [], value);
	} catch (error) {
		expect(error).toBeInstanceOf(TransformEncodeError);
		if (error instanceof TransformEncodeError) {
			expect(error.error).toBeInstanceOf(TransformEncodeCheckError);
			if (error.error instanceof TransformEncodeCheckError) return error.error;
		}
		throw error;
	}
	throw new Error("expected encode to throw");
};

describe("t transform failures", () => {
	test("IntegerString below its minimum throws TransformDecodeCheckError with the inner schema, converted value and compiler error", () => {
		const failure = decodeFailure(t.IntegerString({ minimum: 1 }), "0");

		expect(failure.schema).toMatchObject({ type: "integer", minimum: 1 });
		expect(failure.value).toBe(0);
		expect(failure.error.type).toBe(ValueErrorType.IntegerMinimum);
		expect(failure.error.message).toBe("Expected integer to be greater or equal to 1");
		expect(failure.error.value).toBe(0);
	});

	test("BoundedInteger above its maximum throws TransformDecodeCheckError", () => {
		const failure = decodeFailure(BoundedInteger(1, 5, 3), "9");

		expect(failure.schema).toMatchObject({ type: "integer", minimum: 1, maximum: 5 });
		expect(failure.value).toBe(9);
		expect(failure.error.type).toBe(ValueErrorType.IntegerMaximum);
		expect(failure.error.message).toBe("Expected integer to be less or equal to 5");
	});

	test("valid IntegerString and BoundedInteger values still decode to numbers", () => {
		expect(TransformDecode(t.IntegerString({ minimum: 1 }), [], "2")).toBe(2);
		expect(TransformDecode(BoundedInteger(1, 5, 3), [], "3")).toBe(3);
	});

	test("Numeric below its minimum throws TransformDecodeCheckError", () => {
		const failure = decodeFailure(t.Numeric({ minimum: 10 }), "5");

		expect(failure.schema).toMatchObject({ type: "number", minimum: 10 });
		expect(failure.value).toBe(5);
		expect(failure.error.message).toBe("Expected number to be greater or equal to 10");
	});

	test("BooleanString with a non-boolean value throws TransformDecodeCheckError", () => {
		const failure = decodeFailure(t.BooleanString(), 42);

		expect(failure.schema).toMatchObject({ type: "boolean" });
		expect(failure.value).toBe(42);
		expect(failure.error.message).toBe("Expected boolean");
	});

	test("Date with an unparseable string throws TransformDecodeCheckError carrying the invalid date", () => {
		const failure = decodeFailure(t.Date(), "not-a-date");

		expect(failure.schema).toMatchObject({ type: "Date" });
		expect(failure.value instanceof Date && Number.isNaN(failure.value.getTime())).toBe(true);
		expect(failure.error.message).toBe("Expected Date");
	});

	test("Date encode of an unparseable string throws TransformEncodeCheckError", () => {
		const failure = encodeFailure(t.Date(), "not-a-date");

		expect(failure.schema).toMatchObject({ type: "Date" });
		expect(failure.value instanceof Date && Number.isNaN(failure.value.getTime())).toBe(true);
		expect(failure.error.message).toBe("Expected Date");
	});

	test("Date encode of a non-date value throws TransformEncodeCheckError", () => {
		const failure = encodeFailure(t.Date(), 123);

		expect(failure.schema).toMatchObject({ type: "Date" });
		expect(failure.value).toBe(123);
		expect(failure.error.message).toBe("Expected Date");
	});

	test("accepts valid values for every coercing transform", () => {
		expect(TransformDecode(t.Numeric({ minimum: 1 }), [], "2.5")).toBe(2.5);
		expect(TransformDecode(t.IntegerString({ minimum: 1 }), [], "2")).toBe(2);
		expect(TransformDecode(t.BooleanString(), [], "false")).toBe(false);
		expect(TransformDecode(t.Date(), [], "2026-01-02T03:04:05.000Z")).toEqual(new Date("2026-01-02T03:04:05.000Z"));
	});

	test("a named admin query schema decodes valid strings and rejects out-of-range values", () => {
		expect(TransformDecode(OrphanSidecarsQuerySchema, [], { page: "2", limit: "200" })).toEqual({ page: 2, limit: 200 });

		const failure = decodeFailure(OrphanSidecarsQuerySchema, { limit: "201" });
		expect(failure.schema).toMatchObject({ type: "integer", minimum: 1, maximum: 200 });
		expect(failure.value).toBe(201);
		expect(failure.error.type).toBe(ValueErrorType.IntegerMaximum);
		expect(failure.error.message).toBe("Expected integer to be less or equal to 200");
	});
});

describe("strict CSP module evaluation", () => {
	test("importing the SDK entry points never constructs code with the Function constructor or eval", () => {
		const script = [
			'globalThis.Function = function () { throw new Error("CSP blocks code generation"); };',
			'globalThis.eval = function () { throw new Error("CSP blocks eval"); };',
			'await import("./common/admin-client-contracts.ts");',
			'await import("./common/index.ts");',
			'await import("./index.ts");',
			'console.log("imported");',
		].join("\n");
		const result = Bun.spawnSync([process.execPath, "--eval", script], { cwd: SDK_ROOT });

		expect(result.exitCode).toBe(0);
		expect(result.stderr.toString()).toBe("");
		expect(result.stdout.toString()).toBe("imported\n");
	});
});
