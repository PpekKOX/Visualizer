import { fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import type { BinState } from "./binState";
import { CAPACITY, MAX_ITEM } from "./items";

export interface BinViewOptions {
	closed?: string;
}

type ItemStatus = "waiting" | "current" | "packed";
type BlockStatus = "packed" | "placed" | "finished" | "fits" | "noRoom";

const UNIT = 2.6;
const BIN_WIDTH = 12;
const SLOT = 16;
const CHIP = 8;
const CHIP_GAP = 2.5;
// Room above the bins for an item that does not fit.
const BIN_TOP = CHIP + 4 + MAX_ITEM * UNIT;

const CHIP_COLORS: Record<ItemStatus, { chip: string; text: string }> = {
	waiting: { chip: "fill-slate-700", text: "fill-slate-100" },
	current: { chip: "fill-violet-400", text: "fill-slate-950" },
	packed: { chip: "fill-slate-800", text: "fill-slate-600" },
};
const BLOCK_COLORS: Record<BlockStatus, { block: string; text: string }> = {
	packed: { block: "fill-sky-500", text: "fill-slate-950" },
	placed: { block: "fill-violet-400", text: "fill-slate-950" },
	finished: { block: "fill-emerald-500", text: "fill-slate-950" },
	fits: { block: "fill-amber-400/15 stroke-amber-400", text: "fill-amber-300" },
	noRoom: { block: "fill-rose-500/15 stroke-rose-500", text: "fill-rose-300" },
};

function legendItems({ closed }: BinViewOptions): LegendItem[] {
	const items: LegendItem[] = [
		{ label: "Item being packed", color: "bg-violet-400" },
		{ label: "Fits", color: "bg-amber-400" },
		{ label: "Does not fit", color: "bg-rose-500" },
		{ label: "Packed", color: "bg-sky-500" },
	];
	if (closed) items.push({ label: closed, color: "bg-sky-500/40" });
	items.push({ label: "Final packing", color: "bg-emerald-500" });

	return items;
}

const binBottom = (capacity: number): number => BIN_TOP + capacity * UNIT;
const isPacked = (state: BinState, item: number): boolean => state.bins.some((bin) => bin.includes(item));
const loadOf = (state: BinState, bin: number): number => state.bins[bin].reduce((sum, item) => sum + state.items[item], 0);

function chipsHtml(state: BinState): string {
	const width = state.items.length * (CHIP + CHIP_GAP) - CHIP_GAP;
	const left = (state.items.length * SLOT - width) / 2;

	return state.items
		.map((size, item) => {
			const status: ItemStatus = isPacked(state, item) ? "packed" : item === state.current ? "current" : "waiting";
			const { chip, text } = CHIP_COLORS[status];
			const x = left + item * (CHIP + CHIP_GAP);

			return `
				<rect x="${x}" y="0" width="${CHIP}" height="${CHIP}" rx="1.4" class="${chip}" />
				<text x="${x + CHIP / 2}" y="${CHIP / 2}" class="${text} text-[4.2px]">${size}</text>`;
		})
		.join("");
}

function blockHtml(x: number, from: number, size: number, capacity: number, status: BlockStatus, labeled: boolean): string {
	const { block, text } = BLOCK_COLORS[status];
	const dashed = status === "fits" || status === "noRoom";
	const y = binBottom(capacity) - (from + size) * UNIT + 0.3;
	const width = BIN_WIDTH - 1.8;
	const height = size * UNIT - 0.6;

	return `
		<rect x="${x + 0.9}" y="${y}" width="${width}" height="${height}" rx="0.8" ${dashed ? `stroke-width="0.5" stroke-dasharray="1.2 0.8"` : ""} class="${block}" />
		${labeled ? `<text x="${x + BIN_WIDTH / 2}" y="${y + height / 2}" class="${text}">${size}</text>` : ""}`;
}

function ghostStatus(state: BinState): BlockStatus | null {
	if (state.current === null || state.bin === null || isPacked(state, state.current)) return null;

	return loadOf(state, state.bin) + state.items[state.current] <= state.capacity ? "fits" : "noRoom";
}

function binHtml(state: BinState, bin: number, x: number, compact: boolean): string {
	const { capacity, items, finished } = state;
	const bottom = binBottom(capacity);
	const ghost = bin === state.bin ? ghostStatus(state) : null;
	const wall = ghost === "fits" ? "stroke-amber-400" : ghost === "noRoom" ? "stroke-rose-500" : "stroke-slate-500";
	const units = Array.from({ length: capacity - 1 }, (_, index) => `M${x} ${bottom - (index + 1) * UNIT}h${BIN_WIDTH}`).join("");

	let load = 0;
	const blocks = state.bins[bin].map((item) => {
		const status: BlockStatus = finished ? "finished" : item === state.current ? "placed" : "packed";
		const html = blockHtml(x, load, items[item], capacity, status, !compact);
		load += items[item];
		return html;
	});
	if (ghost) blocks.push(blockHtml(x, load, items[state.current!], capacity, ghost, !compact));

	return `
		<g class="${bin < state.closed && !finished ? "opacity-40" : ""}">
			<path d="${units}" stroke-width="0.2" class="stroke-slate-700/60" />
			${blocks.join("")}
			<path d="M${x} ${BIN_TOP}V${bottom}H${x + BIN_WIDTH}V${BIN_TOP}" fill="none" stroke-width="0.6" stroke-linejoin="round" class="${wall}" />
			${compact ? "" : `<text x="${x + BIN_WIDTH / 2}" y="${bottom + 3.5}" class="fill-slate-500 text-[3px]">${bin}</text>`}
		</g>`;
}

export class BinView implements Visualizer<BinState> {
	readonly element: HTMLElement;
	private readonly svg: SVGSVGElement;

	constructor(
		options: BinViewOptions,
		private readonly compact = false,
	) {
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg class="${compact ? "h-full w-full" : "max-h-72 w-full sm:max-h-96"}" aria-hidden="true"></svg>
				${compact ? "" : legendHtml(legendItems(options))}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">The numbers are the sizes of the items. Every bin holds ${CAPACITY}.</p>`}
			</div>`);
		this.svg = this.element.querySelector("svg")!;
	}

	// The full view keeps a place for every bin the run will open, the compact view only shows the open ones.
	render(state: BinState): void {
		const bottom = binBottom(state.capacity);
		const slots = this.compact ? Math.max(state.bins.length, 1) : state.items.length;
		const left = this.compact ? 0 : ((slots - state.total) * SLOT) / 2;
		const viewBox = this.compact ? `0 ${BIN_TOP - 0.5} ${slots * SLOT} ${bottom - BIN_TOP + 1}` : `0 0 ${slots * SLOT} ${bottom + 6}`;
		const binX = (bin: number) => left + bin * SLOT + (SLOT - BIN_WIDTH) / 2;

		this.svg.setAttribute("viewBox", viewBox);
		this.svg.innerHTML = `
			<g text-anchor="middle" dominant-baseline="central" class="font-mono text-[3.8px] font-semibold">
				${this.compact ? "" : chipsHtml(state)}
				${state.bins.map((_, bin) => binHtml(state, bin, binX(bin), this.compact)).join("")}
			</g>`;
	}
}
