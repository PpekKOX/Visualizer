import type { Graph } from "../graph/graphState";

// Tries every coloring with 1 color, then with 2 and so on, so it only works for small graphs.
export function fewestColors({ nodes, edges }: Graph): number {
	const colors: number[] = [];

	function canColor(node: number, count: number): boolean {
		if (node === nodes.length) return true;
		for (let color = 0; color < count; color++) {
			const taken = edges.some(([a, b]) => (a === node && colors[b] === color) || (b === node && colors[a] === color));
			if (taken) continue;
			colors[node] = color;
			if (canColor(node + 1, count)) return true;
		}
		delete colors[node];

		return false;
	}

	let count = 1;
	while (!canColor(0, count)) count++;

	return count;
}

export function compareWithFewest(graph: Graph, used: number): string {
	const fewest = fewestColors(graph);
	if (used === fewest) return "Trying every coloring shows that this is also the fewest possible for this graph.";

	return `Trying every coloring shows that ${fewest} colors are enough, so this coloring uses ${used - fewest} more.`;
}
