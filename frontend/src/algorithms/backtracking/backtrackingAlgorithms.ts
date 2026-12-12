import type { AlgorithmModule } from "../types";
import { createBoardModule } from "./boardModule";
import { BoardView } from "./boardView";
import { nQueens, nQueensActions, randomBoardSize } from "./nQueens";
import { noThreeInLine, noThreeInLineActions, randomGridSize } from "./noThreeInLine";
import { PointView } from "./pointView";

export const algorithms = new Map<string, AlgorithmModule>([
	["nqueens", createBoardModule(() => nQueens(randomBoardSize()), nQueensActions, BoardView)],
	["nothreeinline", createBoardModule(() => noThreeInLine(randomGridSize()), noThreeInLineActions, PointView)],
]);
