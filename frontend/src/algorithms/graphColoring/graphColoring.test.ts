import { describe, expect, it } from "vitest";
import type { Graph, GraphStep } from "../graph/graphState";
import { randomDenseGraph } from "../graph/randomGraph";
import { compareWithFewest, fewestColors } from "./fewestColors";
import { greedyColoring } from "./greedyColoring";
import { welshPowell } from "./welshPowell";

const graphs = Array.from({ length: 200 }, randomDenseGraph);

function graphOf(labels: string, edges: string[]): Graph {
	return {
		nodes: [...labels].map((label, index) => ({ label, x: index * 10, y: 0 })),
		edges: edges.map(([from, to]) => [labels.indexOf(from), labels.indexOf(to)]),
		directed: false,
	};
}

// The path A – C – D – B. Colored from both ends, its middle needs a third color.
const path = graphOf("ABCD", ["AC", "CD", "DB"]);

const colorsOf = (steps: GraphStep[]) => steps.at(-1)!.state.colors!;
const countColors = (steps: GraphStep[]) => new Set(colorsOf(steps)).size;
const neighborsOf = (graph: Graph, node: number) => graph.edges.flatMap(([a, b]) => (a === node ? [b] : b === node ? [a] : []));
const degrees = (graph: Graph) => graph.nodes.map((_, node) => neighborsOf(graph, node).length);

// Colors the nodes in the given order, each with the smallest color that no neighbor has.
function colorInOrder(graph: Graph, order: number[]): number[] {
	const colors: number[] = [];
	for (const node of order) {
		const used = neighborsOf(graph, node).map((neighbor) => colors[neighbor]);
		colors[node] = order.findIndex((_, color) => !used.includes(color));
	}

	return colors;
}

const alphabetical = (graph: Graph) => graph.nodes.map((_, node) => node).sort((a, b) => graph.nodes[a].label.localeCompare(graph.nodes[b].label));

describe("fewestColors", () => {
	it.each([
		["no edges", graphOf("ABC", []), 1],
		["a path", path, 2],
		["a triangle", graphOf("ABC", ["AB", "BC", "AC"]), 3],
		["a cycle of four", graphOf("ABCD", ["AB", "BC", "CD", "AD"]), 2],
		["a cycle of five", graphOf("ABCDE", ["AB", "BC", "CD", "DE", "AE"]), 3],
		["four nodes that are all connected", graphOf("ABCD", ["AB", "AC", "AD", "BC", "BD", "CD"]), 4],
	])("%s", (_name, graph, expected) => {
		expect(fewestColors(graph)).toBe(expected);
	});

	it("is compared with the number of colors used", () => {
		expect(compareWithFewest(path, 2)).toContain("also the fewest possible");
		expect(compareWithFewest(path, 3)).toContain("2 colors are enough, so this coloring uses 1 more");
	});
});

describe.each([
	["greedyColoring", greedyColoring],
	["welshPowell", welshPowell],
])("%s", (_name, color) => {
	it("gives every node a color and never connects two nodes with the same color", () => {
		for (const graph of graphs) {
			const steps = color(graph);

			expect(steps.at(-1)!.line).toBe("done");
			expect(colorsOf(steps)).not.toContain(null);
			for (const { state } of steps) {
				for (const [a, b] of graph.edges) if (state.colors![a] !== null) expect(state.colors![a]).not.toBe(state.colors![b]);
			}
		}
	});

	it("needs at least the fewest colors and at most the highest degree + 1", () => {
		for (const graph of graphs) {
			const used = countColors(color(graph));

			expect(used).toBeGreaterThanOrEqual(fewestColors(graph));
			expect(used).toBeLessThanOrEqual(Math.max(...degrees(graph)) + 1);
		}
	});

	it("only changes a color on assign steps and never changes it again", () => {
		for (const graph of graphs) {
			color(graph).forEach((step, index, steps) => {
				if (index === 0) return;
				const before = steps[index - 1].state.colors!;
				const changed = step.state.colors!.flatMap((value, node) => (value === before[node] ? [] : [node]));

				expect(changed).toEqual(step.line === "assign" ? [step.state.current] : []);
				for (const node of changed) expect(before[node]).toBeNull();
			});
		}
	});
});

describe("greedyColoring", () => {
	it("gives every node the smallest free color in alphabetical order", () => {
		for (const graph of graphs) expect(colorsOf(greedyColoring(graph))).toEqual(colorInOrder(graph, alphabetical(graph)));
	});

	it("needs three colors for a path that is colored from both ends", () => {
		const steps = greedyColoring(path);

		expect(colorsOf(steps)).toEqual([0, 0, 1, 2]);
		expect(steps.at(-1)!.message).toContain("uses 3 colors");
	});

	it("focuses the neighbor that has the color it tries", () => {
		const tries = greedyColoring(path).filter((step) => step.variables.node === "D" && step.line.endsWith("Try"));

		expect(tries.map((step) => [step.variables.c, step.state.activeEdge])).toEqual([[0, 2], [1, 1], [2, null]]);
	});
});

describe("welshPowell", () => {
	it("starts with the nodes sorted by degree, equal ones in alphabetical order", () => {
		expect(welshPowell(path)[0].variables.uncolored).toEqual(["C", "D", "A", "B"]);
	});

	it("finds the two colors of the path, one color after the other", () => {
		const steps = welshPowell(path);

		expect(steps.filter((step) => step.line === "assign").map((step) => [step.variables.node, step.variables.c])).toEqual([["C", 0], ["B", 0], ["D", 1], ["A", 1]]);
		expect(steps.filter((step) => step.line === "nextColor").map((step) => step.variables.uncolored)).toEqual([["D", "A"]]);
	});

	it("gives the same coloring as greedy coloring in the sorted order", () => {
		for (const graph of graphs) {
			const degree = degrees(graph);
			const order = alphabetical(graph).sort((a, b) => degree[b] - degree[a]);

			expect(colorsOf(welshPowell(graph))).toEqual(colorInOrder(graph, order));
		}
	});
});
