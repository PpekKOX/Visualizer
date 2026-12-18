import type { BinPackingConfig } from "./binPackingModule";
import type { BinStep } from "./binState";
import { BinTracer } from "./binTracer";
import { firstFitConfig, packFirstFit } from "./firstFit";
import { randomItems } from "./items";

export function firstFitDecreasing(items: number[]): BinStep[] {
	const sortedItems = [...items].sort((a, b) => b - a);
	const trace = new BinTracer(sortedItems);

	trace.record(
		"sort",
		`Sort the items [${items.join(", ")}] from largest to smallest. The large items, which are the hardest to place, then get their bins first, and the small ones fill the gaps at the end.`,
		{ sortedItems },
	);
	packFirstFit(trace, "Now pack them like First Fit: put each item into the first bin with enough room.", { sortedItems });

	return trace.finish();
}

export const firstFitDecreasingConfig: BinPackingConfig = {
	run: firstFitDecreasing,
	randomItems,
	actions: { sort: "write", ...firstFitConfig.actions },
	view: {},
};
