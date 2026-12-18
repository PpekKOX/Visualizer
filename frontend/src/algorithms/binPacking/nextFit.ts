import type { Variables } from "../types";
import type { BinPackingConfig } from "./binPackingModule";
import type { BinStep } from "./binState";
import { BinTracer, type BinFocus } from "./binTracer";
import { CAPACITY, compareWithFewest, randomItems } from "./items";

export function nextFit(items: number[]): BinStep[] {
	const trace = new BinTracer(items);
	let bins = 0;
	let free = 0;

	function record(line: string, message: string, variables: Variables, focus: BinFocus = {}): void {
		trace.record(line, message, { ...variables, bins, free }, { closed: Math.max(bins - 1, 0), ...focus });
	}

	record(
		"init",
		`Pack ${items.length} items into bins that hold ${CAPACITY} each. Next Fit only keeps the last bin open: bins counts the bins and free is the room left in the open one. No bin is open yet, so both start at 0.`,
		{},
	);

	items.forEach((item, index) => {
		const open = bins - 1;

		if (item > free) {
			const reason = bins === 0 ? `The first item has size ${item}. No bin is open yet, so free = 0 and item = ${item} does not fit.` : `item = ${item} is greater than free = ${free}, so it does not fit into bin ${open}.`;
			record("noRoom", reason, { item }, { current: index, bin: bins === 0 ? undefined : open });

			const unused = free;
			bins++;
			free = CAPACITY;
			trace.openBin();
			const close = open < 0 ? "" : unused === 0 ? `Close bin ${open}, which is full. ` : `Close bin ${open} for good: Next Fit never looks at it again, so its free space of ${unused} is wasted. `;
			record("openBin", `${close}Open bin ${open + 1}: bins = ${bins} and free = capacity = ${CAPACITY}.`, { item }, { current: index, bin: open + 1 });
		} else {
			record("fits", `item = ${item} is not greater than free = ${free}, so it fits into bin ${open}, the open bin.`, { item }, { current: index, bin: open });
		}

		free -= item;
		trace.put(index, bins - 1);
		record("place", `Put the item into bin ${bins - 1}: free = ${free + item} − ${item} = ${free}.`, { item }, { current: index, bin: bins - 1 });
	});

	record("done", `All ${items.length} items are packed, so the loop ends and returns bins = ${bins}. ${compareWithFewest(items, bins)}`, {}, { finished: true });

	return trace.finish();
}

export const nextFitConfig: BinPackingConfig = {
	run: nextFit,
	randomItems,
	actions: {
		noRoom: "compare",
		fits: "select",
		openBin: "write",
		place: "write",
	},
	view: { closed: "Closed bin" },
};
