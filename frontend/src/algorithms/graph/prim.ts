import type { Variables } from "../types";
import type { GraphAlgorithmConfig } from "./graphModule";
import type { Graph, GraphStep } from "./graphState";
import { GraphTracer, type GraphFocus } from "./graphTracer";
import { randomDenseWeightedGraph } from "./randomGraph";

function keyText(key: number): string {
	return key === Infinity ? "∞" : String(key);
}

export function prim(graph: Graph): GraphStep[] {
	const weights = graph.weights ?? graph.edges.map(() => 1);
	const start = graph.nodes.findIndex((node) => node.label === "A");
	const key = graph.nodes.map(() => Infinity);
	const parentEdge: (number | null)[] = graph.nodes.map(() => null);
	const inTree: number[] = [];
	const trace = new GraphTracer(graph, () => ({
		waiting: graph.nodes.flatMap((_, node) => (key[node] < Infinity && !inTree.includes(node) ? [node] : [])),
		done: inTree,
		badges: key.map(keyText),
	}));
	const { label, labels } = trace;
	const nodes = trace.alphabetical();
	const other = (edge: number, node: number) => graph.edges[edge].find((end) => end !== node)!;

	function record(line: string, message: string, variables: Variables, focus: GraphFocus = {}): void {
		const keys = Object.fromEntries(nodes.map((node) => [label(node), key[node]]));
		trace.record(line, message, { ...variables, key: keys, inTree: labels(inTree) }, focus);
	}

	key[start] = 0;
	record(
		"init",
		`The key of a node is the weight of the lightest edge that connects it to the tree. The tree starts at ${label(start)}, so its key is 0. Every other key starts at ∞.`,
		{},
	);

	while (inTree.length < graph.nodes.length) {
		const node = nodes.filter((candidate) => !inTree.includes(candidate)).reduce((best, candidate) => (key[candidate] < key[best] ? candidate : best));
		record("pickNode", `Of all nodes outside the tree, ${label(node)} has the smallest key: ${key[node]}.`, { node: label(node) }, { current: node });

		inTree.push(node);
		const edge = parentEdge[node];
		if (edge !== null) trace.treeEdges.push(edge);
		const via =
			edge === null
				? `It is the start, so no edge is needed yet.`
				: `The edge ${label(other(edge, node))}–${label(node)} with weight ${key[node]} joins the tree: no lighter edge connects ${label(node)} to it.`;
		record("addNode", `Add ${label(node)} to the tree. ${via}`, { node: label(node) }, { current: node });

		for (const { node: neighbor, edge } of trace.neighbors(node)) {
			const weight = weights[edge];
			const variables = { node: label(node), neighbor: label(neighbor), weight };
			const focus = { current: node, edge };

			if (inTree.includes(neighbor)) {
				record("skipEdge", `${label(neighbor)} is already in the tree. Skip the edge.`, variables, focus);
			} else if (weight < key[neighbor]) {
				const old = keyText(key[neighbor]);
				key[neighbor] = weight;
				parentEdge[neighbor] = edge;
				record(
					"updateKey",
					`${label(neighbor)} is not in the tree yet and the edge from ${label(node)} weighs ${weight}, less than its key ${old}. key[${label(neighbor)}] becomes ${weight} and its parent ${label(node)}.`,
					variables,
					focus,
				);
			} else {
				record("skipEdge", `The edge from ${label(node)} weighs ${weight}, which is not less than key[${label(neighbor)}] = ${key[neighbor]}. Keep the key.`, variables, focus);
			}
		}
	}

	const total = trace.treeEdges.reduce((sum, edge) => sum + weights[edge], 0);
	record("done", `Done. Every node is in the tree. The green edges form a minimum spanning tree with a total weight of ${total}.`, {});

	return trace.steps;
}

export const primConfig: GraphAlgorithmConfig = {
	run: prim,
	randomGraph: randomDenseWeightedGraph,
	actions: {
		pickNode: "select",
		updateKey: "write",
		skipEdge: "compare",
	},
	view: {
		waiting: "Next to the tree",
		done: "In the tree",
		treeEdge: "Minimum spanning tree",
		lists: [{ label: "In tree", nodes: "done" }],
	},
};
