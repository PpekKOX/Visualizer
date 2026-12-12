import { fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import type { Square } from "./boardState";
import { AXIS, axisHtml, CELL, center, isSquare } from "./boardView";
import type { SudokuState } from "./sudokuState";

type CellStatus = "given" | "filled" | "current" | "checked" | "conflict" | "removed" | "solved" | "empty";

const BOARD = 9 * CELL;
const CELL_COLORS: Record<Exclude<CellStatus, "empty">, { cell?: string; digit: string; bg: string }> = {
	given: { digit: "fill-slate-300", bg: "bg-slate-300" },
	filled: { digit: "fill-sky-400", bg: "bg-sky-400" },
	current: { cell: "fill-violet-400", digit: "fill-slate-950", bg: "bg-violet-400" },
	checked: { cell: "fill-amber-400", digit: "fill-slate-950", bg: "bg-amber-400" },
	conflict: { cell: "fill-rose-500", digit: "fill-slate-950", bg: "bg-rose-500" },
	removed: { cell: "fill-slate-600", digit: "fill-slate-400", bg: "bg-slate-600" },
	solved: { digit: "fill-emerald-400", bg: "bg-emerald-400" },
};
const LEGEND: LegendItem[] = [
	{ label: "Given", color: CELL_COLORS.given.bg },
	{ label: "Filled in", color: CELL_COLORS.filled.bg },
	{ label: "Just written", color: CELL_COLORS.current.bg },
	{ label: "Digit that does not fit", color: CELL_COLORS.checked.bg },
	{ label: "Same digit", color: CELL_COLORS.conflict.bg },
	{ label: "Erased", color: CELL_COLORS.removed.bg },
	{ label: "Solution", color: CELL_COLORS.solved.bg },
];

function cellStatus(state: SudokuState, { row, col }: Square): CellStatus {
	if (isSquare(state.conflict, row, col)) return "conflict";
	if (isSquare(state.checking, row, col)) return state.conflict ? "checked" : "current";
	if (isSquare(state.removed, row, col)) return "removed";
	if (state.puzzle[row][col] !== 0) return "given";
	if (state.board[row][col] === 0) return "empty";

	return state.solved ? "solved" : "filled";
}

function seesCell(a: Square | null, b: Square): boolean {
	if (a === null) return false;
	const sameBox = Math.floor(a.row / 3) === Math.floor(b.row / 3) && Math.floor(a.col / 3) === Math.floor(b.col / 3);

	return a.row === b.row || a.col === b.col || sameBox;
}

function linesHtml(): string {
	return Array.from({ length: 10 }, (_, index) => index)
		.sort((a, b) => Number(a % 3 === 0) - Number(b % 3 === 0))
		.map((index) => {
			const at = index * CELL;
			const style = index % 3 === 0 ? `stroke-width="0.5" class="stroke-slate-500"` : `stroke-width="0.2" class="stroke-slate-700"`;
			return `<path d="M0 ${at}H${BOARD}M${at} 0V${BOARD}" stroke-linecap="square" ${style} />`;
		})
		.join("");
}

export class SudokuView implements Visualizer<SudokuState> {
	readonly element: HTMLElement;
	private readonly cells: SVGRectElement[];
	private readonly digits: SVGTextElement[];

	constructor(compact = false) {
		const viewBox = compact ? `-0.5 -0.5 ${BOARD + 1} ${BOARD + 1}` : `${-AXIS} ${-AXIS} ${BOARD + 2 * AXIS} ${BOARD + AXIS + 0.5}`;
		const squares = Array.from({ length: 81 }, (_, index) => ({ row: Math.floor(index / 9), col: index % 9 }));

		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg viewBox="${viewBox}" class="${compact ? "h-full w-full" : "h-72 w-full sm:h-80"}" aria-hidden="true">
					${compact ? "" : axisHtml(9)}
					${squares.map(({ row, col }) => `<rect x="${col * CELL}" y="${row * CELL}" width="${CELL}" height="${CELL}" />`).join("")}
					${linesHtml()}
					<g text-anchor="middle" dominant-baseline="central" class="font-mono text-[5px] font-semibold">
						${squares.map(({ row, col }) => `<text data-digit x="${center(col)}" y="${center(row)}"></text>`).join("")}
					</g>
				</svg>
				${compact ? "" : legendHtml(LEGEND)}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">Rows and columns are numbered from 0, like the indices in the code.</p>`}
			</div>`);
		this.cells = [...this.element.querySelectorAll("rect")];
		this.digits = [...this.element.querySelectorAll<SVGTextElement>("[data-digit]")];
	}

	render(state: SudokuState): void {
		const focus = state.checking ?? state.removed;

		this.cells.forEach((cell, index) => {
			const square = { row: Math.floor(index / 9), col: index % 9 };
			const status = cellStatus(state, square);
			const colors = status === "empty" ? undefined : CELL_COLORS[status];
			const background = colors?.cell ?? (seesCell(focus, square) ? "fill-slate-800" : "fill-slate-900");
			const digit = focus && isSquare(focus, square.row, square.col) ? focus.digit : state.board[square.row][square.col];

			cell.setAttribute("class", `transition-colors duration-200 ${background}`);
			this.digits[index].setAttribute("class", colors?.digit ?? "");
			this.digits[index].textContent = digit === 0 ? "" : String(digit);
		});
	}
}
