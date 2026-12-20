import type { Variables } from "../types";
import type { Grid, GridStep } from "./gridState";
import { GridTracer, lowest, type GridFocus } from "./gridTracer";
import type { PathfindingConfig } from "./pathfindingModule";
import { randomGrid } from "./randomGrid";

type Direction = [number, number];

interface Forced {
	wall: number;
	behind: number;
	direction: Direction;
}

const DIRECTIONS: Direction[] = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];
const VERTICAL: Record<number, string> = { [-1]: "up", 1: "down" };
const HORIZONTAL: Record<number, string> = { [-1]: "left", 1: "right" };

const directionName = ([dRow, dCol]: Direction): string => [VERTICAL[dRow], HORIZONTAL[dCol]].filter(Boolean).join("-");
const directionNames = (directions: Direction[]): string => directions.map(directionName).join(", ");
const round = (value: number, digits: number): number => Number(value.toFixed(digits));

// The length of the shortest way without walls: a straight step counts 1, a diagonal one √2.
export function distance({ cols }: Grid, a: number, b: number): number {
	const rowSteps = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
	const colSteps = Math.abs((a % cols) - (b % cols));

	return Math.max(rowSteps, colSteps) + (Math.SQRT2 - 1) * Math.min(rowSteps, colSteps);
}

function directionTo({ cols }: Grid, from: number, to: number): Direction {
	return [Math.sign(Math.floor(to / cols) - Math.floor(from / cols)), Math.sign((to % cols) - (from % cols))];
}

// The next cell in a direction, null if it is a wall or outside the grid.
function step({ rows, cols, walls }: Grid, cell: number, [dRow, dCol]: Direction): number | null {
	const row = Math.floor(cell / cols) + dRow;
	const col = (cell % cols) + dCol;
	const next = row * cols + col;

	return row >= 0 && row < rows && col >= 0 && col < cols && !walls[next] ? next : null;
}

// The cells behind a wall next to this cell: the shortest way to them leads through this cell.
function forcedDirections(grid: Grid, cell: number, [dRow, dCol]: Direction): Forced[] {
	let checks: [Direction, Direction][] = [[[-dRow, 0], [-dRow, dCol]], [[0, -dCol], [dRow, -dCol]]];
	if (dRow === 0) checks = [[[-1, 0], [-1, dCol]], [[1, 0], [1, dCol]]];
	if (dCol === 0) checks = [[[0, -1], [dRow, -1]], [[0, 1], [dRow, 1]]];

	return checks.flatMap(([side, direction]) => {
		const behind = step(grid, cell, direction);
		const blocked = step(grid, cell, side) === null;

		return blocked && behind !== null ? [{ wall: cell + side[0] * grid.cols + side[1], behind, direction }] : [];
	});
}

function naturalDirections([dRow, dCol]: Direction): Direction[] {
	return dRow !== 0 && dCol !== 0 ? [[dRow, dCol], [dRow, 0], [0, dCol]] : [[dRow, dCol]];
}

// Every cell between two jump points, so that the path can be drawn without gaps.
function fillPath(grid: Grid, points: number[]): number[] {
	return points.flatMap((point, index) => {
		if (index === 0) return [point];
		const cells = [points[index - 1]];
		while (cells.at(-1) !== point) cells.push(step(grid, cells.at(-1)!, directionTo(grid, cells.at(-1)!, point))!);

		return cells.slice(1);
	});
}

export function jumpPointSearch(grid: Grid): GridStep[] {
	const { start, goal } = grid;
	const g = new Map<number, number>([[start, 0]]);
	const parent = new Map<number, number>();
	const openList = [start];
	const explored: number[] = [];
	let scanned: number[] = [];
	const h = (cell: number) => distance(grid, cell, goal);
	const f = (cell: number) => g.get(cell)! + h(cell);
	const trace = new GridTracer(grid, () => ({
		open: openList,
		explored,
		scanned,
		path: fillPath(grid, trace.path),
		scores: grid.walls.map((_, cell) => (g.has(cell) ? round(f(cell), 1) : null)),
	}));
	const { label, labels } = trace;
	const sum = (cell: number) => `g = ${round(g.get(cell)!, 2)} and h = ${round(h(cell), 2)}`;

	function record(line: string, message: string, variables: Variables, focus: GridFocus = {}): void {
		trace.record(line, message, { ...variables, openList: labels(openList) }, focus);
	}

	function jump(cell: number, direction: Direction): { point: number; line: string; reason: string } | null {
		for (let next = step(grid, cell, direction); next !== null; next = step(grid, next, direction)) {
			const point = next;
			scanned.push(point);
			if (point === goal) return { point, line: "jumpToGoal", reason: "It reaches the goal G." };

			const [forced] = forcedDirections(grid, point, direction);
			if (forced) {
				const reason = `It stops at ${label(point)} because of the wall ${label(forced.wall)}: the shortest way to ${label(forced.behind)} behind it leads through ${label(point)}.`;
				return { point, line: "jumpToForced", reason };
			}

			if (direction[0] === 0 || direction[1] === 0) continue;
			for (const side of naturalDirections(direction).slice(1)) {
				const found = jump(point, side);
				if (found) return { point, line: "jumpToTurn", reason: `It stops at ${label(point)}, because a straight jump ${directionName(side)} from there finds ${label(found.point)}.` };
			}
		}

		return null;
	}

	record(
		"init",
		`Start at S, the cell ${label(start)}, with g = 0 and put it in the open list. Like A*, Jump Point Search always explores the open cell with the smallest f = g + h. h is the distance to G at ${label(goal)} without walls: a straight step counts 1, a diagonal one √2.`,
		{},
	);

	while (openList.length > 0) {
		const cell = lowest(openList, f);
		const pick =
			openList.length === 1
				? `${label(cell)} is the only cell in the open list, with ${sum(cell)}.`
				: `No cell in the open list has a smaller f than ${label(cell)}, with ${sum(cell)}.`;

		if (cell === goal) {
			trace.path.push(goal);
			record("reachGoal", `${pick} It is the goal G, so no shorter path is left. Follow the parents back to S.`, { cell: label(cell) }, { current: cell });
			trace.tracePath(parent, record);
			const free = grid.walls.filter((wall) => !wall).length;
			record("done", `Done. The shortest path from S to G has a length of ${round(g.get(goal)!, 2)}. Only ${g.size} of the ${free} free cells were ever added to the open list.`, {});
			return trace.steps;
		}

		openList.splice(openList.indexOf(cell), 1);
		explored.push(cell);
		record("pickCell", `${pick} It is not the goal, so take it out of the open list.`, { cell: label(cell) }, { current: cell });

		let directions = DIRECTIONS;
		if (cell === start) {
			record("allDirections", `${label(cell)} is the start, so jump in all eight directions.`, { cell: label(cell) }, { current: cell });
		} else {
			const arrival = directionTo(grid, parent.get(cell)!, cell);
			const natural = naturalDirections(arrival);
			const forced = forcedDirections(grid, cell, arrival);
			directions = [...natural, ...forced.map(({ direction }) => direction)];
			const extra = forced.map(({ wall, direction }) => ` The wall ${label(wall)} forces the direction ${directionName(direction)} as well.`).join("");
			record(
				"pruneDirections",
				`The jump to ${label(cell)} went ${directionName(arrival)}, so only go on ${directionNames(natural)}. The other cells around it can be reached at least as fast without it.${extra}`,
				{ cell: label(cell), dRow: arrival[0], dCol: arrival[1] },
				{ current: cell },
			);
		}

		for (const direction of directions) {
			const name = directionName(direction);
			const variables = { cell: label(cell), dRow: direction[0], dCol: direction[1] };
			scanned = [];
			const found = jump(cell, direction);

			if (!found) {
				const message = scanned.length === 0 ? `Jump ${name} from ${label(cell)}: the first step is already blocked.` : `Jump ${name} from ${label(cell)}: it runs into a dead end without finding a jump point.`;
				record("deadEnd", message, variables, { current: cell });
				scanned = [];
				continue;
			}

			const { point, line, reason } = found;
			const focus = { current: cell, neighbor: point };
			record(line, `Jump ${name} from ${label(cell)}. ${reason}`, { ...variables, next: label(point) }, focus);
			scanned = [];

			const newG = g.get(cell)! + distance(grid, cell, point);
			const old = g.get(point);
			const skipped = Math.round(distance(grid, cell, point)) > 1 ? " The cells in between stay out of it." : "";
			const update = { ...variables, next: label(point), newG: round(newG, 2) };
			if (old !== undefined && newG >= old) {
				record("skipPoint", `Through ${label(cell)}, the distance from S to ${label(point)} would be ${round(newG, 2)}, but it is already ${round(old, 2)}. Skip it.`, update, focus);
				continue;
			}

			g.set(point, newG);
			parent.set(point, cell);
			if (old === undefined) openList.push(point);
			const message =
				old === undefined
					? `${label(point)} is reached for the first time, at a distance of ${round(newG, 2)} from S. Save ${label(cell)} as its parent and add it to the open list.${skipped}`
					: old - newG < 1e-9
						? `Through ${label(cell)}, the distance from S to ${label(point)} is ${round(newG, 2)} again. It only counts as shorter because of a tiny rounding error, so its parent changes to ${label(cell)}.`
						: `Through ${label(cell)}, the distance from S to ${label(point)} is only ${round(newG, 2)} instead of ${round(old, 2)}. Update its g and change its parent to ${label(cell)}.`;
			record("savePoint", message, update, focus);
		}
	}

	record("noPath", "The open list is empty, so no path leads from S to G.", {});
	return trace.steps;
}

export const jumpPointSearchConfig: PathfindingConfig = {
	run: jumpPointSearch,
	createGrid: () => ({ ...randomGrid(), coordinates: true }),
	actions: {
		pickCell: "select",
		deadEnd: "compare",
		jumpToGoal: "compare",
		jumpToForced: "compare",
		jumpToTurn: "compare",
		savePoint: "write",
		skipPoint: "compare",
		tracePath: "select",
	},
	view: {
		score: "f = g + h",
		legend: {
			current: "Current cell",
			open: "Open list",
			explored: "Explored",
			scanned: "Checked by this jump",
			path: "Path",
			wall: "Wall",
			neighbor: "Jump point found",
		},
	},
};
