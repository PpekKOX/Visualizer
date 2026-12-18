import type { AlgorithmModule, StepAction } from "../types";
import { BarChart } from "./barChart";
import type { SortState, SortStep } from "./sortTracer";

export const ARRAY_SIZE = 10;

export function randomArray(size: number, min = 5, max = 99): number[] {
	return Array.from({ length: size }, () => min + Math.floor(Math.random() * (max - min + 1)));
}

export function sortAction({ line, state }: SortStep): StepAction {
	if (state.swapping.length > 0) return "write";
	if (state.comparing.length > 0 || line === "compare") return "compare";
	if (state.marked.length > 0) return "select";

	return "other";
}

export function createSortingModule(
	sort: (input: number[]) => SortStep[],
	randomInput = () => randomArray(ARRAY_SIZE),
): AlgorithmModule<SortState> {
	return {
		generateSteps: () => sort(randomInput()),
		createVisualizer: (compact) => new BarChart(compact),
		actionOf: sortAction,
	};
}
