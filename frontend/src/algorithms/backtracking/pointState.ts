import type { Step } from "../types";
import type { Square } from "./boardState";

export interface PointState {
	size: number;
	points: Square[];
	checking: Square | null;
	blockers: [Square, Square] | null;
	removed: Square | null;
	solved: boolean;
}

export type PointStep = Step<PointState>;
