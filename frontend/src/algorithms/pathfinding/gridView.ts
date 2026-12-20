import { escapeHtml, fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import { colLabel, rowLabel } from "./grid";
import type { Grid, GridState } from "./gridState";

type CellStatus = "current" | "path" | "open" | "explored" | "scanned" | "wall" | "idle";
type Legend = Partial<Record<CellStatus | "neighbor", string>>;

export interface GridViewOptions {
	score?: string;
	legend?: Legend;
	note?: string;
}

const CELL = 8;
const GAP = 0.8;
const AXIS = 5;
const CELL_COLORS: Record<CellStatus, { fill: string; bg: string }> = {
	current: { fill: "fill-violet-400", bg: "bg-violet-400" },
	open: { fill: "fill-amber-400", bg: "bg-amber-400" },
	explored: { fill: "fill-sky-500", bg: "bg-sky-500" },
	scanned: { fill: "fill-cyan-900", bg: "bg-cyan-900" },
	path: { fill: "fill-emerald-500", bg: "bg-emerald-500" },
	wall: { fill: "fill-slate-500", bg: "bg-slate-500" },
	idle: { fill: "fill-slate-800", bg: "bg-slate-800" },
};
const SEARCH_LEGEND: Legend = {
	current: "Current cell",
	open: "Open list",
	explored: "Explored",
	path: "Path",
	wall: "Wall",
	neighbor: "Neighbor in focus",
};

function legendItems(legend: Legend): LegendItem[] {
	return (Object.keys(legend) as (keyof Legend)[]).map((key) => ({
		label: legend[key]!,
		color: key === "neighbor" ? "border-2 border-rose-500" : CELL_COLORS[key].bg,
	}));
}

function cellStatus(state: GridState, cell: number): CellStatus {
	if (cell === state.current) return "current";
	if (state.path.includes(cell)) return "path";
	if (state.open.includes(cell)) return "open";
	if (state.explored.includes(cell)) return "explored";
	if (state.scanned.includes(cell)) return "scanned";

	return state.grid.walls[cell] ? "wall" : "idle";
}

function axisHtml(grid: Grid): string {
	const text = (x: number, y: number, value: string) =>
		`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" class="fill-slate-500 font-mono text-[3px]">${value}</text>`;
	const columns = Array.from({ length: grid.cols }, (_, col) => text(col * CELL + CELL / 2, -AXIS / 2, colLabel(grid, col)));
	const rows = Array.from({ length: grid.rows }, (_, row) => text(-AXIS / 2, row * CELL + CELL / 2, rowLabel(grid, row)));

	return columns.join("") + rows.join("");
}

function cellHtml({ cols }: Grid, cell: number): string {
	const size = CELL - GAP;
	const x = (cell % cols) * CELL + GAP / 2;
	const y = Math.floor(cell / cols) * CELL + GAP / 2;

	return `
		<g data-cell>
			<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="1" stroke-width="0.7" />
			<text x="${x + size / 2}" y="${y + size / 2}" text-anchor="middle" dominant-baseline="central"></text>
		</g>`;
}

export class GridView implements Visualizer<GridState> {
	readonly element: HTMLElement;
	private readonly svg: SVGSVGElement;
	private grid: Grid | undefined;
	private cells: SVGGElement[] = [];

	constructor(
		{ score, legend = SEARCH_LEGEND, note = "S is the start and G the goal." }: GridViewOptions,
		private readonly compact = false,
	) {
		const scoreNote = score ? ` The number in a cell is its ${score}.` : "";
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg class="${compact ? "h-full w-full" : "h-56 w-full sm:h-72"}" aria-hidden="true"></svg>
				${compact ? "" : legendHtml(legendItems(legend))}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">${escapeHtml(note + scoreNote)}</p>`}
			</div>`);
		this.svg = this.element.querySelector("svg")!;
	}

	render(state: GridState): void {
		if (state.grid !== this.grid) this.draw(state.grid);
		const { start, goal } = state.grid;

		this.cells.forEach((cell, index) => {
			const [rect, text] = cell.children;
			const status = cellStatus(state, index);
			const marker = index === start ? "S" : index === goal ? "G" : null;
			const score = String((this.compact ? null : state.scores[index]) ?? "");
			const textColor = ["idle", "wall", "scanned"].includes(status) ? "fill-slate-200" : "fill-slate-950";
			const font = marker ? "font-display text-[4.5px] font-bold" : `font-mono font-semibold ${score.length > 3 ? "text-[2.6px]" : "text-[3px]"}`;

			rect.setAttribute("class", `transition-colors duration-200 ${CELL_COLORS[status].fill} ${index === state.neighbor ? "stroke-rose-500" : "stroke-transparent"}`);
			text.setAttribute("class", `${font} ${textColor}`);
			text.textContent = marker ?? score;
		});
	}

	private draw(grid: Grid): void {
		const width = grid.cols * CELL;
		const height = grid.rows * CELL;

		this.grid = grid;
		this.svg.setAttribute("viewBox", this.compact ? `0 0 ${width} ${height}` : `${-AXIS} ${-AXIS} ${width + 2 * AXIS} ${height + AXIS}`);
		this.svg.innerHTML = (this.compact ? "" : axisHtml(grid)) + grid.walls.map((_, cell) => cellHtml(grid, cell)).join("");
		this.cells = [...this.svg.querySelectorAll<SVGGElement>("[data-cell]")];
	}
}
