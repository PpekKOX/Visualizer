import type { Variables } from "../types";
import type { TspConfig } from "./tspModule";
import type { City, TourStep } from "./tourState";
import { TourTracer, type TourDrawing } from "./tourTracer";

function factorial(n: number): number {
	return n <= 1 ? 1 : n * factorial(n - 1);
}

export function bruteForce(cities: City[]): TourStep[] {
	const trace = new TourTracer(cities);
	const { label, labels, route, distance } = trace;
	const n = cities.length;
	const start = 0;
	const path = [start];
	let bestCost = Infinity;
	let bestTour: number[] | null = null;
	let tours = 0;
	let cutOff = 0;

	function record(line: string, message: string, variables: Variables, drawing: TourDrawing = {}): void {
		const best: Variables = bestTour ? { bestTour: labels(bestTour) } : {};
		trace.record(line, message, { ...variables, path: labels(path), bestCost, ...best }, { path, best: bestTour ?? [], ...drawing });
	}

	function hasNextCity(after: number): boolean {
		return cities.some((_, city) => city > after && !path.includes(city));
	}

	function visit(city: number, cost: number): void {
		trace.call("visit", [label(city), cost]);

		if (path.length === n) {
			const back = distance(city, start);
			const total = cost + back;
			const variables = { city: label(city), cost, total };
			const drawing: TourDrawing = { current: city, checking: [[city, start]] };
			const sum = `Going back from ${label(city)} to ${label(start)} adds ${back}: total = ${cost} + ${back} = ${total}.`;
			tours++;

			if (total < bestCost) {
				const reason = bestCost === Infinity ? "This is the first complete tour, so it is the best one so far." : `That is shorter than the best tour so far (${bestCost}), so it becomes the new best tour.`;
				bestCost = total;
				bestTour = [...path];
				record("newBest", `All ${n} cities are on the path. ${sum} ${reason}`, variables, drawing);
			} else {
				record("worseTour", `All ${n} cities are on the path. ${sum} That is not shorter than the best tour so far (${bestCost}), so keep the best tour.`, variables, drawing);
			}

			trace.return();
			return;
		}

		for (let next = 0; next < n; next++) {
			if (path.includes(next)) continue;

			const step = distance(city, next);
			const newCost = cost + step;
			const variables = { city: label(city), cost, nextCity: label(next), newCost };
			const drawing: TourDrawing = { current: city, checking: [[city, next]] };

			if (newCost >= bestCost) {
				cutOff++;
				record(
					"prune",
					`Going on to ${label(next)} makes the path ${cost} + ${step} = ${newCost} long, which is not shorter than the best tour (${bestCost}). Every tour that starts like this can only be longer, so skip ${label(next)} and all of them.`,
					variables,
					drawing,
				);
				continue;
			}

			path.push(next);
			const still = bestCost === Infinity ? "" : `, still shorter than the best tour (${bestCost})`;
			record("extend", `Go on from ${label(city)} to ${label(next)}: newCost = ${cost} + ${step} = ${newCost}${still}. Add ${label(next)} to the path and visit it.`, variables, drawing);

			visit(next, newCost);

			path.pop();
			const then = hasNextCity(next)
				? `Try the next city from ${label(city)}.`
				: `No city is left to try from ${label(city)}, so visit(${label(city)}, ${cost}) returns as well.`;
			record("backtrack", `visit(${label(next)}, ${newCost}) has returned. Take ${label(next)} off the path again. ${then}`, variables, { current: city });
		}

		trace.return();
	}

	trace.call("shortestTour", ["dist", label(start)]);
	record(
		"init",
		`Find the shortest tour that starts at ${label(start)}, visits every city once and returns to ${label(start)}. Try the orders one city at a time: path holds the cities visited so far, bestCost the length of the shortest complete tour found so far. Start with visit(${label(start)}, 0).`,
		{},
	);

	visit(start, 0);

	const tour = bestTour!;
	record(
		"done",
		`Done. The shortest tour is ${route(tour)} with a length of ${bestCost}. The search finished ${tours} complete tours and cut off ${cutOff} paths early. Without cutting them off, it would have finished all ${factorial(n - 1)} orders of the other cities.`,
		{},
		{ path: [], best: tour, finished: true },
	);

	return trace.steps;
}

export const bruteForceConfig: TspConfig = {
	run: bruteForce,
	cityCount: 5,
	actions: {
		extend: "write",
		prune: "compare",
		newBest: "select",
		worseTour: "compare",
		backtrack: "select",
	},
	view: {
		current: "Current city",
		path: "Current path",
		checking: "Edge being checked",
		best: "Best tour so far",
	},
};
