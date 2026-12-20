import { freeNeighbors, stepsFromStart } from "./grid";
import type { Grid } from "./gridState";

const ROWS = 9;
const COLS = 17;

export interface Passage {
	wall: number;
	room: number;
}

export type PickItem = <T>(items: T[]) => T;

// Nothing but walls. The cells with an odd row and column can become rooms, S is the first one and G the last one.
export function solidGrid(): Grid {
	return {
		rows: ROWS,
		cols: COLS,
		walls: Array.from({ length: ROWS * COLS }, () => true),
		start: COLS + 1,
		goal: (ROWS - 1) * COLS - 2,
		coordinates: true,
	};
}

export function countRooms({ rows, cols }: Grid): number {
	return ((rows - 1) / 2) * ((cols - 1) / 2);
}

// The rooms up, right, down and left of a room, each with the wall in between.
export function passages({ rows, cols }: Grid, room: number): Passage[] {
	const row = Math.floor(room / cols);
	const col = room % cols;

	return [
		...(row > 1 ? [{ wall: room - cols, room: room - 2 * cols }] : []),
		...(col < cols - 2 ? [{ wall: room + 1, room: room + 2 }] : []),
		...(row < rows - 2 ? [{ wall: room + cols, room: room + 2 * cols }] : []),
		...(col > 1 ? [{ wall: room - 1, room: room - 2 }] : []),
	];
}

// The only way from S to G and a summary of the finished maze.
export function solveMaze(grid: Grid, carved: ReadonlySet<number>): { path: number[]; summary: string } {
	const maze = { ...grid, walls: grid.walls.map((_, cell) => !carved.has(cell)) };
	const steps = stepsFromStart(maze);
	const path = [grid.goal];
	while (path[0] !== grid.start) path.unshift(freeNeighbors(maze, path[0]).find((cell) => steps[cell] === steps[path[0]] - 1)!);
	const deadEnds = [...carved].filter((cell) => freeNeighbors(maze, cell).length === 1).length;

	return {
		path,
		summary: `There is exactly one way between any two of the ${countRooms(grid)} rooms. From S to G it takes ${path.length - 1} steps, and ${deadEnds} rooms are dead ends.`,
	};
}
