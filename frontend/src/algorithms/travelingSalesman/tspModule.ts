import type { AlgorithmModule, StepAction } from "../types";
import { randomCities } from "./cities";
import type { City, TourState, TourStep } from "./tourState";
import { TourView, type TourViewOptions } from "./tourView";

export interface TspConfig {
	run: (cities: City[]) => TourStep[];
	cityCount: number;
	actions: Record<string, StepAction>;
	view: TourViewOptions;
}

export function createTspModule({ run, cityCount, actions, view }: TspConfig): AlgorithmModule<TourState> {
	return {
		generateSteps: () => run(randomCities(cityCount)),
		createVisualizer: (compact) => new TourView(view, compact),
		actionOf: (step) => actions[step.line] ?? "other",
	};
}
