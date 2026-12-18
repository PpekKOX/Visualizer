import type { Variables } from "../types";
import type { BinStep } from "./binState";
import { CAPACITY } from "./items";

export interface BinFocus {
	current?: number;
	bin?: number;
	closed?: number;
	finished?: boolean;
}

export class BinTracer {
	readonly bins: number[][] = [];
	private readonly steps: BinStep[] = [];

	constructor(readonly items: number[]) {}

	openBin(): number {
		return this.bins.push([]) - 1;
	}

	put(item: number, bin: number): void {
		this.bins[bin].push(item);
	}

	record(line: string, message: string, variables: Variables, focus: BinFocus = {}): void {
		this.steps.push({
			line,
			message,
			variables: structuredClone(variables),
			state: {
				capacity: CAPACITY,
				items: this.items,
				bins: this.bins.map((bin) => [...bin]),
				current: focus.current ?? null,
				bin: focus.bin ?? null,
				closed: focus.closed ?? 0,
				total: 0,
				finished: focus.finished ?? false,
			},
		});
	}

	finish(): BinStep[] {
		for (const step of this.steps) step.state.total = this.bins.length;
		return this.steps;
	}
}
