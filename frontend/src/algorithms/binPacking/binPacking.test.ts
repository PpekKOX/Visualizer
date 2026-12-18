import { describe, expect, it } from "vitest";
import { createBinPackingModule } from "./binPackingModule";
import type { BinState, BinStep } from "./binState";
import { fillsEarlierBin, firstFit, firstFitConfig } from "./firstFit";
import { firstFitDecreasing, firstFitDecreasingConfig } from "./firstFitDecreasing";
import { CAPACITY, fewestBins, ITEM_COUNT, MAX_ITEM, MIN_ITEM, randomItems } from "./items";
import { nextFit, nextFitConfig } from "./nextFit";

const itemLists = Array.from({ length: 200 }, () => randomItems());

const count = (steps: BinStep[], line: string) => steps.filter((step) => step.line === line).length;
const load = (state: BinState, bin: number[]) => bin.reduce((sum, item) => sum + state.items[item], 0);

// Tries every way to split the items into groups, without any shortcuts.
function fewestBinsSlowly(items: number[]): number {
	const loads: number[] = [];
	let fewest = Infinity;

	(function place(index: number): void {
		if (index === items.length) {
			fewest = Math.min(fewest, loads.length);
			return;
		}
		for (let bin = 0; bin <= loads.length; bin++) {
			if (bin === loads.length) loads.push(0);
			if (loads[bin] + items[index] <= CAPACITY) {
				loads[bin] += items[index];
				place(index + 1);
				loads[bin] -= items[index];
			}
			if (loads[bin] === 0) loads.pop();
		}
	})(0);

	return fewest;
}

// free in the variables must match the bins that are drawn.
function expectFreeMatchesBins(step: BinStep): void {
	expect(step.variables.free).toEqual(step.state.bins.map((bin) => CAPACITY - load(step.state, bin)));
}

// Checks every item: the bins it tries in order, the bin it lands in and the steps in between.
function expectFirstFit(steps: BinStep[]): void {
	steps.forEach((step, index) => {
		if (step.line !== "nextItem") return;

		const { item } = step.variables as Record<string, number>;
		const free = step.variables.free as number[];
		const target = free.findIndex((room) => item <= room);
		const bin = target === -1 ? free.length : target;
		const lines = steps.slice(index + 1, index + bin + 3).map((next) => next.line);

		expect(lines).toEqual([...Array(bin).fill("noRoom"), target === -1 ? "openBin" : "fits", "place"]);
		steps.slice(index + 1, index + bin + 1).forEach((next, tried) => expect(next.state.bin).toBe(tried));
		expect(steps[index + bin + 2].state.bins[bin].at(-1)).toBe(step.state.current);
		expect(steps[index + bin + 2].variables.i).toBe(bin);
	});
}

function expectValidPacking(state: BinState): void {
	expect(state.bins.flat().sort((a, b) => a - b)).toEqual([...state.items.keys()]);
	for (const bin of state.bins) {
		expect(bin.length).toBeGreaterThan(0);
		expect(load(state, bin)).toBeLessThanOrEqual(state.capacity);
	}
}

describe("items", () => {
	it("are random sizes that fit into a bin", () => {
		for (const items of itemLists) {
			expect(items).toHaveLength(ITEM_COUNT);
			for (const item of items) {
				expect(Number.isInteger(item)).toBe(true);
				expect(item).toBeGreaterThanOrEqual(MIN_ITEM);
				expect(item).toBeLessThanOrEqual(MAX_ITEM);
			}
		}
		expect(MAX_ITEM).toBeLessThanOrEqual(CAPACITY);
	});

	it("need exactly as many bins as trying every split shows", () => {
		expect(fewestBins([])).toBe(0);
		expect(fewestBins([5, 5, 5, 5])).toBe(2);
		expect(fewestBins([6, 6, 6])).toBe(3);
		expect(fewestBins([7, 3, 6, 4, 5, 5])).toBe(3);
		expect(fewestBins([6, 5, 6, 5])).toBe(3);

		for (const items of itemLists.slice(0, 40)) {
			const sample = items.slice(0, 7);
			expect(fewestBins(sample)).toBe(fewestBinsSlowly(sample));
		}
		for (const items of itemLists) {
			const sum = items.reduce((total, item) => total + item, 0);
			expect(fewestBins(items)).toBeGreaterThanOrEqual(Math.ceil(sum / CAPACITY));
		}
	});
});

describe("nextFit", () => {
	it("packs the items in their order into as many bins as it returns", () => {
		for (const items of itemLists) {
			const steps = nextFit(items);
			const last = steps.at(-1)!;

			expect(last.line).toBe("done");
			expect(last.state.finished).toBe(true);
			expectValidPacking(last.state);
			expect(last.state.bins.flat()).toEqual([...items.keys()]);
			expect(last.variables.bins).toBe(last.state.bins.length);
			expect(count(steps, "openBin")).toBe(last.state.bins.length);
			expect(count(steps, "place")).toBe(items.length);
			for (const step of steps) expect(step.state.total).toBe(last.state.bins.length);
		}
	});

	it("opens a new bin only for an item that does not fit into the open one", () => {
		for (const items of itemLists) {
			const steps = nextFit(items);

			steps.forEach((step, index) => {
				const { item, free, bins } = step.variables as Record<string, number>;
				const open = step.state.bins.at(-1);

				expect(bins).toBe(step.state.bins.length);
				expect(step.state.closed).toBe(Math.max(bins - 1, 0));
				expect(free).toBe(open ? CAPACITY - load(step.state, open) : 0);
				if (step.line === "noRoom") {
					expect(item).toBeGreaterThan(free);
					expect(steps[index + 1].line).toBe("openBin");
				}
				if (step.line === "fits") {
					expect(item).toBeLessThanOrEqual(free);
					expect(step.state.bin).toBe(bins - 1);
					expect(steps[index + 1].line).toBe("place");
				}
				if (step.line === "place") expect(step.state.bins.at(-1)!.at(-1)).toBe(step.state.current);
			});
		}
	});

	it("never needs more than 2 · OPT − 1 bins", () => {
		for (const items of itemLists) {
			expect(nextFit(items).at(-1)!.state.bins.length).toBeLessThanOrEqual(2 * fewestBins(items) - 1);
		}
	});

	it("compares the result with the fewest bins possible", () => {
		const wasteful = nextFit([6, 5, 6, 5]).at(-1)!;
		const optimal = nextFit([6, 4, 5, 5]).at(-1)!;

		expect(wasteful.state.bins).toEqual([[0], [1], [2], [3]]);
		expect(wasteful.message).toContain("returns bins = 4. Trying every packing shows that 3 bins are enough, so this packing uses 1 more.");
		expect(optimal.state.bins).toEqual([[0, 1], [2, 3]]);
		expect(optimal.message).toContain("this is also the fewest possible");
	});
});

describe("firstFit", () => {
	it("packs every item into the first bin with enough room", () => {
		for (const items of itemLists) {
			const steps = firstFit(items);
			const last = steps.at(-1)!;

			expect(last.line).toBe("done");
			expect(last.state.finished).toBe(true);
			expectValidPacking(last.state);
			expectFirstFit(steps);
			expect(count(steps, "nextItem")).toBe(items.length);
			expect((last.variables.free as number[]).length).toBe(last.state.bins.length);
			for (const step of steps) {
				expectFreeMatchesBins(step);
				expect(step.state.closed).toBe(0);
				expect(step.state.total).toBe(last.state.bins.length);
			}
		}
	});

	it("follows the code step by step", () => {
		const steps = firstFit([4, 7, 2]);

		expect(steps.map((step) => step.line)).toEqual(["init", "nextItem", "openBin", "place", "nextItem", "noRoom", "openBin", "place", "nextItem", "fits", "place", "done"]);
		expect(steps[5].variables).toEqual({ item: 7, i: 1, free: [6] });
		expect(steps[9].variables).toEqual({ item: 2, i: 0, free: [6, 3] });
		expect(steps.at(-1)!.state.bins).toEqual([[0, 2], [1]]);
	});

	it("never needs more bins than Next Fit or more than 1.7 · OPT", () => {
		for (const items of itemLists) {
			const bins = firstFit(items).at(-1)!.state.bins.length;

			expect(bins).toBeLessThanOrEqual(nextFit(items).at(-1)!.state.bins.length);
			expect(bins).toBeLessThanOrEqual(Math.floor(1.7 * fewestBins(items)));
		}

		const last = firstFit([6, 5, 6, 5]).at(-1)!;
		expect(last.state.bins).toEqual([[0], [1, 3], [2]]);
		expect(last.message).toContain("returns free.length = 3. Trying every packing shows that this is also the fewest possible");
	});

	it("gets items that put at least one into an earlier bin", () => {
		const module = createBinPackingModule(firstFitConfig);

		for (let run = 0; run < 50; run++) expect(module.generateSteps().some(fillsEarlierBin)).toBe(true);
		expect(firstFit([4, 7, 2]).some(fillsEarlierBin)).toBe(true);
		expect(firstFit([4, 7, 8]).some(fillsEarlierBin)).toBe(false);
	});
});

describe("firstFitDecreasing", () => {
	it("sorts the items from largest to smallest and then packs them like First Fit", () => {
		for (const items of itemLists) {
			const [sort, ...steps] = firstFitDecreasing(items);
			const sortedItems = [...items].sort((a, b) => b - a);
			const firstFitSteps = firstFit(sortedItems);

			expect(sort.line).toBe("sort");
			expect(sort.variables).toEqual({ sortedItems });
			expect(sort.message).toContain(`Sort the items [${items.join(", ")}] from largest to smallest.`);
			expect(sort.state.items).toEqual(sortedItems);
			expect(steps.map((step) => step.line)).toEqual(firstFitSteps.map((step) => step.line));
			expect(steps.map((step) => step.state)).toEqual(firstFitSteps.map((step) => step.state));
			steps.forEach((step, index) => {
				const { sortedItems: shown, ...variables } = step.variables;
				expect(shown).toEqual(sortedItems);
				expect(variables).toEqual(firstFitSteps[index].variables);
			});
			expectValidPacking(steps.at(-1)!.state);
			expectFirstFit(steps);
		}
	});

	it("never needs more than 11/9 · OPT + 6/9 bins", () => {
		for (const items of itemLists) {
			expect(firstFitDecreasing(items).at(-1)!.state.bins.length).toBeLessThanOrEqual((11 / 9) * fewestBins(items) + 6 / 9);
		}

		const items = [4, 4, 4, 6, 6, 6];
		expect(firstFit(items).at(-1)!.state.bins).toHaveLength(4);
		expect(firstFitDecreasing(items).at(-1)!.state.bins).toEqual([[0, 3], [1, 4], [2, 5]]);
	});
});

describe("bin packing modules", () => {
	it.each([
		["nextFit", nextFitConfig],
		["firstFit", firstFitConfig],
		["firstFitDecreasing", firstFitDecreasingConfig],
	] as const)("%s: every step key with a sound exists and gets its sound", (_name, config) => {
		const module = createBinPackingModule(config);
		const steps = Array.from({ length: 10 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(config.actions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
	});
});
