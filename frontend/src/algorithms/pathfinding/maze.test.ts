import { describe, expect, it } from "vitest";
import { cellLabel, freeNeighbors, stepsFromStart } from "./grid";
import type { Grid, GridStep } from "./gridState";
import { countRooms, passages, solidGrid, solveMaze } from "./maze";
import { randomizedPrim, randomizedPrimConfig } from "./randomizedPrim";
import { createPathfindingModule } from "./pathfindingModule";
import { recursiveBacktracker, recursiveBacktrackerConfig } from "./recursiveBacktracker";

const RUNS = 50;
const grid = solidGrid();
const first = <T>(items: T[]): T => items[0];

const count = (steps: GridStep[], line: string) => steps.filter((step) => step.line === line).length;
const mazeOf = (steps: GridStep[]): Grid => {
	const { explored } = steps.at(-1)!.state;
	return { ...grid, walls: grid.walls.map((_, cell) => !explored.includes(cell)) };
};

describe("maze grid", () => {
	it("is solid and has 32 rooms, with S in the first and G in the last one", () => {
		expect(grid.walls.every(Boolean)).toBe(true);
		expect(countRooms(grid)).toBe(32);
		expect([cellLabel(grid, grid.start), cellLabel(grid, grid.goal)]).toEqual(["(1, 1)", "(7, 15)"]);
	});

	it("lists the rooms up, right, down and left with the wall in between", () => {
		const labels = (room: number) => passages(grid, room).map((passage) => [cellLabel(grid, passage.wall), cellLabel(grid, passage.room)]);

		expect(labels(3 * grid.cols + 3)).toEqual([["(2, 3)", "(1, 3)"], ["(3, 4)", "(3, 5)"], ["(4, 3)", "(5, 3)"], ["(3, 2)", "(3, 1)"]]);
		expect(labels(grid.start)).toEqual([["(1, 2)", "(1, 3)"], ["(2, 1)", "(3, 1)"]]);
		expect(labels(grid.goal)).toEqual([["(6, 15)", "(5, 15)"], ["(7, 14)", "(7, 13)"]]);
	});

	it("finds the only way through a finished maze and counts its dead ends", () => {
		const small = { ...grid, rows: 3, cols: 7, walls: Array.from({ length: 21 }, () => true), start: 8, goal: 12 };
		const { path, summary } = solveMaze(small, new Set([8, 9, 10, 11, 12]));

		expect(path).toEqual([8, 9, 10, 11, 12]);
		expect(summary).toBe("There is exactly one way between any two of the 3 rooms. From S to G it takes 4 steps, and 2 rooms are dead ends.");
	});
});

describe.each([
	["recursiveBacktracker", recursiveBacktracker, recursiveBacktrackerConfig],
	["randomizedPrim", randomizedPrim, randomizedPrimConfig],
])("%s", (_name, build, config) => {
	const runs = Array.from({ length: RUNS }, () => build(grid));

	it("connects all rooms without a loop", () => {
		for (const steps of runs) {
			const maze = mazeOf(steps);
			const carved = maze.walls.flatMap((wall, cell) => (wall ? [] : [cell]));
			const distances = stepsFromStart(maze);

			// Connected and one wall less than rooms: a spanning tree.
			expect(steps.at(-1)!.line).toBe("done");
			expect(carved).toHaveLength(2 * countRooms(grid) - 1);
			expect(carved.every((cell) => distances[cell] < Infinity)).toBe(true);
		}
	});

	it("never carves the border or the corners between rooms", () => {
		for (const steps of runs) {
			for (const cell of steps.at(-1)!.state.explored) {
				const row = Math.floor(cell / grid.cols);
				const col = cell % grid.cols;
				expect(row > 0 && row < grid.rows - 1 && col > 0 && col < grid.cols - 1).toBe(true);
				expect(row % 2 === 1 || col % 2 === 1).toBe(true);
			}
		}
	});

	it("shows the way from S to G only at the end", () => {
		for (const steps of runs) {
			const { path } = steps.at(-1)!.state;

			expect(steps.slice(0, -1).every((step) => step.state.path.length === 0)).toBe(true);
			expect([path[0], path.at(-1)]).toEqual([grid.start, grid.goal]);
			path.slice(1).forEach((cell, index) => expect(freeNeighbors(mazeOf(steps), path[index])).toContain(cell));
		}
	});

	it("gives every step key with a sound its sound", () => {
		const module = createPathfindingModule(config);
		const steps = module.generateSteps();

		expect(Object.keys(config.actions).every((line) => steps.some((step) => step.line === line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
	});
});

describe("recursiveBacktracker", () => {
	it("visits every room once and ends every call once", () => {
		const steps = recursiveBacktracker(grid);

		expect(count(steps, "visit")).toBe(32);
		expect(count(steps, "chooseRoom")).toBe(31);
		expect(count(steps, "deadEnd")).toBe(32);
	});

	it("keeps the call stack, the current room and the way back in sync", () => {
		for (const { line, callStack, variables, state } of recursiveBacktracker(grid)) {
			if (line === "init" || line === "done") {
				expect(callStack).toEqual([]);
				continue;
			}
			const rooms = callStack!.map(({ args }) => Number(args[1]) * grid.cols + Number(args[2]));

			expect(callStack!.at(-1)).toEqual({ name: "carve", args: ["maze", variables.row, variables.col] });
			expect(rooms.at(-1)).toBe(state.current);
			expect(state.open.filter((cell) => cell % 2 === rooms[0] % 2 && rooms.includes(cell))).toEqual(rooms);
			expect(state.open).toHaveLength(2 * rooms.length - (line === "chooseRoom" ? 0 : 1));
		}
	});

	it("goes on from the newest room until it is stuck", () => {
		const rooms = recursiveBacktracker(grid, first).filter((step) => step.line === "visit").map((step) => `${step.variables.row},${step.variables.col}`);

		// The first solid room is up, then right, then down, then left.
		expect(rooms.slice(0, 10)).toEqual(["1,1", "1,3", "1,5", "1,7", "1,9", "1,11", "1,13", "1,15", "3,15", "5,15"]);
	});
});

describe("randomizedPrim", () => {
	it("takes every wall between two rooms out of the list exactly once", () => {
		const steps = randomizedPrim(grid);
		const picked = steps.filter((step) => step.line === "carveWall" || step.line === "skipWall").map((step) => step.state.current);

		expect(picked).toHaveLength(52);
		expect(new Set(picked).size).toBe(52);
		expect(count(steps, "carveWall")).toBe(31);
		expect(count(steps, "addRoom")).toBe(32);
	});

	it("only keeps walls next to the maze in the list and shows them on the grid", () => {
		for (const { line, variables, state } of randomizedPrim(grid)) {
			if (line === "done") continue;
			expect(variables.walls).toEqual(state.open.map((cell) => cellLabel(grid, cell)));
			for (const wall of state.open) {
				expect(state.explored).not.toContain(wall);
				expect([1, -1, grid.cols, -grid.cols].some((offset) => state.explored.includes(wall + offset))).toBe(true);
			}
		}
	});

	it("carves a wall only if the room behind it is still solid", () => {
		const steps = randomizedPrim(grid);
		steps.forEach((step, index) => {
			if (step.line !== "carveWall" && step.line !== "skipWall") return;
			expect(steps[index - 1].state.explored.includes(step.state.neighbor!)).toBe(step.line === "skipWall");
		});
	});
});
