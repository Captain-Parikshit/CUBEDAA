import React, { useState } from 'react';
import { Play, Square, AlertTriangle, CheckCircle2, Cpu } from 'lucide-react';
import { ALGORITHMS, ALGO_MAP, formatBytes } from '../data/algorithmsMeta.js';

export default function AlgorithmSelectorCard({
  selectedAlgo,
  setSelectedAlgo,
  onSolve,
  onCancel,
  isSolving,
  lastResult,
  limits,
  disabled,
}) {
  const [priority, setPriority] = useState('speed');
  const recommendations = {
    speed: ['KOCIEMBA', 'Two-phase search is designed for practical general-purpose solving; shortest paths are not guaranteed.'],
    optimal: ['IDASTAR', 'Admissible corner heuristic and iterative deepening target shortest paths within search limits.'],
    memory: ['IDASTAR', 'Depth-first search uses a small active path, excluding shared pattern tables.'],
    baseline: ['BFS', 'Level-order search demonstrates shortest paths on shallow scrambles.'],
    backtracking: ['DFS', 'Demonstrates depth-limited backtracking without an optimality guarantee.'],
  };
  const [recommended, reason] = recommendations[priority];
  const activeMeta = ALGO_MAP[selectedAlgo];
  const activeLimit = limits[selectedAlgo] || activeMeta.defaultLimits;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-4 space-y-3.5 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-cyan-600" /> Solver Algorithm
        </h3>
        <span className="text-[11px] font-mono text-slate-500">
          Max depth: {activeLimit.maxDepth}
        </span>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
        <label className="block font-semibold">Solver recommendation
          <select className="block w-full mt-1 border rounded p-2 bg-white" value={priority} onChange={e=>setPriority(e.target.value)} disabled={isSolving}>
            <option value="speed">Practical solving speed</option>
            <option value="optimal">Shortest solution</option>
            <option value="memory">Low search memory</option>
            <option value="baseline">Learn breadth-first search</option>
            <option value="backtracking">Learn depth-first search</option>
          </select>
        </label>
        <p><strong>{ALGO_MAP[recommended].name}</strong> — {reason}</p>
        <button type="button" disabled={disabled || isSolving} onClick={()=>setSelectedAlgo(recommended)} className="border border-cyan-300 rounded px-3 py-1 text-cyan-800 disabled:opacity-50">Use recommended solver</button>
        <p className="text-slate-500">Rule-based guidance; results depend on cube state and configured limits.</p>
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {ALGORITHMS.map((algo) => {
          const selected = algo.id === selectedAlgo;
          return (
            <button
              key={algo.id}
              type="button"
              disabled={isSolving}
              onClick={() => setSelectedAlgo(algo.id)}
              className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center justify-between ${
                selected
                  ? 'bg-cyan-50/70 border-cyan-500/70 shadow-sm'
                  : 'bg-slate-50/70 border-slate-200/80 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">{algo.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded border ${algo.badgeClass}`}>
                    {algo.tier}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">{algo.tagline}</p>
              </div>
              <span className="text-[10px] font-mono text-slate-500 shrink-0 ml-2">
                {algo.shortName}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onSolve}
          disabled={disabled || isSolving}
          className="flex-1 py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-45 transition shadow-sm"
        >
          <Play className="w-3.5 h-3.5" />
          {isSolving ? `Running ${activeMeta.shortName}...` : `Solve with ${activeMeta.shortName}`}
        </button>

        {isSolving && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1 transition"
          >
            <Square className="w-3 h-3" /> Stop
          </button>
        )}
      </div>

      {lastResult && (
        <div
          className={`rounded-lg p-3 border text-xs space-y-2 ${
            lastResult.solved
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-amber-50/70 border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold flex items-center gap-1.5 text-slate-900">
              {lastResult.solved ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              )}
              {ALGO_MAP[lastResult.algorithm]?.name || lastResult.algorithm}
            </span>
            <span className="font-mono text-[11px] text-slate-600">
              {lastResult.validated ? 'Verified Solved' : lastResult.limitReason || lastResult.errorMessage || 'Incomplete'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white rounded px-2 py-1 border border-slate-200/80">
              <span className="text-slate-500 block">Execution Time</span>
              <span className="font-mono font-semibold text-slate-900">
                {lastResult.executionTimeMs.toFixed(2)} ms
              </span>
            </div>
            <div className="bg-white rounded px-2 py-1 border border-slate-200/80">
              <span className="text-slate-500 block">Solution Moves</span>
              <span className="font-mono font-semibold text-cyan-700">
                {lastResult.solved ? `${lastResult.solutionLength} moves` : '—'}
              </span>
            </div>
            <div className="bg-white rounded px-2 py-1 border border-slate-200/80">
              <span className="text-slate-500 block">Nodes Expanded</span>
              <span className="font-mono font-semibold text-slate-900">
                {lastResult.nodesExpanded.toLocaleString()}
              </span>
            </div>
            <div className="bg-white rounded px-2 py-1 border border-slate-200/80">
              <span className="text-slate-500 block">Peak Search Mem</span>
              <span className="font-mono font-semibold text-slate-900">
                {lastResult.memoryMeasured ? formatBytes(lastResult.peakMemoryBytes) : 'Unavailable'}
              </span>
            </div>
          </div>

          {lastResult.thresholdHistory?.length > 0 && (
            <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200">
              <span className="text-slate-500">IDA* Thresholds: </span>
              {lastResult.thresholdHistory
                .map((t) => `f=${t.threshold} (${t.nodesExpanded})`)
                .join(' → ')}
            </div>
          )}

          {lastResult.algorithm === 'KOCIEMBA' && lastResult.solved && (
            <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200">
              Phase 1 (G₀→G₁): <span className="font-mono font-semibold text-purple-700">{lastResult.stats?.phase1Length}</span> moves ·{' '}
              Phase 2 (G₁→I): <span className="font-mono font-semibold text-purple-700">{lastResult.stats?.phase2Length}</span> moves
            </div>
          )}
        </div>
      )}
    </div>
  );
}
