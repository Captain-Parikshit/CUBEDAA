# CubeMind — Rubik's Cube Solver and DAA Laboratory

Development branch: cubemind-v2. This branch is not a verified release.

## Architecture

- frontend/: React, Vite, Tailwind, Three.js interactive cube and algorithm analysis.
- backend/: Node.js HTTP bridge, persistent native process, benchmark runner.
- Rubikscube-Solver-In-C--main/: required C++ engine, cube models, search algorithms and pattern databases. Do not delete or rename it without updating dependent paths.

The browser sends HTTP requests to Node.js, which communicates with the native engine using line-based commands and JSON responses. The 3×3 facelet order is U L F R B D, with colors W G R B O Y.

## Windows setup

Install Git, Node.js 22 LTS, CMake and a 64-bit MinGW-w64 C++17 compiler. Ensure cmake, g++ and mingw32-make are on PATH. Use a fresh build directory when changing compiler architecture.

```powershell
git clone -b cubemind-v2 https://github.com/Captain-Parikshit/CUBEDAA.git
cd CUBEDAA
cmake -S Rubikscube-Solver-In-C--main -B Rubikscube-Solver-In-C--main/build-x64 -G "MinGW Makefiles" -DCMAKE_BUILD_TYPE=Release
cmake --build Rubikscube-Solver-In-C--main/build-x64 --target solver_engine -j 8
cd backend
npm start
```

In another terminal, from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite. Native initialization may take substantial time if pattern databases must be generated. The backend currently expects solver_engine.exe in the C++ source directory and defaults to port 3001.

## Five active 3×3 algorithms

| Algorithm | Approach | Limitation |
| --- | --- | --- |
| A* | Priority queue, best-depth records, corner PDB | High search memory |
| IDA* | Iterative f-cost thresholds, corner PDB | Repeated expansions |
| Kociemba | Two-phase subgroup reduction | Not globally optimal |
| BFS | Level-order exploration | Exponential frontier |
| DFS | Depth-limited backtracking | Not necessarily shortest |

A*, IDA* and BFS target optimal paths subject to correct implementation and resource limits. Legacy IDDFS is not an active native solver. Edge PDB orientation and storage changes are experimental; A* edge heuristics remain disabled pending validation.

## Multi-size cube lab

- 2×2: bounded IDA* with corner abstractions.
- 3×3: five native algorithms in the main workspace.
- 4×4 and 5×5: simulation, wide turns, bounded center/edge reduction, parity inspection and reduced 3×3 solving. General arbitrary-scramble solving is unfinished. Parity correction is experimental.
- History reversal is not an independent solving algorithm.

## Verification

From frontend/:
```powershell
node --test src/cube/*.test.mjs
npm run build
```

If PowerShell/Node does not expand the glob, pass each test filename explicitly. From backend/:
```powershell
node --check server.js
node --check benchmark.js
node benchmark.js
```

Start the backend before benchmarking. The benchmark produces JSON and CSV files, uses identical states across algorithms and defaults to 90 runs. Scramble length is not necessarily optimal solution depth. Compare validated solutions only; report failures separately. Browser history contains up to 100 native 3×3 responses and is not a controlled benchmark.

Before merging: verify native compilation, database generation and cache loading, all five algorithms on shallow scrambles, solution replay, cancellation/restart, multi-size move inverses, reduction and parity, and frontend build. Do not infer successful tests from committed code.

## Current status

Development changes are committed separately from main. Native builds, end-to-end tests and performance measurements remain pending. No general 4×4/5×5 solver or measured speedup is claimed.
