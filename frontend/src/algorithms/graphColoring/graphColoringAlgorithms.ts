import { createGraphModule } from "../graph/graphModule";
import type { AlgorithmModule } from "../types";
import { greedyColoringConfig } from "./greedyColoring";
import { welshPowellConfig } from "./welshPowell";

export const algorithms = new Map<string, AlgorithmModule>([
	["greedycoloring", createGraphModule(greedyColoringConfig)],
	["welshpowell", createGraphModule(welshPowellConfig)],
]);
