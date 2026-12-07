import { describe, expect, it } from "vitest";
import { bruteForce, bruteForceConfig } from "./bruteForce";
import { distance, MAP_HEIGHT, MAP_WIDTH, randomCities, shortestTourLength, tourLength } from "./cities";
import { nearestNeighbor, nearestNeighborConfig } from "./nearestNeighbor";
import type { City, TourStep } from "./tourState";
import { createTspModule } from "./tspModule";
import { twoOpt, twoOptConfig } from "./twoOpt";

const fiveCities = Array.from({ length: 100 }, () => randomCities(5));
const eightCities = Array.from({ length: 100 }, () => randomCities(8));

function citiesOf(points: [number, number][]): City[] {
	return points.map(([x, y], index) => ({ label: "ABCDEFGH"[index], x, y }));
}

// The corners of a 30 × 40 rectangle. In alphabetical order, the tour crosses itself.
const CROSSED = citiesOf([
	[10, 10],
	[40, 50],
	[40, 10],
	[10, 50],
]);

const count = (steps: TourStep[], line: string) => steps.filter((step) => step.line === line).length;
const isTour = (tour: number[], size: number) => tour[0] === 0 && [...tour].sort((a, b) => a - b).join() === [...Array(size).keys()].join();

function pathLength(cities: City[], path: number[]): number {
	return path.slice(1).reduce((sum, city, index) => sum + distance(cities[path[index]], cities[city]), 0);
}

describe("cities", () => {
	it("are labeled from A, stay on the map and keep their distance", () => {
		for (const cities of eightCities) {
			expect(cities.map((city) => city.label).join("")).toBe("ABCDEFGH");
			for (const { x, y } of cities) {
				expect(x).toBeGreaterThanOrEqual(7);
				expect(x).toBeLessThanOrEqual(MAP_WIDTH - 7);
				expect(y).toBeGreaterThanOrEqual(7);
				expect(y).toBeLessThanOrEqual(MAP_HEIGHT - 7);
			}
			cities.forEach((a, i) => cities.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(20)));
		}
	});

	it("measure a tour including the way back to the start", () => {
		expect(tourLength(CROSSED, [0, 1, 2, 3])).toBe(180);
		expect(tourLength(CROSSED, [0, 2, 1, 3])).toBe(140);
		expect(shortestTourLength(CROSSED)).toBe(140);
	});
});

describe("bruteForce", () => {
	it("finds the shortest tour", () => {
		for (const cities of fiveCities) {
			const last = bruteForce(cities).at(-1)!;

			expect(last.line).toBe("done");
			expect(last.state.finished).toBe(true);
			expect(isTour(last.state.best, 5)).toBe(true);
			expect(tourLength(cities, last.state.best)).toBe(shortestTourLength(cities));
			expect(last.variables.bestCost).toBe(shortestTourLength(cities));
		}
	});

	it("only cuts off paths that are not shorter than the best tour and only keeps shorter tours", () => {
		for (const cities of fiveCities) {
			let best = Infinity;

			for (const step of bruteForce(cities)) {
				const { newCost, total, bestCost } = step.variables as Record<string, number>;

				if (step.line === "extend") expect(newCost).toBeLessThan(best);
				if (step.line === "prune") expect(newCost).toBeGreaterThanOrEqual(best);
				if (step.line === "worseTour") expect(total).toBeGreaterThanOrEqual(best);
				if (step.line === "newBest") {
					expect(total).toBeLessThan(best);
					best = total;
				}
				expect(bestCost).toBe(best);
			}
		}
	});

	it("keeps one visit call per city on the path on the call stack", () => {
		for (const cities of fiveCities.slice(0, 20)) {
			for (const step of bruteForce(cities)) {
				const [outer, ...visits] = step.callStack!;
				const path = (step.variables.path as string[]).map((label) => label.charCodeAt(0) - 65);
				const added = step.line === "extend" ? 1 : 0;

				expect(outer).toEqual({ name: "shortestTour", args: ["dist", "A"] });
				if (step.line === "init" || step.line === "done") {
					expect(visits).toEqual([]);
					continue;
				}
				expect(visits).toHaveLength(path.length - added);
				visits.forEach((frame, depth) => {
					expect(frame).toEqual({ name: "visit", args: [cities[path[depth]].label, pathLength(cities, path.slice(0, depth + 1))] });
				});
				expect(visits.at(-1)!.args[0]).toBe(step.variables.city);
			}
		}
	});

	it("takes every city it adds off the path again and counts the tours it finished", () => {
		for (const cities of fiveCities) {
			const steps = bruteForce(cities);
			const tours = count(steps, "newBest") + count(steps, "worseTour");

			expect(count(steps, "backtrack")).toBe(count(steps, "extend"));
			expect(tours).toBeLessThanOrEqual(24);
			expect(steps.at(-1)!.message).toContain(`finished ${tours} complete tours and cut off ${count(steps, "prune")} paths`);
		}
	});
});

describe("nearestNeighbor", () => {
	it("always travels on to the nearest city that is not on the tour yet", () => {
		for (const cities of eightCities) {
			for (const step of nearestNeighbor(cities).filter((candidate) => candidate.line === "move")) {
				const tour = step.state.path;
				const city = tour.at(-2)!;
				const left = cities.map((_, index) => index).filter((index) => !tour.slice(0, -1).includes(index));
				const nearest = left.reduce((best, index) => (distance(cities[city], cities[index]) < distance(cities[city], cities[best]) ? index : best));

				expect(tour.at(-1)).toBe(nearest);
				expect(step.state.current).toBe(nearest);
			}
		}
	});

	it("checks every city that is not on the tour yet once per round", () => {
		for (const cities of eightCities) {
			const steps = nearestNeighbor(cities);

			expect(count(steps, "closer") + count(steps, "notCloser")).toBe(7 + 6 + 5 + 4 + 3 + 2 + 1);
			expect(count(steps, "startRound")).toBe(7);
			expect(count(steps, "move")).toBe(7);
		}
	});

	it("returns to the start and compares the tour with the shortest one", () => {
		for (const cities of eightCities.slice(0, 20)) {
			const last = nearestNeighbor(cities).at(-1)!;
			const length = tourLength(cities, last.state.best);
			const shortest = shortestTourLength(cities);

			expect(last.state.finished).toBe(true);
			expect(isTour(last.state.best, 8)).toBe(true);
			expect(last.message).toContain(`${length} long`);
			expect(last.message).toContain(length === shortest ? "also the shortest possible tour" : `the shortest possible tour is ${shortest} long`);
		}
	});
});

describe("twoOpt", () => {
	it("untangles two crossing edges", () => {
		const steps = twoOpt(CROSSED);

		expect(steps.map((step) => step.line)).toEqual(["init", "startPass", "check", "reverse", "check", "startPass", "check", "check", "done"]);
		expect(steps[2].variables).toMatchObject({ a: "A", b: "B", c: "C", d: "D", delta: -40 });
		expect(steps[3].state.path).toEqual([0, 2, 1, 3]);
		expect(steps.at(-1)!.state.best).toEqual([0, 2, 1, 3]);
	});

	it("ends with a tour that no exchange of two edges makes shorter", () => {
		for (const cities of eightCities) {
			const tour = twoOpt(cities).at(-1)!.state.best;
			const d = (a: number, b: number) => distance(cities[tour[a]], cities[tour[b % 8]]);

			expect(isTour(tour, 8)).toBe(true);
			for (let i = 0; i < 6; i++) {
				for (let j = i + 2; j < (i === 0 ? 7 : 8); j++) expect(d(i, j) + d(i + 1, j + 1) - d(i, i + 1) - d(j, j + 1)).toBeGreaterThanOrEqual(0);
			}
		}
	});

	it("reverses only after a negative delta, which is exactly how much shorter the tour gets", () => {
		for (const cities of eightCities) {
			const steps = twoOpt(cities);

			steps.forEach((step, index) => {
				const reversed = steps[index + 1]?.line === "reverse";
				if (step.line === "check") expect((step.variables.delta as number) < 0).toBe(reversed);
				if (step.line === "reverse") {
					expect(tourLength(cities, step.state.path)).toBe(tourLength(cities, steps[index - 1].state.path) + (step.variables.delta as number));
				}
			});
		}
	});

	it("stops after a pass without a reversal", () => {
		for (const cities of eightCities) {
			const steps = twoOpt(cities);
			const lastPass = steps.slice(steps.map((step) => step.line).lastIndexOf("startPass"));

			expect(count(lastPass, "reverse")).toBe(0);
			expect(count(lastPass, "check")).toBe(20);
		}
	});
});

describe("TSP modules", () => {
	it.each([
		["bruteForce", bruteForceConfig],
		["nearestNeighbor", nearestNeighborConfig],
		["twoOpt", twoOptConfig],
	] as const)("%s: every step key with a sound exists and gets its sound", (_name, config) => {
		const module = createTspModule(config);
		const steps = Array.from({ length: 10 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(config.actions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
	});
});
