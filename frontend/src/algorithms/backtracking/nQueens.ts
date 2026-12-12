import { randomItem } from "../random";
import type { CallFrame, StepAction, Variables } from "../types";
import type { BoardStep, Square } from "./boardState";

const BOARD_SIZES = [4, 5, 6];

interface BoardFocus {
	checking?: Square;
	attacker?: number;
	removed?: Square;
}

export const nQueensActions: Record<string, StepAction> = {
	place: "write",
	conflict: "compare",
	backtrack: "select",
};

export function randomBoardSize(): number {
	return randomItem(BOARD_SIZES);
}

export function nQueens(n: number): BoardStep[] {
	const steps: BoardStep[] = [];
	const queens: number[] = [];
	const frames: CallFrame[] = [{ name: "solveNQueens", args: [n] }];
	let checked = 0;
	let takenBack = 0;

	function record(line: string, message: string, variables: Variables, focus: BoardFocus = {}, solved = false): void {
		steps.push({
			line,
			message,
			variables: { ...variables, queens: [...queens] },
			callStack: frames.map(({ name, args }) => ({ name, args: [...args] })),
			state: {
				size: n,
				queens: [...queens],
				checking: focus.checking ?? null,
				attacker: focus.attacker ?? null,
				removed: focus.removed ?? null,
				solved,
			},
		});
	}

	// The first queen above that attacks the square, in the order isSafe checks them.
	function attackerOf(row: number, col: number): number | null {
		const attacker = queens.findIndex((queenCol, r) => queenCol === col || Math.abs(queenCol - col) === row - r);
		return attacker === -1 ? null : attacker;
	}

	function placeQueen(row: number): boolean {
		frames.push({ name: "placeQueen", args: ["queens", row, n] });
		if (row === n) return true;

		for (let col = 0; col < n; col++) {
			const square = { row, col };
			const attacker = attackerOf(row, col);
			checked++;

			if (attacker !== null) {
				const along = queens[attacker] === col ? "in the same column" : "on the same diagonal";
				const next = col < n - 1 ? "Try the next column." : `That was the last column of row ${row}.`;
				record("conflict", `Row ${row}, column ${col} is attacked by the queen in row ${attacker}, column ${queens[attacker]}: they are ${along}. ${next}`, { row, col }, { checking: square, attacker });
				continue;
			}

			queens.push(col);
			const next = row < n - 1 ? `Place a queen there and go on with row ${row + 1}.` : "Place the last queen there.";
			const intro = row === 0 ? "Row 0 has no queens above it, so every square is safe. " : `No queen above attacks row ${row}, column ${col}. `;
			record("place", `${intro}${next}`, { row, col }, { checking: square });

			if (placeQueen(row + 1)) return true;

			queens.pop();
			takenBack++;
			const retry = col < n - 1 ? "Try the next column." : `It was in the last column, so row ${row} has no column left to try either.`;
			record(
				"backtrack",
				`No square in row ${row + 1} leads to a solution, so placeQueen returns false. Take the queen in row ${row} back from column ${col}. ${retry}`,
				{ row, col },
				{ removed: square },
			);
		}

		frames.pop();
		return false;
	}

	record(
		"init",
		`Place ${n} queens on a ${n} × ${n} board so that no two attack each other: no two may share a row, a column or a diagonal. Every row needs exactly one queen, so fill the rows from the top, starting with row 0.`,
		{},
	);

	if (placeQueen(0)) {
		frames.splice(1);
		const back = takenBack === 0 ? "without taking back a single queen" : `and took back ${takenBack} queen${takenBack > 1 ? "s" : ""}`;
		record(
			"done",
			`Done. row = ${n} = n, so all ${n} queens are placed and none attacks another, and every call returns true. The search checked ${checked} squares ${back}.`,
			{},
			{},
			true,
		);
	}

	return steps;
}
