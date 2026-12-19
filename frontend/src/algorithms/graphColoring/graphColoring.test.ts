import { describe, expect, it } from "vitest";
import type { Graph } from "../graph/graphState";
import { compareWithFewest, fewestColors } from "./fewestColors";

function graphOf(labels: string, edges: string[]): Graph {
	return {
		nodes: [...labels].map((label, index) => ({ label, x: index * 10, y: 0 })),
		edges: edges.map(([from, to]) => [labels.indexOf(from), labels.indexOf(to)]),
		directed: false,
	};
}

// The path A – C – D – B.
const path = graphOf("ABCD", ["AC", "CD", "DB"]);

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
