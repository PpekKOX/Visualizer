import type { AlgorithmModule } from "../types";
import { createBinPackingModule } from "./binPackingModule";
import { firstFitConfig } from "./firstFit";
import { firstFitDecreasingConfig } from "./firstFitDecreasing";
import { nextFitConfig } from "./nextFit";

export const algorithms = new Map<string, AlgorithmModule>([
	["nextfit", createBinPackingModule(nextFitConfig)],
	["firstfit", createBinPackingModule(firstFitConfig)],
	["firstfitdecreasing", createBinPackingModule(firstFitDecreasingConfig)],
]);
