import type { Variables } from "../types";
import { compareWithShortest, tourLength } from "./cities";
import type { TspConfig } from "./tspModule";
import type { City, TourStep } from "./tourState";
import { TourTracer, type TourDrawing } from "./tourTracer";

export function twoOpt(cities: City[]): TourStep[] {
	const trace = new TourTracer(cities);
	const { label, labels, route, distance } = trace;
	const tour = cities.map((_, city) => city);
	const n = tour.length;
	const startLength = tourLength(cities, tour);
	let improved = true;
	let pass = 0;
	let reversals = 0;

	function record(line: string, message: string, variables: Variables, drawing: TourDrawing = {}): void {
		trace.record(line, message, { n, improved, ...variables, tour: labels(tour) }, { path: tour, closed: true, ...drawing });
	}

	record(
		"init",
		`2-opt makes an existing tour shorter. This one visits the cities in alphabetical order, ${route(tour)}, and is ${startLength} long. Two of its edges can be replaced by two others: if that makes the tour shorter, do it, and repeat until no pair helps.`,
		{},
	);

	while (improved) {
		improved = false;
		pass++;
		record("startPass", `Pass ${pass}: try every pair of edges that do not share a city. improved stays false unless a pair makes the tour shorter.`, {});

		for (let i = 0; i < n - 2; i++) {
			for (let j = i + 2; j < n; j++) {
				if (i === 0 && j === n - 1) continue;

				const [a, b, c, d] = [tour[i], tour[i + 1], tour[j], tour[(j + 1) % n]];
				const [ab, cd, ac, bd] = [distance(a, b), distance(c, d), distance(a, c), distance(b, d)];
				const delta = ac + bd - ab - cd;
				const [nameA, nameB, nameC, nameD] = [a, b, c, d].map(label);
				const variables = { i, j, a: nameA, b: nameB, c: nameC, d: nameD, delta };
				const verdict = delta < 0 ? "The tour gets shorter." : "The tour would not get shorter, so keep the edges.";

				record(
					"check",
					`Replace ${nameA}–${nameB} (${ab}) and ${nameC}–${nameD} (${cd}) with ${nameA}–${nameC} (${ac}) and ${nameB}–${nameD} (${bd})? delta = ${ac} + ${bd} − ${ab} − ${cd} = ${delta}. ${verdict}`,
					variables,
					{ checking: [[a, b], [c, d]], proposed: [[a, c], [b, d]] },
				);
				if (delta >= 0) continue;

				tour.splice(i + 1, j - i, ...tour.slice(i + 1, j + 1).reverse());
				improved = true;
				reversals++;
				record(
					"reverse",
					`Reverse the cities from ${nameB} to ${nameC}. Now ${nameA} leads to ${nameC} and ${nameB} to ${nameD}, and the tour is ${-delta} shorter: ${tourLength(cities, tour)}.`,
					variables,
					{ proposed: [[a, c], [b, d]] },
				);
			}
		}
	}

	const length = tourLength(cities, tour);
	const result =
		reversals === 0
			? "The starting tour could not be improved."
			: `${reversals} reversal${reversals > 1 ? "s" : ""} made the tour ${startLength - length} shorter: ${route(tour)}, ${length} long.`;
	record(
		"done",
		`No pair made the tour shorter in pass ${pass}, so improved is still false and the loop ends. ${result} ${compareWithShortest(cities, tour)}`,
		{},
		{ path: [], best: tour, finished: true },
	);

	return trace.steps;
}

export const twoOptConfig: TspConfig = {
	run: twoOpt,
	cityCount: 8,
	actions: {
		check: "compare",
		reverse: "write",
	},
	view: {
		path: "Tour",
		checking: "Edges to replace",
		proposed: "New edges",
		best: "Final tour",
	},
};
