import type { AlgorithmModule, StepAction } from "../types";
import type { BinState, BinStep } from "./binState";
import { BinView, type BinViewOptions } from "./binView";

export interface BinPackingConfig {
	run: (items: number[]) => BinStep[];
	randomItems: () => number[];
	actions: Record<string, StepAction>;
	view: BinViewOptions;
}

export function createBinPackingModule({ run, randomItems, actions, view }: BinPackingConfig): AlgorithmModule<BinState> {
	return {
		generateSteps: () => run(randomItems()),
		createVisualizer: (compact) => new BinView(view, compact),
		actionOf: (step) => actions[step.line] ?? "other",
	};
}
