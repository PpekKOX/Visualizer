import { describe, expect, it } from "vitest";
import { algorithms } from "./backtrackingAlgorithms";
import type { Square } from "./boardState";
import { knightsTourActions } from "./knightsTour";
import { nQueens, nQueensActions, randomBoardSize } from "./nQueens";
import { inLine, noThreeInLine, noThreeInLineActions, randomGridSize } from "./noThreeInLine";
import { sudokuActions } from "./sudoku";

const SIZES = [1, 4, 5, 6, 7, 8];

const attacks = (queens: number[], row: number, col: number) => queens.some((queenCol, r) => r < row && (queenCol === col || Math.abs(queenCol - col) === row - r));
const count = (steps: { line: string }[], line: string) => steps.filter((step) => step.line === line).length;
const pairs = (points: Square[]) => points.flatMap((a, i) => points.slice(i + 1).map((b) => [a, b]));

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

describe("randomGridSize", () => {
	it("picks 3, 4 or 5", () => {
		const sizes = new Set(Array.from({ length: 200 }, randomGridSize));
		expect([...sizes].sort()).toEqual([3, 4, 5]);
	});
});

describe("inLine", () => {
	const a = { row: 0, col: 1 };

	it.each([
		["a column", { row: 2, col: 1 }, { row: 3, col: 1 }, true],
		["a row", { row: 0, col: 2 }, { row: 0, col: 4 }, true],
		["a diagonal", { row: 1, col: 0 }, { row: 2, col: -1 }, true],
		["a steep line", { row: 2, col: 2 }, { row: 4, col: 3 }, true],
		["a bend", { row: 2, col: 2 }, { row: 4, col: 4 }, false],
	])("recognizes %s", (_name, b, c, expected) => {
		expect(inLine(a, b, c)).toBe(expected);
	});
});

describe("noThreeInLine", () => {
	const sizes = [2, 3, 4, 5, 6];

	it.each(sizes)("places two points in every row of a grid of size %i, no three in line", (n) => {
		const { line, state } = noThreeInLine(n).at(-1)!;

		expect(line).toBe("done");
		expect(state.solved).toBe(true);
		expect(state.points.map((point) => point.row)).toEqual(Array.from({ length: 2 * n }, (_, index) => Math.floor(index / 2)));
		for (const [a, b] of pairs(state.points)) {
			expect(state.points.filter((point) => inLine(a, b, point))).toEqual([a, b]);
		}
	});

	it.each([
		[3, 11, 1],
		[4, 71, 23],
		[5, 87, 21],
	])("checks every position once per visit on %i × %i: %i positions, %i points taken back", (n, checked, takenBack) => {
		const steps = noThreeInLine(n);

		expect(count(steps, "place") + count(steps, "conflict")).toBe(checked);
		expect(count(steps, "backtrack")).toBe(takenBack);
		expect(steps.at(-1)!.message).toContain(`checked ${checked} positions and took back ${takenBack} point`);
	});

	it("only places a point on a free position and names the first two blockers otherwise", () => {
		for (const n of sizes) {
			for (const { line, variables, state } of noThreeInLine(n)) {
				const position = { row: variables.row, col: variables.col } as Square;

				if (line === "place") {
					expect(state.points.at(-1)).toEqual(position);
					expect(pairs(state.points.slice(0, -1)).some(([a, b]) => inLine(a, b, position))).toBe(false);
				}
				if (line === "conflict") expect(state.blockers).toEqual(pairs(state.points).find(([a, b]) => inLine(a, b, position)));
				if (line === "backtrack") expect(state.removed).toEqual(position);
			}
		}
	});

	it("has the second blocker between the first one and the checked position, so that one line shows all three", () => {
		for (const { checking, blockers } of sizes.flatMap((n) => noThreeInLine(n)).map((step) => step.state)) {
			if (!blockers) continue;
			const [a, b] = blockers;
			expect(b.row).toBeGreaterThan(a.row);
			expect(b.row).toBeLessThan(checking!.row);
		}
	});

	it("keeps one placePoint call per point on the call stack", () => {
		for (const { line, variables, callStack, state } of noThreeInLine(5).slice(1, -1)) {
			const points = line === "place" ? state.points.slice(0, -1) : state.points;
			const firstCols = [0, ...points.map((point, index) => (index % 2 === 0 ? point.col + 1 : 0))];

			expect(callStack).toEqual([{ name: "noThreeInLine", args: [5] }, ...firstCols.map((firstCol) => ({ name: "placePoint", args: ["points", firstCol, 5] }))]);
			expect(variables.row).toBe(Math.floor(points.length / 2));
			expect(variables.points).toEqual(state.points.map(({ row, col }) => `(${row}, ${col})`));
		}
		expect(noThreeInLine(5).at(-1)!.callStack).toEqual([{ name: "noThreeInLine", args: [5] }]);
	});
});

describe("board modules", () => {
	it.each([
		["nqueens", nQueensActions],
		["nothreeinline", noThreeInLineActions],
		["sudokusolver", sudokuActions],
		["knightstour", knightsTourActions],
	])("%s: plays a sound for every step key that has one", (slug, actions) => {
		const module = algorithms.get(slug)!;
		const steps = Array.from({ length: 10 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(actions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(actions[step.line] ?? "other");
	});
});
