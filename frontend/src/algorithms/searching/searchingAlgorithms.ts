import type { AlgorithmModule } from "../types";
import { binarySearchConfig } from "./binarySearch";
import { createSearchingModule } from "./searchingModule";

export const algorithms = new Map<string, AlgorithmModule>([
	["binarysearch", createSearchingModule(binarySearchConfig)],
]);
