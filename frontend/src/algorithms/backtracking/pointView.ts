import { fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import { AXIS, axisHtml, CELL, center, isSquare } from "./boardView";
import type { PointState } from "./pointState";

type PointStatus = "placed" | "current" | "checked" | "blocker" | "removed" | "solved";

const POINT_COLORS: Record<PointStatus, { fill: string; bg: string }> = {
	placed: { fill: "fill-sky-500", bg: "bg-sky-500" },
	current: { fill: "fill-violet-400", bg: "bg-violet-400" },
	checked: { fill: "fill-amber-400", bg: "bg-amber-400" },
	blocker: { fill: "fill-rose-500", bg: "bg-rose-500" },
	removed: { fill: "fill-slate-400 opacity-40", bg: "bg-slate-400 opacity-40" },
	solved: { fill: "fill-emerald-500", bg: "bg-emerald-500" },
};
const LEGEND: LegendItem[] = [
	{ label: "Point", color: POINT_COLORS.placed.bg },
	{ label: "Just placed", color: POINT_COLORS.current.bg },
	{ label: "Blocked position", color: POINT_COLORS.checked.bg },
	{ label: "Points in line with it", color: POINT_COLORS.blocker.bg },
	{ label: "Taken back", color: POINT_COLORS.removed.bg },
	{ label: "Solution", color: POINT_COLORS.solved.bg },
];

function pointStatus(state: PointState, row: number, col: number): PointStatus | null {
	if (!state.points.some((point) => isSquare(point, row, col))) {
		if (isSquare(state.checking, row, col)) return "checked";
		return isSquare(state.removed, row, col) ? "removed" : null;
	}
	if (state.solved) return "solved";
	if (state.blockers?.some((point) => isSquare(point, row, col))) return "blocker";

	return isSquare(state.checking, row, col) ? "current" : "placed";
}

function gridHtml(size: number): string {
	const board = size * CELL;

	return Array.from({ length: size }, (_, index) => center(index))
		.map((at) => `<path d="M0 ${at}H${board}M${at} 0V${board}" stroke-width="0.3" class="stroke-slate-700" />`)
		.join("");
}

export class PointView implements Visualizer<PointState> {
	readonly element: HTMLElement;
	private readonly svg: SVGSVGElement;
	private size = 0;
	private points: SVGCircleElement[] = [];
	private line: SVGLineElement | undefined;

	constructor(private readonly compact = false) {
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg class="${compact ? "h-full w-full" : "h-56 w-full sm:h-72"}" aria-hidden="true"></svg>
				${compact ? "" : legendHtml(LEGEND)}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">(2, 0) is the position in row 2 and column 0. Rows and columns are numbered from 0.</p>`}
			</div>`);
		this.svg = this.element.querySelector("svg")!;
	}

	render(state: PointState): void {
		if (state.size !== this.size) this.draw(state.size);

		this.points.forEach((point, index) => {
			const status = pointStatus(state, Math.floor(index / state.size), index % state.size);
			point.setAttribute("class", status ? `transition-colors duration-200 ${POINT_COLORS[status].fill}` : "hidden");
		});

		this.renderLine(state);
	}

	// The checked position comes after both blockers in reading order, so the line from the first one passes the second one.
	private renderLine({ checking, blockers }: PointState): void {
		const line = this.line!;
		if (checking === null || blockers === null) {
			line.setAttribute("class", "hidden");
			return;
		}

		line.setAttribute("x1", String(center(blockers[0].col)));
		line.setAttribute("y1", String(center(blockers[0].row)));
		line.setAttribute("x2", String(center(checking.col)));
		line.setAttribute("y2", String(center(checking.row)));
		line.setAttribute("class", "stroke-rose-500");
	}

	private draw(size: number): void {
		const board = size * CELL;
		const circles = Array.from({ length: size * size }, (_, index) => `<circle cx="${center(index % size)}" cy="${center(Math.floor(index / size))}" r="2" />`);

		this.size = size;
		this.svg.setAttribute("viewBox", this.compact ? `0 0 ${board} ${board}` : `${-AXIS} ${-AXIS} ${board + 2 * AXIS} ${board + AXIS}`);
		this.svg.innerHTML = `
			${this.compact ? "" : axisHtml(size)}
			${gridHtml(size)}
			<line stroke-width="0.7" stroke-linecap="round" />
			${circles.join("")}`;
		this.points = [...this.svg.querySelectorAll("circle")];
		this.line = this.svg.querySelector("line")!;
	}
}
