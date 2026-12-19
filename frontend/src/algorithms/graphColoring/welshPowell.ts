import type { GraphAlgorithmConfig } from "../graph/graphModule";
import type { Graph, GraphStep } from "../graph/graphState";
import { GraphTracer, type GraphFocus } from "../graph/graphTracer";
import { randomDenseGraph } from "../graph/randomGraph";
import type { Variables } from "../types";
import { Coloring } from "./coloring";
import { compareWithFewest } from "./fewestColors";

export function welshPowell(graph: Graph): GraphStep[] {
	const coloring = new Coloring(graph);
	const { colors } = coloring;
	let uncolored: number[] = [];
	const trace = new GraphTracer(graph, () => ({ waiting: uncolored, ...coloring.snapshot() }));
	const { label, labels } = trace;
	const degree = (node: number) => trace.neighbors(node).length;
	uncolored = trace.alphabetical().sort((a, b) => degree(b) - degree(a));

	function record(line: string, message: string, variables: Variables, focus: GraphFocus = {}): void {
		trace.record(line, message, { ...variables, uncolored: labels(uncolored), color: coloring.variable() }, focus);
	}

	const degrees = uncolored.map((node) => `${label(node)} (${degree(node)})`).join(", ");
	record("init", `Sort the nodes by their degree, the number of neighbors, from high to low: ${degrees}. Nodes with many neighbors are the hardest to color, so they go first.`, {});

	for (let c = 0; uncolored.length > 0; c++) {
		if (c === 0) record("firstColor", "Start with color 0: go through the list and give it to every node that has no neighbor with color 0.", { c });
		else record("nextColor", `The end of the list is reached. Remove the colored nodes and go through the rest with color ${c}: ${labels(uncolored).join(", ")}.`, { c });

		for (const node of uncolored) {
			const conflict = trace.neighbors(node).find((next) => colors[next.node] === c);
			if (conflict) {
				record("conflict", `${label(node)} is connected to ${label(conflict.node)}, which has color ${c}. ${label(node)} has to wait for another color.`, { c, node: label(node) }, { current: node, edge: conflict.edge });
				continue;
			}
			coloring.set(node, c);
			record("assign", `No neighbor of ${label(node)} has color ${c}, so ${label(node)} gets color ${c}.`, { c, node: label(node) }, { current: node });
		}

		uncolored = uncolored.filter((node) => colors[node] === null);
	}

	record("done", `Done. The list is empty, every edge connects two different colors, and the coloring uses ${coloring.count} colors. ${compareWithFewest(graph, coloring.count)}`, {});

	return trace.steps;
}

export const welshPowellConfig: GraphAlgorithmConfig = {
	run: welshPowell,
	randomGraph: randomDenseGraph,
	actions: {
		firstColor: "select",
		nextColor: "select",
		conflict: "compare",
		assign: "write",
	},
	view: {
		uncolored: "No color yet",
		lists: [
			{ label: "List", nodes: "waiting" },
			{ label: "Colored", nodes: "done" },
		],
	},
};
