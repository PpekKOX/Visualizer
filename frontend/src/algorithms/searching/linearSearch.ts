import type { SortStep } from "../sorting/sortTracer";
import type { Variables } from "../types";
import type { SearchingConfig } from "./searchingModule";

export function linearSearch(arr: number[], target: number): SortStep[] {
	const steps: SortStep[] = [];

	function record(line: string, message: string, from: number, variables: Variables = {}, focus: { checking?: number; found?: number } = {}): void {
		steps.push({
			line,
			message,
			variables: { target, ...variables },
			state: {
				array: [...arr],
				comparing: focus.checking === undefined ? [] : [focus.checking],
				swapping: [],
				marked: [],
				sorted: focus.found === undefined ? [] : [focus.found],
				range: [from, arr.length - 1],
			},
		});
	}

	record("init", `Look for ${target}. The array is not sorted, so it could be anywhere: check the elements one after the other, starting at index 0.`, 0);

	for (let i = 0; i < arr.length; i++) {
		if (arr[i] === target) {
			record("found", `arr[${i}] = ${target} is the target. Found it at index ${i} after ${i + 1} check${i > 0 ? "s" : ""}.`, i, { i }, { found: i });
			return steps;
		}
		const next = i + 1 < arr.length ? `Move on to index ${i + 1}.` : "That was the last element.";
		record("compare", `arr[${i}] = ${arr[i]} is not ${target}. ${next}`, i, { i }, { checking: i });
	}

	record("notFound", `None of the ${arr.length} elements is ${target}, so it is not in the array: return -1. A missing value always costs a check of every element.`, arr.length);

	return steps;
}

export const linearSearchConfig: SearchingConfig = {
	run: linearSearch,
	actions: {
		compare: "compare",
		found: "compare",
	},
	sortedInput: false,
	checking: "Checking",
};
