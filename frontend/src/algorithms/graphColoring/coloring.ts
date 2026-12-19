import type { Graph, GraphState } from "../graph/graphState";

export class Coloring {
	readonly colors: (number | null)[];
	private readonly colored: number[] = [];

	constructor(private readonly graph: Graph) {
		this.colors = graph.nodes.map(() => null);
	}

	get count(): number {
		return new Set(this.colored.map((node) => this.colors[node])).size;
	}

	set(node: number, color: number): void {
		this.colors[node] = color;
		this.colored.push(node);
	}

	snapshot(): Pick<GraphState, "done" | "badges" | "colors"> {
		return { done: this.colored, badges: this.colors.map((color) => String(color ?? "–")), colors: this.colors };
	}

	variable(): Record<string, number> {
		return Object.fromEntries(this.colored.map((node) => [this.graph.nodes[node].label, this.colors[node]!]));
	}
}
