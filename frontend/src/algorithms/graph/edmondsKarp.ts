import type { Variables } from "../types";
import type { GraphAlgorithmConfig } from "./graphModule";
import type { Graph, GraphStep } from "./graphState";
import { GraphTracer, type GraphFocus } from "./graphTracer";
import { randomFlowNetwork } from "./randomGraph";

const CANCEL_CHANCE = 0.3;

function joinTexts(texts: string[]): string {
	return texts.length > 1 ? `${texts.slice(0, -1).join(", ")} and ${texts.at(-1)}` : texts.join("");
}

const nodeIndex = (graph: Graph, label: string) => graph.nodes.findIndex((node) => node.label === label);

// How much more can go from a node to a neighbor: the free capacity along an edge, the flow against it.
function residualGraph(graph: Graph): Map<number, number>[] {
	const residual = graph.nodes.map(() => new Map<number, number>());
	graph.edges.forEach(([from, to], edge) => {
		residual[from].set(to, graph.weights![edge]);
		if (!residual[to].has(from)) residual[to].set(from, 0);
	});

	return residual;
}

function neighborsInOrder(graph: Graph, residual: Map<number, number>[], node: number): number[] {
	return [...residual[node].keys()].sort((a, b) => graph.nodes[a].label.localeCompare(graph.nodes[b].label));
}

export function edmondsKarp(graph: Graph): GraphStep[] {
	const capacity = graph.weights!;
	const source = nodeIndex(graph, "S");
	const sink = nodeIndex(graph, "T");
	const residual = residualGraph(graph);
	const flow = (edge: number) => capacity[edge] - residual[graph.edges[edge][0]].get(graph.edges[edge][1])!;
	let maxFlow = 0;
	let parent = new Map<number, number | null>();
	let queue: number[] = [];
	let searched: number[] = [];
	const trace = new GraphTracer(graph, () => ({
		waiting: queue,
		done: searched,
		edgeLabels: graph.edges.map((_, edge) => `${flow(edge)}/${capacity[edge]}`),
	}));
	const { label, labels } = trace;
	const forwardEdge = (from: number, to: number) => graph.edges.findIndex(([a, b]) => a === from && b === to);
	// The edge between two neighbors in the residual graph, and whether the step goes along it.
	const edgeBetween = (from: number, to: number) => {
		const forward = forwardEdge(from, to);
		return forward >= 0 ? { edge: forward, along: true } : { edge: forwardEdge(to, from), along: false };
	};
	const edgeName = (edge: number) => graph.edges[edge].map(label).join(" → ");

	function record(line: string, message: string, variables: Variables, focus: GraphFocus = {}): void {
		const parents = Object.fromEntries([...parent].map(([node, from]) => [label(node), from === null ? null : label(from)]));
		trace.record(line, message, { maxFlow, ...variables, queue: labels(queue), parent: parents }, focus);
	}

	function pathToSink(): number[] {
		const path = [sink];
		while (path[0] !== source) path.unshift(parent.get(path[0])!);
		return path;
	}

	record(
		"init",
		`S is the source and T the sink. Every edge starts with a flow of 0. The residual graph says how much more can be sent between two neighbors: along an edge, its free capacity; against it, the flow so far, which can be sent back.`,
		{},
	);

	for (let search = 1; ; search++) {
		parent = new Map([[source, null]]);
		queue = [source];
		searched = [];
		trace.treeEdges.length = 0;
		const how = search === 1 ? "Search for a path from S to T on which more can be sent, with a breadth-first search, so the path has as few edges as possible." : "Search again from S, with the new flows.";
		record("startSearch", how, {});

		while (queue.length > 0 && !parent.has(sink)) {
			const node = queue.shift()!;
			searched.push(node);
			const neighbors = neighborsInOrder(graph, residual, node);
			record("takeNode", `Take ${label(node)} from the front of the queue and look at its neighbors in the residual graph: ${labels(neighbors).join(", ")}.`, { node: label(node) }, { current: node });

			for (const neighbor of neighbors) {
				const { edge, along } = edgeBetween(node, neighbor);
				const room = residual[node].get(neighbor)!;
				const variables = { node: label(node), neighbor: label(neighbor) };
				const focus = { current: node, edge };

				if (parent.has(neighbor)) {
					record("skipNeighbor", `${label(neighbor)} already has a parent. Skip it.`, variables, focus);
				} else if (room === 0) {
					const why = along ? `The edge ${edgeName(edge)} is full (${capacity[edge]} of ${capacity[edge]}).` : `The edge ${edgeName(edge)} carries no flow that could be sent back.`;
					record("skipNeighbor", `${why} Skip ${label(neighbor)}.`, variables, focus);
				} else {
					parent.set(neighbor, node);
					queue.push(neighbor);
					trace.treeEdges.push(edge);
					const why = along
						? `The edge ${edgeName(edge)} carries ${flow(edge)} of ${capacity[edge]}, so ${room} more fit.`
						: `The edge ${edgeName(edge)} carries a flow of ${room}. Sending flow from ${label(node)} to ${label(neighbor)} cancels some of it.`;
					record("discover", `${why} ${label(neighbor)} is new: its parent becomes ${label(node)}, and it goes to the end of the queue.`, variables, focus);
				}
			}
		}

		if (!parent.has(sink)) {
			const cut = graph.edges.flatMap(([from, to], edge) => (parent.has(from) && !parent.has(to) ? [edge] : []));
			const capacities = cut.map((edge) => capacity[edge]);
			const total = capacities.length > 1 ? `whose capacities add up to ${capacities.join(" + ")} = ${maxFlow}` : `with a capacity of ${maxFlow}`;
			const reached = searched.length > 1 ? `The reached nodes ${joinTexts(labels(searched))}` : "The only reached node S";
			record(
				"noPath",
				`T cannot be reached anymore, so ${maxFlow} is the maximum flow. ${reached} can only send to the others along full edges: ${joinTexts(cut.map(edgeName))}, ${total}. These edges are the minimum cut.`,
				{},
			);
			return trace.steps;
		}

		const path = pathToSink();
		const parts = path.slice(1).map((to, index) => ({ from: path[index], to, ...edgeBetween(path[index], to) }));
		const rooms = parts.map(({ from, to }) => residual[from].get(to)!);
		const bottleneck = Math.min(...rooms);
		queue = [];
		trace.treeEdges.splice(0, Infinity, ...parts.map(({ edge }) => edge));
		record(
			"findBottleneck",
			`T is reached. Following the parents back from T gives the path ${labels(path).join(" → ")}. Its steps have room for ${joinTexts(rooms.map(String))} more, so the bottleneck is ${bottleneck}.`,
			{ bottleneck },
		);

		for (const { from, to } of parts) {
			residual[from].set(to, residual[from].get(to)! - bottleneck);
			residual[to].set(from, residual[to].get(from)! + bottleneck);
		}
		maxFlow += bottleneck;
		const cancelled = parts.filter(({ along }) => !along).map(({ edge }) => edgeName(edge));
		const back = cancelled.length > 0 ? ` ${joinTexts(cancelled)} ${cancelled.length > 1 ? "carry" : "carries"} ${bottleneck} less, because the path goes against ${cancelled.length > 1 ? "them" : "it"}.` : "";
		const others = cancelled.length > 0 ? "The other edges" : "Its edges";
		record("augment", `Send ${bottleneck} along the path.${back} ${others} carry ${bottleneck} more. The flow from S to T grows to ${maxFlow}.`, { bottleneck });
	}
}

// The same algorithm without steps, because only about one network in a hundred cancels flow and the steps are
// too slow to record for all the others: how many paths it sends flow along and whether one goes against an edge.
export function augmentingPaths(graph: Graph): { paths: number; cancels: boolean } {
	const residual = residualGraph(graph);
	const source = nodeIndex(graph, "S");
	const sink = nodeIndex(graph, "T");
	let cancels = false;

	for (let paths = 0; ; paths++) {
		const parent = new Map([[source, source]]);
		const queue = [source];
		while (queue.length > 0 && !parent.has(sink)) {
			const node = queue.shift()!;
			for (const neighbor of neighborsInOrder(graph, residual, node)) {
				if (parent.has(neighbor) || residual[node].get(neighbor) === 0) continue;
				parent.set(neighbor, node);
				queue.push(neighbor);
			}
		}
		if (!parent.has(sink)) return { paths, cancels };

		let bottleneck = Infinity;
		for (let node = sink; node !== source; node = parent.get(node)!) bottleneck = Math.min(bottleneck, residual[parent.get(node)!].get(node)!);
		for (let node = sink; node !== source; node = parent.get(node)!) {
			const from = parent.get(node)!;
			cancels ||= !graph.edges.some(([a, b]) => a === from && b === node);
			residual[from].set(node, residual[from].get(node)! - bottleneck);
			residual[node].set(from, residual[node].get(from)! + bottleneck);
		}
	}
}

// Every network needs at least two paths, and about every third one cancels flow on the way.
function randomEdmondsKarpNetwork(): Graph {
	const withCancel = Math.random() < CANCEL_CHANCE;

	for (;;) {
		const graph = randomFlowNetwork();
		const { paths, cancels } = augmentingPaths(graph);
		if (paths >= 2 && (!withCancel || cancels)) return graph;
	}
}

export const edmondsKarpConfig: GraphAlgorithmConfig = {
	run: edmondsKarp,
	randomGraph: randomEdmondsKarpNetwork,
	actions: {
		takeNode: "select",
		discover: "write",
		skipNeighbor: "compare",
		augment: "write",
	},
	view: {
		waiting: "In queue",
		done: "Searched",
		treeEdge: "Path from S",
		note: "Every edge shows its flow / capacity.",
		lists: [{ label: "Queue", nodes: "waiting" }],
	},
};
