import type { CallFrame, VariableValue, Variables } from "../types";
import { distance } from "./cities";
import type { City, TourState, TourStep } from "./tourState";

export type TourDrawing = Partial<Omit<TourState, "cities" | "current">> & { current?: number };

export class TourTracer {
	readonly steps: TourStep[] = [];
	private readonly frames: CallFrame[] = [];

	constructor(readonly cities: City[]) {}

	label = (city: number): string => this.cities[city].label;

	labels = (cities: number[]): string[] => cities.map(this.label);

	route = (cities: number[]): string => [...cities, cities[0]].map(this.label).join(" → ");

	distance = (a: number, b: number): number => distance(this.cities[a], this.cities[b]);

	call(name: string, args: VariableValue[]): void {
		this.frames.push({ name, args });
	}

	return(): void {
		this.frames.pop();
	}

	record(line: string, message: string, variables: Variables, drawing: TourDrawing = {}): void {
		this.steps.push({
			line,
			message,
			variables: structuredClone(variables),
			callStack: this.frames.map(({ name, args }) => ({ name, args: [...args] })),
			state: {
				cities: this.cities,
				path: [...(drawing.path ?? [])],
				closed: drawing.closed ?? false,
				best: [...(drawing.best ?? [])],
				current: drawing.current ?? null,
				checking: structuredClone(drawing.checking ?? []),
				proposed: structuredClone(drawing.proposed ?? []),
				finished: drawing.finished ?? false,
			},
		});
	}
}
