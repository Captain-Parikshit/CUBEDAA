import React from 'react';
import {
  Activity,
  Box,
  Clock,
  Cpu,
  GitCompare,
  Layers,
  Play,
  Shuffle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { ALGO_MAP, formatBytes } from '../data/algorithmsMeta.js';
import { COLOR_HEX, isSolvedState } from '../cube/cubeModel.js';

function NetPreview({ state }) {
  const renderFace = (f) => (
    <div className="grid grid-cols-3 gap-[2px] p-[2px] bg-slate-800 rounded border border-slate-300">
      {state
        .slice(f * 9, f * 9 + 9)
        .split('')
        .map((c, idx) => (
          <div
            key={idx}
            className="w-3 h-3 rounded-[2px]"
            style={{ backgroundColor: COLOR_HEX[c] || '#cbd5e1' }}
          />
        ))}
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-1.5">
      {renderFace(0)}
      <div className="flex gap-1.5">
        {renderFace(1)}
        {renderFace(2)}
        {renderFace(3)}
        {renderFace(4)}
      </div>
      {renderFace(5)}
    </div>
  );
}

export default function DashboardPage({
  solutionRecords = [],
  cubeState,
  selectedAlgo,
  lastResult,
  comparisonResults,
  engineHealth,
  onNavigate,
  onQuickScramble,
}) {
  const attempts = solutionRecords.map(record => record.result);
  const verified = attempts.filter(r => r.solved === true && r.validated === true);
  const solved = isSolvedState(cubeState);
  const algoMeta = ALGO_MAP[selectedAlgo];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            CubeMind Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Interactive 3D Rubik’s Cube solver powered by native C++ search engines & Pattern Databases
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onQuickScramble}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition shadow-sm"
          >
            <Shuffle className="w-3.5 h-3.5 text-cyan-600" /> Quick Scramble
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cube')}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
          >
            <Play className="w-3.5 h-3.5" /> Open 3D Workspace
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Cube State</span>
            <Box className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {solved ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-600" />
            )}
            <span className="text-lg font-semibold text-slate-900">
              {solved ? 'Solved' : 'Scrambled'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 font-mono truncate">
            {cubeState.slice(0, 18)}...
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Selected Algorithm</span>
            <Cpu className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900">
            {algoMeta?.name}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">{algoMeta?.tier} Solver</p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Last Solving Time</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-lg font-semibold font-mono text-slate-900">
            {lastResult ? `${Number(lastResult.executionTimeMs ?? 0).toFixed(2)} ms` : '—'}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {lastResult
              ? `${(lastResult.nodesExpanded ?? '—').toLocaleString()} nodes expanded`
              : 'Run a solve in 3D Workspace'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Solution Moves</span>
            <Layers className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-lg font-semibold font-mono text-slate-900">
            {lastResult?.solved ? `${lastResult.solutionLength} moves` : '—'}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {lastResult?.validated
              ? 'Verified against BitBoardModel'
              : lastResult?.limitReason || 'Half-turn metric (HTM)'}
          </p>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap justify-between gap-2">
          <div><h2 className="font-semibold text-sm">Saved solve performance</h2><p className="text-xs text-slate-500">Recent native 3×3 responses in this browser; scramble difficulty and limits vary.</p></div>
          <button className="text-xs border rounded px-3 py-2" onClick={()=>onNavigate('history')}>View history</button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[['Recorded attempts',attempts.length],['Verified solves',verified.length],['Verified rate',attempts.length?(100*verified.length/attempts.length).toFixed(1)+'%':'—']].map(([label,value])=><div key={label} className="bg-slate-50 rounded-lg p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold">{value}</p></div>)}
        </div>
        {Object.values(ALGO_MAP).map(a=>{
          const runs=attempts.filter(r=>r.algorithm===a.id), successes=runs.filter(r=>r.solved===true&&r.validated===true);
          const times=successes.map(r=>r.executionTimeMs).filter(Number.isFinite).sort((x,y)=>x-y);
          const mid=Math.floor(times.length/2), median=times.length?(times[mid]+times[Math.floor((times.length-1)/2)])/2:null;
          return <div key={a.id} className="space-y-1 text-xs">
            <div className="flex flex-wrap justify-between gap-1"><strong>{a.name}</strong><span>{successes.length}/{runs.length} verified · median successful time {median===null?'—':median.toFixed(2)+' ms'}</span></div>
            <div className="h-2 rounded bg-slate-100 overflow-hidden"><div className="h-full rounded" style={{backgroundColor:a.chartColor,width:(runs.length?100*successes.length/runs.length:0)+'%'}}/></div>
          </div>;
        })}
        <p className="text-xs text-slate-500">These observational results are not a controlled speed ranking.</p>
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between shadow-sm">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Current Cube Net</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Canonical 54-sticker layout synchronized with C++ BitBoardModel
            </p>
          </div>
          <div className="my-6 flex justify-center">
            <NetPreview state={cubeState} />
          </div>
          <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-200">
            <span className="text-slate-500">C++ Solver Engine</span>
            {engineHealth?.ok ? (
              <span className="text-emerald-700 font-mono flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Ready · PDBs + Kociemba ({engineHealth.engine?.pdbLoadMs?.toFixed(0)} ms)
              </span>
            ) : (
              <span className="text-rose-600 font-mono">Connecting...</span>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-cyan-600" /> Algorithm Comparison Summary
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {comparisonResults?.length > 0
                  ? 'Latest benchmark results from the same scramble'
                  : 'Run a multi-algorithm benchmark on the Comparison tab'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-cyan-700 font-medium transition"
            >
              Open Comparison
            </button>
          </div>

          {comparisonResults?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Algorithm</th>
                    <th className="py-2 px-3 font-medium">Time</th>
                    <th className="py-2 px-3 font-medium">Expanded</th>
                    <th className="py-2 px-3 font-medium">Memory</th>
                    <th className="py-2 px-3 font-medium">Moves</th>
                    <th className="py-2 pl-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonResults.map((r) => (
                    <tr key={r.algorithm}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {ALGO_MAP[r.algorithm]?.shortName || r.algorithm}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {r.executionTimeMs.toFixed(2)} ms
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {r.nodesExpanded.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {r.memoryMeasured ? formatBytes(r.peakMemoryBytes) : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-cyan-700">
                        {r.solved ? r.solutionLength : '—'}
                      </td>
                      <td className="py-2.5 pl-3">
                        {r.solved ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                            Solved
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-medium">
                            Limit Hit
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-6 text-center space-y-2">
              <Activity className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500">
                No comparison run yet. Scramble the cube and benchmark A*, IDA*, Kociemba, BFS, and DFS side by side.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
