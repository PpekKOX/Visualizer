import type { Step } from "../types";

export interface Square {
	row: number;
	col: number;
}

export interface BoardState {
	size: number;
	queens: number[];
	checking: Square | null;
	attacker: number | null;
	removed: Square | null;
	solved: boolean;
}

export type BoardStep = Step<BoardState>;
