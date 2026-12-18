import type { Variables } from "../types";
import type { BinPackingConfig } from "./binPackingModule";
import type { BinStep } from "./binState";
import { BinTracer, type BinFocus } from "./binTracer";
import { CAPACITY, compareWithFewest, randomItems } from "./items";

// Records the First Fit loop over the tracer's items, from the line that creates free on. `shown` adds variables to every step.
export function packFirstFit(trace: BinTracer, intro: string, shown: Variables = {}): void {
	const { items } = trace;
	const free: number[] = [];

	function record(line: string, message: string, variables: Variables, focus: BinFocus = {}): void {
		trace.record(line, message, { ...shown, ...variables, free }, focus);
	}

	record("init", `${intro} free lists the room left in every bin and starts empty.`, {});

	items.forEach((item, index) => {
		let i = 0;
		const start = index === 0 ? `The first item has size ${item}.` : `Next item: item = ${item}.`;
		record("nextItem", `${start} Look for a bin with enough room, starting with the first one: i = 0.`, { item, i }, { current: index });

		while (i < free.length && item > free[i]) {
			i++;
			record("noRoom", `item = ${item} is greater than free[${i - 1}] = ${free[i - 1]}, so it does not fit into bin ${i - 1}. Try the next bin: i = ${i}.`, { item, i }, { current: index, bin: i - 1 });
		}

		if (i === free.length) {
			const none = free.length === 0 ? "There is no bin yet" : free.length === 1 ? `The only bin has no room for item = ${item}` : `None of the ${free.length} bins has room for item = ${item}`;
			free.push(CAPACITY);
			trace.openBin();
			record("openBin", `${none}, so i = ${i} is free.length. Open bin ${i}: free[${i}] = capacity = ${CAPACITY}.`, { item, i }, { current: index, bin: i });
		} else {
			record("fits", `item = ${item} is not greater than free[${i}] = ${free[i]}, so bin ${i} is the first bin with enough room. The loop stops at i = ${i}.`, { item, i }, { current: index, bin: i });
		}

		free[i] -= item;
		trace.put(index, i);
		record("place", `Put the item into bin ${i}: free[${i}] = ${free[i] + item} − ${item} = ${free[i]}.`, { item, i }, { current: index, bin: i });
	});

	record("done", `All ${items.length} items are packed, so the loop ends and returns free.length = ${free.length}. ${compareWithFewest(items, free.length)}`, {}, { finished: true });
}

export function firstFit(items: number[]): BinStep[] {
	const trace = new BinTracer(items);
	packFirstFit(trace, `Pack ${items.length} items into bins that hold ${CAPACITY} each. First Fit keeps every bin open and puts each item into the first bin with enough room.`);

	return trace.finish();
}

export const fillsEarlierBin = (step: BinStep): boolean => step.line === "fits" && step.state.bin! < step.state.bins.length - 1;

// Draws again until an item goes into a bin before the last one, which Next Fit could never do.
function itemsThatFillAnEarlierBin(): number[] {
	for (;;) {
		const items = randomItems();
		if (firstFit(items).some(fillsEarlierBin)) return items;
	}
}

export const firstFitConfig: BinPackingConfig = {
	run: firstFit,
	randomItems: itemsThatFillAnEarlierBin,
	actions: {
		noRoom: "compare",
		fits: "select",
		openBin: "write",
		place: "write",
	},
	view: {},
};
