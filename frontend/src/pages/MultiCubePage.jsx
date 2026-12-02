import {solveLargeCube} from '../cube/reductionPipeline.js';
import {inspectParity,tryParityCorrection} from '../cube/parity.js';
import React, {useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {solvedState,applySizedMoves,invertSizedMove} from '../cube/sizedCubeModel.js';

import {inspectReduction,projectReducedCube,validateLargeSolution} from '../cube/reduction.js';
import {solveCube} from '../api/solverApi.js';
import {COLOR_HEX} from '../cube/cubeModel.js';

function Stickers({size,state,move,onComplete,duration}) {
  const m=size-1, spacing=2.8/size;
  const fixed=[], turning=[], pivot=React.useRef(null), elapsed=React.useRef(0), finished=React.useRef(false);
  const match=move&&/^([2-4]?)([ULFRBD])(w?)(2|')?$/.exec(move);
  const axis=match?({U:1,D:1,L:0,R:0,F:2,B:2})[match[2]]:0;
  const sign=match&&'URF'.includes(match[2])?1:-1;
  const width=match?.[3]?Number(match[1]||2):1;
  const angle=match?-sign*Math.PI/2*(match[4]==='2'?2:match[4]==="'"?-1:1):0;
  const bucket=p=>match&&(sign>0?p[axis]>=size-width:p[axis]<width)?turning:fixed;
  React.useLayoutEffect(()=>{elapsed.current=0;finished.current=false;if(pivot.current)pivot.current.rotation.set(0,0,0);},[move]);
  useFrame((_,dt)=>{
    if(!move||finished.current||!pivot.current)return;
    elapsed.current+=dt;
    const t=Math.min(1,elapsed.current/duration);
    pivot.current.rotation[['x','y','z'][axis]]=angle*(1-Math.pow(1-t,3));
    if(t===1){finished.current=true;onComplete();}
  });
  for(let x=0;x<size;x++)for(let y=0;y<size;y++)for(let z=0;z<size;z++){
    if(![x,y,z].some(v=>v===0||v===m))continue;
    const p=[x,y,z];
    bucket(p).push(<mesh key={'body-'+p.join('-')} position={p.map(v=>(v-m/2)*spacing)}><boxGeometry args={[spacing*.98,spacing*.98,spacing*.98]}/><meshStandardMaterial color="#111827"/></mesh>);
  }
  for(let f=0;f<6;f++) for(let r=0;r<size;r++) for(let c=0;c<size;c++){
    const p=[[c,m,r],[0,m-r,c],[c,m-r,m],[m,m-r,m-c],[m-c,m-r,0],[c,0,m-r]][f];
    const normal=[[0,1,0],[-1,0,0],[0,0,1],[1,0,0],[0,0,-1],[0,-1,0]][f];
    const rotation=[[-Math.PI/2,0,0],[0,-Math.PI/2,0],[0,0,0],[0,Math.PI/2,0],[0,Math.PI,0],[Math.PI/2,0,0]][f];
    const i=f*size*size+r*size+c;
    bucket(p).push(<mesh key={i} position={p.map((v,k)=>(v-m/2)*spacing+normal[k]*spacing*.501)} rotation={rotation}>
      <planeGeometry args={[spacing*.88,spacing*.88]}/><meshStandardMaterial color={COLOR_HEX[state[i]]}/>
    </mesh>);
  }
  return <group>{fixed}<group ref={pivot}>{turning}</group></group>;
}
export default function MultiCubePage(){
  const [size,setSize]=useState(2);
  const [history,setHistory]=useState([]);
  const [search,setSearch]=useState(null);
  const [busy,setBusy]=useState(false);
  const workerRef=React.useRef(null);
  const pipelineRef=React.useRef(null);
  const [stage,setStage]=useState('');
  React.useEffect(()=>()=>{pipelineRef.current?.abort();workerRef.current?.terminate();},[]);
  const cancel=()=>{pipelineRef.current?.abort();pipelineRef.current=null;setStage('');workerRef.current?.terminate();workerRef.current=null;setBusy(false);};
  const state=React.useMemo(()=>applySizedMoves(solvedState(size),size,history),[size,history]);
  const reduction=React.useMemo(()=>size>=4?inspectReduction(state,size):null,[state,size]);
  const parity=React.useMemo(()=>{if(!reduction?.centersSolved||!reduction.edgesPaired)return null;try{return inspectParity(state,size);}catch(e){return {valid3x3:false,error:e.message};}},[reduction,state,size]);
  const moves=[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+s));
  const wide=size>2?[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+'w'+s)):[];
  const [active,setActive]=useState(null);
  const [playback,setPlayback]=useState(null);
  const [playing,setPlaying]=useState(false);
  const [duration,setDuration]=useState(.24);
  const startPlayback=seq=>{setPlayback({moves:seq.slice(),index:0});setPlaying(true);};
  React.useEffect(()=>{
    if(!playing||active||!playback)return;
    if(playback.index>=playback.moves.length){setPlaying(false);return;}
    setActive(playback.moves[playback.index]);
  },[playing,active,playback]);
  const locked=!!active||busy||!!playback;
  const add=m=>{if(!locked)setActive(m);};
  const complete=()=>{if(active){setHistory(h=>[...h,active]);setActive(null);setPlayback(p=>p?{...p,index:p.index+1}:null);}};
  const scramble=()=>{
    const pool=[...moves,...wide], seq=[];
    while(seq.length<20){const m=pool[Math.floor(Math.random()*pool.length)];if(m[0]!==seq.at(-1)?.[0])seq.push(m);}
    setHistory(seq);
  };
  const [showReverse,setShowReverse]=useState(false);
  const reverse=history.slice().reverse().map(invertSizedMove);
  const solve=(task='2x2')=>{
    cancel();setBusy(true);setSearch(null);
    try {
      const worker=new Worker(new URL('../cube/solver.worker.js',import.meta.url),{type:'module'});
      workerRef.current=worker;
      const finish=result=>{if(workerRef.current!==worker)return;setSearch({state,result});cancel();};
      worker.onmessage=({data})=>finish(data.result);
      worker.onerror=()=>finish({solved:false,limitReason:'Search worker failed'});
      worker.postMessage({state,id:1,size,task});
    } catch(error){setSearch({state,result:{solved:false,limitReason:error.message}});cancel();}
  };
  const solveAll=async()=>{
    cancel();setBusy(true);setSearch(null);
    const controller=new AbortController();pipelineRef.current=controller;
    const signal=controller.signal;
    const runStage=(task,s,n)=>new Promise((resolve,reject)=>{
      if(signal.aborted){reject(new Error('Cancelled'));return;}
      const worker=new Worker(new URL('../cube/solver.worker.js',import.meta.url),{type:'module'});
      workerRef.current=worker;
      const finish=(error,result)=>{signal.removeEventListener('abort',abort);worker.terminate();if(workerRef.current===worker)workerRef.current=null;error?reject(error):resolve(result);};
      const abort=()=>finish(new Error('Cancelled'));
      signal.addEventListener('abort',abort,{once:true});
      worker.onmessage=({data})=>finish(null,data.result);
      worker.onerror=()=>finish(new Error('Search worker failed'));
      worker.postMessage({state:s,size:n,task,id:1});
    });
    const result=await solveLargeCube(state,size,{runStage,signal,onStage:setStage,solveNative:s=>solveCube({state:s,algorithm:'KOCIEMBA',signal})});
    if(pipelineRef.current===controller){setSearch({state,result});pipelineRef.current=null;setBusy(false);setStage('');}
  };
  const solveReduced=async()=>{
    setBusy(true);setSearch(null);
    try{
      const projected=projectReducedCube(state,size);
      const result=await solveCube({state:projected,algorithm:'KOCIEMBA'});
      const valid=result.solved&&result.validated&&Array.isArray(result.moves)&&validateLargeSolution(state,size,result.moves);
      setSearch({state,result:valid?result:{solved:false,limitReason:result.limitReason||'Reduced state needs parity correction or engine could not solve it.'}});
    }catch(error){setSearch({state,result:{solved:false,limitReason:error.message}});}
    finally{setBusy(false);}
  };
  return <section className="max-w-5xl mx-auto space-y-4">
    <h1 className="text-xl font-bold">Multi-size Cube Lab</h1>
    <p className="text-sm text-slate-600">Experimental multi-size simulator with bounded state-based searches and reduction.</p>
    <div className="flex flex-wrap gap-2">{[2,3,4,5].map(n=><button key={n} type="button" disabled={locked} aria-pressed={n===size} className={'px-4 py-2 rounded border '+(n===size?'bg-cyan-100':'bg-white')} onClick={()=>{cancel();setSearch(null);setSize(n);setHistory([]);setShowReverse(false);}}>{n}×{n}</button>)}</div>
    <div className="h-[420px] bg-slate-100 rounded-xl overflow-hidden"><Canvas camera={{position:[5,4,5],fov:40}}><ambientLight intensity={1.5}/><directionalLight position={[5,8,5]} intensity={2}/><Stickers size={size} state={state} move={active} onComplete={complete} duration={duration}/><OrbitControls enablePan={false}/></Canvas></div>
    <div className="flex flex-wrap gap-2 items-center"><strong>{state===solvedState(size)?'Solved':'Scrambled'}</strong><button className="border rounded px-3 py-2" disabled={locked} onClick={scramble}>Scramble</button><button className="border rounded px-3 py-2" onClick={()=>setHistory(h=>h.slice(0,-1))} disabled={!history.length||locked}>Undo</button><button className="border rounded px-3 py-2" disabled={locked} onClick={()=>setHistory([])}>Reset</button><button className="border rounded px-3 py-2" onClick={()=>setShowReverse(v=>!v)}>Show inverse history</button></div>
    <div className="flex flex-wrap gap-2">{[...moves,...wide].map(m=><button key={m} className="bg-white border rounded px-3 py-2 font-mono" disabled={locked} onClick={()=>add(m)}>{m}</button>)}</div>
    {size===2&&<div className="bg-white border rounded p-3 space-y-2"><button className="border rounded px-3 py-2" disabled={locked} onClick={()=>solve()}>{busy?'Searching…':'Solve 2×2 with IDA*'}</button>{busy&&<button className="border rounded px-3 py-2" onClick={cancel}>Cancel search</button>}{search?.state===state&&<div className="text-sm">{search.result.solved?<><p>{search.result.solutionLength} moves · {search.result.nodesExpanded} expanded · {search.result.executionTimeMs.toFixed(1)} ms</p><p>{search.result.moves.join(' ')}</p><button className="border rounded px-3 py-2" disabled={locked} onClick={()=>startPlayback(search.result.moves)}>Play validated solution</button></>:<p>{search.result.limitReason}</p>}</div>}</div>}
    {reduction&&<div className="bg-white border rounded p-3 space-y-2">
      <h2 className="font-semibold">Reduction progress</h2>
      <button className="border rounded px-3 py-2 font-semibold" disabled={locked} onClick={solveAll}>Solve entire cube (experimental)</button>
      {stage&&<p role="status">Current stage: {stage}</p>}
      {busy&&pipelineRef.current&&<button className="border rounded px-3 py-2" onClick={cancel}>Cancel pipeline</button>}
      <p>Centers: {reduction.centers.filter(c=>c.solved).length}/6 · Paired edges: {reduction.edges.filter(e=>e.paired).length}/12</p>
      <p className="text-sm">Bounded automatic center and edge searches are available. Parity correction is pending.</p>
      <button className="border rounded px-3 py-2" disabled={locked||reduction.centersSolved} onClick={()=>solve('centers')}>Search center solution</button>
      <button className="border rounded px-3 py-2" disabled={locked||!reduction.centersSolved||reduction.edgesPaired} onClick={()=>solve('edges')}>Search edge pairing solution</button>
      {busy&&workerRef.current&&!pipelineRef.current&&<button className="border rounded px-3 py-2" onClick={cancel}>Cancel search</button>}
      <button className="border rounded px-3 py-2" disabled={locked||!parity?.valid3x3} onClick={solveReduced}>Solve reduced cube</button>
      {parity&&<p className="text-sm">{parity.error|| (parity.valid3x3?'Valid reduced 3×3':`OLL parity: ${parity.ollParity?'yes':'no'} · PLL parity: ${parity.pllParity?'yes':'no'} · Corner twist: ${parity.cornerTwist}`)}</p>}
      {parity?.pllParity&&!parity.ollParity&&size===4&&<button disabled={locked} className="border rounded px-3 py-2" onClick={()=>{try{setSearch({state,result:tryParityCorrection(state,size)});}catch(e){setSearch({state,result:{solved:false,limitReason:e.message}});}}}>Try PLL correction</button>}
      {search?.state===state&&<div>{search.result.solved?<button disabled={locked} className="border rounded px-3 py-2" onClick={()=>startPlayback(search.result.moves)}>Play validated stage solution ({search.result.moves.length} moves)</button>:<p>{search.result.limitReason}</p>}</div>}
    </div>}
    {playback&&<div className="bg-white border rounded p-3 space-y-2">
      <p className="text-sm font-semibold">Playback: {playback.index} / {playback.moves.length}</p>
      <progress className="w-full" value={playback.index} max={Math.max(1,playback.moves.length)}/>
      <div className="flex flex-wrap gap-2">
        <button className="border rounded px-3 py-2" disabled={playback.index>=playback.moves.length} onClick={()=>setPlaying(p=>!p)}>{playing?'Pause':'Play'}</button>
        <button className="border rounded px-3 py-2" disabled={!!active||playing||playback.index>=playback.moves.length} onClick={()=>setActive(playback.moves[playback.index])}>Step forward</button>
        <button className="border rounded px-3 py-2" disabled={!!active} onClick={()=>{setPlaying(false);setPlayback(null);}}>Close playback</button>
        <label className="text-sm">Seconds per move <input type="range" min=".1" max="1" step=".05" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
      </div>
    </div>}
    {showReverse&&<div className="bg-white border rounded p-3 text-sm"><strong>Inverse move history (not a search solver)</strong><p className="break-words">{reverse.join(' ')||'No moves'}</p><button className="border rounded px-3 py-2 mt-2" disabled={locked} onClick={()=>startPlayback(reverse)}>Play inverse sequence</button></div>}
  </section>;
}
