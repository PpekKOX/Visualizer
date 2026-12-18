import { describe, expect, it } from "vitest";
import { CAPACITY, fewestBins, ITEM_COUNT, MAX_ITEM, MIN_ITEM, randomItems } from "./items";

const itemLists = Array.from({ length: 200 }, () => randomItems());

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
