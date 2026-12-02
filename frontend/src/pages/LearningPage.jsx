import React, { useState, useEffect } from 'react';
import { BookOpen, Check, X } from 'lucide-react';
import { ALGORITHMS, ALGO_MAP } from '../data/algorithmsMeta.js';

function AlgorithmDiagram({ algoId }) {
  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    setStep(0);
  }, [algoId]);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setStep((s) => (s + 1) % 4);
    }, 1600);
    return () => clearInterval(timer);
  }, [autoPlay, algoId]);

  if (algoId === 'ASTAR') {
    const stages = [
      { label: 'Push Start (g=0, h=4, f=4)', active: [0], pruned: [] },
      { label: 'Expand Root → Queue ordered by f=g+h', active: [0, 1, 2], pruned: [] },
      { label: 'Pick min f=4 child (g=1, h=3), defer f=6 sibling', active: [1, 3], pruned: [2] },
      { label: 'Reach Solved State (g=4, h=0, f=4)', active: [1, 3, 4], pruned: [2] },
    ];
    const cur = stages[step];
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-medium text-cyan-700">{cur.label}</span>
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            {autoPlay ? 'Pause' : 'Animate'}
          </button>
        </div>
        <svg viewBox="0 0 420 155" className="w-full h-40">
          <line x1="210" y1="28" x2="120" y2="75" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="210" y1="28" x2="300" y2="75" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="120" y1="75" x2="120" y2="125" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="120" y1="125" x2="210" y2="125" stroke="#cbd5e1" strokeWidth="2" />
          {[
            { x: 210, y: 28, text: 'f=0+4', id: 0 },
            { x: 120, y: 75, text: 'f=1+3', id: 1 },
            { x: 300, y: 75, text: 'f=1+5', id: 2 },
            { x: 120, y: 125, text: 'f=2+2', id: 3 },
            { x: 210, y: 125, text: 'Goal', id: 4 },
          ].map((n) => {
            const isAct = cur.active.includes(n.id);
            const isPruned = cur.pruned.includes(n.id);
            return (
              <g key={n.id}>
                <rect
                  x={n.x - 32}
                  y={n.y - 14}
                  width="64"
                  height="28"
                  rx="8"
                  fill={isAct ? '#ecfeff' : isPruned ? '#f1f5f9' : '#ffffff'}
                  stroke={isAct ? '#0891b2' : isPruned ? '#94a3b8' : '#cbd5e1'}
                  strokeWidth="2"
                />
                <text
                  x={n.x}
                  y={n.y + 4}
                  textAnchor="middle"
                  fill={isAct ? '#155e75' : '#475569'}
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {n.text}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (algoId === 'IDASTAR') {
    const iters = [
      { threshold: 6, note: 'Iter 1 (T=6): Prune branches with f > 6 → next min f = 7' },
      { threshold: 7, note: 'Iter 2 (T=7): Deepen to f <= 7 → next min f = 8' },
      { threshold: 8, note: 'Iter 3 (T=8): Goal found at depth 8 with O(d) stack memory!' },
      { threshold: 8, note: 'Iter 3 complete: Peak memory ≈ 1.5 KB (no open/closed hash maps)' },
    ];
    const cur = iters[step];
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-medium text-indigo-700">{cur.note}</span>
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            {autoPlay ? 'Pause' : 'Animate'}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3 pt-2">
          {[6, 7, 8].map((t, idx) => {
            const active = cur.threshold === t;
            const passed = cur.threshold > t;
            return (
              <div
                key={t}
                className={`rounded-lg p-3 border text-center transition ${
                  active
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-900'
                    : passed
                    ? 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="text-[11px] font-mono">Threshold f ≤ {t}</div>
                <div className="text-xs font-semibold mt-1">
                  {idx === 2 && active ? 'Solved!' : passed ? 'Exceeded → Cutoff' : active ? 'DFS Searching' : 'Pending'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (algoId === 'KOCIEMBA') {
    const phases = [
      { idx: 0, title: 'G₀ (Full Cube Space: 4.3×10¹⁹ states)', desc: 'Initial scramble (arbitrary twist, flip, slice)' },
      { idx: 1, title: 'Phase 1 IDA* (<U,D,L,R,F,B>)', desc: 'Drive twist=0, flip=0, UDslice=0 using Slice×Flip & Slice×Twist tables' },
      { idx: 2, title: 'G₁ Subgroup (1.95×10¹⁰ states)', desc: 'Only <U, D, R2, L2, F2, B2> moves needed from here' },
      { idx: 3, title: 'Phase 2 IDA* → Solved State (I)', desc: 'Solve cornerPerm, udEdgePerm & slicePerm in milliseconds' },
    ];
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-medium text-purple-700">{phases[step].title}</span>
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            {autoPlay ? 'Pause' : 'Animate'}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {phases.map((p) => (
            <div
              key={p.idx}
              className={`p-2.5 rounded-lg border text-[11px] transition ${
                step === p.idx
                  ? 'bg-purple-50 border-purple-400 text-purple-950'
                  : step > p.idx
                  ? 'bg-white border-purple-200 text-slate-700'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <div className="font-semibold">{p.idx === 0 ? 'Start G₀' : p.idx === 1 ? 'Phase 1' : p.idx === 2 ? 'Subgroup G₁' : 'Phase 2 → I'}</div>
              <div className="mt-1 text-[10px] opacity-85">{p.desc}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (algoId === 'BFS') {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-medium text-amber-700">
            Level {step}: ~{Math.round(Math.pow(13.34, step)).toLocaleString()} frontier states in FIFO Queue
          </span>
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            {autoPlay ? 'Pause' : 'Animate'}
          </button>
        </div>
        <div className="space-y-1.5">
          {[0, 1, 2, 3].map((lvl) => (
            <div key={lvl} className="flex items-center gap-2 text-[11px]">
              <span className="w-14 font-mono text-slate-600">Depth {lvl}</span>
              <div className="flex-1 bg-slate-200 rounded h-4 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    lvl <= step ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                  style={{ width: `${Math.min(100, Math.pow(3.2, lvl) * 3)}%` }}
                />
              </div>
              <span className="w-20 text-right font-mono text-slate-600">
                {lvl === 0 ? '1' : lvl === 1 ? '18' : lvl === 2 ? '243' : '3,240'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-medium text-rose-700">
          Stack Depth {step + 1} / maxDepth (backtracks when limit reached)
        </span>
        <button
          type="button"
          onClick={() => setAutoPlay((p) => !p)}
          className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
        >
          {autoPlay ? 'Pause' : 'Animate'}
        </button>
      </div>
      <div className="flex items-center gap-2">
        {[0, 1, 2, 3].map((d) => (
          <div
            key={d}
            className={`flex-1 p-2.5 rounded-lg border text-center text-xs font-mono transition ${
              d <= step
                ? 'bg-rose-50 border-rose-400 text-rose-900 font-semibold'
                : 'bg-white border-slate-200 text-slate-400'
            }`}
          >
            d={d + 1}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LearningPage() {
  const [selectedId, setSelectedId] = useState('ASTAR');
  const algo = ALGO_MAP[selectedId];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Algorithm Architecture & Learning Center
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Detailed theoretical and implementation breakdown of all five Rubik’s Cube solvers in CubeMind
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ALGORITHMS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setSelectedId(a.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition flex items-center gap-2 shadow-sm ${
              a.id === selectedId
                ? 'bg-cyan-50 border-cyan-500/70 text-cyan-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {a.name}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-semibold text-slate-900">{algo.name}</h2>
              <span className={`text-xs px-2 py-0.5 rounded border font-medium ${algo.badgeClass}`}>
                {algo.tier}
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-1">{algo.tagline}</p>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-cyan-800 font-semibold">
            {algo.formula}
          </div>
        </div>

        <AlgorithmDiagram algoId={algo.id} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-700">
              Working Principle
            </h3>
            <p className="text-xs leading-relaxed text-slate-700">{algo.principle}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              Rubik’s Cube Application
            </h3>
            <p className="text-xs leading-relaxed text-slate-700">{algo.cubeApplication}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-700">
              Data Structures Used
            </h3>
            <ul className="space-y-1 text-xs text-slate-700">
              {algo.dataStructures.map((ds) => (
                <li key={ds} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                  {ds}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Time & Space Complexity
            </h3>
            <p className="text-xs text-slate-700">
              <span className="text-slate-900 font-semibold">Time: </span>
              {algo.timeComplexity}
            </p>
            <p className="text-xs text-slate-700">
              <span className="text-slate-900 font-semibold">Space: </span>
              {algo.spaceComplexity}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Advantages
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {algo.advantages.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Disadvantages & Tradeoffs
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {algo.disadvantages.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <X className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
