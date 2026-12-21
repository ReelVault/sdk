import { describe, expect, test } from "bun:test";
import { join } from "node:path";

import { ReelVaultValidationError } from "../client/core/errors";
import { checkProperty, custom } from "../tests/helpers/property.helper";
import {
	buildQuickConnectUrl,
	formatQuickConnectCode,
	isCompleteQuickConnectCode,
	parseQuickConnectPayload,
	QUICK_CONNECT_CODE_LENGTH,
} from "./quick-connect";

/**
 * Quick connect codes and links: a TV shows a code, and a phone scans a link or types a code. Every expected value
 * here is a literal, so a change to the code format or to the link format fails in this file first.
 */

describe("quick connect code length", () => {
	test("the server issues codes of eight characters", () => {
		expect(QUICK_CONNECT_CODE_LENGTH).toBe(8);
	});
});

describe("quick connect module dependencies", () => {
	test("bundles without pulling in the client layer", async () => {
		const result = await Bun.build({
			entrypoints: [join(import.meta.dir, "quick-connect.ts")],
			target: "browser",
			metafile: true,
		});

		if (!result.metafile) throw new Error("Bun.build returned no metafile for quick-connect.ts");
		expect(Object.keys(result.metafile.inputs).filter((source) => source.includes("/client/"))).toEqual([]);
	});
});

describe("formatting a quick connect code", () => {
	test("a code is shown upper case in two groups of four", () => {
		expect(formatQuickConnectCode("kmnpqrst")).toBe("KMNP-QRST");
		expect(formatQuickConnectCode("kmnp-qrst")).toBe("KMNP-QRST");
		expect(formatQuickConnectCode("km np qr st")).toBe("KMNP-QRST");
	});

	test("characters the server never issues (0, 1, I, O) are dropped", () => {
		expect(formatQuickConnectCode("KMN0-1QRS")).toBe("KMNQ-RS");
	});

	test("a partial code is formatted as it is typed, and a code longer than eight is cut to eight", () => {
		expect(formatQuickConnectCode("")).toBe("");
		expect(formatQuickConnectCode("ABCD")).toBe("ABCD");
		expect(formatQuickConnectCode("ABCDE")).toBe("ABCD-E");
		expect(formatQuickConnectCode("KMNP-QRST-XYZ")).toBe("KMNP-QRST");
	});

	test("a value that is not a string formats as empty instead of throwing", () => {
		expect(formatQuickConnectCode(null as never)).toBe("");
		expect(formatQuickConnectCode(12345678 as never)).toBe("");
	});
});

describe("checking a quick connect code", () => {
	test("a code is complete with eight characters from the alphabet, in any case or with separators", () => {
		expect(isCompleteQuickConnectCode("KMNP-QRST")).toBe(true);
		expect(isCompleteQuickConnectCode("kmnp qrst")).toBe(true);
		expect(isCompleteQuickConnectCode("kmnp_qrst")).toBe(true);
	});

	test("a short, long or foreign code is not complete", () => {
		expect(isCompleteQuickConnectCode("KMNP-QRS")).toBe(false);
		expect(isCompleteQuickConnectCode("KMNP-QRSTU")).toBe(false);
		expect(isCompleteQuickConnectCode("KMNP-QRS0")).toBe(false);
		expect(isCompleteQuickConnectCode("KMNP-QRS!")).toBe(false);
		expect(isCompleteQuickConnectCode("")).toBe(false);
	});

	test("a value that is not a string is not complete", () => {
		expect(isCompleteQuickConnectCode(null as never)).toBe(false);
		expect(isCompleteQuickConnectCode(12345678 as never)).toBe(false);
	});
});

describe("building a quick connect link", () => {
	test("a TV's code is linked on the code fragment", () => {
		expect(buildQuickConnectUrl("https://reelvault.example", { kind: "pair", code: "kmnp-qrst" })).toBe(
			"https://reelvault.example/quick-connect#code=KMNP-QRST",
		);
	});

	test("a code to redeem is linked on the redeem fragment, with the server encoded after it", () => {
		const link = buildQuickConnectUrl("https://reelvault.example/", {
			kind: "redeem",
			code: "KMNPQRST",
			server: "https://home.example:3030",
		});

		expect(link).toBe("https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=https%3A%2F%2Fhome.example%3A3030");
	});

	test("every trailing slash on the origin collapses into the one before the path", () => {
		expect(buildQuickConnectUrl("https://reelvault.example//", { kind: "pair", code: "KMNPQRST" })).toBe(
			"https://reelvault.example/quick-connect#code=KMNP-QRST",
		);
		expect(buildQuickConnectUrl("https://reelvault.example///", { kind: "redeem", code: "KMNPQRST" })).toBe(
			"https://reelvault.example/quick-connect#redeem=KMNP-QRST",
		);
	});

	test("a link is refused for a code that is not complete, as a validation error carrying the code", () => {
		let failure: unknown;
		try {
			buildQuickConnectUrl("https://reelvault.example", { kind: "pair", code: "KMNP-QRS" });
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		if (!(failure instanceof ReelVaultValidationError)) return;
		expect(failure.errors).toEqual([
			{ path: "code", message: "A quick connect code has 8 characters from the quick-connect alphabet", value: "KMNP-QRS" },
		]);
		expect(failure.url).toBe("https://reelvault.example/quick-connect");
	});

	test("a non-object payload, non-string code and unknown kind refuse as validation errors", () => {
		for (const [payload, path] of [
			[null, "payload"],
			[42, "payload"],
			[{ kind: "pair", code: 12345678 }, "code"],
			[{ kind: "pair", code: null }, "code"],
			[{ kind: "bogus", code: "KMNPQRST" }, "kind"],
			[{ code: "KMNPQRST" }, "kind"],
		] as const) {
			let failure: unknown;
			try {
				buildQuickConnectUrl("https://reelvault.example", payload as never);
			} catch (error) {
				failure = error;
			}

			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path }]);
				expect(failure.url).toBe("https://reelvault.example/quick-connect");
			}
		}
	});

	test("an origin that is not a bare http(s) origin is refused instead of building a link the parser rejects", () => {
		for (const origin of [
			"https://host.test?x=1",
			"https://host.test/#frag",
			"https://host.test/prefix",
			"not a url",
			"ftp://host.test",
			"https://host.test\\evil",
			"https://user:pass@host.test",
			"https://user@host.test",
			"",
		]) {
			let failure: unknown;
			try {
				buildQuickConnectUrl(origin, { kind: "pair", code: "KMNPQRST" });
			} catch (error) {
				failure = error;
			}

			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "origin" }]);
			}
		}
	});

	test("an origin padded with whitespace is trimmed and still round-trips through the parser", () => {
		const link = buildQuickConnectUrl(" https://reelvault.example ", { kind: "pair", code: "KMNPQRST" });

		expect(link).toBe("https://reelvault.example/quick-connect#code=KMNP-QRST");
		expect(parseQuickConnectPayload(link)).toEqual({ kind: "pair", code: "KMNP-QRST" });
	});

	test("a server that is not a bare http(s) origin is refused instead of building a link the parser rejects", () => {
		for (const server of ["https://srv.test/prefix", "https://srv.test?x=1", "https://user:pass@srv.test", "ftp://srv.test"]) {
			let failure: unknown;
			try {
				buildQuickConnectUrl("https://reelvault.example", { kind: "redeem", code: "KMNPQRST", server });
			} catch (error) {
				failure = error;
			}

			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "server" }]);
			}
		}
	});

	test("every accepted origin and server builds a link that parses back to the same payload", () => {
		for (const origin of [
			"https://reelvault.example",
			"https://reelvault.example//",
			"http://localhost:3000",
			"HTTPS://ReelVault.Example",
		]) {
			const link = buildQuickConnectUrl(origin, { kind: "redeem", code: "KMNPQRST", server: "https://home.example:3030/" });

			expect(parseQuickConnectPayload(link)).toEqual({
				kind: "redeem",
				code: "KMNP-QRST",
				server: "https://home.example:3030",
			});
		}
	});
});

describe("reading a scanned or typed quick connect value", () => {
	test("the fragment link gives a TV's code as a pair and a code to redeem as a redeem", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#code=KMNP-QRST")).toEqual({
			kind: "pair",
			code: "KMNP-QRST",
		});
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#redeem=KMNP-QRST")).toEqual({
			kind: "redeem",
			code: "KMNP-QRST",
		});
	});

	test("the server a link names is returned decoded", () => {
		const link = "https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=https%3A%2F%2Fhome.example%3A3030";

		expect(parseQuickConnectPayload(link)).toEqual({
			kind: "redeem",
			code: "KMNP-QRST",
			server: "https://home.example:3030",
		});
	});

	test("the legacy query form is still read", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect?code=KMNP-QRST")).toEqual({
			kind: "pair",
			code: "KMNP-QRST",
		});
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect?redeem=KMNP-QRST")).toEqual({
			kind: "redeem",
			code: "KMNP-QRST",
		});
	});

	test("a bare code is read as the kind the caller passes, whatever its case, separator or surrounding space", () => {
		expect(parseQuickConnectPayload("kmnp-qrst", "redeem")).toEqual({ kind: "redeem", code: "KMNP-QRST" });
		expect(parseQuickConnectPayload("  KMNPQRST  ", "pair")).toEqual({ kind: "pair", code: "KMNP-QRST" });
	});

	test("a bare code without a kind is refused", () => {
		expect(parseQuickConnectPayload("kmnp-qrst")).toBeNull();
	});

	test("a value that is not a string is refused with null instead of throwing", () => {
		const fakeText = { trim: () => "KMNPQRST" };

		expect(parseQuickConnectPayload(null as never)).toBeNull();
		expect(parseQuickConnectPayload(42 as never)).toBeNull();
		expect(parseQuickConnectPayload(fakeText as never, "pair")).toBeNull();
	});

	test("a link keeps its own kind over the kind passed for a bare code", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#code=KMNP-QRST", "redeem")).toEqual({
			kind: "pair",
			code: "KMNP-QRST",
		});
	});

	test("a link on another path, an incomplete code, or two code parameters are refused", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/other#code=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#code=KMNP-QRS")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#code=KMNP-QRST&redeem=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect")).toBeNull();
	});

	test("a path prefix, a doubled slash or an extra segment is not the quick connect page", () => {
		expect(parseQuickConnectPayload("https://host.example/reelvault/quick-connect#code=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect//#code=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect/extra#code=KMNP-QRST")).toBeNull();
	});

	test("a code in both the fragment and the query, or a server outside the fragment that carries the code, is refused", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect?code=KMNP-QRST#redeem=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect?server=https%3A%2F%2Fhome.example#code=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#server=https%3A%2F%2Fhome.example")).toBeNull();
	});

	test("a server is one http or https origin, and nothing else", () => {
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=home.example")).toBeNull();
		expect(
			parseQuickConnectPayload("https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=https%3A%2F%2Fhome.example%2Fsub"),
		).toBeNull();
		expect(
			parseQuickConnectPayload(
				"https://reelvault.example/quick-connect#redeem=KMNP-QRST&server=https%3A%2F%2Fa.example&server=https%3A%2F%2Fb.example",
			),
		).toBeNull();
	});

	test("a link that is not web, a server that is not a web address, and text that is no code are refused", () => {
		expect(parseQuickConnectPayload("ftp://reelvault.example/quick-connect#code=KMNP-QRST")).toBeNull();
		expect(parseQuickConnectPayload("https://reelvault.example/quick-connect#code=KMNP-QRST&server=ftp%3A%2F%2Fhome.example")).toBeNull();
		expect(parseQuickConnectPayload("hello world", "redeem")).toBeNull();
		expect(parseQuickConnectPayload("", "redeem")).toBeNull();
	});
});

test("a built link parses back to the same kind, code and server", () => {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	const origins = ["https://reelvault.example", "http://localhost:3000", "https://home.example:3030"];
	const servers = [undefined, "https://home.example:3030", "http://192.168.1.10:8080"];

	checkProperty(
		custom((random) => ({
			code: Array.from({ length: 8 }, () => alphabet[Math.floor(random() * alphabet.length)]).join(""),
			kind: random() < 0.5 ? ("pair" as const) : ("redeem" as const),
			origin: origins[Math.floor(random() * origins.length)] ?? origins[0] ?? "",
			server: servers[Math.floor(random() * servers.length)],
		})),
		({ code, kind, origin, server }) => {
			const parsed = parseQuickConnectPayload(buildQuickConnectUrl(origin, { kind, code, server }));
			const shown = `${code.slice(0, 4)}-${code.slice(4)}`;

			expect(parsed).toEqual({ kind, code: shown, ...(server === undefined ? {} : { server: new URL(server).origin }) });
		},
		{ runs: 300, seed: 0x5152434f },
	);
});
