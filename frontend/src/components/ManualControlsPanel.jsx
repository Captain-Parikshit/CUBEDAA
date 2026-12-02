import React from 'react';
import { Undo2, Redo2, RotateCcw, Shuffle } from 'lucide-react';
import { COLOR_HEX } from '../cube/cubeModel.js';

const FACES = [
  { key: 'U', label: 'Up (W)', dot: 'bg-slate-200 border border-slate-400' },
  { key: 'D', label: 'Down (Y)', dot: 'bg-yellow-400' },
  { key: 'L', label: 'Left (G)', dot: 'bg-green-600' },
  { key: 'R', label: 'Right (B)', dot: 'bg-blue-600' },
  { key: 'F', label: 'Front (R)', dot: 'bg-red-600' },
  { key: 'B', label: 'Back (O)', dot: 'bg-orange-500' },
];

const MiniFace = React.memo(function MiniFace({ state, faceIdx, title }) {
  const start = faceIdx * 9;
  const cells = state.slice(start, start + 9).split('');
  return (
    <div className="flex flex-col items-center gap-0.5" title={title}>
      <div className="grid grid-cols-3 gap-[2px] p-[2px] bg-slate-800 rounded border border-slate-300">
        {cells.map((ch, i) => (
          <div
            key={i}
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: COLOR_HEX[ch] || '#cbd5e1' }}
          />
        ))}
      </div>
      <span className="text-[9px] font-mono text-slate-500">{title}</span>
    </div>
  );
});

export default function ManualControlsPanel({
  cubeState,
  onMove,
  onUndo,
  onRedo,
  onReset,
  onScramble,
  scrambleLength,
  setScrambleLength,
  canUndo,
  canRedo,
  disabled,
  lastScrambleMoves,
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Cube Operations
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={disabled || !canUndo}
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={disabled || !canRedo}
              title="Redo (Ctrl+Y)"
              className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={disabled}
              title="Reset to Solved"
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-medium flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span>Scramble Length</span>
              <span className="font-mono font-semibold text-cyan-700">{scrambleLength} moves</span>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              value={scrambleLength}
              onChange={(e) => setScrambleLength(Number(e.target.value))}
              disabled={disabled}
              className="w-full accent-cyan-600 cursor-pointer"
            />
          </div>
          <button
            type="button"
            onClick={onScramble}
            disabled={disabled}
            className="px-3.5 py-2 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-700 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-40"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Scramble
          </button>
        </div>

        {lastScrambleMoves?.length > 0 && (
          <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600 break-words">
            <span className="text-slate-400 mr-1.5">Scramble:</span>
            {lastScrambleMoves.join(' ')}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl p-4 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Manual Face Rotations
          </h3>
          <span className="text-[10px] text-slate-400">CW · CCW · 180°</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {FACES.map((f) => (
            <div
              key={f.key}
              className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5"
            >
              <div className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${f.dot}`} />
                <span className="text-xs font-semibold text-slate-700">{f.key}</span>
              </div>
              <div className="flex items-center gap-1">
                {[f.key, `${f.key}'`, `${f.key}2`].map((move) => (
                  <button
                    key={move}
                    type="button"
                    disabled={disabled}
                    onClick={() => onMove(move)}
                    className="w-7 h-6 rounded text-[11px] font-mono bg-white hover:bg-slate-100 border border-slate-300/80 text-slate-800 disabled:opacity-40 transition shadow-2xs"
                  >
                    {move}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            2D State Net (Synced)
          </h3>
          <span className="text-[10px] font-mono text-slate-400">54-sticker bitboard</span>
        </div>
        <div className="flex flex-col items-center gap-1.5 py-1">
          <MiniFace state={cubeState} faceIdx={0} title="U" />
          <div className="flex gap-1.5">
            <MiniFace state={cubeState} faceIdx={1} title="L" />
            <MiniFace state={cubeState} faceIdx={2} title="F" />
            <MiniFace state={cubeState} faceIdx={3} title="R" />
            <MiniFace state={cubeState} faceIdx={4} title="B" />
          </div>
          <MiniFace state={cubeState} faceIdx={5} title="D" />
        </div>
      </div>
    </div>
  );
}
