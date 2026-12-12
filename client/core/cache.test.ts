import { expect, test } from "bun:test";
import { InFlightDeduper } from "./cache";

test("tracked promises are shared until untracked", async () => {
	const deduper = new InFlightDeduper();
	const promise = Promise.resolve("value");

	expect(deduper.get("GET:/me")).toBeUndefined();

	deduper.track("GET:/me", promise);

	expect(deduper.get("GET:/me")).toBe(promise);
	await expect(deduper.get("GET:/me")).resolves.toBe("value");

	deduper.untrack("GET:/me", promise);

	expect(deduper.get("GET:/me")).toBeUndefined();
});

test("untrack only removes the promise it owns", () => {
	const deduper = new InFlightDeduper();
	const older = Promise.resolve("older");
	const newer = Promise.resolve("newer");

	deduper.track("GET:/me", older);
	deduper.track("GET:/me", newer);
	deduper.untrack("GET:/me", older);

	expect(deduper.get("GET:/me")).toBe(newer);

	deduper.untrack("GET:/me", newer);

	expect(deduper.get("GET:/me")).toBeUndefined();
});
