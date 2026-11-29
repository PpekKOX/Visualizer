import { describe, expect, it } from "vitest";
import { createBoardModule } from "./boardModule";
import type { BoardStep } from "./boardState";
import { nQueens, nQueensActions, randomBoardSize } from "./nQueens";

const SIZES = [1, 4, 5, 6, 7, 8];

const attacks = (queens: number[], row: number, col: number) => queens.some((queenCol, r) => r < row && (queenCol === col || Math.abs(queenCol - col) === row - r));
const count = (steps: BoardStep[], line: string) => steps.filter((step) => step.line === line).length;

describe("randomBoardSize", () => {
	it("picks 4, 5 or 6", () => {
		const sizes = new Set(Array.from({ length: 200 }, randomBoardSize));
		expect([...sizes].sort()).toEqual([4, 5, 6]);
	});
});

describe("nQueens", () => {
	it.each(SIZES)("places %i queens that do not attack each other", (n) => {
		const last = nQueens(n).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.state.solved).toBe(true);
		expect(last.state.queens).toHaveLength(n);
		last.state.queens.forEach((col, row) => expect(attacks(last.state.queens, row, col)).toBe(false));
	});

	it("finds the first solution in the order it tries the columns", () => {
		expect(nQueens(4).at(-1)!.variables.queens).toEqual([1, 3, 0, 2]);
		expect(nQueens(5).at(-1)!.variables.queens).toEqual([0, 2, 4, 1, 3]);
		expect(nQueens(6).at(-1)!.variables.queens).toEqual([1, 3, 5, 0, 2, 4]);
	});

	it.each([
		[4, 26, 4],
		[5, 15, 0],
		[6, 171, 25],
	])("checks every square once per visit on %i × %i: %i squares, %i queens taken back", (n, checked, takenBack) => {
		const steps = nQueens(n);

		expect(count(steps, "place") + count(steps, "conflict")).toBe(checked);
		expect(count(steps, "backtrack")).toBe(takenBack);
		expect(steps.at(-1)!.message).toContain(`checked ${checked} squares`);
	});

	it("only places a queen on a safe square and names a real attacker otherwise", () => {
		for (const n of SIZES) {
			for (const step of nQueens(n)) {
				const { row, col } = step.variables as { row: number; col: number };
				const { queens, attacker } = step.state;

				if (step.line === "place") expect(attacks(queens, row, col)).toBe(false);
				if (step.line === "conflict") {
					expect(attacks(queens, row, col)).toBe(true);
					expect(queens[attacker!] === col || Math.abs(queens[attacker!] - col) === row - attacker!).toBe(true);
				}
			}
		}
	});

	it("keeps one placeQueen call per row on the call stack", () => {
		for (const step of nQueens(6).slice(1, -1)) {
			const frames = step.callStack!;
			const { row } = step.variables;
			const placed = step.line === "place" ? 1 : 0;

			expect(frames[0]).toEqual({ name: "solveNQueens", args: [6] });
			expect(frames.slice(1).map((frame) => frame.args[1])).toEqual([...Array((row as number) + 1).keys()]);
			expect(step.state.queens).toHaveLength((row as number) + placed);
			expect(step.variables.queens).toEqual(step.state.queens);
		}
		expect(nQueens(6).at(-1)!.callStack).toEqual([{ name: "solveNQueens", args: [6] }]);
	});

	it("shows the queen that was taken back", () => {
		for (const step of nQueens(6).filter((candidate) => candidate.line === "backtrack")) {
			const { row, col } = step.variables;
			expect(step.state.removed).toEqual({ row, col });
			expect(step.state.queens[row as number]).toBeUndefined();
		}
	});
});

describe("board module", () => {
	it("plays a sound for every step key that has one", () => {
		const module = createBoardModule(() => nQueens(randomBoardSize()), nQueensActions);
		const steps = Array.from({ length: 10 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(nQueensActions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(nQueensActions[step.line] ?? "other");
	});
});
