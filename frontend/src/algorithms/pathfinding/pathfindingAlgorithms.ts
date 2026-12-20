import type { AlgorithmModule } from "../types";
import { aStarConfig } from "./aStar";
import { greedyBestFirstSearchConfig } from "./greedyBestFirstSearch";
import { jumpPointSearchConfig } from "./jumpPointSearch";
import { createPathfindingModule } from "./pathfindingModule";
import { randomizedPrimConfig } from "./randomizedPrim";
import { recursiveBacktrackerConfig } from "./recursiveBacktracker";

export const algorithms = new Map<string, AlgorithmModule>([
	["greedybestfirstsearch", createPathfindingModule(greedyBestFirstSearchConfig)],
	["astar", createPathfindingModule(aStarConfig)],
	["jumppointsearch", createPathfindingModule(jumpPointSearchConfig)],
	["recursivebacktracker", createPathfindingModule(recursiveBacktrackerConfig)],
	["randomizedprim", createPathfindingModule(randomizedPrimConfig)],
]);
