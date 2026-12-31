# Visualizer – developer docs

## Getting started

Requirements: Node.js 22.12 or newer.

```bash
npm install        # installs all workspaces
npm run dev        # backend on :3000 + frontend (Vite) on :5173, /api is proxied
npm test           # backend + frontend tests
npm run typecheck
npm run build      # builds backend/dist and frontend/dist, exports the API and prerenders the pages
npm start          # production: Express serves the API and the built frontend on :3000 (PORT to override)
```

## Project structure

```
shared/      TypeScript types for the API contract (types only, no runtime code)
backend/     Express API (TypeScript)
	data/    Algorithm content as JSON (descriptions, complexity, code per language)
	src/     Repository (loads JSON), routes, app, server, static API export
frontend/    Vanilla TypeScript + Vite + Tailwind CSS
	src/algorithms/ Step generators and visualizers, grouped by category
	src/components/ Code panel, variables panel, playback controls, algorithm header and info, live preview
	src/pages/      Home, algorithm and message (404 / error) pages
	prerender.ts    Writes the static pages, sitemap.xml and robots.txt after the build (src/staticPages.ts)
	src/router.ts   History API router (/:category/:algorithm)
	src/player.ts   Step playback (play, pause, step, seek, speed)
```

### API

| Method | Path                                    | Response             |
| ------ | --------------------------------------- | -------------------- |
| GET    | `/api/categories.json`                  | `CategorySummary[]`  |
| GET    | `/api/algorithms/:category/:slug.json`  | `AlgorithmDetails`   |

The paths end in `.json` so that the same URLs work without a server (see [Deployment](#deployment)).

## Deployment

The API only reads the JSON files in `backend/data`, so the whole app can run as a static site. `npm run build`
ends with `npm run export -w backend` (`backend/src/exportApi.ts`), which writes every API response to a file at
the same path, e.g. `frontend/dist/api/algorithms/sortingAlgorithms/quicksort.json`. `staticApi.test.ts` checks
that every exported file is identical to the live API response.

`frontend/dist` can therefore be deployed in two ways:

- **Static hosting** (e.g. Cloudflare Pages): build command `npm run build`, output directory `frontend/dist`.
	The host must serve `sortingAlgorithms/quicksort.html` for `/sortingAlgorithms/quicksort` and `404.html` with
	status 404 for unknown paths. Cloudflare Pages does both on its own.
- **Node server**: `npm run build` and `npm start`. Express serves the same API, the prerendered pages and the
	built frontend, and answers unknown paths with `index.html`.

The frontend fetches the same URLs in both cases, so switching between them needs no code changes.

### Search engines

Many crawlers do not run JavaScript, so the build ends with `npm run prerender -w frontend` (`frontend/prerender.ts`).
It reads the exported API and writes:

- `<category>/<slug>.html` for every algorithm: the built `index.html` with the algorithm's own title, description,
	canonical URL and Open Graph tags, and the page header and explanation in `#outlet`. It uses the same functions as
	the app (`algorithmHeaderHtml`, `algorithmInfoHtml`), and the router replaces this content when the app starts.
- `404.html`, so unknown paths get a real 404 status, while the app still shows its "Page not found" page.
- `sitemap.xml` with every page and `robots.txt`, which points to it.

The site URL is `SITE_URL` in `frontend/prerender.ts`. The home page's title, description and canonical URL are in
`frontend/index.html`, and `algorithmTitle` (`components/algorithmHeader.ts`) builds the title of every algorithm
page. `staticPages.test.ts` checks the pages against the real `index.html`.

Link previews (Discord, X, …) come from the Open Graph tags. Every page has its own title and description, and all
of them show `https://openvisualizer.com/social-preview.png` (`frontend/public/social-preview.png`), a 2560 × 1280
screenshot of the home page taken in a 1600 × 800 window. The same image is the repository's social preview on GitHub.

### Code splitting

The build splits the JavaScript into small minified chunks, and no source maps are published:

- `vendor` – everything from `node_modules` (highlight.js), set up in `frontend/vite.config.ts`. It rarely
	changes, so browsers keep it cached between releases.
- `algorithmPage` – loaded with `import()` in `main.ts` when an algorithm route is opened.
- one chunk per category (`sortingAlgorithms`, `graphAlgorithms`, …) – `registry.ts` loads a category only
	when one of its algorithms is needed. An algorithm page only loads its own category, while the home page
	loads all of them for the card snapshots.

## How a visualization works

The frontend runs the algorithm once and records every step up front. A step is:

```ts
{ line: "compare", message: "Compare arr[1] and arr[2]: …", variables: { i: 0, j: 1 }, state: { array, comparing, … } }
```

- `state` is drawn by the category's visualizer (e.g. the bar chart for sorting).
- `variables` fill the variables panel. Values that differ from the previous step are highlighted. A value can
	be a number, a string, a boolean, a list or a map of numbers or strings (like `inDegree` in Topological Sort
	or `parent` in Kruskal's algorithm).
	`Infinity` is shown as `∞` in every language, and `null` (S has no parent in Edmonds–Karp) as `None` in Python
	and `null` in the others.
- `line` is a language-independent **step key**. Each language's code in the JSON maps step keys to the
	1-based line numbers that run during that step:

```json
"python": {
	"lines": ["def bubble_sort(arr):", "    n = len(arr)", "..."],
	"steps": { "init": [2], "compare": [6], "swap": [7, 8] },
	"identifiers": { "minIndex": "min_index" }
}
```

This lets one generator drive the highlighting in every language, even when a language needs more lines
for the same step (a Java swap takes four lines, a Python swap one). `identifiers` is optional and maps a
variable or function name used by the generator to the name used in that language's code.

The `Player` only moves an index through the recorded steps, so stepping backwards is free.

### Recursive algorithms

Recursive algorithms (Merge Sort, Quick Sort) wrap every function call in `trace.call(name, args, range)`
and `trace.return()`. Each recorded step then also carries:

- `callStack` – shown above the variables, so it is clear which call is running (`mergeSort(arr, 0, 4)`),
- `state.range` – the part of the array the current call works on; the bar chart dims everything else.

The `variables` of a step always belong to the innermost call.

### Counting Sort

Counting Sort does not compare elements, so the bar chart also shows its `count` list: `new SortTracer(arr, count)`
copies `count` into `state.counts` at every step, and the `bucket` highlight (`state.bucket`) marks the slot the step
works on. The bar chart draws a row of cells under the bars for it (full view only). The slot takes the colour of the
step: violet while an element is counted, rose while a value is written back, amber for a check. The bars are scaled
to the largest possible value (`counts.length - 1`), so they do not change size while the array is overwritten.

Counting Sort needs a small range of values, so it passes its own random input to the module:
`createSortingModule(countingSort, randomSmallArray)` creates 10 values from 1 to 9 instead of 5 to 99.

### Searching algorithms

The searching algorithms reuse the bar chart of the sorting algorithms with their own legend
(`new BarChart(compact, highlights)`): the checked element is amber, the found element is green and `state.range`
dims the elements that can no longer contain the target. For Binary Search that is everything outside `low..high`,
for Linear Search every element it has already checked.

Every searching algorithm exports a `SearchingConfig` (e.g. `binarySearchConfig`) with its step generator, the sound
of each step key, whether it needs a sorted array (`sortedInput`) and the legend label of the checked element
(`checking`). `createSearchingModule` (`searching/searchingModule.ts`) creates an array of 15 distinct values, sorted
for Binary Search and in random order for Linear Search, and a target that is missing in about a quarter of the runs.

### Graph algorithms

A `Graph` (`graph/graphState.ts`) has nodes with a label and a position, edges as pairs of node indices, a
`directed` flag and optional edge `weights`. `graph/randomGraph.ts` puts the labels A–G in a random order on a
fixed layout of four columns:

- `randomDag()` only adds edges from one column to the next, so the graph never has a cycle (Topological Sort).
- `randomUndirectedGraph()` picks a random spanning tree, so the graph is connected, and adds a few extra edges,
	so it has cycles (BFS, DFS). Every square of four nodes gets only one of its diagonals, so no edges cross.
- `randomWeightedGraph()` also gives every edge a weight from 1 to 9 (Dijkstra).
- `randomDenseGraph()` adds more extra edges and no weights (graph coloring).
- `randomDenseWeightedGraph()` is the same graph with weights, so a minimum spanning tree has more edges to
	choose from (Prim, Kruskal). Kruskal's config tries again until one of the edges it checks would close a cycle,
	so every run shows a skipped edge.
- `randomDirectedGraph()` gives every edge of the dense graph a direction. The edges a breadth-first search from A
	uses point away from A, so A reaches every node, and the others get a random direction, so cycles are possible.
- `randomNegativeWeightedGraph()` is that graph with weights, three of them from −6 to −1 (Bellman–Ford).
- `randomFlowNetwork()` names a node of the first column S and the node of the last column T. Edges point to the
	right, edges within a column either way, and none into S. The weights are the capacities (Edmonds–Karp).

The step generators use `GraphTracer` (`graph/graphTracer.ts`), the graph version of `SortTracer`. It gets a
function that returns the algorithm's own lists (`waiting`, `done` and optional `badges` and `edgeLabels`), and
`trace.record(stepKey, message, variables, { current, edge })` takes a snapshot of them. `trace.neighbors(node)`
returns the neighbors in alphabetical order, the same order the code examples use, and `call` / `return` keep the
call stack of recursive algorithms (DFS).

`GraphView` draws the state as SVG without knowing which algorithm runs:

| State          | Shown as                                  | For example                                     |
| -------------- | ----------------------------------------- | ----------------------------------------------- |
| `current`      | violet node                               | the node that is being processed                |
| `waiting`      | amber nodes                               | the queue, the call stack, a tentative distance |
| `done`         | green nodes                               | the order, the visited nodes, a final distance  |
| `activeEdge`   | red edge and a red badge on its other end | the edge that is being checked                  |
| `treeEdges`    | green edges                               | edges that reached a node, spanning trees       |
| `removedEdges` | faded edges                               | edges Kahn's algorithm removed, Kruskal skipped |
| `badges`       | small label next to every node            | the in-degree, the distance, the root (Kruskal) |
| `edgeLabels`   | text on the edges instead of the weights  | flow / capacity (Edmonds–Karp)                  |
| `colors`       | the fill of every node (see below)        | graph coloring only                             |

Badges and edge labels are pills that grow with their text, so one or two characters still get a circle and a
distance like `-45` or a label like `3/7` fits as well.

Without a current node, as in Kruskal's algorithm, both ends of the edge in focus get a red badge.

Every graph algorithm exports a `GraphAlgorithmConfig` (e.g. `dijkstraConfig`) with its step generator, its random
graph, the sound of each step key and the labels for the legend and for the lists below the graph. The chips in
those lists have the same colour as their node. `view.hideCurrent` leaves the current node out of the legend for
algorithms that never have one, and an empty `lists` hides the lists. `view.note` adds a line under the legend that
says what the numbers mean.

### Bellman–Ford

Bellman–Ford goes through the edges in the alphabetical order of their names ("A → B" before "A → C"), the same order
as the code examples, for V − 1 rounds and stops after a round that changed nothing. `waiting` holds the nodes the
current round changed, `treeEdges` the edge every node got its distance through, and `done` the reached nodes once
the distances are final.

Only about 3 % of the random graphs have a negative cycle, so `randomBellmanFordGraph()` first decides whether the run
ends with one (about every fourth run) and tries new graphs until it does. A run without one needs at least two
rounds and a negative edge on a shortest path, so the negative weights always matter. When the check after the
last round finds an edge that still makes a distance shorter, the generator follows the parents back V times from
there, which always ends on the cycle, and names the cycle and its total weight in the message.

### Edmonds–Karp

Edmonds–Karp only draws the edges of the network, and `edgeLabels` shows `flow/capacity` on each of them. The
breadth-first search also goes against an edge that carries flow (an edge of the residual graph). That step
focuses the original edge and its message says that sending flow this way cancels some of it. `waiting` is the
queue, `done` the nodes taken from it and `treeEdges` the path to T. The last step names the minimum cut: the edges
from the reached nodes to the others, whose capacities add up to the maximum flow.

Only about one random network in a hundred needs to cancel flow, so `randomEdmondsKarpNetwork()` first decides whether
the run should (about every third run), and every network needs at least two paths. It tries new networks with
`augmentingPaths(graph)`, the same algorithm without steps, which keeps these tries at about a millisecond.

### Graph Coloring

The graph coloring algorithms reuse `GraphTracer`, `GraphView` and `createGraphModule` from the graph algorithms. When
the snapshot of a step contains `colors`, the view fills every node with the color it got instead of its
status. The current node gets a white ring, nodes without a color are grey (`view.uncolored` is their legend label), and
the badge of a node shows the number of its color. The view has five colors. That is enough for every graph
`randomDenseGraph()` can create, in every order of the nodes; a bigger layout may need more.

`Coloring` (`graphColoring/coloring.ts`) holds the colors and returns them in the form the snapshot and the variables
panel need. `fewestColors` tries every coloring. The tests use it as the real minimum, and so does the last message of
every algorithm (`compareWithFewest`).

- Greedy Coloring (`greedyColoring.ts`) colors one node after the other in alphabetical order. Every node is a
	`takeNode` step, a `neighborColored` or `neighborUncolored` step for each neighbor, a `firstTry` step and a `nextTry`
	step for every further color, and an `assign` step.
- Welsh–Powell (`welshPowell.ts`) sorts the nodes by degree and gives out one color after the other. Every color starts
	with a `firstColor` or `nextColor` step, followed by a `conflict` or an `assign` step for every node left in the list.
	A node that gets a color stays in the list until the end of the pass, like in the code.

### Pathfinding algorithms

A `Grid` (`pathfinding/gridState.ts`) has `rows × cols` cells numbered row by row, the walls, a start and a goal.
Cells are named like on a chess board, with a column letter and a row number (`C4`), and the view labels its axes the
same way. With `coordinates` set, cells and axes use the row and column instead, e.g. `(3, 2)`, for algorithms whose
code calculates with them. `randomGrid()` (`pathfinding/randomGrid.ts`) draws a few random wall segments on a 12 × 6
grid, with the start in the first column and the goal in the last one. It tries again until a path exists that is
longer than the Manhattan distance, so a wall is always in the way.

The code examples of A* and Greedy get the grid as a graph (`graph[cell]` lists the free neighbors up, right, down and
left) and a map `h` with the Manhattan distance from every cell to the goal. `pathfinding/grid.ts` has the same
helpers for the step generators (`freeNeighbors`, `manhattan`) and `stepsFromStart`, a breadth-first search that the
tests and the last message of Greedy best-first search use as the real shortest distance.

A* and Greedy pick the open cell with the lowest priority (f = g + h for A*, h for Greedy). On a tie the cell added
last wins (`lowest` in `pathfinding/gridTracer.ts`, the `<=` in the code), so the search keeps following its newest
path instead of spreading out. Picking a cell and taking it out of the open list is a single step (`pickCell`),
which keeps A* at about 135 steps on average. `GridTracer` records the steps like `GraphTracer`: a function returns
the open list, the explored cells and the number shown in every cell (`scores`), and `trace.tracePath(parent, record)`
follows the parents back from the goal. Once the path has a cell, every step also gets the `path` variable. Recursive
algorithms push and pop their frames on `trace.callStack`.

`GridView` draws the state as SVG, walls in grey and the start and the goal as S and G:

| State      | Shown as                                                                   |
| ---------- | -------------------------------------------------------------------------- |
| `current`  | violet cell                                                                |
| `open`     | amber cells (the open list)                                                |
| `explored` | blue cells, already taken out of the open list                             |
| `path`     | green cells                                                                |
| `scanned`  | dark cyan cells, looked at by the current jump (Jump Point Search)         |
| `neighbor` | red outline around the neighbor that is being checked                      |
| `scores`   | number in a cell, f for A* and JPS, h for Greedy (not in the compact view) |

Every pathfinding algorithm exports a `PathfindingConfig` (e.g. `aStarConfig`) with its step generator, the sound of
each step key and the name of the number in the cells (`view.score`). `createGrid` replaces `randomGrid`, and
`view.legend` and `view.note` replace the texts below the grid if the colors mean something else.

**Jump Point Search** (JPS) is the original algorithm from 2011: it moves in eight directions, a diagonal step costs
√2, and it may pass the corner of a wall diagonally. Its code gets the grid itself (`grid[row][col]`, a space is a
free cell) instead of a graph. The step generator reports a whole jump as one step, whose key says why the jump
stopped (`jumpToGoal`, `jumpToForced`, `jumpToTurn` or `deadEnd`), and `scanned` shows every cell it looked at. Open
and explored cells are only jump points, and `fillPath` adds the cells in between to the green path. The distances are
sums of √2, so two equally long ways can differ by a rounding error. The generator compares them exactly like the code
examples do, and the message of `savePoint` says so when only a rounding error made a way shorter.

**Recursive Backtracker** and **Randomized Prim** build a maze instead of searching one. `solidGrid()`
(`pathfinding/maze.ts`) is a 9 × 17 grid that is all walls. The cells with an odd row and column are the rooms, and
`passages(grid, room)` lists the rooms around a room with the wall in between. The grid never changes: carved cells
are the `explored` ones, and `open` holds the way back to S for the backtracker and the wall list for Prim. The last
step uses `solveMaze` to show the only way from S to G. Both generators take an optional `pick` function instead of
the random choice, so that a run can be repeated.

### Backtracking algorithms

N-Queens (`backtracking/nQueens.ts`) runs on a board of a random size from 4 × 4 to 6 × 6 (`randomBoardSize`): 6 × 6
needs a lot of backtracking, 5 × 5 none at all. `queens[row]` is the column of the queen in that row, and rows and
columns are numbered from 0 like in the code. Every square that `placeQueen` tries is one step, either `place` or
`conflict`, and taking a queen back is a `backtrack` step in the call that placed it. The recursion is traced like in
DFS: the call stack starts with `solveNQueens(n)` and has one `placeQueen(queens, row, n)` per row.

`BoardView` (`backtracking/boardView.ts`) draws the state as a chess board:

| State      | Shown as                                                    |
| ---------- | ----------------------------------------------------------- |
| `queens`   | blue queens, all green once `solved` is set                 |
| `checking` | the square being tried: amber, violet once a queen is on it |
| `attacker` | red queen and a red dashed line to the square it attacks    |
| `removed`  | faded queen that was just taken back                        |

No-Three-in-Line (`backtracking/noThreeInLine.ts`) runs on a grid of a random size from 3 × 3 to 5 × 5
(`randomGridSize`), which takes 14 to 110 steps. 6 × 6 would already take almost 3,000. Every row needs exactly two
points, so the row follows from the number of points, and `placePoint(points, firstCol, n)` places the next one. It
has the same step keys as N-Queens, with one `placePoint` call per point on the call stack. Two points are needed to
block a position, so a `conflict` step names the first pair that `isFree` finds.

`PointView` (`backtracking/pointView.ts`) draws the state as a grid, with the points where its lines cross. It shares
the cell size and the row and column numbers with `BoardView`:

| State      | Shown as                                                                       |
| ---------- | ------------------------------------------------------------------------------ |
| `points`   | blue points, all green once `solved` is set                                    |
| `checking` | the position being tried: amber if it is blocked, violet once a point is on it |
| `blockers` | two red points and a red line through them to the blocked position             |
| `removed`  | faded point that was just taken back                                           |

Sudoku Solver (`backtracking/sudoku.ts`) solves a random puzzle with 24 empty cells. `randomPuzzle`
(`backtracking/sudokuPuzzle.ts`) shuffles the digits, rows and columns of a solved board, empties random cells and
draws again until `countSolutions` finds exactly one solution. `randomSudokuRun` only keeps a run that erases at least
3 digits and has at most 180 steps: a third of the puzzles need no backtracking at all, others several hundred steps.
Every digit that `fillCell` tries is one step. A digit that does not fit has its own step key for each rule
(`rowConflict`, `columnConflict`, `boxConflict`), so that the code panel highlights the check that failed.

`SudokuView` (`backtracking/sudokuView.ts`) also uses the cell size and the numbers of `BoardView`. It shades the row,
the column and the box of the cell in focus:

| State      | Shown as                                                                        |
| ---------- | ------------------------------------------------------------------------------- |
| `puzzle`   | light digits that were given                                                    |
| `board`    | blue digits for the cells filled in so far, green once `solved` is set          |
| `checking` | the digit being tried: amber cell if it does not fit, violet once it is written |
| `conflict` | red cell that already has the same digit                                        |
| `removed`  | gray cell with the digit that was just erased                                   |

Knight's Tour (`backtracking/knightsTour.ts`) runs on one of four boards (`randomKnightBoard`): 3 × 4, 3 × 7, 4 × 5
or 5 × 5, each with its own start square. On every other board and start square up to 6 × 12, plain backtracking
either finds no tour within 260 steps or finds one without taking back a single jump. Every move that `jump` tries is
one step: `outside`, `visited` or `jump`. The call stack has one `jump(board, row, col, move)` per numbered square.

`KnightView` (`backtracking/knightView.ts`) leaves two squares of room around the board, so that a move outside the
board can be drawn where it would land:

| State      | Shown as                                                                                |
| ---------- | --------------------------------------------------------------------------------------- |
| `board`    | the number of the move on every visited square, all green once `solved` is set          |
| `knight`   | violet square the knight stands on                                                      |
| `move`     | the move being tried: amber square visited already, red dashed square outside the board |
| `removed`  | gray square with the number that was just taken back                                    |

`createBoardModule(run, actions, View)` (`backtracking/boardModule.ts`) wraps a step generator, its sounds and its
view in an `AlgorithmModule`.

### Traveling Salesman Problem

The three TSP algorithms share a map of random cities (`travelingSalesman/cities.ts`). `randomCities(count)` places
the labels A–H on a 130 × 60 map, at least 20 apart, so that no circles or distances overlap. `distance` is the
straight-line distance, rounded, and the code examples get all distances as a nested map `dist[a][b]`. Brute force
uses 5 cities (about 130 steps), Nearest Neighbor and 2-opt use 8 (`cityCount`). `shortestTourLength` tries every
order. The tests use it as the real shortest length, and so does the last message of Nearest Neighbor and 2-opt
(`compareWithShortest`).

- Brute force (`bruteForce.ts`) is traced like N-Queens: the call stack starts with `shortestTour(dist, A)` and has one
	`visit(city, cost)` per city on the path. Every city it tries is an `extend` or a `prune` step, a complete path is
	`newBest` or `worseTour`, and taking a city off the path again is a `backtrack` step in the call that added it.
- Nearest Neighbor (`nearestNeighbor.ts`) records the start of every round, every city it compares (`closer` or
	`notCloser`) and the move to the nearest one.
- 2-opt (`twoOpt.ts`) starts with the cities in alphabetical order. Every pair of edges is a `check` step, followed by
	a `reverse` step if `delta` is negative.

`TourTracer` (`travelingSalesman/tourTracer.ts`) records the steps and the call stack. Unlike the other tracers it
does not read the algorithm's lists: every `record` call gets what to draw, and `TourView` draws it as SVG:

| State      | Shown as                                                                        |
| ---------- | ------------------------------------------------------------------------------- |
| `path`     | blue edges and cities, closed into a tour if `closed` is set (2-opt)            |
| `current`  | violet city                                                                     |
| `checking` | red edges: the edge to a city being tried, the two edges 2-opt wants to replace |
| `proposed` | amber dashed edges: the nearest city so far, the two new edges of 2-opt         |
| `best`     | green dashed tour: the best tour so far (brute force)                           |
| `finished` | `best` as a solid green tour with green cities: the result                      |

The full view shows the distances on the edges in focus, on a path that is not closed yet and on the final tour.
It leaves them out on the dashed best tour and on the running tour of 2-opt, where they would cover the ones in
focus. The compact view shows none.

Every TSP algorithm exports a `TspConfig` (e.g. `twoOptConfig`) with its step generator, the number of cities, the
sound of each step key and the legend labels (`view`). `createTspModule` (`travelingSalesman/tspModule.ts`) creates
the random cities for every run.

### Bin Packing

The bin packing algorithms pack 10 random items with sizes from 2 to 7 into bins that hold 10 (`binPacking/items.ts`).
`fewestBins` tries every packing, largest items first. The tests use it as the real minimum, and so does the last
message of every algorithm (`compareWithFewest`). Bins are numbered from 0, like the `free` list in the code.

- Next Fit (`nextFit.ts`) only keeps the last bin open. Every item is a `noRoom` or a `fits` step, followed by an
	`openBin` step if it did not fit and a `place` step. All bins before the open one are closed.
- First Fit (`firstFit.ts`) keeps every bin open. Every item starts with a `nextItem` step, the while loop records a
	`noRoom` step for every bin that is too full and ends with a `fits` or an `openBin` step, followed by a `place`
	step. Its config draws new items until one of them goes into a bin before the last one (`fillsEarlierBin`), so that
	every run shows what Next Fit cannot do.
- First Fit Decreasing (`firstFitDecreasing.ts`) starts with a `sort` step and then runs the same loop as First Fit on
	the sorted items (`packFirstFit` in `firstFit.ts`), with `sortedItems` in every step. The view shows the items in
	the sorted order from the first step on, the message of the `sort` step lists them in their original order.

`BinTracer` (`binPacking/binTracer.ts`) records the steps. `openBin()` and `put(item, bin)` change the packing, every
`record` call takes a snapshot of it and `finish()` gives every step the number of bins at the end (`total`), so that
`BinView` can center the bins from the first step on. `BinView` draws the items in the order they are packed and below
them the bins as columns, with a line for every unit of space:

| State     | Shown as                                                                                  |
| --------- | ----------------------------------------------------------------------------------------- |
| `current` | violet item, and a violet block once it is in its bin                                     |
| `bin`     | the bin being checked: a dashed amber block where the item fits, a red one if it does not |
| `bins`    | blue blocks, all green once `finished` is set                                             |
| `closed`  | faded bins that take no more items (Next Fit)                                             |

The room above the bins fits the largest item, so an item that does not fit is drawn as high as it would really
reach. The compact view only shows the bins that are open, without the sizes.

Every bin packing algorithm exports a `BinPackingConfig` (e.g. `nextFitConfig`) with its step generator, its random
items, the sound of each step key and the legend label for closed bins (`view.closed`). `createBinPackingModule`
(`binPacking/binPackingModule.ts`) draws new items for every run.

### Sound

Every time the shown step changes, the page asks the module what the step does (`actionOf(step)`:
`compare`, `write`, `select` or `other`) and `Sound` (`frontend/src/sound.ts`) plays the matching effect.
The last step plays a short melody instead. Changing the language, pausing or randomizing is silent.
Sorting derives the action from the step's highlights (`sortAction` in `sorting/sortingModule.ts`), so a new
sorting algorithm gets sounds without extra work. The other algorithms map their step keys to actions (`actions` in a
`SearchingConfig`, a `GraphAlgorithmConfig`, a `PathfindingConfig`, a `TspConfig` or a `BinPackingConfig`, and the
`actions` of `createBoardModule`).
The sounds are generated with the Web Audio API, the volume and the mute state are saved in `localStorage`.

### Home page

The home page reuses the same building blocks:

- the **live preview** (`components/livePreview.ts`) plays Bubble Sort in a loop with a compact visualizer,
	the real code from the JSON and its variables. With `prefers-reduced-motion` it shows a single still step.
- every **algorithm card** shows a compact snapshot of a random run at 40 % and its average time complexity.

A compact visualizer (`createVisualizer(true)`) has no labels or legend and takes the height of its parent.

### Styling

Tailwind CSS with a few shared classes in `frontend/src/style.css` (`.card`, `.button`, `.code-line`). The
fonts are self-hosted with Fontsource (imported in `main.ts`): Space Grotesk for headings (`font-display`) and
JetBrains Mono for code (`font-mono`). Ligatures are turned off for code, so `===` and `<=` look exactly as typed.

## Adding an algorithm

1. **Data**: add `backend/data/<category>/<slug>.json` (copy an existing one) and list the slug in
	`backend/data/categories.json`. Every language must define the same step keys.
2. **Step generator**: add a function to `frontend/src/algorithms/<category>/` that returns the recorded
	steps. For sorting, use `SortTracer` and call `trace.record(stepKey, message, variables, highlights)`
	exactly where the corresponding code line runs. Recursive algorithms also use `trace.call` / `trace.return`
	(see above). For graphs, use `GraphTracer` the same way and export a `GraphAlgorithmConfig`
	(see `graph/breadthFirstSearch.ts`), for pathfinding `GridTracer` and a `PathfindingConfig`
	(see `pathfinding/greedyBestFirstSearch.ts`). A searching algorithm exports a `SearchingConfig`
	(see `searching/linearSearch.ts`), a TSP algorithm uses `TourTracer` and a `TspConfig`
	(see `travelingSalesman/nearestNeighbor.ts`) and a bin packing algorithm `BinTracer` and a `BinPackingConfig`
	(see `binPacking/nextFit.ts`). A graph coloring algorithm uses `GraphTracer` together with `Coloring` and exports a
	`GraphAlgorithmConfig` (see `graphColoring/greedyColoring.ts`).
3. **Register** it under its slug in the category's list, e.g. `frontend/src/algorithms/sorting/sortingAlgorithms.ts`,
	with `createSortingModule(sort)`, `createSearchingModule(config)`, `createGraphModule(config)`,
	`createPathfindingModule(config)`, `createBoardModule(run, actions, View)`, `createTspModule(config)` or
	`createBinPackingModule(config)`.
4. Run `npm test`. The tests check that:
	- every line number in the JSON exists and all languages share the same step keys (backend),
	- the static export contains the new algorithm and matches the API (`staticApi.test.ts`),
	- every step key the generator emits exists in every language (`registry.test.ts`),
	- the generator really sorts and only changes the array on write steps (`sorting.test.ts`), Shell Sort halves its
		gap down to 1 and shifts by the gap, and Counting Sort counts every value before it writes and never compares,
	- recursive generators keep the call stack and the highlighted range in sync (`sorting.test.ts`),
	- Binary Search and Linear Search find every element and report missing ones (`searching.test.ts`),
	- random graphs have the promised shape and every graph algorithm returns a correct result, e.g. Dijkstra the
		true shortest distances and Prim and Kruskal a minimum spanning tree, checked against every possible tree,
		Bellman–Ford the distances of Floyd–Warshall and a negative cycle exactly when there is one, and Edmonds–Karp
		a flow as big as the smallest cut that never overloads an edge or gets lost at a node (`graph.test.ts`),
	- random grids always have a path, A* always finds the shortest one, Greedy best-first search a valid one and Jump
		Point Search the shortest one with diagonal steps (`pathfinding.test.ts`),
	- a finished maze connects all rooms without a loop, the backtracker keeps its call stack in sync and Prim picks every
		wall between two rooms exactly once (`maze.test.ts`),
	- N-Queens and No-Three-in-Line find a valid solution for every size and keep the call stack in sync
		(`backtracking.test.ts`),
	- random Sudoku puzzles have exactly one solution, and the solver finds it without changing a given digit
		(`sudoku.test.ts`),
	- Knight's Tour visits every square exactly once with knight moves on every board (`knightsTour.test.ts`),
	- brute force finds the shortest tour, Nearest Neighbor always travels to the nearest city and 2-opt ends with a
		tour that no exchange of two edges makes shorter (`tsp.test.ts`),
	- `fewestBins` agrees with trying every split of the items, Next Fit opens a new bin only for an item that does not
		fit into the open one, First Fit puts every item into the first bin with enough room and never needs more bins
		than Next Fit, and First Fit Decreasing packs the sorted items exactly like First Fit (`binPacking.test.ts`),
	- graph coloring never gives two connected nodes the same color, Greedy Coloring always picks the smallest free one
		and Welsh–Powell ends with the same coloring as Greedy Coloring in the sorted order (`graphColoring.test.ts`).

It is also worth running the code snippets themselves once in each language before adding them.

The URL is `/<category>/<slug>`, e.g. `/sortingAlgorithms/bubblesort`. The build prerenders the new page and adds it to
the sitemap on its own.

## Adding a new category (e.g. trees)

Create a new folder in `frontend/src/algorithms/` with its own state type, a tracer or step helper, and a
class implementing `Visualizer<TState>` (`element` + `render(state)`, with a compact variant for the home
page). Wrap them in an `AlgorithmModule`
together with an `actionOf(step)` function for the sounds (see `sorting/sortingModule.ts`,
`graph/graphModule.ts`, `pathfinding/pathfindingModule.ts`, `backtracking/boardModule.ts`,
`travelingSalesman/tspModule.ts` or `binPacking/binPackingModule.ts`). List the algorithms in a `<category>Algorithms.ts`
file that exports `algorithms` (see `sorting/sortingAlgorithms.ts`) and add a loader for it to `registry.ts`, which
gives the category its own chunk. The page, player, code panel and variables
panel need no changes.

## Adding a programming language

Add the id to `LanguageId` in `shared/index.d.ts`, the label in `frontend/src/languages.ts`, register the
highlight.js grammar in `frontend/src/components/codePanel.ts` and add the code to the JSON files.
