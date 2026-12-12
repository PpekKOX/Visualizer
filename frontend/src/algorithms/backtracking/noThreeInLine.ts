import { randomItem } from "../random";
import type { CallFrame, StepAction, Variables } from "../types";
import type { Square } from "./boardState";
import type { PointState, PointStep } from "./pointState";

const GRID_SIZES = [3, 4, 5];

type PointFocus = Partial<Pick<PointState, "checking" | "blockers" | "removed" | "solved">>;

export const noThreeInLineActions: Record<string, StepAction> = {
	place: "write",
	conflict: "compare",
	backtrack: "select",
};

export function randomGridSize(): number {
	return randomItem(GRID_SIZES);
}

export function inLine(a: Square, b: Square, c: Square): boolean {
	return (b.row - a.row) * (c.col - a.col) === (c.row - a.row) * (b.col - a.col);
}

const label = ({ row, col }: Square) => `(${row}, ${col})`;

export function noThreeInLine(n: number): PointStep[] {
	const steps: PointStep[] = [];
	const points: Square[] = [];
	const frames: CallFrame[] = [{ name: "noThreeInLine", args: [n] }];
	let checked = 0;
	let takenBack = 0;

	function record(line: string, message: string, variables: Variables, focus: PointFocus = {}): void {
		steps.push({
			line,
			message,
			variables: { ...variables, points: points.map(label) },
			callStack: frames.map(({ name, args }) => ({ name, args: [...args] })),
			state: { size: n, points: [...points], checking: null, blockers: null, removed: null, solved: false, ...focus },
		});
	}

	// The first two points in line with the position, in the order isFree checks them.
	function blockersOf(position: Square): [Square, Square] | null {
		for (const [i, a] of points.entries()) {
			const b = points.slice(i + 1).find((point) => inLine(a, point, position));
			if (b) return [a, b];
		}

		return null;
	}

	function placeMessage(position: Square): string {
		const { row, col } = position;
		const intro = points.length < 2 ? `Nothing can be in line with ${label(position)} before two points are placed` : `No two points are in line with ${label(position)}`;
		if (points.length === 2 * n - 1) return `${intro}. Place the last point there.`;
		if (points.length % 2 === 1) return `${intro}. Place the second point of row ${row} there and go on with row ${row + 1}.`;

		const next = col < n - 1 ? `then look for the second one from column ${col + 1} on.` : "but no column is left for the second one.";
		return `${intro}. Place the first point of row ${row} there, ${next}`;
	}

	function backtrackMessage(position: Square): string {
		const { row, col } = position;
		const failed =
			points.length % 2 === 1
				? `No two points in row ${row + 1} lead to a solution`
				: col < n - 1
					? `No column after ${col} works for the second point of row ${row}`
					: `Row ${row} has no column left for a second point`;
		const retry = col < n - 1 ? "Try the next column." : "It was in the last column, so this call has no column left to try either.";

		return `${failed}, so placePoint returns false. Take the point at ${label(position)} back. ${retry}`;
	}

	function placePoint(firstCol: number): boolean {
		frames.push({ name: "placePoint", args: ["points", firstCol, n] });
		if (points.length === 2 * n) return true;

		const row = Math.floor(points.length / 2);
		for (let col = firstCol; col < n; col++) {
			const position = { row, col };
			const blockers = blockersOf(position);
			checked++;

			if (blockers) {
				const [a, b] = blockers.map(label);
				const where = blockers[0].col === col ? `in the same column as ${a} and ${b}` : `on the line through ${a} and ${b}`;
				const next = col < n - 1 ? "Try the next column." : `That was the last column of row ${row}.`;
				record("conflict", `${label(position)} is ${where}, so a point there would be the third in line. ${next}`, { row, col }, { checking: position, blockers });
				continue;
			}

			const message = placeMessage(position);
			points.push(position);
			record("place", message, { row, col }, { checking: position });

			if (placePoint(points.length % 2 === 0 ? 0 : col + 1)) return true;

			points.pop();
			takenBack++;
			record("backtrack", backtrackMessage(position), { row, col }, { removed: position });
		}

		frames.pop();
		return false;
	}

	record(
		"init",
		`Place ${2 * n} points on a ${n} × ${n} grid so that no three are in line, at any angle. Three points in a row would be in line, so each of the ${n} rows needs exactly two points. Fill the rows from the top, starting with row 0.`,
		{},
	);

	if (placePoint(0)) {
		frames.splice(1);
		record(
			"done",
			`Done. All ${2 * n} points are placed and no three are in line, so every call returns true. The search checked ${checked} positions and took back ${takenBack} point${takenBack === 1 ? "" : "s"}.`,
			{},
			{ solved: true },
		);
	}

	return steps;
}
