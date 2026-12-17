import { fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import type { Square } from "./boardState";
import { CELL, center, isSquare } from "./boardView";
import type { KnightState } from "./knightState";

type SquareStatus = "visited" | "knight" | "taken" | "removed" | "solved";
type MoveStatus = "jump" | "taken" | "outside" | "removed";

// Room around the board for the squares outside it that a move tries.
const MARGIN = 2 * CELL;

const SQUARE_COLORS: Record<SquareStatus, { square: string; number: string; bg: string }> = {
	visited: { square: "fill-sky-900", number: "fill-sky-200", bg: "bg-sky-900" },
	knight: { square: "fill-violet-400", number: "fill-slate-950", bg: "bg-violet-400" },
	taken: { square: "fill-amber-400", number: "fill-slate-950", bg: "bg-amber-400" },
	removed: { square: "fill-slate-600", number: "fill-slate-400", bg: "bg-slate-600" },
	solved: { square: "fill-emerald-800", number: "fill-emerald-100", bg: "bg-emerald-800" },
};
const MOVE_COLORS: Record<MoveStatus, string> = {
	jump: "stroke-violet-400",
	taken: "stroke-amber-400",
	outside: "stroke-rose-500",
	removed: "stroke-slate-400",
};
const LEGEND: LegendItem[] = [
	{ label: "Visited", color: SQUARE_COLORS.visited.bg },
	{ label: "Knight", color: SQUARE_COLORS.knight.bg },
	{ label: "Visited already", color: SQUARE_COLORS.taken.bg },
	{ label: "Outside the board", color: "bg-rose-500" },
	{ label: "Taken back", color: SQUARE_COLORS.removed.bg },
	{ label: "Tour", color: SQUARE_COLORS.solved.bg },
];

function isOutside({ rows, cols }: KnightState, { row, col }: Square): boolean {
	return row < 0 || row >= rows || col < 0 || col >= cols;
}

function moveStatus(state: KnightState): MoveStatus | null {
	if (state.removed) return "removed";
	if (!state.move) return null;

	const to = state.move[1];
	if (isOutside(state, to)) return "outside";
	return isSquare(state.knight, to.row, to.col) ? "jump" : "taken";
}

function squareStatus(state: KnightState, { row, col }: Square): SquareStatus | null {
	if (isSquare(state.removed, row, col)) return "removed";
	if (state.board[row][col] === 0) return null;
	if (state.solved) return "solved";
	if (isSquare(state.knight, row, col)) return "knight";

	return state.move && isSquare(state.move[1], row, col) ? "taken" : "visited";
}

function axisHtml(count: number, horizontal: boolean): string {
	return Array.from({ length: count }, (_, index) => {
		const [x, y] = horizontal ? [center(index), -2.5] : [-2.5, center(index)];
		return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" class="fill-slate-500 font-mono text-[3px]">${index}</text>`;
	}).join("");
}

export class KnightView implements Visualizer<KnightState> {
	readonly element: HTMLElement;
	private readonly svg: SVGSVGElement;
	private size = "";
	private squares: SVGRectElement[] = [];
	private numbers: SVGTextElement[] = [];
	private line: SVGLineElement | undefined;
	private target: SVGRectElement | undefined;

	constructor(private readonly compact = false) {
		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg class="${compact ? "h-full w-full" : "max-h-72 w-full sm:max-h-96"}" aria-hidden="true"></svg>
				${compact ? "" : legendHtml(LEGEND)}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">The numbers show the order in which the knight visits the squares.</p>`}
			</div>`);
		this.svg = this.element.querySelector("svg")!;
	}

	render(state: KnightState): void {
		const { rows, cols, board } = state;
		if (`${rows}x${cols}` !== this.size) this.draw(rows, cols);

		this.squares.forEach((square, index) => {
			const position = { row: Math.floor(index / cols), col: index % cols };
			const status = squareStatus(state, position);
			const empty = (position.row + position.col) % 2 === 0 ? "fill-slate-700" : "fill-slate-800";
			const number = status === "removed" ? state.removed!.number : board[position.row][position.col];

			square.setAttribute("class", `transition-colors duration-200 ${status ? SQUARE_COLORS[status].square : empty}`);
			this.numbers[index].setAttribute("class", status ? SQUARE_COLORS[status].number : "");
			this.numbers[index].textContent = number ? String(number) : "";
		});

		this.renderMove(state);
	}

	private renderMove(state: KnightState): void {
		const status = moveStatus(state);
		const line = this.line!;
		const target = this.target!;
		if (!status) {
			line.setAttribute("class", "hidden");
			target.setAttribute("class", "hidden");
			return;
		}

		const [from, to] = status === "removed" ? [state.knight, state.removed!] : state.move!;
		line.setAttribute("x1", String(center(from.col)));
		line.setAttribute("y1", String(center(from.row)));
		line.setAttribute("x2", String(center(to.col)));
		line.setAttribute("y2", String(center(to.row)));
		line.setAttribute("stroke-dasharray", status === "jump" ? "none" : "1.4 1");
		line.setAttribute("class", MOVE_COLORS[status]);

		target.setAttribute("x", String(to.col * CELL + 0.5));
		target.setAttribute("y", String(to.row * CELL + 0.5));
		target.setAttribute("class", status === "outside" ? MOVE_COLORS.outside : "hidden");
	}

	private draw(rows: number, cols: number): void {
		const width = cols * CELL;
		const height = rows * CELL;
		const squares = Array.from({ length: rows * cols }, (_, index) => ({ row: Math.floor(index / cols), col: index % cols }));

		this.size = `${rows}x${cols}`;
		this.svg.setAttribute("viewBox", this.compact ? `0 0 ${width} ${height}` : `${-MARGIN} ${-MARGIN} ${width + 2 * MARGIN} ${height + 2 * MARGIN}`);
		this.svg.innerHTML = `
			${this.compact ? "" : axisHtml(cols, true) + axisHtml(rows, false)}
			${squares.map(({ row, col }) => `<rect x="${col * CELL}" y="${row * CELL}" width="${CELL}" height="${CELL}" />`).join("")}
			<rect data-target width="${CELL - 1}" height="${CELL - 1}" rx="1" fill="none" stroke-width="0.5" stroke-dasharray="1.4 1" />
			<line stroke-width="0.6" stroke-linecap="round" />
			<g text-anchor="middle" dominant-baseline="central" class="font-mono text-[3.6px] font-semibold">
				${squares.map(({ row, col }) => `<text x="${center(col)}" y="${center(row)}"></text>`).join("")}
			</g>`;
		this.squares = [...this.svg.querySelectorAll<SVGRectElement>("rect:not([data-target])")];
		this.numbers = [...this.svg.querySelectorAll<SVGTextElement>("g text")];
		this.line = this.svg.querySelector("line")!;
		this.target = this.svg.querySelector("[data-target]")!;
	}
}
