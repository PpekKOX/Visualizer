import { escapeHtml, fromHtml } from "../../dom";
import { legendHtml, type LegendItem } from "../legend";
import type { Visualizer } from "../types";
import { distance, MAP_HEIGHT, MAP_WIDTH } from "./cities";
import type { City, Edge, TourState } from "./tourState";

export interface TourViewOptions {
	current?: string;
	path: string;
	checking: string;
	proposed?: string;
	best: string;
}

type CityStatus = "current" | "path" | "finished" | "idle";
type EdgeStyle = "best" | "path" | "proposed" | "checking" | "finished";

const CITY_RADIUS = 4.5;
const CITY_COLORS: Record<CityStatus, string> = {
	current: "fill-violet-400",
	path: "fill-sky-500",
	finished: "fill-emerald-500",
	idle: "fill-slate-500",
};
const EDGE_STYLES: Record<EdgeStyle, { stroke: string; width: number; dash?: string }> = {
	best: { stroke: "stroke-emerald-500", width: 0.7, dash: "2 1.4" },
	path: { stroke: "stroke-sky-500", width: 0.8 },
	proposed: { stroke: "stroke-amber-400", width: 0.8, dash: "1.6 1.2" },
	checking: { stroke: "stroke-rose-500", width: 1 },
	finished: { stroke: "stroke-emerald-500", width: 1 },
};

function legendItems({ current, path, checking, proposed, best }: TourViewOptions): LegendItem[] {
	const items: LegendItem[] = [
		{ label: path, color: "bg-sky-500", line: true },
		{ label: checking, color: "bg-rose-500", line: true },
	];
	if (current) items.unshift({ label: current, color: "bg-violet-400" });
	if (proposed) items.push({ label: proposed, color: "bg-amber-400", line: true });
	items.push({ label: best, color: "bg-emerald-500", line: true });

	return items;
}

function tourEdges(tour: number[], closed: boolean): Edge[] {
	const edges = tour.slice(1).map((city, index): Edge => [tour[index], city]);
	if (closed && tour.length > 2) edges.push([tour.at(-1)!, tour[0]]);

	return edges;
}

function lineHtml(cities: City[], [from, to]: Edge, style: EdgeStyle): string {
	const { stroke, width, dash } = EDGE_STYLES[style];
	const { x: x1, y: y1 } = cities[from];
	const { x: x2, y: y2 } = cities[to];

	return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${width}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ""} class="${stroke}" />`;
}

function distanceHtml(cities: City[], [from, to]: Edge): string {
	const a = cities[from];
	const b = cities[to];
	const text = String(distance(a, b));
	const width = text.length * 1.9 + 1.8;
	const x = (a.x + b.x) / 2;
	const y = (a.y + b.y) / 2;

	return `
		<rect x="${x - width / 2}" y="${y - 2}" width="${width}" height="4" rx="2" stroke-width="0.3" class="fill-slate-900 stroke-slate-600" />
		<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" class="fill-slate-100 font-mono text-[3px] font-semibold">${text}</text>`;
}

function cityHtml({ label, x, y }: City): string {
	return `
		<g data-city>
			<circle cx="${x}" cy="${y}" r="${CITY_RADIUS}" />
			<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" class="fill-slate-950 font-display text-[4px] font-bold">${escapeHtml(label)}</text>
		</g>`;
}

function cityStatus(state: TourState, city: number): CityStatus {
	if (state.finished) return "finished";
	if (city === state.current) return "current";
	if (state.path.includes(city)) return "path";

	return "idle";
}

interface Layer {
	style: EdgeStyle;
	edges: Edge[];
	labeled: boolean;
}

// A closed tour gets no distances while it runs, so that they do not hide the ones in focus.
function layers(state: TourState): Layer[] {
	if (state.finished) return [{ style: "finished", edges: tourEdges(state.best, true), labeled: true }];

	return [
		{ style: "best", edges: tourEdges(state.best, true), labeled: false },
		{ style: "path", edges: tourEdges(state.path, state.closed), labeled: !state.closed },
		{ style: "proposed", edges: state.proposed, labeled: true },
		{ style: "checking", edges: state.checking, labeled: true },
	];
}

export class TourView implements Visualizer<TourState> {
	readonly element: HTMLElement;
	private readonly edges: SVGGElement;
	private readonly citiesGroup: SVGGElement;
	private cities: City[] | undefined;
	private circles: SVGCircleElement[] = [];

	constructor(
		options: TourViewOptions,
		private readonly compact = false,
	) {
		const viewBox = compact ? `2 2 ${MAP_WIDTH - 4} ${MAP_HEIGHT - 4}` : `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`;

		this.element = fromHtml(`
			<div class="${compact ? "h-full" : ""}">
				<svg viewBox="${viewBox}" class="${compact ? "h-full w-full" : "h-56 w-full sm:h-72"}" aria-hidden="true">
					<g data-edges></g>
					<g data-cities></g>
				</svg>
				${compact ? "" : legendHtml(legendItems(options))}
				${compact ? "" : `<p class="mt-2 text-center text-xs text-slate-500">The numbers on the edges are the distances between the cities.</p>`}
			</div>`);
		this.edges = this.element.querySelector("[data-edges]")!;
		this.citiesGroup = this.element.querySelector("[data-cities]")!;
	}

	render(state: TourState): void {
		if (state.cities !== this.cities) this.draw(state.cities);

		const shown = layers(state);
		const labeled = new Map<string, Edge>();
		for (const { edges } of shown.filter((layer) => layer.labeled)) {
			for (const edge of edges) labeled.set([...edge].sort((a, b) => a - b).join("-"), edge);
		}

		this.edges.innerHTML =
			shown.flatMap(({ style, edges }) => edges.map((edge) => lineHtml(state.cities, edge, style))).join("") +
			(this.compact ? "" : [...labeled.values()].map((edge) => distanceHtml(state.cities, edge)).join(""));

		this.circles.forEach((circle, city) => {
			circle.setAttribute("class", `transition-colors duration-200 ${CITY_COLORS[cityStatus(state, city)]}`);
		});
	}

	private draw(cities: City[]): void {
		this.cities = cities;
		this.citiesGroup.innerHTML = cities.map(cityHtml).join("");
		this.circles = [...this.citiesGroup.querySelectorAll<SVGCircleElement>("circle")];
	}
}
