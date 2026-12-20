import { describe, expect, it } from "vitest";
import { cellLabel } from "./grid";
import { countRooms, passages, solidGrid, solveMaze } from "./maze";

const grid = solidGrid();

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
