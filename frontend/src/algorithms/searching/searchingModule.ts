import { randomItem, shuffled } from "../random";
import { BarChart, type BarHighlight } from "../sorting/barChart";
import type { SortState, SortStep } from "../sorting/sortTracer";
import type { AlgorithmModule, StepAction } from "../types";

const ARRAY_SIZE = 15;
const MISSING_CHANCE = 0.25;
const VALUES = Array.from({ length: 95 }, (_, index) => index + 5);

export interface SearchInput {
	array: number[];
	target: number;
}

export interface SearchingConfig {
	run: (array: number[], target: number) => SortStep[];
	actions: Record<string, StepAction>;
	sortedInput: boolean;
	checking: string;
}

export function randomSearchInput(sorted: boolean): SearchInput {
	const [missing, ...values] = shuffled(VALUES).slice(0, ARRAY_SIZE + 1);
	const array = sorted ? values.sort((a, b) => a - b) : values;

	return { array, target: Math.random() < MISSING_CHANCE ? missing : randomItem(array) };
}

export function createSearchingModule({ run, actions, sortedInput, checking }: SearchingConfig): AlgorithmModule<SortState> {
	const highlights: BarHighlight[] = [
		{ key: "comparing", label: checking, color: "bg-amber-400" },
		{ key: "sorted", label: "Found", color: "bg-emerald-500" },
	];

	return {
		generateSteps: () => {
			const { array, target } = randomSearchInput(sortedInput);
			return run(array, target);
		},
		createVisualizer: (compact) => new BarChart(compact, highlights),
		actionOf: (step) => actions[step.line] ?? "other",
	};
}
