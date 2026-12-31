import { describe, expect, it } from "vitest";
import { bellmanFord, bellmanFordConfig } from "./bellmanFord";
import { breadthFirstSearch, breadthFirstSearchConfig } from "./breadthFirstSearch";
import { depthFirstSearch, depthFirstSearchConfig } from "./depthFirstSearch";
import { dijkstra, dijkstraConfig } from "./dijkstra";
import { augmentingPaths, edmondsKarp, edmondsKarpConfig } from "./edmondsKarp";
import { createGraphModule } from "./graphModule";
import type { Graph, GraphStep } from "./graphState";
import { kruskal, kruskalConfig } from "./kruskal";
import { prim, primConfig } from "./prim";
import {
	randomDag,
	randomDenseGraph,
	randomDenseWeightedGraph,
	randomFlowNetwork,
	randomNegativeWeightedGraph,
	randomUndirectedGraph,
	randomWeightedGraph,
} from "./randomGraph";
import { topologicalSort, topologicalSortConfig } from "./topologicalSort";

const dags = Array.from({ length: 200 }, randomDag);
const undirectedGraphs = Array.from({ length: 200 }, () => randomUndirectedGraph());
const weightedGraphs = Array.from({ length: 200 }, randomWeightedGraph);
const denseGraphs = Array.from({ length: 200 }, randomDenseWeightedGraph);
const negativeGraphs = Array.from({ length: 200 }, randomNegativeWeightedGraph);
const networks = Array.from({ length: 200 }, randomFlowNetwork);

function graphOf(labels: string, edges: string[], directed = true, weights?: number[]): Graph {
	return {
		nodes: [...labels].map((label, index) => ({ label, x: index * 10, y: 0 })),
		edges: edges.map(([from, to]) => [labels.indexOf(from), labels.indexOf(to)]),
		directed,
		weights,
	};
}

const labelsOf = (graph: Graph, nodes: number[]) => nodes.map((node) => graph.nodes[node].label);
const count = (steps: GraphStep[], line: string) => steps.filter((step) => step.line === line).length;
const startOf = (graph: Graph) => graph.nodes.findIndex((node) => node.label === "A");

function shortestDistances(graph: Graph, start: number): number[] {
	const dist = graph.nodes.map((_, node) => (node === start ? 0 : Infinity));
	const weights = graph.weights ?? graph.edges.map(() => 1);

	for (let round = 0; round < graph.nodes.length; round++) {
		graph.edges.forEach(([a, b], edge) => {
			dist[b] = Math.min(dist[b], dist[a] + weights[edge]);
			dist[a] = Math.min(dist[a], dist[b] + weights[edge]);
		});
	}

	return dist;
}

function isConnected(graph: Graph, edges: number[]): boolean {
	const reached = new Set([0]);
	for (let round = 0; round < graph.nodes.length; round++) {
		for (const [a, b] of edges.map((edge) => graph.edges[edge])) {
			if (reached.has(a) || reached.has(b)) reached.add(a).add(b);
		}
	}

	return reached.size === graph.nodes.length;
}

// Tries every set of V − 1 edges, so it only works for small graphs.
function minimumSpanningWeight(graph: Graph): number {
	const size = graph.nodes.length - 1;
	let best = Infinity;

	function choose(from: number, chosen: number[]): void {
		if (chosen.length === size) {
			if (isConnected(graph, chosen)) best = Math.min(best, chosen.reduce((sum, edge) => sum + graph.weights![edge], 0));
			return;
		}
		for (let edge = from; edge < graph.edges.length; edge++) choose(edge + 1, [...chosen, edge]);
	}

	choose(0, []);
	return best;
}

function reachableFrom(graph: Graph, start: number): Set<number> {
	const reached = new Set([start]);
	for (let round = 0; round < graph.nodes.length; round++) {
		for (const [from, to] of graph.edges) if (reached.has(from)) reached.add(to);
	}

	return reached;
}

// Floyd–Warshall: the shortest distances from the start, or null if the start reaches a negative cycle.
function distancesWithNegativeWeights(graph: Graph, start: number): number[] | null {
	const dist = graph.nodes.map((_, a) => graph.nodes.map((_, b) => (a === b ? 0 : Infinity)));
	graph.edges.forEach(([from, to], edge) => (dist[from][to] = graph.weights![edge]));
	for (const via of dist.keys()) {
		for (const from of dist.keys()) for (const to of dist.keys()) dist[from][to] = Math.min(dist[from][to], dist[from][via] + dist[via][to]);
	}

	return dist.some((row, node) => row[node] < 0 && dist[start][node] < Infinity) ? null : dist[start];
}

const nodeOf = (graph: Graph, label: string) => graph.nodes.findIndex((node) => node.label === label);
const flowsOf = (step: GraphStep) => step.state.edgeLabels!.map((text) => Number(text.split("/")[0]));

// Max-flow min-cut: the smallest total capacity of the edges leaving a set of nodes with S but without T.
function minimumCut(graph: Graph): number {
	const source = nodeOf(graph, "S");
	const others = graph.nodes.flatMap((_, node) => (node === source || node === nodeOf(graph, "T") ? [] : [node]));
	let best = Infinity;

	for (let mask = 0; mask < 1 << others.length; mask++) {
		const side = new Set([source, ...others.filter((_, index) => mask & (1 << index))]);
		best = Math.min(best, graph.edges.reduce((sum, [from, to], edge) => sum + (side.has(from) && !side.has(to) ? graph.weights![edge] : 0), 0));
	}

	return best;
}

const treeWeight = (graph: Graph, step: GraphStep) => step.state.treeEdges.reduce((sum, edge) => sum + graph.weights![edge], 0);

describe("random graphs", () => {
	it("use every label once", () => {
		for (const graph of [...dags, ...undirectedGraphs, ...denseGraphs]) {
			expect(graph.nodes.map((node) => node.label).sort()).toEqual(["A", "B", "C", "D", "E", "F", "G"]);
		}
	});

	it("DAG: connects every node and only has edges pointing to the right, so it never has a cycle", () => {
		for (const graph of dags) {
			expect(graph.directed).toBe(true);
			graph.nodes.forEach((_, node) => expect(graph.edges.some((edge) => edge.includes(node))).toBe(true));
			for (const [from, to] of graph.edges) expect(graph.nodes[from].x).toBeLessThan(graph.nodes[to].x);
		}
	});

	it("undirected: is connected, has a cycle and never uses both diagonals of a square", () => {
		for (const graph of undirectedGraphs) {
			const edges = graph.edges.map((edge) => edge.join("-"));

			expect(graph.directed).toBe(false);
			expect(shortestDistances(graph, 0).every((distance) => distance < Infinity)).toBe(true);
			expect(graph.edges.length).toBeGreaterThanOrEqual(graph.nodes.length);
			expect(edges.includes("0-3") && edges.includes("1-2")).toBe(false);
			expect(edges.includes("2-5") && edges.includes("3-4")).toBe(false);
		}
	});

	it("dense: is connected and has more edges than the default undirected graph", () => {
		const average = (graphs: Graph[]) => graphs.reduce((sum, graph) => sum + graph.edges.length, 0) / graphs.length;

		for (const graph of denseGraphs) expect(isConnected(graph, graph.edges.map((_, edge) => edge))).toBe(true);
		expect(average(denseGraphs)).toBeGreaterThan(average(undirectedGraphs));
	});

	it("dense: only has weights in the weighted version", () => {
		expect(randomDenseGraph().weights).toBeUndefined();
		expect(randomDenseWeightedGraph().weights).toBeDefined();
	});

	it("weighted: every edge has a weight from 1 to 9", () => {
		for (const graph of [...weightedGraphs, ...denseGraphs, ...networks]) {
			expect(graph.weights).toHaveLength(graph.edges.length);
			expect(graph.weights!.every((weight) => Number.isInteger(weight) && weight >= 1 && weight <= 9)).toBe(true);
		}
	});

	it("directed: A reaches every node, and no two nodes have edges in both directions", () => {
		for (const graph of negativeGraphs) {
			const pairs = graph.edges.map((edge) => [...edge].sort().join("-"));

			expect(graph.directed).toBe(true);
			expect(reachableFrom(graph, startOf(graph)).size).toBe(graph.nodes.length);
			expect(new Set(pairs).size).toBe(pairs.length);
		}
	});

	it("negative weights: three edges have a weight from -6 to -1, all others from 1 to 9", () => {
		for (const graph of negativeGraphs) {
			const weights = graph.weights!;
			expect(weights.filter((weight) => weight < 0).every((weight) => Number.isInteger(weight) && weight >= -6)).toBe(true);
			expect(weights.filter((weight) => weight < 0)).toHaveLength(3);
			expect(weights.filter((weight) => weight > 0).every((weight) => Number.isInteger(weight) && weight <= 9)).toBe(true);
		}
	});

	it("flow network: S is on the left, T on the right, and no edge leads into S or out of T", () => {
		for (const graph of networks) {
			const xs = graph.nodes.map((node) => node.x);
			const [source, sink] = [nodeOf(graph, "S"), nodeOf(graph, "T")];

			expect(graph.nodes.map((node) => node.label).sort()).toEqual(["A", "B", "C", "D", "E", "S", "T"]);
			expect([graph.nodes[source].x, graph.nodes[sink].x]).toEqual([Math.min(...xs), Math.max(...xs)]);
			expect(graph.edges.some(([from, to]) => to === source || from === sink)).toBe(false);
		}
	});
});

describe("topologicalSort", () => {
	it("takes the nodes in the order of the queue", () => {
		const last = topologicalSort(graphOf("CABD", ["CB", "AB", "AD"])).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.variables.order).toEqual(["C", "A", "B", "D"]);
	});

	it("puts every node after all the nodes it depends on", () => {
		for (const graph of dags) {
			const order = topologicalSort(graph).at(-1)!.state.done;

			expect([...order].sort()).toEqual(graph.nodes.map((_, index) => index));
			for (const [from, to] of graph.edges) expect(order.indexOf(from)).toBeLessThan(order.indexOf(to));
		}
	});

	it("counts and removes every edge once and takes every node once", () => {
		for (const graph of dags) {
			const steps = topologicalSort(graph);
			const last = steps.at(-1)!.state;

			expect(count(steps, "countEdge")).toBe(graph.edges.length);
			expect(count(steps, "removeEdge")).toBe(graph.edges.length);
			expect(count(steps, "takeNode")).toBe(graph.nodes.length);
			expect(last.badges.every((degree) => degree === "0")).toBe(true);
			expect([...last.removedEdges].sort((a, b) => a - b)).toEqual(graph.edges.map((_, index) => index));
		}
	});

	it("shows the in-degrees of the variables in the badges", () => {
		for (const step of topologicalSort(dags[0])) {
			expect(Object.values(step.variables.inDegree).map(String)).toEqual(step.state.badges);
		}
	});
});

describe("breadthFirstSearch", () => {
	it("visits the neighbors of a node before their neighbors", () => {
		const graph = graphOf("ABCD", ["AB", "AC", "BD", "CD"], false);
		const last = breadthFirstSearch(graph).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.variables.order).toEqual(["A", "B", "C", "D"]);
		expect(labelsOf(graph, last.state.treeEdges.map((edge) => graph.edges[edge][1]))).toEqual(["B", "C", "D"]);
	});

	it("reaches every node once, layer by layer, along shortest paths", () => {
		for (const graph of undirectedGraphs) {
			const steps = breadthFirstSearch(graph);
			const { done: order, treeEdges } = steps.at(-1)!.state;
			const distance = shortestDistances(graph, startOf(graph));

			expect(order[0]).toBe(startOf(graph));
			expect([...order].sort()).toEqual(graph.nodes.map((_, index) => index));
			order.slice(1).forEach((node, index) => expect(distance[node]).toBeGreaterThanOrEqual(distance[order[index]]));
			for (const edge of treeEdges) {
				const [a, b] = graph.edges[edge];
				expect(Math.abs(distance[a] - distance[b])).toBe(1);
			}
		}
	});

	it("checks every edge from both ends and discovers every node but the start once", () => {
		for (const graph of undirectedGraphs) {
			const steps = breadthFirstSearch(graph);
			const nodes = graph.nodes.length;

			expect(count(steps, "takeNode")).toBe(nodes);
			expect(count(steps, "discover")).toBe(nodes - 1);
			expect(count(steps, "skipNeighbor")).toBe(2 * graph.edges.length - (nodes - 1));
		}
	});
});

describe("depthFirstSearch", () => {
	it("goes as deep as possible before it backtracks", () => {
		const graph = graphOf("ABCD", ["AB", "AC", "BD", "CD"], false);
		const last = depthFirstSearch(graph).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.variables.visited).toEqual(["A", "B", "D", "C"]);
		expect(last.callStack).toEqual([{ name: "dfs", args: ["graph", "A", "visited"] }]);
	});

	it("visits every node once and backtracks from every node but the start", () => {
		for (const graph of undirectedGraphs) {
			const steps = depthFirstSearch(graph);
			const nodes = graph.nodes.length;

			expect([...steps.at(-1)!.state.done].sort()).toEqual(graph.nodes.map((_, index) => index));
			expect(count(steps, "visit")).toBe(nodes);
			expect(count(steps, "goDeeper")).toBe(nodes - 1);
			expect(count(steps, "backtrack")).toBe(nodes - 1);
			expect(count(steps, "skipNeighbor")).toBe(2 * graph.edges.length - (nodes - 1));
			expect(steps.at(-1)!.state.treeEdges).toHaveLength(nodes - 1);
		}
	});

	it("keeps the call stack and the nodes on it in sync", () => {
		for (const graph of undirectedGraphs.slice(0, 20)) {
			for (const step of depthFirstSearch(graph).slice(0, -1)) {
				expect(step.callStack!.map((frame) => frame.args[1])).toEqual(labelsOf(graph, step.state.waiting));
				expect(step.variables.node).toBe(step.callStack!.at(-1)!.args[1]);
			}
		}
	});
});

describe("dijkstra", () => {
	it("finds the shortest distances through other nodes", () => {
		const graph = graphOf("ABCD", ["AB", "AC", "BC", "CD"], false, [1, 4, 2, 1]);
		const last = dijkstra(graph).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.variables.dist).toEqual({ A: 0, B: 1, C: 3, D: 4 });
		expect(last.state.treeEdges).toEqual([0, 2, 3]);
	});

	it("finds the shortest distance to every node and visits them from near to far", () => {
		for (const graph of weightedGraphs) {
			const steps = dijkstra(graph);
			const { done: order, badges, treeEdges } = steps.at(-1)!.state;
			const distance = shortestDistances(graph, startOf(graph));

			expect(badges).toEqual(distance.map(String));
			order.slice(1).forEach((node, index) => expect(distance[node]).toBeGreaterThanOrEqual(distance[order[index]]));
			expect(treeEdges).toHaveLength(graph.nodes.length - 1);
			for (const edge of treeEdges) {
				const [a, b] = graph.edges[edge];
				expect(Math.abs(distance[a] - distance[b])).toBe(graph.weights![edge]);
			}
		}
	});

	it("shows the distances of the variables in the badges", () => {
		const graph = weightedGraphs[0];
		for (const step of dijkstra(graph)) {
			const dist = step.variables.dist as Record<string, number>;
			expect(graph.nodes.map((node) => (dist[node.label] === Infinity ? "∞" : String(dist[node.label])))).toEqual(step.state.badges);
		}
	});
});

describe("bellmanFord", () => {
	const negativeCycleSteps = Array.from({ length: 200 }, () => bellmanFord(bellmanFordConfig.randomGraph()));

	it("lets a negative edge make a path with more edges shorter", () => {
		const steps = bellmanFord(graphOf("ABC", ["AB", "AC", "CB"], true, [2, 5, -4]));
		const last = steps.at(-1)!;

		expect(last.line).toBe("stopEarly");
		expect(last.variables.dist).toEqual({ A: 0, B: 1, C: 5 });
		expect([...last.state.treeEdges].sort()).toEqual([1, 2]);
		expect(count(steps, "startRound")).toBe(2);
	});

	it("goes through the edges in alphabetical order and needs another round for a path against that order", () => {
		const steps = bellmanFord(graphOf("ABCD", ["AD", "DB", "BC"], true, [1, 1, 1]));
		const firstRound = steps.slice(0, steps.findIndex((step) => step.line === "endRound"));

		expect(firstRound.filter((step) => step.variables.neighbor).map((step) => `${step.variables.node}${step.variables.neighbor}`)).toEqual(["AD", "BC", "DB"]);
		expect([count(steps, "startRound"), count(steps, "endRound")]).toEqual([3, 2]);
		expect(steps.at(-1)!.variables.dist).toEqual({ A: 0, B: 2, C: 3, D: 1 });
	});

	it("reports a negative cycle after V − 1 rounds and names it", () => {
		const steps = bellmanFord(graphOf("ABC", ["AB", "BC", "CB"], true, [1, -2, 1]));

		expect(steps.at(-1)!.line).toBe("negativeCycle");
		expect(steps.at(-1)!.message).toContain("has a total weight of -1");
		expect(count(steps, "startRound")).toBe(2);
	});

	it("finds the same distances as Floyd–Warshall and reports exactly the graphs with a negative cycle", () => {
		for (const graph of negativeGraphs) {
			const last = bellmanFord(graph).at(-1)!;
			const expected = distancesWithNegativeWeights(graph, startOf(graph));

			expect(last.line === "negativeCycle").toBe(expected === null);
			if (expected) expect(graph.nodes.map((node) => (last.variables.dist as Record<string, number>)[node.label])).toEqual(expected);
		}
	});

	it("lists the nodes a round changed and only stops after a round without changes", () => {
		for (const steps of negativeCycleSteps) {
			let relaxed = new Set<number>();
			for (const step of steps) {
				if (step.line === "startRound") relaxed = new Set();
				if (step.line === "relax") relaxed.add(step.state.graph.edges[step.state.activeEdge!][1]);
				if (step.line === "endRound") expect([...step.state.waiting].sort()).toEqual([...relaxed].sort());
				if (step.line === "stopEarly") expect(relaxed.size).toBe(0);
			}
		}
	});

	it("shows the distances of the variables in the badges", () => {
		for (const step of negativeCycleSteps[0]) {
			const dist = step.variables.dist as Record<string, number>;
			expect(step.state.graph.nodes.map((node) => (dist[node.label] === Infinity ? "∞" : String(dist[node.label])))).toEqual(step.state.badges);
		}
	});

	it("ends with green edges along which every distance is exact, or with a cycle of negative weight", () => {
		for (const steps of negativeCycleSteps) {
			const last = steps.at(-1)!;
			const { graph, treeEdges } = last.state;
			const dist = graph.nodes.map((node) => (last.variables.dist as Record<string, number>)[node.label]);

			if (last.line !== "negativeCycle") {
				expect(treeEdges).toHaveLength(graph.nodes.length - 1);
				for (const edge of treeEdges) expect(dist[graph.edges[edge][1]]).toBe(dist[graph.edges[edge][0]] + graph.weights![edge]);
				continue;
			}
			const [, path, total] = last.message.match(/cycle: ([A-G](?: → [A-G])+) has a total weight of (-?\d+)/)!;
			const cycle = path.split(" → ").map((label) => nodeOf(graph, label));
			const weights = cycle.slice(1).map((to, index) => graph.weights![graph.edges.findIndex(([a, b]) => a === cycle[index] && b === to)]);
			expect(cycle[0]).toBe(cycle.at(-1));
			expect(weights.reduce((sum, weight) => sum + weight, 0)).toBe(Number(total));
			expect(Number(total)).toBeLessThan(0);
		}
	});

	it("gets a negative cycle in about every fourth random graph, and two rounds with a negative edge in the others", () => {
		const cycles = negativeCycleSteps.filter((steps) => steps.at(-1)!.line === "negativeCycle").length;

		expect(cycles).toBeGreaterThan(20);
		expect(cycles).toBeLessThan(80);
		for (const steps of negativeCycleSteps.filter((steps) => steps.at(-1)!.line !== "negativeCycle")) {
			const { graph, treeEdges } = steps.at(-1)!.state;
			expect(count(steps, "endRound")).toBeGreaterThanOrEqual(2);
			expect(treeEdges.some((edge) => graph.weights![edge] < 0)).toBe(true);
		}
	});
});

describe("prim", () => {
	it("grows the tree along the lightest edge to it, not along the shortest path", () => {
		const graph = graphOf("ABCD", ["AB", "AC", "BC", "CD"], false, [1, 4, 2, 1]);
		const last = prim(graph).at(-1)!;

		expect(last.line).toBe("done");
		expect(last.variables.key).toEqual({ A: 0, B: 1, C: 2, D: 1 });
		expect(last.state.treeEdges).toEqual([0, 2, 3]);
		expect(last.message).toContain("total weight of 4");
	});

	it("finds a minimum spanning tree and adds every node once", () => {
		for (const graph of denseGraphs.slice(0, 50)) {
			const steps = prim(graph);
			const last = steps.at(-1)!;

			expect(count(steps, "addNode")).toBe(graph.nodes.length);
			expect([...last.state.done].sort()).toEqual(graph.nodes.map((_, index) => index));
			expect(last.state.treeEdges).toHaveLength(graph.nodes.length - 1);
			expect(isConnected(graph, last.state.treeEdges)).toBe(true);
			expect(treeWeight(graph, last)).toBe(minimumSpanningWeight(graph));
		}
	});

	it("shows the keys of the variables in the badges", () => {
		const graph = denseGraphs[0];
		for (const step of prim(graph)) {
			const key = step.variables.key as Record<string, number>;
			expect(graph.nodes.map((node) => (key[node.label] === Infinity ? "∞" : String(key[node.label])))).toEqual(step.state.badges);
		}
	});
});

describe("kruskal", () => {
	it("tries the lightest edges first and stops once the tree is complete", () => {
		const graph = graphOf("ABCD", ["AB", "AC", "BC", "CD", "BD"], false, [1, 4, 2, 1, 5]);
		const steps = kruskal(graph);

		expect(steps.map((step) => step.line)).toEqual(["init", "sortEdges", "checkEdge", "addEdge", "checkEdge", "addEdge", "checkEdge", "addEdge", "done"]);
		expect(steps.at(-1)!.state.treeEdges).toEqual([0, 3, 2]);
		expect(steps.at(-1)!.message).toContain("The other 2 edges are not needed");
	});

	it("skips an edge whose nodes are already connected", () => {
		const steps = kruskal(graphOf("ABCD", ["AB", "AC", "BC", "CD"], false, [1, 1, 2, 3]));
		const skipped = steps.find((step) => step.line === "skipEdge")!;

		expect(skipped.variables).toMatchObject({ a: "B", b: "C", rootA: "C", rootB: "C" });
		expect(steps.at(-1)!.state.removedEdges).toEqual([2]);
	});

	it("tries the edges from the lightest to the heaviest and finds a minimum spanning tree", () => {
		for (const graph of denseGraphs.slice(0, 50)) {
			const steps = kruskal(graph);
			const last = steps.at(-1)!;
			const tried = steps.filter((step) => step.line === "checkEdge").map((step) => step.variables.weight as number);

			expect(tried).toEqual([...tried].sort((a, b) => a - b));
			expect(last.state.treeEdges).toHaveLength(graph.nodes.length - 1);
			expect(isConnected(graph, last.state.treeEdges)).toBe(true);
			expect(treeWeight(graph, last)).toBe(minimumSpanningWeight(graph));
			expect(treeWeight(graph, last)).toBe(treeWeight(graph, prim(graph).at(-1)!));
		}
	});

	it("only skips edges whose ends have the same root and shows every root in the badges", () => {
		const rootOf = (parent: Record<string, string>, node: string): string => (parent[node] === node ? node : rootOf(parent, parent[node]));

		for (const graph of denseGraphs.slice(0, 50)) {
			for (const step of kruskal(graph)) {
				const parent = step.variables.parent as Record<string, string>;
				expect(graph.nodes.map((node) => rootOf(parent, node.label))).toEqual(step.state.badges);
				if (step.line === "skipEdge") expect(step.variables.rootA).toBe(step.variables.rootB);
				if (step.line === "addEdge") expect(step.variables.rootA).not.toBe(step.variables.rootB);
			}
		}
	});

	it("always gets a random graph in which an edge would close a cycle", () => {
		for (let run = 0; run < 50; run++) expect(count(kruskal(kruskalConfig.randomGraph()), "skipEdge")).toBeGreaterThan(0);
	});
});

describe("edmondsKarp", () => {
	const runs = Array.from({ length: 100 }, () => edmondsKarp(edmondsKarpConfig.randomGraph()));

	it("splits the flow over several paths until no path to T is left", () => {
		const steps = edmondsKarp(graphOf("SABT", ["SA", "SB", "AT", "AB", "BT"], true, [3, 2, 2, 1, 3]));
		const last = steps.at(-1)!;

		expect(last.line).toBe("noPath");
		expect(last.variables.maxFlow).toBe(5);
		expect(last.state.edgeLabels).toEqual(["3/3", "2/2", "2/2", "1/1", "3/3"]);
		expect(steps.filter((step) => step.line === "augment").map((step) => step.variables.bottleneck)).toEqual([2, 2, 1]);
		expect(last.message).toContain("S → A and S → B, whose capacities add up to 3 + 2 = 5");
	});

	it("sends flow back against an edge when that is the only way left", () => {
		const steps = edmondsKarp(graphOf("SABCDET", ["SA", "AB", "BT", "SC", "CB", "AD", "DE", "ET"], true, [1, 1, 1, 1, 1, 1, 1, 1]));
		const augments = steps.filter((step) => step.line === "augment");

		expect(augments[1].message).toContain("A → B carries 1 less, because the path goes against it.");
		expect(augments.map((step) => step.state.edgeLabels)).toEqual([
			["1/1", "1/1", "1/1", "0/1", "0/1", "0/1", "0/1", "0/1"],
			["1/1", "0/1", "1/1", "1/1", "1/1", "1/1", "1/1", "1/1"],
		]);
		expect(steps.at(-1)!.variables.maxFlow).toBe(2);
	});

	it("finds the maximum flow, which equals the smallest cut", () => {
		for (const steps of runs) expect(steps.at(-1)!.variables.maxFlow).toBe(minimumCut(steps[0].state.graph));
	});

	it("never overloads an edge and keeps the flow balanced at every node but S and T", () => {
		for (const steps of runs) {
			const { graph } = steps[0].state;
			for (const step of steps) {
				const flows = flowsOf(step);
				flows.forEach((flow, edge) => expect(flow >= 0 && flow <= graph.weights![edge]).toBe(true));
				graph.nodes.forEach((node, index) => {
					const inflow = graph.edges.reduce((sum, [, to], edge) => sum + (to === index ? flows[edge] : 0), 0);
					const outflow = graph.edges.reduce((sum, [from], edge) => sum + (from === index ? flows[edge] : 0), 0);
					if (node.label === "S") expect(outflow).toBe(step.variables.maxFlow);
					else if (node.label !== "T") expect(inflow).toBe(outflow);
				});
			}
		}
	});

	it("never takes a path with fewer edges than the one before", () => {
		for (const steps of runs) {
			const lengths = steps.filter((step) => step.line === "findBottleneck").map((step) => step.state.treeEdges.length);
			lengths.slice(1).forEach((length, index) => expect(length).toBeGreaterThanOrEqual(lengths[index]));
		}
	});

	it("ends with the reached nodes, which only full edges lead away from and only empty edges lead into", () => {
		for (const steps of runs) {
			const last = steps.at(-1)!;
			const { graph } = last.state;
			const reached = new Set(last.state.done);
			const flows = flowsOf(last);

			expect([reached.has(nodeOf(graph, "S")), reached.has(nodeOf(graph, "T"))]).toEqual([true, false]);
			graph.edges.forEach(([from, to], edge) => {
				if (reached.has(from) && !reached.has(to)) expect(flows[edge]).toBe(graph.weights![edge]);
				if (!reached.has(from) && reached.has(to)) expect(flows[edge]).toBe(0);
			});
		}
	});

	it("counts the same paths without steps as with them", () => {
		for (const steps of runs) {
			const cancels = steps.some((step, index) => step.line === "augment" && flowsOf(step).some((flow, edge) => flow < flowsOf(steps[index - 1])[edge]));
			expect(augmentingPaths(steps[0].state.graph)).toEqual({ paths: count(steps, "augment"), cancels });
		}
	});

	it("gets random networks with at least two paths, and about every third one cancels flow", () => {
		const cancelling = runs.filter((steps) => augmentingPaths(steps[0].state.graph).cancels).length;

		expect(runs.every((steps) => count(steps, "augment") >= 2)).toBe(true);
		expect(cancelling).toBeGreaterThan(10);
		expect(cancelling).toBeLessThan(55);
	});
});

describe("graph modules", () => {
	it.each([
		["topologicalSort", topologicalSortConfig],
		["breadthFirstSearch", breadthFirstSearchConfig],
		["depthFirstSearch", depthFirstSearchConfig],
		["dijkstra", dijkstraConfig],
		["bellmanFord", bellmanFordConfig],
		["prim", primConfig],
		["kruskal", kruskalConfig],
		["edmondsKarp", edmondsKarpConfig],
	] as const)("%s: every step key with a sound exists and gets its sound", (_name, config) => {
		const module = createGraphModule(config);
		const steps = Array.from({ length: 40 }, () => module.generateSteps()).flat();
		const lines = new Set(steps.map((step) => step.line));

		expect(Object.keys(config.actions).every((line) => lines.has(line))).toBe(true);
		for (const step of steps) expect(module.actionOf(step)).toBe(config.actions[step.line] ?? "other");
	});
});
