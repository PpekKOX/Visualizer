import type { Step } from "../types";

export interface GraphNode {
	label: string;
	x: number;
	y: number;
}

export interface Graph {
	nodes: GraphNode[];
	edges: [number, number][];
	directed: boolean;
	weights?: number[];
}

export interface GraphState {
	graph: Graph;
	current: number | null;
	waiting: number[];
	done: number[];
	activeEdge: number | null;
	treeEdges: number[];
	removedEdges: number[];
	badges: string[];
	// A text on every edge instead of its weight, e.g. the flow and the capacity.
	edgeLabels?: string[];
	// Graph coloring: the color of every node, null as long as it has none.
	colors?: (number | null)[];
}

export type GraphStep = Step<GraphState>;
