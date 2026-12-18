import { describe, expect, it } from "vitest";
import { createBinPackingModule } from "./binPackingModule";
import type { BinState, BinStep } from "./binState";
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

describe("bin packing modules", () => {
	it.each([["nextFit", nextFitConfig]] as const)("%s: every step key with a sound exists and gets its sound", (_name, config) => {
		const module = createBinPackingModule(config);
		const steps = Array.from({ length: 10 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(config.actions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
	});
});
