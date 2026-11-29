import type { AlgorithmModule } from "../types";
import { createBoardModule } from "./boardModule";
import { nQueens, nQueensActions, randomBoardSize } from "./nQueens";

export const algorithms = new Map<string, AlgorithmModule>([
	["nqueens", createBoardModule(() => nQueens(randomBoardSize()), nQueensActions)],
]);
