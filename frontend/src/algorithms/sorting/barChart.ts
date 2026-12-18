import { fromHtml, slot } from "../../dom";
import { legendHtml } from "../legend";
import type { Visualizer } from "../types";
import type { SortHighlight, SortState } from "./sortTracer";

export interface BarHighlight {
	key: SortHighlight;
	label: string;
	color: string;
}

const SORT_HIGHLIGHTS: BarHighlight[] = [
	{ key: "swapping", label: "Writing", color: "bg-rose-500" },
	{ key: "comparing", label: "Comparing", color: "bg-amber-400" },
	{ key: "marked", label: "Selected", color: "bg-violet-400" },
	{ key: "sorted", label: "Sorted", color: "bg-emerald-500" },
];
const IDLE_COLOR = "bg-sky-500";
const BAR_CLASS = "absolute inset-x-0 bottom-0 rounded-t-md transition-[height,background-color,opacity] duration-200";
const CELL_CLASS = "w-full rounded-md py-1 text-center text-sm font-semibold tabular-nums transition-colors duration-200";

function barColor(highlights: BarHighlight[], state: SortState, index: number): string {
	return highlights.find(({ key }) => state[key].includes(index))?.color ?? IDLE_COLOR;
}

function isOutsideRange(state: SortState, index: number): boolean {
	return state.range !== null && (index < state.range[0] || index > state.range[1]);
}

// The slot in focus takes the colour of what the step does to the array: writing, counting an element or a check.
function cellColor({ swapping, marked }: SortState, focused: boolean, count: number): string {
	if (!focused) return count > 0 ? "bg-slate-800 text-slate-100" : "bg-slate-800/50 text-slate-500";
	if (swapping.length > 0) return "bg-rose-500 text-slate-950";

	return marked.length > 0 ? "bg-violet-400 text-slate-950" : "bg-amber-400 text-slate-950";
}

export class BarChart implements Visualizer<SortState> {
	readonly element: HTMLElement;
	private readonly container: HTMLElement;
	private readonly countRow: HTMLElement;
	private bars: HTMLElement[] = [];
	private cells: HTMLElement[] = [];

	constructor(
		private readonly compact = false,
		private readonly highlights = SORT_HIGHLIGHTS,
	) {
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<div class="flex ${compact ? "h-full gap-1" : "h-56 gap-1 pt-6 sm:h-72 sm:gap-2"}" data-slot="bars"></div>
				<div class="mt-5" data-slot="countRow" hidden>
					<p class="mb-2 text-center text-xs text-slate-500">count</p>
					<div class="flex justify-center gap-1 sm:gap-2" data-slot="counts"></div>
				</div>
				${compact ? "" : legendHtml(highlights)}
			</div>`);
		this.container = slot(this.element, "bars");
		this.countRow = slot(this.element, "countRow");
	}

	render(state: SortState): void {
		if (this.bars.length !== state.array.length) this.createBars(state.array.length);

		// With a count list, the scale stays at the largest possible value while elements are overwritten.
		const max = Math.max(...state.array, (state.counts?.length ?? 0) - 1, 1);
		state.array.forEach((value, index) => {
			const bar = this.bars[index];
			bar.className = `${BAR_CLASS} ${barColor(this.highlights, state, index)} ${isOutsideRange(state, index) ? "opacity-25" : ""}`;
			bar.style.height = `${(value / max) * 100}%`;
			bar.firstElementChild!.textContent = String(value);
		});
		this.renderCounts(state);
	}

	private renderCounts(state: SortState): void {
		const { counts, bucket } = state;
		this.countRow.hidden = this.compact || !counts;
		if (!counts || this.compact) return;
		if (this.cells.length !== counts.length) this.createCells(counts.length);

		counts.forEach((count, value) => {
			this.cells[value].className = `${CELL_CLASS} ${cellColor(state, value === bucket, count)}`;
			this.cells[value].textContent = String(count);
		});
	}

	private createCells(count: number): void {
		const list = slot(this.element, "counts");
		list.innerHTML = Array.from(
			{ length: count },
			(_, value) => `
				<div class="flex max-w-12 flex-1 flex-col items-center gap-1">
					<div data-cell></div>
					<span class="text-[10px] tabular-nums text-slate-500">${value}</span>
				</div>`,
		).join("");
		this.cells = [...list.querySelectorAll<HTMLElement>("[data-cell]")];
	}

	private createBars(count: number): void {
		const labels = this.compact ? "hidden" : "";

		this.container.innerHTML = Array.from(
			{ length: count },
			(_, index) => `
				<div class="flex flex-1 flex-col items-center gap-1">
					<div class="relative w-full flex-1">
						<div data-bar><span class="absolute inset-x-0 -top-5 text-center text-xs font-medium tabular-nums text-slate-200 ${labels}"></span></div>
					</div>
					<span class="text-[10px] tabular-nums text-slate-500 ${labels}">${index}</span>
				</div>`,
		).join("");
		this.bars = [...this.container.querySelectorAll<HTMLElement>("[data-bar]")];
	}
}
