import { randomItem } from "../random";
import type { Variables } from "../types";
import type { Grid, GridStep } from "./gridState";
import { GridTracer, type GridFocus } from "./gridTracer";
import { passages, solidGrid, solveMaze, type Passage, type PickItem } from "./maze";
import type { PathfindingConfig } from "./pathfindingModule";

export function randomizedPrim(grid: Grid, pick: PickItem = randomItem): GridStep[] {
	const carved = new Set<number>();
	let path: number[] = [];
	const walls: Passage[] = [];
	const wallCells = () => walls.map((passage) => passage.wall);
	const trace = new GridTracer(grid, () => ({ open: wallCells(), explored: [...carved], path }));
	const { label, labels } = trace;

	function record(line: string, message: string, variables: Variables, focus: GridFocus = {}): void {
		trace.record(line, message, { ...variables, walls: labels(wallCells()) }, focus);
	}

	function addRoom(room: number): void {
		const added = passages(grid, room).filter((passage) => !carved.has(passage.room));
		const names = labels(added.map((passage) => passage.wall)).join(", ");
		carved.add(room);
		walls.push(...added);
		const result =
			added.length === 0
				? "No room around it is solid anymore, so it adds no walls to the list."
				: added.length === 1
					? `One room next to it is still solid. Add the wall ${names} in between to the list.`
					: `${added.length} rooms next to it are still solid. Add the walls ${names} in between to the list.`;
		record("addRoom", `Carve the room ${label(room)}. ${result}`, { row: Math.floor(room / grid.cols), col: room % grid.cols }, { current: room });
	}

	record(
		"init",
		`Start with ${grid.rows} × ${grid.cols} cells that are all walls. The cells with an odd row and column can become rooms. The list walls will hold every wall between a room of the maze and a solid one.`,
		{},
	);
	addRoom(grid.start);

	while (walls.length > 0) {
		const next = pick(walls);
		walls.splice(walls.indexOf(next), 1);
		const { wall, room } = next;
		const variables = { wall: label(wall), room: label(room) };
		const focus = { current: wall, neighbor: room };

		if (carved.has(room)) {
			record("skipWall", `Pick the wall ${label(wall)} at random. The room ${label(room)} behind it is already part of the maze, so the wall stays. Without it there would be two ways to ${label(room)}.`, variables, focus);
			continue;
		}

		carved.add(wall);
		record("carveWall", `Pick the wall ${label(wall)} at random. The room ${label(room)} behind it is still solid, so carve the wall.`, variables, focus);
		addRoom(room);
	}

	const solution = solveMaze(grid, carved);
	path = solution.path;
	trace.record("done", `Done. No wall is left in the list. ${solution.summary}`, { walls: [] });

	return trace.steps;
}

export const randomizedPrimConfig: PathfindingConfig = {
	run: randomizedPrim,
	createGrid: solidGrid,
	actions: {
		addRoom: "write",
		carveWall: "select",
		skipWall: "compare",
	},
	view: {
		legend: {
			current: "Current cell",
			open: "Wall in the list",
			explored: "Maze",
			path: "Way from S to G",
			wall: "Wall",
			neighbor: "Room behind the wall",
		},
		note: "The maze starts with the room S. When it is finished, the only way from S to G turns green.",
	},
};
