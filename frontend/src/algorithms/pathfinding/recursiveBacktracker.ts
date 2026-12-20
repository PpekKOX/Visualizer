import { randomItem } from "../random";
import type { Variables } from "../types";
import type { Grid, GridStep } from "./gridState";
import { GridTracer, type GridFocus } from "./gridTracer";
import { passages, solidGrid, solveMaze, type PickItem } from "./maze";
import type { PathfindingConfig } from "./pathfindingModule";

export function recursiveBacktracker(grid: Grid, pick: PickItem = randomItem): GridStep[] {
	const carved = new Set<number>();
	let path: number[] = [];
	// The rooms of all running calls and the carved walls between them.
	const wayBack: number[] = [];
	const trace = new GridTracer(grid, () => ({ open: wayBack, explored: [...carved], path }));
	const { label, labels } = trace;

	function carveCell(cell: number): void {
		carved.add(cell);
		wayBack.push(cell);
	}

	function carve(room: number): void {
		const row = Math.floor(room / grid.cols);
		const col = room % grid.cols;
		const record = (line: string, message: string, variables: Variables = {}, focus: GridFocus = {}) =>
			trace.record(line, message, { row, col, ...variables }, { current: room, ...focus });

		trace.callStack.push({ name: "carve", args: ["maze", row, col] });
		carveCell(room);
		record("visit", `Carve the room ${label(room)}.`);

		for (;;) {
			const solid = passages(grid, room).filter((passage) => !carved.has(passage.room));
			const rooms = labels(solid.map((passage) => passage.room));
			if (solid.length === 0) {
				const caller = wayBack.at(-3);
				const back = caller === undefined ? "This is the first room, so the whole maze is carved." : `The call ends, so go back to ${label(caller)}.`;
				record("deadEnd", `No room around ${label(room)} is solid anymore. ${back}`, { rooms });
				break;
			}

			const next = pick(solid);
			const choice =
				solid.length === 1
					? `${label(next.room)} is the only solid room around ${label(room)}.`
					: `The rooms ${rooms.join(", ")} around ${label(room)} are still solid. Pick ${label(next.room)} at random.`;
			carveCell(next.wall);
			record("chooseRoom", `${choice} Carve the wall ${label(next.wall)} and go on there.`, { rooms, next: label(next.room) }, { neighbor: next.room });
			carve(next.room);
		}

		wayBack.splice(-2);
		trace.callStack.pop();
	}

	trace.record("init", `Start with ${grid.rows} × ${grid.cols} cells that are all walls. The cells with an odd row and column can become rooms. Begin in the room ${label(grid.start)}.`, {});
	carve(grid.start);

	const solution = solveMaze(grid, carved);
	path = solution.path;
	trace.record("done", `Done. ${solution.summary}`, {});

	return trace.steps;
}

export const recursiveBacktrackerConfig: PathfindingConfig = {
	run: recursiveBacktracker,
	createGrid: solidGrid,
	actions: {
		visit: "write",
		chooseRoom: "select",
		deadEnd: "compare",
	},
	view: {
		legend: {
			current: "Current room",
			open: "Way back to S",
			explored: "Finished",
			path: "Way from S to G",
			wall: "Wall",
			neighbor: "Next room",
		},
		note: "The maze starts with the room S. When it is finished, the only way from S to G turns green.",
	},
};
