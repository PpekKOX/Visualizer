<div align="center">

# Visualizer

**See what your code does, step by step.**

Visualizer animates algorithms and highlights the exact line of code that runs at every step,<br>
so you can connect the idea behind an algorithm with the code that implements it.

**[Try it live at openvisualizer.com →](https://openvisualizer.com)**

</div>

![Quick Sort in Visualizer: animated bars, the highlighted line of code, the variables and the call stack](.github/screenshot.png)

## Why Visualizer?

Reading about an algorithm tells you *what* it does. Watching it run shows you *how*.

Many of us understand the logic behind an algorithm but lose track of which line of code runs when.
Visualizer puts the animation, the code and the variables side by side, so you can follow every single step.
It is built for visual learners and for anyone who wants to really see an algorithm at work.

## Features

- **Step-by-step playback** – play, pause, step forwards and backwards, scrub through the whole run and change the speed from 0.25× to 4×. Keyboard: <kbd>Space</kbd>, <kbd>←</kbd>, <kbd>→</kbd>.
- **Live code highlighting** – the line that runs right now is highlighted, in **JavaScript**, **Python** or **Java**.
- **Variables and call stack** – the current value of every variable, with changes highlighted. Recursive algorithms also show their call stack.
- **Sound effects** – every action (compare, write, select) has its own sound and a short melody plays at the end. Mute it or change the volume in the controls.
- **Explanations** – how each algorithm works, its time and space complexity and its properties.
- **Own URL for every algorithm** – e.g. `/sortingAlgorithms/quicksort`, ready to bookmark and share.

## Algorithms

| Category           | Algorithm                  | Average time    | Extra space |
| ------------------ | -------------------------- | --------------- | ----------- |
| Sorting            | Bubble Sort                | O(n²)           | O(1)        |
| Sorting            | Selection Sort             | O(n²)           | O(1)        |
| Sorting            | Insertion Sort             | O(n²)           | O(1)        |
| Sorting            | Shell Sort                 | Depends on gaps | O(1)        |
| Sorting            | Merge Sort                 | O(n log n)      | O(n)        |
| Sorting            | Quick Sort                 | O(n log n)      | O(log n)    |
| Sorting            | Heap Sort                  | O(n log n)      | O(1)        |
| Sorting            | Counting Sort              | O(n + k)        | O(k)        |
| Searching          | Linear Search              | O(n)            | O(1)        |
| Searching          | Binary Search              | O(log n)        | O(1)        |
| Graph              | Breadth-First Search       | O(V + E)        | O(V)        |
| Graph              | Depth-First Search         | O(V + E)        | O(V)        |
| Graph              | Topological Sort           | O(V + E)        | O(V)        |
| Graph              | Dijkstra's Algorithm       | O(V²)           | O(V)        |
| Graph              | Bellman–Ford Algorithm     | O(V · E)        | O(V)        |
| Graph              | Prim's Algorithm           | O(V²)           | O(V)        |
| Graph              | Kruskal's Algorithm        | O(E log E)      | O(V + E)    |
| Graph              | Edmonds–Karp Algorithm     | O(V · E²)       | O(V + E)    |
| Pathfinding        | Greedy Best-First Search   | O(V²)           | O(V)        |
| Pathfinding        | A* Search                  | O(V²)           | O(V)        |
| Pathfinding        | Jump Point Search          | O(V²)           | O(V)        |
| Pathfinding        | Recursive Backtracker Maze | O(n)            | O(n)        |
| Pathfinding        | Randomized Prim's Maze     | O(n²)           | O(n)        |
| Backtracking       | N-Queens                   | O(n!)           | O(n)        |
| Backtracking       | No-Three-in-Line           | O(n²ⁿ)          | O(n)        |
| Backtracking       | Sudoku Solver              | O(9ⁿ)           | O(n)        |
| Backtracking       | Knight's Tour              | O(8ⁿ)           | O(n)        |
| Traveling Salesman | Brute Force                | O(n!)           | O(n)        |
| Traveling Salesman | Nearest Neighbor           | O(n²)           | O(n)        |
| Traveling Salesman | 2-opt                      | O(k · n²)       | O(n)        |
| Bin Packing        | Next Fit                   | O(n)            | O(1)        |
| Bin Packing        | First Fit                  | O(n²)           | O(n)        |
| Bin Packing        | First Fit Decreasing       | O(n²)           | O(n)        |
| Graph Coloring     | Greedy Coloring            | O(V + E)        | O(V)        |
| Graph Coloring     | Welsh–Powell               | O(k · (V + E))  | O(V)        |

More algorithms are planned.

## Getting started

Requirements: [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. The API runs on port 3000 and Vite forwards `/api` requests to it.

| Command             | What it does                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `npm run dev`       | Starts the backend and the frontend in development mode          |
| `npm test`          | Runs all tests                                                   |
| `npm run typecheck` | Type-checks all workspaces                                       |
| `npm run build`     | Builds the app, exports the API and prerenders the pages         |
| `npm start`         | Serves the built app and the API on port 3000 (`PORT` to change) |

## Deployment

`npm run build` produces a complete static site in `frontend/dist`: the app split into small minified chunks, every
API response exported as a JSON file, a prerendered page with its own title and description for every algorithm, a
sitemap and `robots.txt`. It runs on any static host that serves `<path>.html` for `<path>` and `404.html` for unknown
paths, e.g. Cloudflare Pages with the build command `npm run build` and the output directory `frontend/dist`.
`npm start` serves the same site with a live API instead. [docs.md](docs.md#deployment) has the details.

## Tech stack

- **Frontend** – TypeScript, Vite, Tailwind CSS and highlight.js, without a UI framework
- **Fonts** – Space Grotesk and JetBrains Mono, self-hosted with Fontsource
- **Backend** – Node.js, Express and TypeScript
- **Tests** – Vitest and Supertest

## Project structure

```
shared/      Types shared by the frontend and the backend (the API contract)
backend/     Express API, algorithm content lives in backend/data as JSON
frontend/    The web app: step generators, visualizers, components and pages
```

Each algorithm is implemented once in TypeScript and records every step it takes. The JSON data maps
those steps to the matching lines of the JavaScript, Python and Java code, so a single implementation
drives the highlighting in every language. [docs.md](docs.md) explains the architecture in detail.

## Contributing

Contributions are welcome! [docs.md](docs.md#adding-an-algorithm) will walk you through the `how` step by step.

Before opening a pull request, please run `npm test` and `npm run typecheck`.
The code style uses tabs with a width of 4 (see [.editorconfig](.editorconfig)).

## License

[MIT](LICENSE)
