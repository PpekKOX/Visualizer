import type { Step } from "../types";

export interface City {
	label: string;
	x: number;
	y: number;
}

export type Edge = [number, number];

export interface TourState {
	cities: City[];
	path: number[];
	closed: boolean;
	best: number[];
	current: number | null;
	checking: Edge[];
	proposed: Edge[];
	finished: boolean;
}

export type TourStep = Step<TourState>;
