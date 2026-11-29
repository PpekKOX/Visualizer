import type { AlgorithmModule } from "../types";
import { binarySearchConfig } from "./binarySearch";
import { linearSearchConfig } from "./linearSearch";
import { createSearchingModule } from "./searchingModule";

export const algorithms = new Map<string, AlgorithmModule>([
	["linearsearch", createSearchingModule(linearSearchConfig)],
	["binarysearch", createSearchingModule(binarySearchConfig)],
]);
