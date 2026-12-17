import type { Step } from "../types";
import type { Square } from "./boardState";

export interface NumberedSquare extends Square {
	number: number;
}

export interface KnightState {
	rows: number;
	cols: number;
	board: number[][];
	knight: Square;
	move: [Square, Square] | null;
	removed: NumberedSquare | null;
	solved: boolean;
}

export type KnightStep = Step<KnightState>;
