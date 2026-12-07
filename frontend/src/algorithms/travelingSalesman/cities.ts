import type { City } from "./tourState";

export const MAP_WIDTH = 130;
export const MAP_HEIGHT = 60;
const MARGIN = 7;
const MIN_GAP = 20;
const LABELS = "ABCDEFGH";

function randomPoint(): { x: number; y: number } {
	return { x: MARGIN + Math.random() * (MAP_WIDTH - 2 * MARGIN), y: MARGIN + Math.random() * (MAP_HEIGHT - 2 * MARGIN) };
}

// Keeps every two cities at least MIN_GAP apart, so that no two circles or distances overlap.
export function randomCities(count: number): City[] {
	for (;;) {
		const points: { x: number; y: number }[] = [];
		for (let tries = 0; tries < 500 && points.length < count; tries++) {
			const point = randomPoint();
			if (points.every((other) => Math.hypot(other.x - point.x, other.y - point.y) >= MIN_GAP)) points.push(point);
		}
		if (points.length === count) return points.map((point, index) => ({ label: LABELS[index], ...point }));
	}
}

export function distance(a: City, b: City): number {
	return Math.round(Math.hypot(a.x - b.x, a.y - b.y));
}

// The tour lists the cities in order and returns to its first city at the end.
export function tourLength(cities: City[], tour: number[]): number {
	return tour.reduce((sum, city, index) => sum + distance(cities[city], cities[tour[(index + 1) % tour.length]]), 0);
}

function permutations(items: number[]): number[][] {
	if (items.length <= 1) return [items];
	return items.flatMap((item, index) => permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
}

// Tries every order, so it only works for a few cities.
export function shortestTourLength(cities: City[]): number {
	const others = cities.map((_, index) => index).slice(1);
	return Math.min(...permutations(others).map((order) => tourLength(cities, [0, ...order])));
}

export function compareWithShortest(cities: City[], tour: number[]): string {
	const length = tourLength(cities, tour);
	const shortest = shortestTourLength(cities);
	if (length === shortest) return "Trying every order shows that it is also the shortest possible tour this time.";

	const percent = Math.round(((length - shortest) / shortest) * 100);
	return `Trying every order shows that the shortest possible tour is ${shortest} long, so this one is ${length - shortest} (${percent}%) longer.`;
}
