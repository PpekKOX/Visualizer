import type { AlgorithmModule, Step, StepAction, Visualizer } from "../types";

export function createBoardModule<TState>(
	run: () => Step<TState>[],
	actions: Record<string, StepAction>,
	View: new (compact?: boolean) => Visualizer<TState>,
): AlgorithmModule<TState> {
	return {
		generateSteps: run,
		createVisualizer: (compact) => new View(compact),
		actionOf: (step) => actions[step.line] ?? "other",
	};
}
