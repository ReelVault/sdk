import { describe, expect, test } from "bun:test";

import { parseQuickConnectPayload, type QuickConnectKind, type QuickConnectPayload } from "../common/quick-connect";
import fixtures from "./fixtures/quick-connect-payloads.json";

/** One row of the app's fixture table. `bareKind` is the kind the caller types a bare code as; links ignore it. */
interface FixtureCase {
	name: string;
	input: string;
	bareKind?: string | undefined;
	expected: { kind: string; code: string; server?: string | undefined } | null;
}

const cases: readonly FixtureCase[] = fixtures;

function kindOf(value: string | undefined): QuickConnectKind | undefined {
	if (value === undefined) return undefined;
	if (value === "pair" || value === "redeem") return value;

	throw new Error(`Unknown quick connect kind in fixture: ${value}`);
}

function payloadOf(expected: FixtureCase["expected"]): QuickConnectPayload | null {
	if (expected === null) return null;

	const kind = kindOf(expected.kind);
	if (kind === undefined) throw new Error("A fixture expectation needs a kind");

	return expected.server === undefined ? { kind, code: expected.code } : { kind, code: expected.code, server: expected.server };
}

describe("parseQuickConnectPayload fixture table", () => {
	for (const fixture of cases) {
		test(fixture.name, () => {
			expect(parseQuickConnectPayload(fixture.input, kindOf(fixture.bareKind))).toStrictEqual(payloadOf(fixture.expected));
		});
	}
});
