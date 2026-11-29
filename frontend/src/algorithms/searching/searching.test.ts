import { describe, expect, it } from "vitest";
import { binarySearch, binarySearchConfig } from "./binarySearch";
import { linearSearch, linearSearchConfig } from "./linearSearch";
import { createSearchingModule, randomSearchInput } from "./searchingModule";

const ARRAY = [3, 8, 12, 19, 25, 31, 40, 47, 53, 60, 68, 74, 81, 90, 97];
const UNSORTED = [47, 3, 90, 25, 68, 12, 81, 31, 97, 8, 60, 19, 74, 40, 53];
const MISSING = [1, 10, 50, 99];

const isSorted = (array: number[]) => array.every((value, index) => index === 0 || array[index - 1] < value);

describe("randomSearchInput", () => {
	it("returns 15 distinct values, sorted only when asked", () => {
		const unsorted = Array.from({ length: 100 }, () => randomSearchInput(false).array);

		for (const sorted of [true, false]) {
			for (let run = 0; run < 100; run++) {
				const { array } = randomSearchInput(sorted);

				expect(array).toHaveLength(15);
				expect(new Set(array).size).toBe(15);
				if (sorted) expect(isSorted(array)).toBe(true);
			}
		}
		expect(unsorted.some((array) => !isSorted(array))).toBe(true);
	});

	it("sometimes looks for a value that is not in the array", () => {
		const targets = Array.from({ length: 200 }, () => randomSearchInput(true)).map(({ array, target }) => array.includes(target));

		expect(targets).toContain(true);
		expect(targets).toContain(false);
	});
});

describe("binarySearch", () => {
	it.each(ARRAY.map((target, index) => [target, index]))("finds %i at index %i", (target, index) => {
		const last = binarySearch(ARRAY, target).at(-1)!;

		expect(last.line).toBe("found");
		expect(last.variables.mid).toBe(index);
		expect(last.state.sorted).toEqual([index]);
	});

	it.each(MISSING.map((target) => [target]))("reports that %i is missing", (target) => {
		const last = binarySearch(ARRAY, target).at(-1)!;

		expect(last.line).toBe("notFound");
		expect(last.variables.low).toBeGreaterThan(last.variables.high as number);
	});

	it("checks at most log2(n) + 1 elements and always keeps the target inside the range", () => {
		for (const target of [...ARRAY, ...MISSING]) {
			const steps = binarySearch(ARRAY, target);
			const index = ARRAY.indexOf(target);

			expect(steps.filter((step) => step.line === "pickMiddle").length).toBeLessThanOrEqual(4);
			for (const step of steps) {
				const [low, high] = step.state.range!;
				expect([low, high]).toEqual([step.variables.low, step.variables.high]);
				if (index >= 0) expect(index >= low && index <= high).toBe(true);
			}
		}
	});

	it("handles an empty array", () => {
		expect(binarySearch([], 5).map((step) => step.line)).toEqual(["init", "notFound"]);
	});
});

describe("linearSearch", () => {
	it.each(UNSORTED.map((target, index) => [target, index]))("finds %i at index %i after checking every element before it", (target, index) => {
		const steps = linearSearch(UNSORTED, target);
		const last = steps.at(-1)!;

		expect(last.line).toBe("found");
		expect(last.variables.i).toBe(index);
		expect(last.state.sorted).toEqual([index]);
		expect(steps.filter((step) => step.line === "compare").map((step) => step.variables.i)).toEqual([...Array(index).keys()]);
	});

	it.each(MISSING.map((target) => [target]))("checks all elements before it reports that %i is missing", (target) => {
		const steps = linearSearch(UNSORTED, target);

		expect(steps.at(-1)!.line).toBe("notFound");
		expect(steps.filter((step) => step.line === "compare")).toHaveLength(UNSORTED.length);
		expect(steps.at(-1)!.state.range).toEqual([UNSORTED.length, UNSORTED.length - 1]);
	});

	it("dims the elements it has already checked", () => {
		for (const step of linearSearch(UNSORTED, 40).slice(1)) {
			expect(step.state.range).toEqual([step.variables.i, UNSORTED.length - 1]);
		}
	});

	it("handles an empty array", () => {
		expect(linearSearch([], 5).map((step) => step.line)).toEqual(["init", "notFound"]);
	});
});

describe("searching modules", () => {
	it.each([
		["binarySearch", binarySearchConfig],
		["linearSearch", linearSearchConfig],
	] as const)("%s: plays a sound for every step key that has one", (_name, config) => {
		const module = createSearchingModule(config);
		const steps = Array.from({ length: 50 }, () => module.generateSteps()).flat();

		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
		expect(steps.some((step) => module.actionOf(step) !== "other")).toBe(true);
	});

	it("searches a sorted array only for Binary Search", () => {
		const firstStates = (config: typeof binarySearchConfig) => Array.from({ length: 50 }, () => createSearchingModule(config).generateSteps()[0].state.array);

		expect(firstStates(binarySearchConfig).every(isSorted)).toBe(true);
		expect(firstStates(linearSearchConfig).some((array) => !isSorted(array))).toBe(true);
	});
});
