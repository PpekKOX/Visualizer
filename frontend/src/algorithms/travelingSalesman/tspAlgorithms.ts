import type { AlgorithmModule } from "../types";
import { bruteForceConfig } from "./bruteForce";
import { nearestNeighborConfig } from "./nearestNeighbor";
import { createTspModule } from "./tspModule";
import { twoOptConfig } from "./twoOpt";

export const algorithms = new Map<string, AlgorithmModule>([
	["bruteforce", createTspModule(bruteForceConfig)],
	["nearestneighbor", createTspModule(nearestNeighborConfig)],
	["twoopt", createTspModule(twoOptConfig)],
]);
