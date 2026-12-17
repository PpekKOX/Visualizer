import { randomItem } from "../random";
import type { CallFrame, StepAction, Variables } from "../types";
import type { Square } from "./boardState";
import type { KnightState, KnightStep } from "./knightState";

export interface KnightBoard {
	rows: number;
	cols: number;
	start: Square;
}

export const MOVES: [number, number][] = [
	[-2, 1],
	[-1, 2],
	[1, 2],
	[2, 1],
	[2, -1],
	[1, -2],
	[-1, -2],
	[-2, -1],
];

// The only boards up to 6 × 12 with a start square that finishes within 260 steps and still takes back a jump.
const BOARDS: KnightBoard[] = [
	{ rows: 3, cols: 4, start: { row: 1, col: 3 } },
	{ rows: 3, cols: 7, start: { row: 2, col: 0 } },
	{ rows: 4, cols: 5, start: { row: 0, col: 0 } },
	{ rows: 5, cols: 5, start: { row: 0, col: 0 } },
];

type KnightFocus = Partial<Pick<KnightState, "move" | "removed" | "solved">>;

export const knightsTourActions: Record<string, StepAction> = {
	jump: "write",
	outside: "compare",
	visited: "compare",
	backtrack: "select",
};

export function randomKnightBoard(): KnightBoard {
	return randomItem(BOARDS);
}

const label = ({ row, col }: Square) => `row ${row}, column ${col}`;

function direction([dr, dc]: [number, number]): string {
	return `${Math.abs(dr)} ${dr < 0 ? "up" : "down"} and ${Math.abs(dc)} ${dc < 0 ? "left" : "right"}`;
}

export function knightsTour({ rows, cols, start }: KnightBoard): KnightStep[] {
	const steps: KnightStep[] = [];
	const board = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
	const frames: CallFrame[] = [{ name: "knightsTour", args: [rows, cols, start.row, start.col] }];
	const squares = rows * cols;
	let knight = start;
	let tried = 0;
	let takenBack = 0;

	function record(line: string, message: string, variables: Variables, focus: KnightFocus = {}): void {
		steps.push({
			line,
			message,
			variables,
			callStack: frames.map(({ name, args }) => ({ name, args: [...args] })),
			state: { rows, cols, board: board.map((row) => [...row]), knight, move: null, removed: null, solved: false, ...focus },
		});
	}

	function jump(from: Square, move: number): boolean {
		frames.push({ name: "jump", args: ["board", from.row, from.col, move] });
		if (move > squares) return true;

		for (const [index, offset] of MOVES.entries()) {
			const to = { row: from.row + offset[0], col: from.col + offset[1] };
			const variables = { move, row: from.row, col: from.col, r: to.row, c: to.col };
			const next = index < MOVES.length - 1 ? "Try the next move." : `That was the last move from ${label(from)}.`;
			const way = direction(offset);
			tried++;

			if (to.row < 0 || to.row >= rows || to.col < 0 || to.col >= cols) {
				record("outside", `${way} leads to ${label(to)}, which is outside the board. ${next}`, variables, { move: [from, to] });
				continue;
			}
			if (board[to.row][to.col] !== 0) {
				record("visited", `${way} leads to ${label(to)}, but the knight was there already on move ${board[to.row][to.col]}. ${next}`, variables, { move: [from, to] });
				continue;
			}

			board[to.row][to.col] = move;
			knight = to;
			const free = move === squares ? "the last free square" : "a free square";
			record("jump", `${way} leads to ${label(to)}, ${free}. The knight jumps there and writes ${move} into it.`, variables, { move: [from, to] });

			if (jump(to, move + 1)) return true;

			board[to.row][to.col] = 0;
			knight = from;
			takenBack++;
			const retry = index < MOVES.length - 1 ? `Try the next move from ${label(from)}.` : `That was the last move from ${label(from)}, so this call returns false as well.`;
			record("backtrack", `No move from ${label(to)} leads to a tour, so jump returns false. Take back move ${move} and clear the square. ${retry}`, variables, { removed: { ...to, number: move } });
		}

		frames.pop();
		return false;
	}

	board[start.row][start.col] = 1;
	record(
		"init",
		`Find a path for the knight that visits every square of the ${rows} × ${cols} board exactly once. It starts on ${label(start)}, which gets the number 1, and tries its 8 moves clockwise, starting with 2 up and 1 right.`,
		{},
	);

	if (jump(start, 2)) {
		frames.splice(1);
		record(
			"done",
			`Done. move = ${squares + 1}, so all ${squares} squares have a number, and every call returns true. The knight tried ${tried} moves and took back ${takenBack} jump${takenBack === 1 ? "" : "s"}.`,
			{},
			{ solved: true },
		);
	}

	return steps;
}
