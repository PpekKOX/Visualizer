import { SortTracer, type SortStep } from "./sortTracer";

const positions = (gap: number) => `${gap} position${gap === 1 ? "" : "s"}`;

function gapMessage(n: number, gap: number, first: boolean): string {
	const start = first ? `Start with gap = ${n} / 2 = ${gap}, rounded down.` : `Halve the gap: gap = ${gap}.`;
	if (gap === 1) return `${start} With gap = 1 this is a plain Insertion Sort, but the earlier passes have already moved most elements close to their place.`;

	return `${start} Insertion-sort every group of elements that are ${gap} positions apart.`;
}

function compareMessage(arr: number[], j: number, gap: number, key: number): string {
	if (j < gap) return `j = ${j} < gap = ${gap}: there is no element ${positions(gap)} to the left, stop shifting.`;
	if (arr[j - gap] > key) return `arr[${j - gap}] = ${arr[j - gap]} > key = ${key}, so shift it ${positions(gap)} to the right.`;
	return `arr[${j - gap}] = ${arr[j - gap]} ≤ key = ${key}, stop shifting.`;
}

export function shellSort(input: number[]): SortStep[] {
	const arr = [...input];
	const trace = new SortTracer(arr);
	const n = arr.length;
	trace.record("init", `The array has ${n} elements. Shell Sort first sorts elements that are far apart, so that small elements move to the front in big jumps.`, { n });

	for (let gap = Math.floor(n / 2); gap > 0; gap = Math.floor(gap / 2)) {
		const first = gap === Math.floor(n / 2);
		trace.record(first ? "firstGap" : "nextGap", gapMessage(n, gap, first), { n, gap });

		for (let i = gap; i < n; i++) {
			const key = arr[i];
			let j = i;
			trace.record("outerLoop", `Take key = arr[${i}] = ${key} and insert it ${gap === 1 ? "into the sorted part" : `among the elements ${positions(gap)} apart`} on its left.`, { n, gap, i, key, j }, { marked: [i] });

			while (true) {
				trace.record("compare", compareMessage(arr, j, gap, key), { n, gap, i, key, j }, { comparing: j >= gap ? [j - gap] : [] });
				if (j < gap || arr[j - gap] <= key) break;

				arr[j] = arr[j - gap];
				j -= gap;
				trace.record("shift", `Copy ${arr[j + gap]} from index ${j} to index ${j + gap} and move j to ${j}.`, { n, gap, i, key, j }, { swapping: [j + gap] });
			}

			arr[j] = key;
			if (gap === 1) for (let k = 0; k <= i; k++) trace.markSorted(k);
			trace.record("insert", `Put key = ${key} into the gap at index ${j}.`, { n, gap, i, key, j }, { swapping: [j] });
		}
	}

	trace.markAllSorted();
	trace.record("done", "gap = 0, so the loop ends. The array is sorted.", { n });
	return trace.steps;
}
