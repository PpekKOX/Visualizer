import type { Variables } from "../types";
import { distanceText } from "./dijkstra";
import type { GraphAlgorithmConfig } from "./graphModule";
import type { Graph, GraphStep } from "./graphState";
import { GraphTracer } from "./graphTracer";
import { randomNegativeWeightedGraph } from "./randomGraph";

const NEGATIVE_CYCLE_CHANCE = 0.25;

const sumText = (distance: number, weight: number): string => `${distance} + ${weight < 0 ? `(${weight})` : weight} = ${distance + weight}`;

export function bellmanFord(graph: Graph): GraphStep[] {
	const weights = graph.weights!;
	const start = graph.nodes.findIndex((node) => node.label === "A");
	const dist = graph.nodes.map((_, node) => (node === start ? 0 : Infinity));
	const pathEdge: (number | null)[] = graph.nodes.map(() => null);
	let changed: number[] = [];
	let final = false;
	const trace = new GraphTracer(graph, () => ({
		waiting: changed,
		done: final ? graph.nodes.flatMap((_, node) => (dist[node] < Infinity ? [node] : [])) : [],
		badges: dist.map(distanceText),
	}));
	const { label, labels } = trace;
	const nodes = trace.alphabetical();
	const edgeName = (edge: number) => graph.edges[edge].map(label).join(" → ");
	const order = graph.edges.map((_, edge) => edge).sort((a, b) => edgeName(a).localeCompare(edgeName(b)));
	const rounds = graph.nodes.length - 1;

	function record(line: string, message: string, variables: Variables, edge?: number): void {
		const distances = Object.fromEntries(nodes.map((node) => [label(node), dist[node]]));
		trace.record(line, message, { dist: distances, ...variables }, { edge });
	}

	function edgeCheck(edge: number): { node: number; neighbor: number; weight: number; sum: string; shorter: boolean } {
		const [node, neighbor] = graph.edges[edge];
		const weight = weights[edge];
		const sum = dist[node] === Infinity ? `${label(node)} is not reached yet (∞)` : sumText(dist[node], weight);

		return { node, neighbor, weight, sum, shorter: dist[node] + weight < dist[neighbor] };
	}

	// Following the parents back from the edge's end always leads into the cycle that keeps getting shorter.
	function negativeCycle(edge: number): number[] {
		const parent = [...pathEdge];
		const end = graph.edges[edge][1];
		parent[end] = edge;
		let node = end;
		for (let step = 0; step < graph.nodes.length; step++) node = graph.edges[parent[node]!][0];

		const cycle = [node];
		for (let previous = graph.edges[parent[node]!][0]; previous !== node; previous = graph.edges[parent[previous]!][0]) cycle.unshift(previous);
		return [node, ...cycle];
	}

	record(
		"init",
		`Every distance starts at ∞, except the start ${label(start)}, which is 0 away from itself. Bellman–Ford goes through all ${order.length} edges in the same order again and again, at most V − 1 = ${rounds} times.`,
		{},
	);

	for (let i = 1; i <= rounds; i++) {
		changed = [];
		record("startRound", `Round ${i} of at most ${rounds}: go through all ${order.length} edges in alphabetical order. Nothing has changed yet.`, { i, changed: false });

		for (const edge of order) {
			const { node, neighbor, weight, sum, shorter } = edgeCheck(edge);
			const variables = { i, node: label(node), neighbor: label(neighbor), weight };

			if (shorter) {
				const old = distanceText(dist[neighbor]);
				dist[neighbor] = dist[node] + weight;
				pathEdge[neighbor] = edge;
				trace.treeEdges.splice(0, Infinity, ...pathEdge.filter((reachedBy) => reachedBy !== null));
				if (!changed.includes(neighbor)) changed.push(neighbor);
				record("relax", `Edge ${edgeName(edge)}: ${sum}, which is shorter than ${old}. dist[${label(neighbor)}] becomes ${dist[neighbor]}.`, { ...variables, changed: true }, edge);
			} else {
				const verdict = dist[node] === Infinity ? "so this edge cannot shorten anything yet" : `which is not shorter than ${distanceText(dist[neighbor])}. Keep dist[${label(neighbor)}]`;
				record("skipEdge", `Edge ${edgeName(edge)}: ${sum}, ${verdict}.`, { ...variables, changed: changed.length > 0 }, edge);
			}
		}

		if (changed.length === 0) {
			final = true;
			record("stopEarly", `Round ${i} changed nothing, so no later round would either. Every distance is final, and the green edges form the shortest paths from ${label(start)}.`, { i, changed: false });
			return trace.steps;
		}

		const changes = `Round ${i} changed the distance of ${labels(changed).join(", ")}.`;
		const next =
			i < rounds
				? "A shorter way to a node can shorten the way to the nodes after it, so go through the edges again."
				: `Without a negative cycle, no shortest path has more than V − 1 = ${rounds} edges, so every distance should be final now. One more pass over the edges checks that.`;
		record("endRound", `${changes} ${next}`, { i, changed: true });
	}

	changed = [];
	for (const edge of order) {
		const { node, neighbor, weight, sum, shorter } = edgeCheck(edge);
		const variables = { node: label(node), neighbor: label(neighbor), weight };

		if (shorter) {
			const cycle = negativeCycle(edge);
			const cycleEdges = cycle.slice(1).map((end, index) => graph.edges.findIndex(([a, b]) => a === cycle[index] && b === end));
			const total = cycleEdges.reduce((sumOfWeights, cycleEdge) => sumOfWeights + weights[cycleEdge], 0);
			record(
				"negativeCycle",
				`Check ${edgeName(edge)}: ${sum} is still shorter than ${dist[neighbor]}. That is only possible with a negative cycle: ${labels(cycle).join(" → ")} has a total weight of ${total}, so every lap around it makes the distances smaller. No shortest path exists.`,
				variables,
				edge,
			);
			return trace.steps;
		}

		const verdict = dist[node] === Infinity ? "nothing to shorten" : `not shorter than ${distanceText(dist[neighbor])}`;
		record("checkEdge", `Check ${edgeName(edge)}: ${sum}, ${verdict}.`, variables, edge);
	}

	final = true;
	record("done", `No edge can shorten a distance anymore, so there is no negative cycle. Every distance is final, and the green edges form the shortest paths from ${label(start)}.`, {});

	return trace.steps;
}

// About every fourth graph has a negative cycle. The others need at least two rounds that change something and use a
// negative edge on a shortest path.
function randomBellmanFordGraph(): Graph {
	const withCycle = Math.random() < NEGATIVE_CYCLE_CHANCE;

	for (;;) {
		const graph = randomNegativeWeightedGraph();
		const steps = bellmanFord(graph);
		const last = steps.at(-1)!;
		if (withCycle) {
			if (last.line === "negativeCycle") return graph;
			continue;
		}
		const changingRounds = steps.filter((step) => step.line === "endRound").length;
		if (last.line !== "negativeCycle" && changingRounds >= 2 && last.state.treeEdges.some((edge) => graph.weights![edge] < 0)) return graph;
	}
}

export const bellmanFordConfig: GraphAlgorithmConfig = {
	run: bellmanFord,
	randomGraph: randomBellmanFordGraph,
	actions: {
		startRound: "select",
		relax: "write",
		skipEdge: "compare",
		checkEdge: "compare",
	},
	view: {
		hideCurrent: true,
		waiting: "Changed this round",
		done: "Distance final",
		treeEdge: "Shortest path so far",
		note: "The number next to a node is its distance from A so far.",
		lists: [{ label: "Changed", nodes: "waiting" }],
	},
};
