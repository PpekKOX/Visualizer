import type { GraphAlgorithmConfig } from "../graph/graphModule";
import type { Graph, GraphStep } from "../graph/graphState";
import { GraphTracer, type GraphFocus } from "../graph/graphTracer";
import { randomDenseGraph } from "../graph/randomGraph";
import type { Variables } from "../types";
import { Coloring } from "./coloring";
import { compareWithFewest } from "./fewestColors";

export function greedyColoring(graph: Graph): GraphStep[] {
	const coloring = new Coloring(graph);
	const { colors } = coloring;
	const trace: GraphTracer = new GraphTracer(graph, () => ({
		waiting: trace.alphabetical().filter((node) => colors[node] === null),
		...coloring.snapshot(),
	}));
	const { label, labels } = trace;

	function record(line: string, message: string, variables: Variables, focus: GraphFocus = {}): void {
		trace.record(line, message, { ...variables, color: coloring.variable() }, focus);
	}

	record("init", "No node has a color yet. Go through the nodes once, here in alphabetical order, and give each one the smallest color that none of its neighbors has. Colors are just numbers: 0, 1, 2, …", {});

	for (const node of trace.alphabetical()) {
		const name = label(node);
		const neighbors = trace.neighbors(node);
		const used = new Set<number>();
		const variables = (extra: Variables = {}) => ({ node: name, ...extra, used: [...used] });
		const names = labels(neighbors.map((next) => next.node)).join(", ");
		record("takeNode", `Next is ${name}. Go through its neighbors (${names}) and collect their colors in used.`, variables(), { current: node });

		for (const { node: neighbor, edge } of neighbors) {
			const color = colors[neighbor];
			const focus = { current: node, edge };
			if (color === null) {
				record("neighborUncolored", `${label(neighbor)} has no color yet, so it does not limit ${name}.`, variables({ neighbor: label(neighbor) }), focus);
				continue;
			}
			const known = used.has(color) ? ", which is already in used" : "";
			used.add(color);
			record("neighborColored", `${label(neighbor)} has color ${color}${known}, so ${name} cannot get color ${color}.`, variables({ neighbor: label(neighbor) }), focus);
		}

		let c = 0;
		const tryColor = (line: string) => {
			const taken = neighbors.find((next) => colors[next.node] === c);
			const verdict = taken ? `is in used, ${label(taken.node)} has it` : "is not in used, so it is free";
			record(line, `Try color ${c}: it ${verdict}.`, variables({ c }), { current: node, edge: taken?.edge });
		};
		tryColor("firstTry");
		while (used.has(c)) {
			c++;
			tryColor("nextTry");
		}

		coloring.set(node, c);
		record("assign", `Color ${c} is the smallest free color, so ${name} gets color ${c}.`, variables({ c }), { current: node });
	}

	record("done", `Done. Every edge connects two different colors, and the coloring uses ${coloring.count} colors. ${compareWithFewest(graph, coloring.count)}`, {});

	return trace.steps;
}

export const greedyColoringConfig: GraphAlgorithmConfig = {
	run: greedyColoring,
	randomGraph: randomDenseGraph,
	actions: {
		takeNode: "select",
		neighborColored: "compare",
		neighborUncolored: "compare",
		firstTry: "compare",
		nextTry: "compare",
		assign: "write",
	},
	view: {
		uncolored: "No color yet",
		lists: [
			{ label: "Waiting", nodes: "waiting" },
			{ label: "Colored", nodes: "done" },
		],
	},
};
