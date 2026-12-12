import { shuffled } from "../random";
import type { Square } from "./boardState";
import type { SudokuBoard, SudokuDigit } from "./sudokuState";

const EMPTY_CELLS = 24;

export interface Conflict extends Square {
	unit: "row" | "column" | "box";
}

// The first cell with the same digit, in the order isAllowed checks them.
export function findConflict(board: SudokuBoard, { row, col, digit }: SudokuDigit): Conflict | null {
	for (let i = 0; i < 9; i++) {
		const cells: Conflict[] = [
			{ unit: "row", row, col: i },
			{ unit: "column", row: i, col },
			{ unit: "box", row: row - (row % 3) + Math.floor(i / 3), col: col - (col % 3) + (i % 3) },
		];
		const conflict = cells.find((cell) => board[cell.row][cell.col] === digit);
		if (conflict) return conflict;
	}

	return null;
}

export function emptyCells(board: SudokuBoard): Square[] {
	return board.flatMap((digits, row) => digits.flatMap((digit, col) => (digit === 0 ? [{ row, col }] : [])));
}

export function countSolutions(board: SudokuBoard): number {
	const [cell] = emptyCells(board);
	if (!cell) return 1;

	let solutions = 0;
	for (let digit = 1; digit <= 9; digit++) {
		if (findConflict(board, { ...cell, digit })) continue;
		board[cell.row][cell.col] = digit;
		solutions += countSolutions(board);
		board[cell.row][cell.col] = 0;
	}

	return solutions;
}

// Rows and columns only trade places within their band of three or together with it, which keeps a solved board valid.
function shuffledLines(): number[] {
	return shuffled([0, 3, 6]).flatMap((first) => shuffled([first, first + 1, first + 2]));
}

function solvedBoard(): SudokuBoard {
	const cols = shuffledLines();
	const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]);

	return shuffledLines().map((row) => cols.map((col) => digits[(3 * (row % 3) + Math.floor(row / 3) + col) % 9]));
}

export function randomPuzzle(): SudokuBoard {
	const board = solvedBoard();
	const cells = Array.from({ length: 81 }, (_, index) => index);
	for (const cell of shuffled(cells).slice(0, EMPTY_CELLS)) board[Math.floor(cell / 9)][cell % 9] = 0;

	return countSolutions(board) === 1 ? board : randomPuzzle();
}
