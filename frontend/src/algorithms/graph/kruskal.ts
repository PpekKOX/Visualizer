import type { Variables } from "../types";
import type { GraphAlgorithmConfig } from "./graphModule";
import type { Graph, GraphStep } from "./graphState";
import { GraphTracer, type GraphFocus } from "./graphTracer";
import { randomDenseWeightedGraph } from "./randomGraph";

export function kruskal(graph: Graph): GraphStep[] {
	const weights = graph.weights ?? graph.edges.map(() => 1);
	const parent = graph.nodes.map((_, node) => node);
	const trace = new GraphTracer(graph, () => ({
		waiting: [],
		done: graph.nodes.flatMap((_, node) => (trace.treeEdges.some((edge) => graph.edges[edge].includes(node)) ? [node] : [])),
		badges: graph.nodes.map((_, node) => label(find(node))),
	}));
	const { label } = trace;
	const nodes = trace.alphabetical();
	const ends = (edge: number) => [...graph.edges[edge]].sort((x, y) => label(x).localeCompare(label(y)));
	const name = (edge: number) => ends(edge).map(label).join("–");
	const edges = graph.edges.map((_, edge) => edge).sort((a, b) => weights[a] - weights[b] || name(a).localeCompare(name(b)));

	function record(line: string, message: string, variables: Variables, focus: GraphFocus = {}): void {
		const parents = Object.fromEntries(nodes.map((node) => [label(node), label(parent[node])]));
		trace.record(line, message, { ...variables, parent: parents, tree: trace.treeEdges.map(name) }, focus);
	}

	function findPath(node: number): number[] {
		const path = [node];
		while (parent[path.at(-1)!] !== path.at(-1)) path.push(parent[path.at(-1)!]);

		return path;
	}

	function find(node: number): number {
		return findPath(node).at(-1)!;
	}

	function findText(node: number): string {
		const path = findPath(node);
		return path.length === 1 ? `find(${label(node)}) = ${label(node)}` : `find(${label(node)}) follows ${path.map(label).join(" → ")} to the root ${label(find(node))}`;
	}

	record(
		"init",
		"Every node starts as a tree of its own: it is its own parent and the root of its tree. The letter next to a node is its root, the node find returns.",
		{},
	);
	record(
		"sortEdges",
		`Sort the ${edges.length} edges by weight: ${edges.map((edge) => `${name(edge)} ${weights[edge]}`).join(", ")}. Kruskal tries them from the lightest to the heaviest.`,
		{},
	);

	let checked = 0;
	for (const edge of edges) {
		const [a, b] = ends(edge);
		checked++;
		const variables = { a: label(a), b: label(b), weight: weights[edge] };
		const focus = { edge };
		const rootA = find(a);
		const rootB = find(b);
		const roots = { ...variables, rootA: label(rootA), rootB: label(rootB) };
		record("checkEdge", `The lightest edge left is ${name(edge)} with weight ${weights[edge]}. ${findText(a)} and ${findText(b)}.`, roots, focus);

		if (rootA === rootB) {
			trace.removedEdges.push(edge);
			record("skipEdge", `Both roots are ${label(rootA)}, so ${label(a)} and ${label(b)} are already connected. ${name(edge)} would close a cycle: skip it.`, roots, focus);
			continue;
		}

		parent[rootA] = rootB;
		trace.treeEdges.push(edge);
		record(
			"addEdge",
			`The roots differ, so ${label(a)} and ${label(b)} are in different trees and ${name(edge)} cannot close a cycle. Add it and merge the trees: parent[${label(rootA)}] = ${label(rootB)}.`,
			roots,
			focus,
		);

		if (trace.treeEdges.length === graph.nodes.length - 1) break;
	}

	const left = edges.length - checked;
	const unused = left === 0 ? "" : left === 1 ? " The last edge is not needed." : ` The other ${left} edges are not needed.`;
	const total = trace.treeEdges.reduce((sum, edge) => sum + weights[edge], 0);
	record(
		"done",
		`Done. The tree has ${trace.treeEdges.length} edges, one less than the ${graph.nodes.length} nodes, so it connects all of them.${unused} The green edges form a minimum spanning tree with a total weight of ${total}.`,
		{},
	);

	return trace.steps;
}

// Tries again until an edge would close a cycle before the tree is complete, so every run skips one.
function randomGraphWithCycleEdge(): Graph {
	for (;;) {
		const graph = randomDenseWeightedGraph();
		if (kruskal(graph).some((step) => step.line === "skipEdge")) return graph;
	}
}

export const kruskalConfig: GraphAlgorithmConfig = {
	run: kruskal,
	randomGraph: randomGraphWithCycleEdge,
	actions: {
		checkEdge: "select",
		addEdge: "write",
		skipEdge: "compare",
	},
	view: {
		hideCurrent: true,
		done: "In a tree",
		treeEdge: "Minimum spanning tree",
		lists: [],
	},
};
