import type { Variables } from "../types";
import { compareWithShortest, tourLength } from "./cities";
import type { TspConfig } from "./tspModule";
import type { City, TourStep } from "./tourState";
import { TourTracer, type TourDrawing } from "./tourTracer";

export function nearestNeighbor(cities: City[]): TourStep[] {
	const trace = new TourTracer(cities);
	const { label, labels, route, distance } = trace;
	const n = cities.length;
	const start = 0;
	const tour = [start];

	function record(line: string, message: string, variables: Variables, drawing: TourDrawing = {}): void {
		trace.record(line, message, { ...variables, tour: labels(tour) }, { path: tour, ...drawing });
	}

	record(
		"init",
		`Build a tour that starts at ${label(start)} by always traveling on to the nearest city that is not on the tour yet. It only needs a few steps, but it never looks ahead.`,
		{},
	);

	while (tour.length < n) {
		const city = tour.at(-1)!;
		let nearest: number | null = null;
		record("startRound", `${tour.length} of ${n} cities are on the tour. Find the city nearest to ${label(city)} that is not on the tour yet. nearest starts empty.`, { city: label(city) }, { current: city });

		for (let next = 0; next < n; next++) {
			if (tour.includes(next)) continue;

			const variables = { city: label(city), nextCity: label(next) };
			const step = `dist[${label(city)}][${label(next)}] = ${distance(city, next)}`;

			if (nearest === null || distance(city, next) < distance(city, nearest)) {
				const reason = nearest === null ? `${label(next)} is the first city to check, so it is the nearest so far: ${step}.` : `${step} is less than dist[${label(city)}][${label(nearest)}] = ${distance(city, nearest)}, so ${label(next)} is the nearest city so far.`;
				nearest = next;
				record("closer", reason, { ...variables, nearest: label(nearest) }, { current: city, proposed: [[city, nearest]] });
			} else {
				record(
					"notCloser",
					`${step} is not less than dist[${label(city)}][${label(nearest)}] = ${distance(city, nearest)}. ${label(nearest)} stays the nearest city.`,
					{ ...variables, nearest: label(nearest) },
					{ current: city, checking: [[city, next]], proposed: [[city, nearest]] },
				);
			}
		}

		tour.push(nearest!);
		record("move", `${label(nearest!)} is the nearest city that is not on the tour yet. Travel from ${label(city)} to ${label(nearest!)} and add it to the tour.`, { city: label(city), nearest: label(nearest!) }, { current: nearest! });
	}

	record(
		"done",
		`All ${n} cities are on the tour, so the loop ends. The tour returns from ${label(tour.at(-1)!)} to ${label(start)}: ${route(tour)}, ${tourLength(cities, tour)} long. ${compareWithShortest(cities, tour)}`,
		{},
		{ path: [], best: tour, finished: true },
	);

	return trace.steps;
}

export const nearestNeighborConfig: TspConfig = {
	run: nearestNeighbor,
	cityCount: 8,
	actions: {
		closer: "select",
		notCloser: "compare",
		move: "write",
	},
	view: {
		current: "Current city",
		path: "Tour so far",
		checking: "Edge being checked",
		proposed: "Nearest so far",
		best: "Final tour",
	},
};
