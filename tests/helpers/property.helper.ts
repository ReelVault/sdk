/**
 * Deterministic property testing for the SDK suite: a seeded generator and a
 * runner that reports the seed and the failing case. Small on purpose; the
 * generated shapes are the ones the contract and client tests need.
 */

export interface Arbitrary<T> {
	generate(random: () => number): T;
}

export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

export function custom<T>(generate: (random: () => number) => T): Arbitrary<T> {
	return { generate };
}

export function integer(min: number, max: number): Arbitrary<number> {
	return custom((random) => min + Math.floor(random() * (max - min + 1)));
}

export function oneOf<T>(first: T, ...rest: T[]): Arbitrary<T> {
	const values = [first, ...rest];

	return custom((random) => values[Math.floor(random() * values.length)] ?? first);
}

export function arrayOf<T>(element: Arbitrary<T>, options: { minLength?: number; maxLength?: number } = {}): Arbitrary<T[]> {
	const minLength = options.minLength ?? 0;
	const maxLength = options.maxLength ?? 8;

	return custom((random) => {
		const length = minLength + Math.floor(random() * (maxLength - minLength + 1));

		return Array.from({ length }, () => element.generate(random));
	});
}

const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join("");

export function stringOf(
	characters: string = PRINTABLE_ASCII,
	options: { minLength?: number; maxLength?: number } = {},
): Arbitrary<string> {
	const minLength = options.minLength ?? 0;
	const maxLength = options.maxLength ?? 8;

	return custom((random) => {
		const length = minLength + Math.floor(random() * (maxLength - minLength + 1));

		return Array.from({ length }, () => characters[Math.floor(random() * characters.length)] ?? "").join("");
	});
}

function describeValue(value: unknown): string {
	try {
		const json = JSON.stringify(value);

		return json ?? String(value);
	} catch {
		return String(value);
	}
}

/** Runs `predicate` over generated values, failing with the seed and the case that broke it. */
export function checkProperty<T>(
	generator: Arbitrary<T>,
	predicate: (value: T) => void,
	options: { runs?: number; seed?: number } = {},
): void {
	const runs = options.runs ?? 100;
	const seed = options.seed ?? 0x50524f50;
	const random = seededRandom(seed);

	for (let run = 0; run < runs; run++) {
		const value = generator.generate(random);
		try {
			predicate(value);
		} catch (error) {
			const detail = error instanceof Error ? error.message : String(error);
			throw new Error(`Property failed on run ${run} (seed 0x${seed.toString(16)}): ${detail}\nCounterexample: ${describeValue(value)}`, {
				cause: error,
			});
		}
	}
}

/** Async `checkProperty`, for properties that await the subject. */
export async function checkPropertyAsync<T>(
	generator: Arbitrary<T>,
	predicate: (value: T) => Promise<void>,
	options: { runs?: number; seed?: number } = {},
): Promise<void> {
	const runs = options.runs ?? 100;
	const seed = options.seed ?? 0x50524f50;
	const random = seededRandom(seed);

	for (let run = 0; run < runs; run++) {
		const value = generator.generate(random);
		try {
			await predicate(value);
		} catch (error) {
			const detail = error instanceof Error ? error.message : String(error);
			throw new Error(`Property failed on run ${run} (seed 0x${seed.toString(16)}): ${detail}\nCounterexample: ${describeValue(value)}`, {
				cause: error,
			});
		}
	}
}
