import type { AlgorithmModule } from "../types";
import { createBoardModule } from "./boardModule";
import { BoardView } from "./boardView";
import { knightsTour, knightsTourActions, randomKnightBoard } from "./knightsTour";
import { KnightView } from "./knightView";
import { nQueens, nQueensActions, randomBoardSize } from "./nQueens";
import { noThreeInLine, noThreeInLineActions, randomGridSize } from "./noThreeInLine";
import { PointView } from "./pointView";
import { randomSudokuRun, sudokuActions } from "./sudoku";
import { SudokuView } from "./sudokuView";

export const algorithms = new Map<string, AlgorithmModule>([
	["nqueens", createBoardModule(() => nQueens(randomBoardSize()), nQueensActions, BoardView)],
	["nothreeinline", createBoardModule(() => noThreeInLine(randomGridSize()), noThreeInLineActions, PointView)],
	["sudokusolver", createBoardModule(randomSudokuRun, sudokuActions, SudokuView)],
	["knightstour", createBoardModule(() => knightsTour(randomKnightBoard()), knightsTourActions, KnightView)],
]);
