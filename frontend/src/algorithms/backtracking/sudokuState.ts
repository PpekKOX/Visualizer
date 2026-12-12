import type { Step } from "../types";
import type { Square } from "./boardState";

export type SudokuBoard = number[][];

export interface SudokuDigit extends Square {
	digit: number;
}

export interface SudokuState {
	puzzle: SudokuBoard;
	board: SudokuBoard;
	checking: SudokuDigit | null;
	conflict: Square | null;
	removed: SudokuDigit | null;
	solved: boolean;
}

export type SudokuStep = Step<SudokuState>;
