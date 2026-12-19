import { createGraphModule } from "../graph/graphModule";
import type { AlgorithmModule } from "../types";
import { greedyColoringConfig } from "./greedyColoring";

export const algorithms = new Map<string, AlgorithmModule>([
	["greedycoloring", createGraphModule(greedyColoringConfig)],
]);
