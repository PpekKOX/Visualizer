import path from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { loadAlgorithmRepository } from "./algorithmRepository.js";
import { createApp } from "./app.js";

const repository = loadAlgorithmRepository(path.resolve(import.meta.dirname, "../data"));
const app = createApp(repository);

describe("API", () => {
	it("lists categories with their algorithms", async () => {
		const response = await request(app).get("/api/categories.json");

		expect(response.status).toBe(200);
		expect(response.body[0].slug).toBe("sortingAlgorithms");
		expect(response.body[0].algorithms.map((a: { slug: string }) => a.slug)).toEqual([
			"bubblesort",
			"selectionsort",
			"insertionsort",
			"shellsort",
			"mergesort",
			"quicksort",
			"heapsort",
			"countingsort",
		]);
		expect(response.body[0].algorithms[0].complexity.average).toBe("O(n²)");
		expect(response.body[1].slug).toBe("searchingAlgorithms");
		expect(response.body[1].algorithms.map((a: { slug: string }) => a.slug)).toEqual(["linearsearch", "binarysearch"]);
		expect(response.body[2].slug).toBe("graphAlgorithms");
		expect(response.body[2].algorithms.map((a: { slug: string }) => a.slug)).toEqual([
			"breadthfirstsearch",
			"depthfirstsearch",
			"topologicalsort",
			"dijkstra",
			"bellmanford",
			"prim",
			"kruskal",
			"edmondskarp",
		]);
		expect(response.body[3].slug).toBe("pathfindingAlgorithms");
		expect(response.body[3].algorithms.map((a: { slug: string }) => a.slug)).toEqual([
			"greedybestfirstsearch",
			"astar",
			"jumppointsearch",
			"recursivebacktracker",
			"randomizedprim",
		]);
		expect(response.body[4].slug).toBe("backtrackingAlgorithms");
		expect(response.body[4].algorithms.map((a: { slug: string }) => a.slug)).toEqual(["nqueens", "nothreeinline", "sudokusolver", "knightstour"]);
		expect(response.body[5].slug).toBe("travelingSalesmanProblem");
		expect(response.body[5].algorithms.map((a: { slug: string }) => a.slug)).toEqual(["bruteforce", "nearestneighbor", "twoopt"]);
		expect(response.body[6].slug).toBe("binPacking");
		expect(response.body[6].algorithms.map((a: { slug: string }) => a.slug)).toEqual(["nextfit", "firstfit", "firstfitdecreasing"]);
		expect(response.body[7].slug).toBe("graphColoring");
		expect(response.body[7].algorithms.map((a: { slug: string }) => a.slug)).toEqual(["greedycoloring", "welshpowell"]);
	});

	it("returns algorithm details", async () => {
		const response = await request(app).get("/api/algorithms/sortingAlgorithms/bubblesort.json");

		expect(response.status).toBe(200);
		expect(response.body.name).toBe("Bubble Sort");
		expect(response.body.category).toEqual({ slug: "sortingAlgorithms", name: "Sorting Algorithms" });
		expect(Object.keys(response.body.code)).toEqual(["javascript", "python", "java"]);
	});

	it("returns 404 for unknown algorithms and endpoints", async () => {
		expect((await request(app).get("/api/algorithms/sortingAlgorithms/unknown.json")).status).toBe(404);
		expect((await request(app).get("/api/unknown")).status).toBe(404);
	});
});

describe("algorithm data", () => {
	const algorithms = repository
		.getCategories()
		.flatMap((category) => category.algorithms.map((a) => repository.getAlgorithm(category.slug, a.slug)!));

	it.each(algorithms.map((a) => [a.name, a] as const))("%s has valid code snippets", (_name, algorithm) => {
		const snippets = Object.values(algorithm.code);
		const stepKeys = Object.keys(snippets[0]!.steps).sort();

		for (const snippet of snippets) {
			expect(Object.keys(snippet!.steps).sort()).toEqual(stepKeys);
			for (const [step, lines] of Object.entries(snippet!.steps)) {
				expect(lines.length).toBeGreaterThan(0);
				for (const line of lines) {
					expect(line).toBeGreaterThanOrEqual(1);
					expect(line).toBeLessThanOrEqual(snippet!.lines.length);
					expect(snippet!.lines[line - 1], `step "${step}" points to line ${line}, which has no code`).toMatch(/[^\s}]/);
				}
			}
		}
	});
});
