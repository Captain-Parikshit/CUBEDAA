import React, { useState, useCallback, useEffect, useRef, Suspense, lazy } from 'react';
import {
  LayoutDashboard,
  Box,
  GitCompare,
  BookOpen,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
  Cpu,
} from 'lucide-react';
import SearchMetrics from './components/SearchMetrics.jsx';
import RubiksCube3D from './components/RubiksCube3D.jsx';
import ManualControlsPanel from './components/ManualControlsPanel.jsx';
import AlgorithmSelectorCard from './components/AlgorithmSelectorCard.jsx';
import SolvePlaybackBar from './components/SolvePlaybackBar.jsx';
import { ALGORITHMS } from './data/algorithmsMeta.js';
import { checkHealth, solveCube, cancelSolver } from './api/solverApi.js';
import {
  SOLVED_STATE,
  applyMove,
  applyMoves,
  generateLocalScramble,
  invertMoveNotation,
  isSolvedState,
} from './cube/cubeModel.js';
import { soundEngine } from './utils/soundEngine.js';

const SolutionHistoryPage = lazy(() => import('./pages/SolutionHistoryPage.jsx'));
const MultiCubePage = lazy(() => import('./pages/MultiCubePage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage.jsx'));
const LearningPage = lazy(() => import('./pages/LearningPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

function buildDefaultLimits() {
  const map = {};
  for (const a of ALGORITHMS) {
    map[a.id] = { ...a.defaultLimits };
  }
  return map;
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'cube', label: 'Interactive Cube', icon: Box },
  { id: 'multi', label: 'Multi-size Cube Lab', icon: Box },
  { id: 'compare', label: 'Algorithm Comparison', icon: GitCompare },
  { id: 'history', label: 'Solution History', icon: BookOpen },
  { id: 'learn', label: 'Algorithm Learning', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function App() {
  const [page, setPage] = useState('cube');
  const [engineHealth, setEngineHealth] = useState(null);

  const [cubeState, setCubeState] = useState(SOLVED_STATE);
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [scrambleLength, setScrambleLength] = useState(10);
  const [lastScrambleMoves, setLastScrambleMoves] = useState([]);

  const [moveQueue, setMoveQueue] = useState([]);
  const [activeMove, setActiveMove] = useState(null);
  const animSeqRef = useRef(0);

  const [selectedAlgo, setSelectedAlgo] = useState('KOCIEMBA');
  const [limits, setLimits] = useState(buildDefaultLimits);
  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [solutionRecords, setSolutionRecords] = useState(() => {
    try {
      const records = JSON.parse(localStorage.getItem('cubemind.history.v1') || '[]');
      return Array.isArray(records) ? records.filter(r => r && typeof r.state === 'string' && r.result && typeof r.id === 'string').slice(0,100) : [];
    } catch { return []; }
  });
  const [historyStorageError, setHistoryStorageError] = useState(false);
  useEffect(() => {
    try { localStorage.setItem('cubemind.history.v1', JSON.stringify(solutionRecords)); setHistoryStorageError(false); }
    catch { setHistoryStorageError(true); }
  }, [solutionRecords]);
  const [comparisonResults, setComparisonResults] = useState([]);
  const abortControllerRef = useRef(null);

  const [playbackSession, setPlaybackSession] = useState(null);
  const [speedMs, setSpeedMs] = useState(220);
  const [defaultSpeedMs, setDefaultSpeedMs] = useState(220);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.45);
  const [ambience, setAmbience] = useState(false);

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    soundEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    soundEngine.setAmbience(ambience);
  }, [ambience]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await checkHealth();
        if (active) setEngineHealth(res);
      } catch {
        if (active) setEngineHealth({ ok: false });
      }
    };
    poll();
    const t = setInterval(poll, 10000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (!activeMove && moveQueue.length > 0) {
      setActiveMove(moveQueue[0]);
      setMoveQueue((prev) => prev.slice(1));
    }
  }, [activeMove, moveQueue]);

  useEffect(() => {
    if (!playbackSession || !playbackSession.isPlaying) return;
    if (activeMove || moveQueue.length > 0) return;

    const { moves, stepIndex, fastForward } = playbackSession;
    if (stepIndex >= moves.length) {
      setPlaybackSession((prev) => (prev ? { ...prev, isPlaying: false, fastForward: false } : null));
      soundEngine.playSolved();
      return;
    }

    const nextMove = moves[stepIndex];
    const dur = fastForward ? 65 : speedMs;
    setActiveMove({
      id: ++animSeqRef.current,
      notation: nextMove,
      kind: 'playback-forward',
      durationMs: dur,
    });
  }, [playbackSession, activeMove, moveQueue.length, speedMs]);

  const handleMoveComplete = useCallback((completed) => {
    setCubeState((prev) => applyMove(prev, completed.notation));

    if (completed.kind === 'manual') {
      setHistory((prev) => [...prev, completed.notation]);
      setRedoStack([]);
    } else if (completed.kind === 'playback-forward') {
      setPlaybackSession((prev) => {
        if (!prev) return null;
        const nextIdx = Math.min(prev.moves.length, prev.stepIndex + 1);
        const done = nextIdx >= prev.moves.length;
        if (done) {
          soundEngine.playSolved();
        }
        return {
          ...prev,
          stepIndex: nextIdx,
          isPlaying: done ? false : prev.isPlaying,
          fastForward: done ? false : prev.fastForward,
        };
      });
    } else if (completed.kind === 'playback-back') {
      setPlaybackSession((prev) =>
        prev ? { ...prev, stepIndex: Math.max(0, prev.stepIndex - 1), isPlaying: false } : null
      );
    }

    setActiveMove(null);
  }, []);

  const clearPlayback = useCallback(() => {
    setPlaybackSession(null);
    setMoveQueue([]);
    setActiveMove(null);
  }, []);

  const enqueueManualMove = useCallback(
    (notation) => {
      if (isSolving || playbackSession?.isPlaying) return;
      if (playbackSession) setPlaybackSession(null);
      setSolveError('');
      setMoveQueue((prev) => [
        ...prev,
        { id: ++animSeqRef.current, notation, kind: 'manual', durationMs: 185 },
      ]);
    },
    [isSolving, playbackSession]
  );

  const handleUndo = useCallback(() => {
    if (activeMove || moveQueue.length > 0 || history.length === 0 || isSolving) return;
    if (playbackSession) setPlaybackSession(null);
    const last = history[history.length - 1];
    const inv = invertMoveNotation(last);
    setHistory((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
    setActiveMove({ id: ++animSeqRef.current, notation: inv, kind: 'undo', durationMs: 165 });
  }, [activeMove, moveQueue.length, history, isSolving, playbackSession]);

  const handleRedo = useCallback(() => {
    if (activeMove || moveQueue.length > 0 || redoStack.length === 0 || isSolving) return;
    if (playbackSession) setPlaybackSession(null);
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, next]);
    setActiveMove({ id: ++animSeqRef.current, notation: next, kind: 'redo', durationMs: 165 });
  }, [activeMove, moveQueue.length, redoStack, isSolving, playbackSession]);

  const handleReset = useCallback(() => {
    if (isSolving) return;
    soundEngine.playClick();
    clearPlayback();
    setCubeState(SOLVED_STATE);
    setHistory([]);
    setRedoStack([]);
    setLastScrambleMoves([]);
    setSolveError('');
  }, [isSolving, clearPlayback]);

  const handleScramble = useCallback(
    (lenOverride) => {
      if (isSolving) return;
      soundEngine.playClick();
      clearPlayback();
      const len = typeof lenOverride === 'number' ? lenOverride : scrambleLength;
      const { moves, state } = generateLocalScramble(len);
      setCubeState(state);
      setHistory(moves);
      setRedoStack([]);
      setLastScrambleMoves(moves);
      setSolveError('');
    },
    [isSolving, scrambleLength, clearPlayback]
  );

  const handleSolve = useCallback(async () => {
    if (activeMove || moveQueue.length > 0 || isSolving) return;
    soundEngine.playClick();
    setSolveError('');

    if (isSolvedState(cubeState)) {
      setLastResult({
        algorithm: selectedAlgo,
        solved: true,
        validated: true,
        moves: [],
        solutionLength: 0,
        executionTimeMs: 0,
        nodesExpanded: 0,
        nodesVisited: 1,
        peakMemoryBytes: 0,
        memoryMeasured: true,
      });
      return;
    }

    const startSnapshot = cubeState;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsSolving(true);

    try {
      const res = await solveCube({
        state: startSnapshot,
        algorithm: selectedAlgo,
        limits: limits[selectedAlgo],
        signal: controller.signal,
      });
      setLastResult(res);
      const record = { id: globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random(), createdAt: new Date().toISOString(), state: startSnapshot, result: res };
      setSolutionRecords(prev => [record, ...prev].slice(0,100));

      if (res.solved && res.validated && res.moves?.length > 0) {
        setPlaybackSession({
          startState: startSnapshot,
          moves: res.moves,
          stepIndex: 0,
          isPlaying: true,
          fastForward: false,
        });
      } else if (!res.solved) {
        setSolveError(res.limitReason || res.errorMessage || 'Solver did not find a solution within limits.');
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setSolveError(err.message);
      }
    } finally {
      setIsSolving(false);
    }
  }, [activeMove, moveQueue.length, isSolving, cubeState, selectedAlgo, limits]);

  const handleCancelSolve = useCallback(async () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    await cancelSolver().catch(() => {});
    setIsSolving(false);
    setSolveError('Solver cancelled by user.');
  }, []);

  const handlePlayPause = useCallback(() => {
    if (!playbackSession) return;
    soundEngine.playClick();
    if (playbackSession.stepIndex >= playbackSession.moves.length) {
      setMoveQueue([]);
      setActiveMove(null);
      setCubeState(playbackSession.startState);
      setPlaybackSession((prev) =>
        prev ? { ...prev, stepIndex: 0, isPlaying: true, fastForward: false } : null
      );
      return;
    }
    setPlaybackSession((prev) =>
      prev ? { ...prev, isPlaying: !prev.isPlaying, fastForward: false } : null
    );
  }, [playbackSession]);

  const handleStepForward = useCallback(() => {
    if (!playbackSession || activeMove || moveQueue.length > 0) return;
    const { moves, stepIndex } = playbackSession;
    if (stepIndex >= moves.length) return;
    setPlaybackSession((prev) => (prev ? { ...prev, isPlaying: false, fastForward: false } : null));
    setActiveMove({
      id: ++animSeqRef.current,
      notation: moves[stepIndex],
      kind: 'playback-forward',
      durationMs: Math.min(200, speedMs),
    });
  }, [playbackSession, activeMove, moveQueue.length, speedMs]);

  const handleStepBack = useCallback(() => {
    if (!playbackSession || activeMove || moveQueue.length > 0) return;
    const { moves, stepIndex } = playbackSession;
    if (stepIndex <= 0) return;
    setPlaybackSession((prev) => (prev ? { ...prev, isPlaying: false, fastForward: false } : null));
    const inv = invertMoveNotation(moves[stepIndex - 1]);
    setActiveMove({
      id: ++animSeqRef.current,
      notation: inv,
      kind: 'playback-back',
      durationMs: Math.min(200, speedMs),
    });
  }, [playbackSession, activeMove, moveQueue.length, speedMs]);

  const handleRestartAnimation = useCallback(() => {
    if (!playbackSession || activeMove) return;
    soundEngine.playClick();
    setMoveQueue([]);
    setCubeState(playbackSession.startState);
    setPlaybackSession((prev) =>
      prev ? { ...prev, stepIndex: 0, isPlaying: false, fastForward: false } : null
    );
  }, [playbackSession, activeMove]);

  const handleFastForward = useCallback(() => {
    if (!playbackSession) return;
    soundEngine.playClick();
    if (playbackSession.fastForward) {
      setMoveQueue([]);
      setActiveMove(null);
      setCubeState(applyMoves(playbackSession.startState, playbackSession.moves));
      setPlaybackSession((prev) =>
        prev ? { ...prev, stepIndex: prev.moves.length, isPlaying: false, fastForward: false } : null
      );
      soundEngine.playSolved();
    } else {
      setPlaybackSession((prev) =>
        prev ? { ...prev, isPlaying: true, fastForward: true } : null
      );
    }
  }, [playbackSession]);

  const handleLoadSolutionToCube = useCallback((startState, resultObj) => {
    setMoveQueue([]);
    setActiveMove(null);
    setCubeState(startState);
    setLastResult(resultObj);
    setSelectedAlgo(resultObj.algorithm);
    setPlaybackSession({
      startState,
      moves: resultObj.moves,
      stepIndex: 0,
      isPlaying: true,
      fastForward: false,
    });
    setPage('cube');
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (page !== 'cube') return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (['U', 'D', 'L', 'R', 'F', 'B'].includes(key)) {
        e.preventDefault();
        const notation = e.shiftKey ? `${key}'` : key;
        enqueueManualMove(notation);
      } else if (e.code === 'Space' && playbackSession) {
        e.preventDefault();
        handlePlayPause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, enqueueManualMove, playbackSession, handlePlayPause, handleUndo, handleRedo]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/90 flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-slate-200/90 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm">
                <Box className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-slate-900">CubeMind</div>
                <div className="text-[10px] text-slate-500">3D Solver Platform</div>
              </div>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setPage(item.id);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                    active
                      ? 'bg-cyan-50 text-cyan-800 border border-cyan-200 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-200/90 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> C++ Engine
            </span>
            <span className={engineHealth?.ok ? 'text-emerald-600 font-mono font-semibold' : 'text-amber-600 font-mono'}>
              {engineHealth?.ok ? 'Online' : 'Connecting'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-center justify-between transition"
          >
            <span>Sound Effects</span>
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-cyan-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 lg:p-6 overflow-y-auto">
        <Suspense
          fallback={
            <div className="p-8 text-xs text-slate-500 font-mono">Loading view...</div>
          }
        >
          {page === 'dashboard' && (
            <DashboardPage
              solutionRecords={solutionRecords}
              cubeState={cubeState}
              selectedAlgo={selectedAlgo}
              lastResult={lastResult}
              comparisonResults={comparisonResults}
              engineHealth={engineHealth}
              onNavigate={setPage}
              onQuickScramble={() => {
                handleScramble(10);
                setPage('cube');
              }}
            />
          )}

          {page === 'cube' && (
            <div className="max-w-[1440px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-7 flex flex-col gap-4">
                <div className="flex items-center justify-between bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900">3D Interactive Cube</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                        isSolvedState(cubeState)
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {isSolvedState(cubeState) ? 'Solved' : 'Scrambled'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    className="lg:hidden p-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700"
                  >
                    {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-600" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                </div>

                <div className="h-[460px] xl:h-[540px]">
                  <RubiksCube3D
                    cubeState={cubeState}
                    activeMove={activeMove}
                    durationMs={speedMs}
                    onMoveComplete={handleMoveComplete}
                    onMoveSound={(m) => soundEngine.playMove(m)}
                  />
                </div>

                {solveError && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-xs">
                    {solveError}
                  </div>
                )}

                {playbackSession && (
                  <SolvePlaybackBar
                    moves={playbackSession.moves}
                    stepIndex={playbackSession.stepIndex}
                    isPlaying={playbackSession.isPlaying}
                    isAnimating={Boolean(activeMove)}
                    speedMs={speedMs}
                    setSpeedMs={setSpeedMs}
                    onPlayPause={handlePlayPause}
                    onStepForward={handleStepForward}
                    onStepBack={handleStepBack}
                    onRestart={handleRestartAnimation}
                    onFastForward={handleFastForward}
                  />
                )}
              </div>

              <div className="xl:col-span-5 space-y-4">
                <AlgorithmSelectorCard
                  selectedAlgo={selectedAlgo}
                  setSelectedAlgo={setSelectedAlgo}
                  onSolve={handleSolve}
                  onCancel={handleCancelSolve}
                  isSolving={isSolving}
                  lastResult={lastResult}
                  limits={limits}
                  disabled={Boolean(activeMove) || playbackSession?.isPlaying}
                />

                <SearchMetrics result={lastResult} />
                <ManualControlsPanel
                  cubeState={cubeState}
                  onMove={enqueueManualMove}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onReset={handleReset}
                  onScramble={() => handleScramble()}
                  scrambleLength={scrambleLength}
                  setScrambleLength={setScrambleLength}
                  canUndo={history.length > 0}
                  canRedo={redoStack.length > 0}
                  disabled={isSolving || Boolean(playbackSession?.isPlaying)}
                  lastScrambleMoves={lastScrambleMoves}
                />
              </div>
            </div>
          )}

          {page === 'compare' && (
            <ComparisonPage
              cubeState={cubeState}
              setCubeState={(newState) => {
                clearPlayback();
                setCubeState(newState);
              }}
              limits={limits}
              results={comparisonResults}
              setResults={setComparisonResults}
              onLoadSolutionToCube={handleLoadSolutionToCube}
            />
          )}

          {page === 'multi' && <MultiCubePage />}

          {page === 'history' && <>
            {historyStorageError && <p className="text-sm text-amber-700">Browser storage unavailable; export your records before closing.</p>}
            <SolutionHistoryPage records={solutionRecords} onClear={()=>setSolutionRecords([])} onReplay={(state,result)=>{
              if (isSolving) return;
              try {
                if (!result.validated || !result.solved || !isSolvedState(applyMoves(state,result.moves))) throw new Error('Invalid saved solution');
                setHistory([]); setRedoStack([]); setLastScrambleMoves([]);
                handleLoadSolutionToCube(state,result);
              } catch { setPage('cube'); setSolveError('Saved solution failed replay validation.'); }
            }} />
          </>}

          {page === 'learn' && <LearningPage />}

          {page === 'settings' && (
            <SettingsPage
              soundEnabled={soundEnabled}
              setSoundEnabled={setSoundEnabled}
              volume={volume}
              setVolume={setVolume}
              ambience={ambience}
              setAmbience={setAmbience}
              defaultSpeedMs={defaultSpeedMs}
              setDefaultSpeedMs={(ms) => {
                setDefaultSpeedMs(ms);
                setSpeedMs(ms);
              }}
              limits={limits}
              setLimits={setLimits}
              onResetLimits={() => setLimits(buildDefaultLimits())}
            />
          )}
        </Suspense>
      </main>
    </div>
  );
}
