import type { Step } from "../types";

export interface BinState {
	capacity: number;
	items: number[];
	// The indices of the items in every bin, in the order they were put in.
	bins: number[][];
	current: number | null;
	bin: number | null;
	// The first `closed` bins take no more items (Next Fit).
	closed: number;
	// The number of bins at the end, so that the view can center them from the first step.
	total: number;
	finished: boolean;
}

export type BinStep = Step<BinState>;
