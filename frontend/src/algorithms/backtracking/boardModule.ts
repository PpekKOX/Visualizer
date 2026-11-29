import type { AlgorithmModule, StepAction } from "../types";
import type { BoardState, BoardStep } from "./boardState";
import { BoardView } from "./boardView";

export function createBoardModule(run: () => BoardStep[], actions: Record<string, StepAction>): AlgorithmModule<BoardState> {
	return {
		generateSteps: run,
		createVisualizer: (compact) => new BoardView(compact),
		actionOf: (step) => actions[step.line] ?? "other",
	};
}
