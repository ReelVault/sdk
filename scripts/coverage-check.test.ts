import { describe, expect, test } from "bun:test";

import { LINE_COVERAGE_FLOOR, lineCoverage, meetsFloor, parseLcov } from "./coverage-check";

describe("lcov line coverage", () => {
	test("counts a line as covered only when it was hit", () => {
		const totals = parseLcov("SF:a.ts\nDA:1,1\nDA:2,0\nDA:3,7\nend_of_record\n");
		expect(totals).toEqual({ lines: 3, covered: 2 });
	});

	test("sums every file in the report", () => {
		const totals = parseLcov("SF:a.ts\nDA:1,1\nend_of_record\nSF:b.ts\nDA:1,0\nDA:2,0\nend_of_record\n");
		expect(totals).toEqual({ lines: 3, covered: 1 });
	});

	test("ignores records that are not line hits", () => {
		const totals = parseLcov("TN:\nSF:a.ts\nLF:1\nLH:1\nFNF:0\nend_of_record\n");
		expect(totals).toEqual({ lines: 0, covered: 0 });
	});

	test("an empty report measures 0, not 100", () => {
		expect(lineCoverage(parseLcov(""))).toBe(0);
	});

	test("the floor is met at it and missed one line below it", () => {
		expect(meetsFloor({ lines: 100, covered: LINE_COVERAGE_FLOOR })).toBe(true);
		expect(meetsFloor({ lines: 100, covered: LINE_COVERAGE_FLOOR - 1 })).toBe(false);
		expect(meetsFloor({ lines: 0, covered: 0 })).toBe(false);
	});
});
