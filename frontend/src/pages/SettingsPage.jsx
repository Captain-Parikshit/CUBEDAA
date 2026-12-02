import React from 'react';
import { Volume2, VolumeX, Music, Sliders, RotateCcw } from 'lucide-react';
import { ALGORITHMS } from '../data/algorithmsMeta.js';

export default function SettingsPage({
  soundEnabled,
  setSoundEnabled,
  volume,
  setVolume,
  ambience,
  setAmbience,
  defaultSpeedMs,
  setDefaultSpeedMs,
  limits,
  setLimits,
  onResetLimits,
}) {
  const updateLimit = (algoId, field, value) => {
    setLimits((prev) => ({
      ...prev,
      [algoId]: {
        ...prev[algoId],
        [field]: Number(value),
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Settings & Solver Resource Limits
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure Web Audio feedback, 3D animation pacing, and search bounds for BFS, DFS, A*, IDA*, and Kociemba
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-cyan-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            Audio & Sound Effects
          </h2>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-700">Enable Cube Rotation & UI Sounds</span>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`px-3 py-1 rounded-full font-medium border transition ${
                soundEnabled
                  ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              {soundEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Master Volume</span>
              <span className="font-mono font-semibold text-slate-900">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-cyan-600"
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
            <span className="text-slate-700 flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-purple-600" /> Subtle Background Ambience
            </span>
            <button
              type="button"
              onClick={() => setAmbience(!ambience)}
              className={`px-3 py-1 rounded-full font-medium border transition ${
                ambience
                  ? 'bg-purple-50 border-purple-300 text-purple-800'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              {ambience ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            Default Animation Speed
          </h2>
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Move Turn Duration</span>
              <span className="font-mono font-semibold text-cyan-700">{defaultSpeedMs} ms / move</span>
            </div>
            <input
              type="range"
              min={70}
              max={650}
              step={10}
              value={720 - defaultSpeedMs}
              onChange={(e) => setDefaultSpeedMs(720 - Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Slow (650ms)</span>
              <span>Fast (70ms)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Configurable Solver Search Limits
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Prevents exponential runaway for BFS/DFS and sets safety bounds for A*, IDA*, and Kociemba
            </p>
          </div>
          <button
            type="button"
            onClick={onResetLimits}
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {ALGORITHMS.map((algo) => {
            const cfg = limits[algo.id] || algo.defaultLimits;
            return (
              <div
                key={algo.id}
                className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-center"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900">{algo.name}</div>
                  <div className="text-[10px] text-slate-500">{algo.tier}</div>
                </div>
                <label className="text-[11px] text-slate-600">
                  Max Depth
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={cfg.maxDepth}
                    onChange={(e) => updateLimit(algo.id, 'maxDepth', e.target.value)}
                    className="mt-1 w-full px-2 py-1 rounded bg-white border border-slate-300 text-slate-900 font-mono text-xs"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Max Nodes
                  <input
                    type="number"
                    min={1000}
                    max={20000000}
                    step={50000}
                    value={cfg.maxNodes}
                    onChange={(e) => updateLimit(algo.id, 'maxNodes', e.target.value)}
                    className="mt-1 w-full px-2 py-1 rounded bg-white border border-slate-300 text-slate-900 font-mono text-xs"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Max Memory (MB)
                  <input
                    type="number"
                    min={16}
                    max={1536}
                    step={32}
                    value={cfg.maxMemoryMB}
                    onChange={(e) => updateLimit(algo.id, 'maxMemoryMB', e.target.value)}
                    className="mt-1 w-full px-2 py-1 rounded bg-white border border-slate-300 text-slate-900 font-mono text-xs"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Timeout (ms)
                  <input
                    type="number"
                    min={500}
                    max={60000}
                    step={500}
                    value={cfg.timeoutMs}
                    onChange={(e) => updateLimit(algo.id, 'timeoutMs', e.target.value)}
                    className="mt-1 w-full px-2 py-1 rounded bg-white border border-slate-300 text-slate-900 font-mono text-xs"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
