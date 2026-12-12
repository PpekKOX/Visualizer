import { fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import type { BoardState, Square } from "./boardState";

type QueenStatus = "placed" | "current" | "attacker" | "removed" | "solved";

export const CELL = 8;
export const AXIS = 5;
const CROWN = "M1.8 6.1 1.3 3 3 4.4 4 2.2 5 4.4 6.7 3 6.2 6.1Z";
const QUEEN_COLORS: Record<QueenStatus, { fill: string; bg: string }> = {
	placed: { fill: "fill-sky-500", bg: "bg-sky-500" },
	current: { fill: "fill-violet-400", bg: "bg-violet-400" },
	attacker: { fill: "fill-rose-500", bg: "bg-rose-500" },
	removed: { fill: "fill-slate-400 opacity-40", bg: "bg-slate-400 opacity-40" },
	solved: { fill: "fill-emerald-500", bg: "bg-emerald-500" },
};
const LEGEND: LegendItem[] = [
	{ label: "Queen", color: QUEEN_COLORS.placed.bg },
	{ label: "Just placed", color: QUEEN_COLORS.current.bg },
	{ label: "Checked square", color: "bg-amber-400" },
	{ label: "Attacking queen", color: QUEEN_COLORS.attacker.bg },
	{ label: "Taken back", color: QUEEN_COLORS.removed.bg },
	{ label: "Solution", color: QUEEN_COLORS.solved.bg },
];

export const center = (index: number) => index * CELL + CELL / 2;
export const isSquare = (square: Square | null, row: number, col: number) => square?.row === row && square.col === col;

function queenStatus(state: BoardState, row: number, col: number): QueenStatus | null {
	if (state.queens[row] !== col) return isSquare(state.removed, row, col) ? "removed" : null;
	if (state.solved) return "solved";
	if (row === state.attacker) return "attacker";

	return isSquare(state.checking, row, col) ? "current" : "placed";
}

export function axisHtml(size: number): string {
	const text = (x: number, y: number, value: number) =>
		`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" class="fill-slate-500 font-mono text-[3px]">${value}</text>`;
	const indices = Array.from({ length: size }, (_, index) => index);

	return indices.map((col) => text(center(col), -AXIS / 2, col)).join("") + indices.map((row) => text(-AXIS / 2, center(row), row)).join("");
}

function squareHtml(index: number, size: number): string {
	return `<rect data-cell x="${(index % size) * CELL}" y="${Math.floor(index / size) * CELL}" width="${CELL}" height="${CELL}" />`;
}

function queenHtml(index: number, size: number): string {
	const x = (index % size) * CELL;
	const y = Math.floor(index / size) * CELL;

	return `
		<g data-queen transform="translate(${x} ${y})">
			<path d="${CROWN}" />
			<rect x="1.8" y="6.4" width="4.4" height="0.8" rx="0.3" />
			<circle cx="1.3" cy="2.6" r="0.55" />
			<circle cx="4" cy="1.8" r="0.55" />
			<circle cx="6.7" cy="2.6" r="0.55" />
		</g>`;
}

export class BoardView implements Visualizer<BoardState> {
	readonly element: HTMLElement;
	private readonly svg: SVGSVGElement;
	private size = 0;
	private squares: SVGRectElement[] = [];
	private queens: SVGGElement[] = [];
	private attackLine: SVGLineElement | undefined;

	constructor(private readonly compact = false) {
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg class="${compact ? "h-full w-full" : "h-56 w-full sm:h-72"}" aria-hidden="true"></svg>
				${compact ? "" : legendHtml(LEGEND)}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">Rows and columns are numbered from 0, like the indices in the code.</p>`}
			</div>`);
		this.svg = this.element.querySelector("svg")!;
	}

	render(state: BoardState): void {
		if (state.size !== this.size) this.draw(state.size);

		this.squares.forEach((square, index) => {
			const row = Math.floor(index / state.size);
			const col = index % state.size;
			const checked = isSquare(state.checking, row, col) && state.queens[row] !== col;
			const color = checked ? "fill-amber-400" : (row + col) % 2 === 0 ? "fill-slate-700" : "fill-slate-800";
			square.setAttribute("class", `transition-colors duration-200 ${color}`);
		});

		this.queens.forEach((queen, index) => {
			const status = queenStatus(state, Math.floor(index / state.size), index % state.size);
			queen.setAttribute("class", status ? `transition-colors duration-200 ${QUEEN_COLORS[status].fill}` : "hidden");
		});

		this.renderAttack(state);
	}

	private renderAttack({ checking, attacker, queens }: BoardState): void {
		const line = this.attackLine!;
		if (checking === null || attacker === null) {
			line.setAttribute("class", "hidden");
			return;
		}

		line.setAttribute("x1", String(center(queens[attacker])));
		line.setAttribute("y1", String(center(attacker)));
		line.setAttribute("x2", String(center(checking.col)));
		line.setAttribute("y2", String(center(checking.row)));
		line.setAttribute("class", "stroke-rose-500");
	}

	private draw(size: number): void {
		const board = size * CELL;
		const indices = Array.from({ length: size * size }, (_, index) => index);

		this.size = size;
		this.svg.setAttribute("viewBox", this.compact ? `0 0 ${board} ${board}` : `${-AXIS} ${-AXIS} ${board + 2 * AXIS} ${board + AXIS}`);
		this.svg.innerHTML = `
			${this.compact ? "" : axisHtml(size)}
			${indices.map((index) => squareHtml(index, size)).join("")}
			<line stroke-width="0.7" stroke-linecap="round" stroke-dasharray="1.4 1" />
			${indices.map((index) => queenHtml(index, size)).join("")}`;
		this.squares = [...this.svg.querySelectorAll<SVGRectElement>("[data-cell]")];
		this.queens = [...this.svg.querySelectorAll<SVGGElement>("[data-queen]")];
		this.attackLine = this.svg.querySelector("line")!;
	}
}
