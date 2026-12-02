import React, { useState, useRef } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  Legend,
} from 'recharts';
import { Play, Download, Shuffle, Info, AlertTriangle, CheckCircle2, Square } from 'lucide-react';
import { ALGORITHMS, ALGO_MAP, formatBytes } from '../data/algorithmsMeta.js';
import { compareAlgorithms, cancelSolver } from '../api/solverApi.js';
import { applyMoves, generateLocalScramble, isSolvedState, SOLVED_STATE } from '../cube/cubeModel.js';
import { soundEngine } from '../utils/soundEngine.js';

const PRESET_SCRAMBLES = [
  { label: '4-Move', moves: ['R', 'U', "F'", 'L2'] },
  { label: '8-Move', moves: ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U'] },
  { label: '10-Move', moves: ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U', 'F', "L'"] },
  { label: 'Checkerboard (6)', moves: ['U2', 'D2', 'L2', 'R2', 'F2', 'B2'] },
  {
    label: '20-Move (Deep)',
    moves: [
      'U', "R'", 'F2', 'L', 'D2', "B'", 'U2', 'R', 'F', "L'",
      'D', 'B2', "U'", 'R2', 'F2', 'L2', "D'", 'B', "U'", 'R',
    ],
  },
];

export default function ComparisonPage({
  cubeState,
  setCubeState,
  limits,
  results,
  setResults,
  onLoadSolutionToCube,
}) {
  const [selectedAlgos, setSelectedAlgos] = useState(['ASTAR', 'IDASTAR', 'KOCIEMBA', 'BFS', 'DFS']);
  const [benchScrambleLen, setBenchScrambleLen] = useState(8);
  const [benchMoves, setBenchMoves] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const toggleAlgo = (id) => {
    setSelectedAlgos((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleApplyPreset = (preset) => {
    soundEngine.playClick();
    setBenchMoves(preset.moves);
    setCubeState(applyMoves(SOLVED_STATE, preset.moves));
    setError('');
  };

  const handleGenerateBenchmarkScramble = () => {
    soundEngine.playClick();
    const { moves, state } = generateLocalScramble(benchScrambleLen);
    setBenchMoves(moves);
    setCubeState(state);
    setError('');
  };

  const handleRunComparison = async () => {
    if (selectedAlgos.length === 0) return;
    if (isSolvedState(cubeState)) {
      setError('Cube is currently solved. Scramble it first to compare solvers.');
      return;
    }
    soundEngine.playClick();
    setError('');
    setIsRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await compareAlgorithms({
        state: cubeState,
        algorithms: selectedAlgos,
        limitsByAlgo: limits,
        signal: controller.signal,
      });
      setResults(data.results || []);
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError(e.message);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleStop = async () => {
    if (abortRef.current) abortRef.current.abort();
    await cancelSolver().catch(() => {});
    setIsRunning(false);
  };

  const handleExportCsv = () => {
    if (!results.length) return;
    const headers = [
      'Algorithm',
      'Status',
      'LimitReason',
      'ExecutionTimeMs',
      'NodesExpanded',
      'NodesVisited',
      'PeakMemoryBytes',
      'MemoryMeasured',
      'SolutionLength',
      'Validated',
      'Moves',
    ];
    const rows = results.map((r) => [
      ALGO_MAP[r.algorithm]?.name || r.algorithm,
      r.solved ? 'Solved' : 'Limit Reached',
      `"${(r.limitReason || '').replace(/"/g, '""')}"`,
      r.executionTimeMs.toFixed(3),
      r.nodesExpanded,
      r.nodesVisited,
      r.memoryMeasured ? r.peakMemoryBytes : 'N/A',
      r.memoryMeasured,
      r.solved ? r.solutionLength : 'N/A',
      r.validated,
      `"${(r.moves || []).join(' ')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cubemind_comparison_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartData = results.map((r) => ({
    name: ALGO_MAP[r.algorithm]?.shortName || r.algorithm,
    color: ALGO_MAP[r.algorithm]?.chartColor || '#0284c7',
    timeMs: Number(r.executionTimeMs.toFixed(2)),
    memoryKB: r.memoryMeasured ? Number((r.peakMemoryBytes / 1024).toFixed(2)) : 0,
    nodesExpanded: r.nodesExpanded,
    nodesVisited: r.nodesVisited,
    solutionMoves: r.solved ? r.solutionLength : 0,
    solved: r.solved,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Algorithm Performance Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Execute the exact same starting cube state across multiple C++ solvers and compare real measured telemetry
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!results.length}
          className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 transition shadow-sm"
        >
          <Download className="w-3.5 h-3.5 text-cyan-600" /> Export CSV
        </button>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl p-4 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {ALGORITHMS.map((a) => {
              const active = selectedAlgos.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAlgo(a.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    active
                      ? 'bg-cyan-50 border-cyan-500/70 text-cyan-800'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {a.name}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Benchmark Scramble:</span>
              <input
                type="number"
                min={1}
                max={25}
                value={benchScrambleLen}
                onChange={(e) =>
                  setBenchScrambleLen(Math.max(1, Math.min(25, Number(e.target.value) || 1)))
                }
                className="w-14 px-2 py-1 rounded bg-slate-50 border border-slate-300 text-slate-800 font-mono text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleGenerateBenchmarkScramble}
              disabled={isRunning}
              className="px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition"
            >
              <Shuffle className="w-3.5 h-3.5 text-cyan-600" /> New Scramble
            </button>
            <button
              type="button"
              onClick={handleRunComparison}
              disabled={isRunning || selectedAlgos.length === 0}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 transition shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunning ? 'Running Benchmark...' : 'Run Comparison'}
            </button>
            {isRunning && (
              <button
                type="button"
                onClick={handleStop}
                className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1"
              >
                <Square className="w-3 h-3" /> Stop
              </button>
            )}
          </div>
        </div>

        {benchMoves.length > 0 && (
          <div className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-600">
            <span className="text-slate-400 mr-2">Active Benchmark Scramble ({benchMoves.length} moves):</span>
            {benchMoves.join(' ')}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Predefined Scrambles:</span>
          {PRESET_SCRAMBLES.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={isRunning}
              onClick={() => handleApplyPreset(p)}
              className="px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition disabled:opacity-40"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-start gap-2.5 bg-cyan-50/70 border border-cyan-200 rounded-lg p-3 text-xs text-slate-700">
          <Info className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-cyan-900">Academic Note:</span> Scramble length is not
            necessarily equal to the optimal solution length. Random scrambles often contain partial
            cancellations or shortcuts in the Rubik’s Cube group, so optimal solvers (A* / IDA*) may find
            a shorter path than the scramble length, while two-phase solvers (Kociemba) prioritize speed
            and yield near-optimal solutions. BFS and DFS enforce configurable resource caps and report
            when limits are reached without solving.
          </div>
        </div>

        {error && (
          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
      </div>

      {results.length > 0 && (
        <>
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Algorithm</th>
                    <th className="py-3 px-4 font-semibold">Execution Time</th>
                    <th className="py-3 px-4 font-semibold">Nodes Expanded</th>
                    <th className="py-3 px-4 font-semibold">Nodes Visited</th>
                    <th className="py-3 px-4 font-semibold">Memory</th>
                    <th className="py-3 px-4 font-semibold">Solution Moves</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r) => (
                    <tr key={r.algorithm} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {ALGO_MAP[r.algorithm]?.name || r.algorithm}
                        </div>
                        {r.algorithm === 'KOCIEMBA' && r.solved && (
                          <div className="text-[10px] text-purple-700 font-mono">
                            P1: {r.stats?.phase1Length} · P2: {r.stats?.phase2Length}
                          </div>
                        )}
                        {r.algorithm === 'IDASTAR' && r.thresholdHistory?.length > 0 && (
                          <div className="text-[10px] text-indigo-700 font-mono">
                            {r.thresholdHistory.length} threshold iters
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800">
                        {r.executionTimeMs.toFixed(2)} ms
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800">
                        {r.nodesExpanded.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800">
                        {r.nodesVisited.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800">
                        {r.memoryMeasured ? formatBytes(r.peakMemoryBytes) : 'Unavailable'}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {r.solved ? (
                          <span className="text-cyan-700 font-semibold">{r.solutionLength}</span>
                        ) : (
                          <span className="text-slate-400">N/A (Unsolved)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {r.solved ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Solved & Verified
                          </span>
                        ) : (
                          <span
                            title={r.limitReason}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium"
                          >
                            <AlertTriangle className="w-3 h-3" /> {r.limitReason || 'Limit Reached'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {r.solved && r.moves?.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => onLoadSolutionToCube(cubeState, r)}
                            className="px-2.5 py-1 rounded bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-700 text-[11px] font-medium transition"
                          >
                            Animate in 3D
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Execution Time (ms)
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                    <YAxis stroke="#475569" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12px' }}
                    />
                    <Bar dataKey="timeMs" name="Time (ms)" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Peak Search / Table Memory (KB)
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                    <YAxis stroke="#475569" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12px' }}
                    />
                    <Bar dataKey="memoryKB" name="Memory (KB)" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Nodes Explored (Visited vs Expanded)
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                    <YAxis stroke="#475569" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="nodesVisited" name="Nodes Visited" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="nodesExpanded" name="Nodes Expanded" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Solution Length (Moves, Solved Only)
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.filter((d) => d.solved)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                    <YAxis stroke="#475569" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12px' }}
                    />
                    <Bar dataKey="solutionMoves" name="Moves" radius={[6, 6, 0, 0]}>
                      {chartData
                        .filter((d) => d.solved)
                        .map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
