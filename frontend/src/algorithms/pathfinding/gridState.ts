import type { Step } from "../types";

export interface Grid {
	rows: number;
	cols: number;
	walls: boolean[];
	start: number;
	goal: number;
	// Names the cells (row, col) instead of C4, for code that calculates with rows and columns.
	coordinates?: boolean;
}

export interface GridState {
	grid: Grid;
	current: number | null;
	neighbor: number | null;
	open: number[];
	explored: number[];
	path: number[];
	scores: (number | null)[];
	scanned: number[];
}

export type GridStep = Step<GridState>;
