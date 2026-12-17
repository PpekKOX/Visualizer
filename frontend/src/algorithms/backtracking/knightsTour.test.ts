import { describe, expect, it } from "vitest";
import type { Square } from "./boardState";
import { type KnightBoard, knightsTour, MOVES, randomKnightBoard } from "./knightsTour";
import type { KnightStep } from "./knightState";

const BOARDS = [
	{ rows: 3, cols: 4, start: { row: 1, col: 3 } },
	{ rows: 3, cols: 7, start: { row: 2, col: 0 } },
	{ rows: 4, cols: 5, start: { row: 0, col: 0 } },
	{ rows: 5, cols: 5, start: { row: 0, col: 0 } },
];

const count = (steps: KnightStep[], line: string) => steps.filter((step) => step.line === line).length;
const isKnightMove = (a: Square, b: Square) => MOVES.some(([dr, dc]) => a.row + dr === b.row && a.col + dc === b.col);

function squareOf(board: number[][], number: number): Square {
	const row = board.findIndex((numbers) => numbers.includes(number));
	return { row, col: board[row].indexOf(number) };
}

describe("randomKnightBoard", () => {
	it("picks every board", () => {
		const boards = new Set(Array.from({ length: 200 }, () => JSON.stringify(randomKnightBoard())));
		expect([...boards].sort()).toEqual(BOARDS.map((board) => JSON.stringify(board)).sort());
	});
});

describe("knightsTour", () => {
	it.each(BOARDS)("visits every square of a $rows × $cols board exactly once with knight moves", (board: KnightBoard) => {
		const { line, state } = knightsTour(board).at(-1)!;
		const squares = board.rows * board.cols;

		expect(line).toBe("done");
		expect(state.solved).toBe(true);
		expect(state.board.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: squares }, (_, index) => index + 1));
		expect(squareOf(state.board, 1)).toEqual(board.start);
		for (let number = 1; number < squares; number++) {
			expect(isKnightMove(squareOf(state.board, number), squareOf(state.board, number + 1))).toBe(true);
		}
	});

	it.each(BOARDS)("takes back some jumps on the $rows × $cols board and stays short", (board: KnightBoard) => {
		const steps = knightsTour(board);
		const takenBack = count(steps, "backtrack");

		expect(takenBack).toBeGreaterThanOrEqual(3);
		expect(steps.length).toBeLessThanOrEqual(260);
		expect(steps.at(-1)!.message).toContain(`tried ${steps.length - 2 - takenBack} moves and took back ${takenBack} jumps`);
	});

	it("ends without a tour on a board that has none", () => {
		const steps = knightsTour({ rows: 3, cols: 3, start: { row: 0, col: 0 } });

		expect(count(steps, "done")).toBe(0);
		expect(count(steps, "backtrack")).toBeGreaterThan(0);
		expect(steps.at(-1)!.state.board.flat().filter((number) => number !== 0)).toEqual([1]);
	});

	it("only jumps to a free square and names why a move is rejected otherwise", () => {
		for (const board of BOARDS) {
			let previous = knightsTour(board)[0].state;

			for (const { line, variables, state } of knightsTour(board).slice(1, -1)) {
				const target = { row: variables.r as number, col: variables.c as number };
				const from = { row: variables.row as number, col: variables.col as number };
				const outside = target.row < 0 || target.row >= board.rows || target.col < 0 || target.col >= board.cols;

				expect(isKnightMove(from, target)).toBe(true);
				expect(outside).toBe(line === "outside");
				if (line === "visited") expect(state.board[target.row][target.col]).not.toBe(0);
				if (line === "jump") {
					expect(previous.board[target.row][target.col]).toBe(0);
					expect(state.board[target.row][target.col]).toBe(variables.move);
					expect(state.knight).toEqual(target);
				}
				if (line === "backtrack") {
					expect(state.board[target.row][target.col]).toBe(0);
					expect(state.removed).toEqual({ ...target, number: variables.move });
					expect(state.knight).toEqual(from);
				}
				previous = state;
			}
		}
	});

	it("keeps one jump call per numbered square on the call stack", () => {
		for (const board of BOARDS) {
			for (const { variables, callStack, state } of knightsTour(board).slice(1, -1)) {
				const move = variables.move as number;
				const before = state.board.map((numbers) => numbers.map((number) => (number >= move ? 0 : number)));

				expect(callStack![0]).toEqual({ name: "knightsTour", args: [board.rows, board.cols, board.start.row, board.start.col] });
				expect(callStack!.slice(1)).toEqual(
					Array.from({ length: move - 1 }, (_, index) => {
						const { row, col } = squareOf(before, index + 1);
						return { name: "jump", args: ["board", row, col, index + 2] };
					}),
				);
			}
		}
	});
});
