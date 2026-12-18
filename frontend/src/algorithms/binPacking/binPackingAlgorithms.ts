import type { AlgorithmModule } from "../types";
import { createBinPackingModule } from "./binPackingModule";
import { nextFitConfig } from "./nextFit";

export const algorithms = new Map<string, AlgorithmModule>([
	["nextfit", createBinPackingModule(nextFitConfig)],
]);
