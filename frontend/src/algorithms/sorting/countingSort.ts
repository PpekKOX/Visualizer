import { ARRAY_SIZE, randomArray } from "./sortingModule";
import { SortTracer, type SortStep } from "./sortTracer";

export const MAX_VALUE = 9;

// Counting Sort needs a small range of values, so that count stays short.
export const randomSmallArray = () => randomArray(ARRAY_SIZE, 1, MAX_VALUE);

export function countingSort(input: number[]): SortStep[] {
	const arr = [...input];
	const maxValue = Math.max(0, ...arr);
	const count: number[] = new Array(maxValue + 1).fill(0);
	const trace = new SortTracer(arr, count);
	trace.record(
		"init",
		`The largest value is maxValue = ${maxValue}, so count gets ${maxValue + 1} slots, one for every value from 0 to ${maxValue}, all 0. Counting Sort never compares two elements, it only counts them.`,
		{ maxValue, count },
	);

	arr.forEach((value, index) => {
		count[value]++;
		trace.record("count", `arr[${index}] = ${value}, so count[${value}] goes up to ${count[value]}.`, { maxValue, count, value }, { marked: [index], bucket: value });
	});

	let i = 0;
	trace.record("startWrite", "Every element is counted. Now write the values back in order, starting at index i = 0.", { maxValue, count, i });

	for (let value = 0; value <= maxValue; value++) {
		const check = count[value] > 0 ? `count[${value}] = ${count[value]} > 0, so write ${value} at index i = ${i}.` : `count[${value}] = 0, there is no ${value} in the array.`;
		trace.record("nextValue", `value = ${value}: ${check}`, { maxValue, count, i, value }, { bucket: value });

		while (count[value] > 0) {
			arr[i] = value;
			trace.markSorted(i);
			i++;
			count[value]--;
			trace.record("write", `arr[${i - 1}] = ${value}. Then i = ${i} and count[${value}] = ${count[value]}.`, { maxValue, count, i, value }, { swapping: [i - 1], bucket: value });

			const again = count[value] > 0 ? `count[${value}] = ${count[value]} > 0, so write another ${value} at index i = ${i}.` : `count[${value}] = 0: every ${value} is written.`;
			trace.record("compare", again, { maxValue, count, i, value }, { bucket: value });
		}
	}

	trace.markAllSorted();
	trace.record("done", `value = ${maxValue + 1} > maxValue, so the loop ends. Every element was written exactly once and the array is sorted.`, { maxValue, count });
	return trace.steps;
}
