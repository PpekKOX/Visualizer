import { describe, expect, it } from "vitest";
import { randomSudokuRun, solveSudoku } from "./sudoku";
import { countSolutions, emptyCells, findConflict, randomPuzzle } from "./sudokuPuzzle";
import type { SudokuBoard, SudokuStep } from "./sudokuState";

const puzzles = Array.from({ length: 50 }, randomPuzzle);
const runs = puzzles.map(solveSudoku);

const boardOf = (digits: string): SudokuBoard => digits.split(" ").map((row) => [...row].map(Number));
const count = (steps: SudokuStep[], line: string) => steps.filter((step) => step.line === line).length;

const PUZZLE = boardOf("530070000 600195000 098000060 800060003 400803001 700020006 060000280 000419005 000080079");
const SOLUTION = boardOf("534678912 672195348 198342567 859761423 426853791 713924856 961537284 287419635 345286179");

function isValid(board: SudokuBoard): boolean {
	const indices = [...Array(9).keys()];
	const boxes = indices.map((box) => indices.map((i) => board[Math.floor(box / 3) * 3 + Math.floor(i / 3)][(box % 3) * 3 + (i % 3)]));
	const columns = indices.map((col) => board.map((row) => row[col]));

	return [...board, ...columns, ...boxes].every((unit) => [...unit].sort().join("") === "123456789");
}

describe("findConflict", () => {
	it("finds the same digit in the row, the column and the box", () => {
		expect(findConflict(PUZZLE, { row: 0, col: 2, digit: 7 })).toEqual({ unit: "row", row: 0, col: 4 });
		expect(findConflict(PUZZLE, { row: 0, col: 3, digit: 4 })).toEqual({ unit: "column", row: 7, col: 3 });
		expect(findConflict(PUZZLE, { row: 0, col: 2, digit: 6 })).toEqual({ unit: "box", row: 1, col: 0 });
		expect(findConflict(PUZZLE, { row: 0, col: 2, digit: 4 })).toBeNull();
	});
});

describe("countSolutions", () => {
	const without = (...digits: number[]) => SOLUTION.map((row) => row.map((digit) => (digits.includes(digit) ? 0 : digit)));

	it("tells a puzzle with one solution from one with several", () => {
		expect(countSolutions(without(1))).toBe(1);
		expect(countSolutions(without(1, 2))).toBeGreaterThan(1);
	});
});

describe("randomPuzzle", () => {
	it("has 24 empty cells and exactly one solution", () => {
		for (const puzzle of puzzles) {
			expect(emptyCells(puzzle)).toHaveLength(24);
			expect(countSolutions(puzzle)).toBe(1);
		}
	});
});

describe("solveSudoku", () => {
	it("solves a known puzzle", () => {
		expect(solveSudoku(PUZZLE).at(-1)!.state.board).toEqual(SOLUTION);
	});

	it("fills in the empty cells and keeps the given digits", () => {
		runs.forEach((steps, index) => {
			const { line, state } = steps.at(-1)!;

			expect(line).toBe("done");
			expect(state.solved).toBe(true);
			expect(isValid(state.board)).toBe(true);
			for (const step of steps) {
				step.state.puzzle.forEach((row, r) => row.forEach((digit, c) => digit !== 0 && expect(step.state.board[r][c]).toBe(digit)));
			}
			expect(steps[0].state.board).toEqual(puzzles[index]);
		});
	});

	it("only writes a digit that fits and names a cell with the same digit otherwise", () => {
		for (const { line, state } of runs.flat()) {
			const { board, checking, conflict, removed } = state;

			if (line.endsWith("Conflict")) {
				expect(board[checking!.row][checking!.col]).toBe(0);
				expect(board[conflict!.row][conflict!.col]).toBe(checking!.digit);
				expect(findConflict(board, checking!)).toEqual(conflict);
				expect(line).toBe(`${findConflict(board, checking!)!.unit}Conflict`);
			}
			if (line === "place") {
				const before = board.map((row, r) => row.map((digit, c) => (r === checking!.row && c === checking!.col ? 0 : digit)));
				expect(board[checking!.row][checking!.col]).toBe(checking!.digit);
				expect(findConflict(before, checking!)).toBeNull();
			}
			if (line === "backtrack") expect(board[removed!.row][removed!.col]).toBe(0);
		}
	});

	it("keeps one fillCell call per filled cell on the call stack", () => {
		runs.forEach((steps, run) => {
			const empty = emptyCells(puzzles[run]);

			for (const { line, variables, callStack, state } of steps.slice(1, -1)) {
				const index = variables.index as number;

				expect(callStack![0]).toEqual({ name: "solveSudoku", args: ["board"] });
				expect(callStack!.slice(1)).toEqual(Array.from({ length: index + 1 }, (_, i) => ({ name: "fillCell", args: ["board", "empty", i] })));
				expect(empty[index]).toEqual({ row: variables.row, col: variables.col });
				expect(emptyCells(state.board)).toHaveLength(empty.length - index - (line === "place" ? 1 : 0));
			}
		});
	});

	it("counts the digits it tried and erased", () => {
		for (const steps of runs) {
			const erased = count(steps, "backtrack");
			expect(count(steps, "place")).toBe(24 + erased);
			expect(steps.at(-1)!.message).toContain(`tried ${steps.length - 2 - erased} digits and erased ${erased} of them`);
		}
	});
});

describe("randomSudokuRun", () => {
	it("shows some backtracking and stays short", () => {
		for (let run = 0; run < 50; run++) {
			const steps = randomSudokuRun();
			expect(count(steps, "backtrack")).toBeGreaterThanOrEqual(3);
			expect(steps.length).toBeLessThanOrEqual(180);
		}
	});
});
