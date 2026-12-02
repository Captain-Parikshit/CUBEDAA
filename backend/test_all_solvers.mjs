import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { SOLVED_STATE, applyMoves, isSolvedState } from '../frontend/src/cube/cubeModel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_PATH = path.join(__dirname, 'server.js');
const TEST_PORT = 3019;

const srv = spawn('node', [SERVER_PATH], {
  env: { ...process.env, PORT: String(TEST_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

srv.stderr.on('data', () => {});

async function waitForHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://localhost:${TEST_PORT}/api/health`);
      if (r.ok) {
        const j = await r.json();
        if (j.ok && j.engine?.kociembaReady) return j;
      }
    } catch {}
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error('Backend server failed to become healthy in time');
}

async function postJson(endpoint, body) {
  const r = await fetch(`http://localhost:${TEST_PORT}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json();
}

try {
  const health = await waitForHealth();
  console.log('Health:', health.engine);

  // 1. Test invalid cube state rejection
  const badState = 'G' + SOLVED_STATE.slice(1);
  const valBad = await postJson('/api/validate', { state: badState });
  if (valBad.valid !== false) throw new Error('Invalid state was not rejected!');
  console.log('Invalid state check passed:', valBad.error);

  // 2. Test all 5 algorithms on 3-move scramble
  const s3 = applyMoves(SOLVED_STATE, ['R', 'U', "F'"]);
  const cmp3 = await postJson('/api/compare', {
    state: s3,
    algorithms: ['ASTAR', 'IDASTAR', 'KOCIEMBA', 'BFS', 'DFS'],
    limitsByAlgo: {
      ASTAR: { maxDepth: 20, maxNodes: 500000, maxMemoryMB: 256, timeoutMs: 8000 },
      IDASTAR: { maxDepth: 20, maxNodes: 500000, maxMemoryMB: 256, timeoutMs: 8000 },
      KOCIEMBA: { maxDepth: 25, maxNodes: 2000000, maxMemoryMB: 256, timeoutMs: 8000 },
      BFS: { maxDepth: 4, maxNodes: 400000, maxMemoryMB: 256, timeoutMs: 8000 },
      DFS: { maxDepth: 4, maxNodes: 400000, maxMemoryMB: 128, timeoutMs: 8000 },
    },
  });
  console.log('\n=== 3-Move Scramble All-5 Comparison ===');
  for (const r of cmp3.results) {
    const finalJs = applyMoves(s3, r.moves);
    const jsOk = r.solved && isSolvedState(finalJs);
    console.log(r.algorithm, {
      solved: r.solved,
      jsVerified: jsOk,
      len: r.solutionLength,
      ms: r.executionTimeMs,
      expanded: r.nodesExpanded,
      moves: r.moves,
    });
    if (!jsOk) throw new Error(`${r.algorithm} failed 3-move solve or JS state check!`);
  }

  // 3. Test 8-move scramble (A*, IDA*, Kociemba solve; BFS/DFS cleanly report limit)
  const s8 = applyMoves(SOLVED_STATE, ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U']);
  const cmp8 = await postJson('/api/compare', {
    state: s8,
    algorithms: ['ASTAR', 'IDASTAR', 'KOCIEMBA', 'BFS', 'DFS'],
    limitsByAlgo: {
      ASTAR: { maxDepth: 20, maxNodes: 800000, maxMemoryMB: 256, timeoutMs: 10000 },
      IDASTAR: { maxDepth: 20, maxNodes: 2000000, maxMemoryMB: 256, timeoutMs: 10000 },
      KOCIEMBA: { maxDepth: 25, maxNodes: 3000000, maxMemoryMB: 256, timeoutMs: 10000 },
      BFS: { maxDepth: 4, maxNodes: 300000, maxMemoryMB: 256, timeoutMs: 5000 },
      DFS: { maxDepth: 4, maxNodes: 300000, maxMemoryMB: 128, timeoutMs: 5000 },
    },
  });
  console.log('\n=== 8-Move Scramble All-5 Comparison ===');
  for (const r of cmp8.results) {
    if (['ASTAR', 'IDASTAR', 'KOCIEMBA'].includes(r.algorithm)) {
      const jsOk = r.solved && isSolvedState(applyMoves(s8, r.moves));
      console.log(r.algorithm, {
        solved: r.solved,
        jsVerified: jsOk,
        len: r.solutionLength,
        ms: r.executionTimeMs,
        expanded: r.nodesExpanded,
        memBytes: r.peakMemoryBytes,
      });
      if (!jsOk) throw new Error(`${r.algorithm} failed 8-move solve!`);
    } else {
      console.log(r.algorithm, {
        solved: r.solved,
        limitReached: r.limitReached,
        limitReason: r.limitReason,
        ms: r.executionTimeMs,
        expanded: r.nodesExpanded,
      });
      if (!r.limitReached) throw new Error(`${r.algorithm} should have reported limitReached!`);
    }
  }

  // 4. Test 20-move scramble on Kociemba
  const s20 = applyMoves(SOLVED_STATE, [
    'U', "R'", 'F2', 'L', 'D2', "B'", 'U2', 'R', 'F', "L'",
    'D', 'B2', "U'", 'R2', 'F2', 'L2', "D'", 'B', "U'", 'R',
  ]);
  const k20 = await postJson('/api/solve', {
    state: s20,
    algorithm: 'KOCIEMBA',
    limits: { maxDepth: 25, maxNodes: 5000000, maxMemoryMB: 256, timeoutMs: 10000 },
  });
  const k20Ok = k20.solved && isSolvedState(applyMoves(s20, k20.moves));
  console.log('\n=== 20-Move Scramble Kociemba ===', {
    solved: k20.solved,
    jsVerified: k20Ok,
    len: k20.solutionLength,
    ms: k20.executionTimeMs,
    stats: k20.stats,
  });
  if (!k20Ok) throw new Error('Kociemba failed 20-move verification!');

  console.log('\nALL END-TO-END HTTP & SOLVER CHECKS PASSED!');
} finally {
  srv.kill();
}
