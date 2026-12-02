import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  FastForward,
  CheckCircle2,
} from 'lucide-react';

export default function SolvePlaybackBar({
  moves,
  stepIndex,
  isPlaying,
  isAnimating,
  speedMs,
  setSpeedMs,
  onPlayPause,
  onStepForward,
  onStepBack,
  onRestart,
  onFastForward,
}) {
  if (!moves || moves.length === 0) return null;

  const total = moves.length;
  const pct = Math.round((stepIndex / total) * 100);
  const finished = stepIndex >= total;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Solution Playback
          </span>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-cyan-700 font-semibold">
            {stepIndex} / {total} moves
          </span>
          {finished && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3 h-3" /> Completed
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>Speed</span>
          <input
            type="range"
            min={70}
            max={650}
            step={10}
            value={720 - speedMs}
            onChange={(e) => setSpeedMs(720 - Number(e.target.value))}
            className="w-24 accent-cyan-600 cursor-pointer"
          />
          <span className="font-mono text-[11px] text-slate-700 w-12 text-right">
            {speedMs}ms
          </span>
        </div>
      </div>

      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-500 to-indigo-600 transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            disabled={isAnimating}
            title="Restart to scrambled state"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 disabled:opacity-40 text-xs flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
          <button
            type="button"
            onClick={onStepBack}
            disabled={isAnimating || stepIndex <= 0}
            title="Previous move"
            className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 disabled:opacity-40 transition"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPlayPause}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center gap-1.5 transition shadow-sm"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> {stepIndex > 0 && !finished ? 'Resume' : 'Play'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            disabled={isAnimating || finished}
            title="Next move"
            className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 disabled:opacity-40 transition"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onFastForward}
            disabled={finished}
            title="Fast-forward to solved"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 disabled:opacity-40 text-xs flex items-center gap-1 transition"
          >
            <FastForward className="w-3.5 h-3.5" /> Fast-Forward
          </button>
        </div>

        <div className="text-xs font-mono text-slate-500">
          {stepIndex < total ? (
            <>
              Next: <span className="text-cyan-700 font-semibold">{moves[stepIndex]}</span>
            </>
          ) : (
            <span className="text-emerald-600 font-semibold">Solved!</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1 max-h-24 overflow-y-auto">
        {moves.map((mv, i) => {
          const isCurrent = i === stepIndex;
          const isDone = i < stepIndex;
          return (
            <span
              key={`${i}_${mv}`}
              className={`px-2 py-0.5 rounded text-xs font-mono border transition ${
                isCurrent
                  ? 'bg-cyan-100 border-cyan-500 text-cyan-900 font-semibold ring-1 ring-cyan-400/50'
                  : isDone
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              {mv}
            </span>
          );
        })}
      </div>
    </div>
  );
}
