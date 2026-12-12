import type { CallFrame, StepAction, Variables } from "../types";
import type { Square } from "./boardState";
import { type Conflict, emptyCells, findConflict, randomPuzzle } from "./sudokuPuzzle";
import type { SudokuBoard, SudokuState, SudokuStep } from "./sudokuState";

const MIN_ERASED = 3;
const MAX_STEPS = 180;

type SudokuFocus = Partial<Pick<SudokuState, "checking" | "conflict" | "removed" | "solved">>;

export const sudokuActions: Record<string, StepAction> = {
	place: "write",
	rowConflict: "compare",
	columnConflict: "compare",
	boxConflict: "compare",
	backtrack: "select",
};

const label = ({ row, col }: Square) => `row ${row}, column ${col}`;

function conflictPlace({ unit, row, col }: Conflict): string {
	if (unit === "row") return `row (column ${col})`;
	if (unit === "column") return `column (row ${row})`;

	return `box (${label({ row, col })})`;
}

export function solveSudoku(puzzle: SudokuBoard): SudokuStep[] {
	const steps: SudokuStep[] = [];
	const board = puzzle.map((digits) => [...digits]);
	const empty = emptyCells(board);
	const frames: CallFrame[] = [{ name: "solveSudoku", args: ["board"] }];
	let tried = 0;
	let erased = 0;

	function record(line: string, message: string, variables: Variables, focus: SudokuFocus = {}): void {
		steps.push({
			line,
			message,
			variables,
			callStack: frames.map(({ name, args }) => ({ name, args: [...args] })),
			state: { puzzle, board: board.map((digits) => [...digits]), checking: null, conflict: null, removed: null, solved: false, ...focus },
		});
	}

	function fillCell(index: number): boolean {
		frames.push({ name: "fillCell", args: ["board", "empty", index] });
		if (index === empty.length) return true;

		const { row, col } = empty[index];
		const next = empty[index + 1];
		for (let digit = 1; digit <= 9; digit++) {
			const cell = { row, col, digit };
			const variables = { index, row, col, digit };
			const conflict = findConflict(board, cell);
			tried++;

			if (conflict) {
				const retry = digit < 9 ? `Try ${digit + 1}.` : "That was the last digit for this cell.";
				record(`${conflict.unit}Conflict`, `${digit} is already in this ${conflictPlace(conflict)}, so it cannot go into ${label(cell)}. ${retry}`, variables, { checking: cell, conflict });
				continue;
			}

			board[row][col] = digit;
			const target = next ? `${label(cell)} and go on with the next empty cell, ${label(next)}` : `the last empty cell, ${label(cell)}`;
			record("place", `${digit} is not in this row, column or box yet. Write it into ${target}.`, variables, { checking: cell });

			if (fillCell(index + 1)) return true;

			board[row][col] = 0;
			erased++;
			const retry = digit < 9 ? `Try ${digit + 1}.` : "It was the last digit, so this call has nothing left to try either.";
			record("backtrack", `No digit in ${label(next)} leads to a solution, so fillCell returns false. Erase the ${digit} from ${label(cell)}. ${retry}`, variables, { removed: cell });
		}

		frames.pop();
		return false;
	}

	record(
		"init",
		`Every row, every column and every 3 × 3 box needs each digit from 1 to 9 exactly once. Collect the ${empty.length} empty cells row by row and fill them in this order, starting with ${label(empty[0])}.`,
		{},
	);

	if (fillCell(0)) {
		frames.splice(1);
		record("done", `Done. All ${empty.length} empty cells are filled, so every call returns true. The search tried ${tried} digits and erased ${erased} of them again.`, {}, { solved: true });
	}

	return steps;
}

// Some random puzzles need no backtracking at all, others several hundred steps.
export function randomSudokuRun(): SudokuStep[] {
	const steps = solveSudoku(randomPuzzle());
	const erased = steps.filter((step) => step.line === "backtrack").length;

	return erased >= MIN_ERASED && steps.length <= MAX_STEPS ? steps : randomSudokuRun();
}
