export const CAPACITY = 10;
export const ITEM_COUNT = 10;
export const MIN_ITEM = 2;
export const MAX_ITEM = 7;

export function randomItems(): number[] {
	return Array.from({ length: ITEM_COUNT }, () => MIN_ITEM + Math.floor(Math.random() * (MAX_ITEM - MIN_ITEM + 1)));
}

// Tries every packing, largest items first, so it only works for a few items.
export function fewestBins(items: number[], capacity = CAPACITY): number {
	const sorted = [...items].sort((a, b) => b - a);
	const free: number[] = [];
	let fewest = items.length;

	function pack(index: number): void {
		if (free.length >= fewest) return;
		if (index === sorted.length) {
			fewest = free.length;
			return;
		}

		const item = sorted[index];
		const tried = new Set<number>();
		for (let bin = 0; bin < free.length; bin++) {
			if (item > free[bin] || tried.has(free[bin])) continue;
			tried.add(free[bin]);
			free[bin] -= item;
			pack(index + 1);
			free[bin] += item;
		}
		free.push(capacity - item);
		pack(index + 1);
		free.pop();
	}

	pack(0);
	return fewest;
}

export function compareWithFewest(items: number[], bins: number): string {
	const fewest = fewestBins(items);
	if (bins === fewest) return "Trying every packing shows that this is also the fewest possible this time.";

	return `Trying every packing shows that ${fewest} bins are enough, so this packing uses ${bins - fewest} more.`;
}
