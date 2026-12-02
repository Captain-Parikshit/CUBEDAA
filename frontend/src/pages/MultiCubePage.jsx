import React, {useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {solvedState,applySizedMoves,invertSizedMove} from '../cube/sizedCubeModel.js';

import {COLOR_HEX} from '../cube/cubeModel.js';

function Stickers({size,state}) {
  const m=size-1, spacing=2.8/size;
  const tiles=[];
  for(let f=0;f<6;f++) for(let r=0;r<size;r++) for(let c=0;c<size;c++){
    const p=[[c,m,r],[0,m-r,c],[c,m-r,m],[m,m-r,m-c],[m-c,m-r,0],[c,0,m-r]][f];
    const normal=[[0,1,0],[-1,0,0],[0,0,1],[1,0,0],[0,0,-1],[0,-1,0]][f];
    const rotation=[[-Math.PI/2,0,0],[0,-Math.PI/2,0],[0,0,0],[0,Math.PI/2,0],[0,Math.PI,0],[Math.PI/2,0,0]][f];
    const i=f*size*size+r*size+c;
    tiles.push(<mesh key={i} position={p.map((v,k)=>(v-m/2)*spacing+normal[k]*spacing*0.501)} rotation={rotation}>
      <planeGeometry args={[spacing*.88,spacing*.88]}/><meshStandardMaterial color={COLOR_HEX[state[i]]}/>
    </mesh>);
  }
  return <group><mesh><boxGeometry args={[2.8,2.8,2.8]}/><meshStandardMaterial color="#111827"/></mesh>{tiles}</group>;
}
export default function MultiCubePage(){
  const [size,setSize]=useState(2);
  const [history,setHistory]=useState([]);
  const [search,setSearch]=useState(null);
  const [busy,setBusy]=useState(false);
  const workerRef=React.useRef(null);
  React.useEffect(()=>()=>workerRef.current?.terminate(),[]);
  const cancel=()=>{workerRef.current?.terminate();workerRef.current=null;setBusy(false);};
  const state=React.useMemo(()=>applySizedMoves(solvedState(size),size,history),[size,history]);
  const moves=[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+s));
  const wide=size>2?[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+'w'+s)):[];
  const add=m=>setHistory(h=>[...h,m]);
  const scramble=()=>{
    const pool=[...moves,...wide], seq=[];
    while(seq.length<20){const m=pool[Math.floor(Math.random()*pool.length)];if(m[0]!==seq.at(-1)?.[0])seq.push(m);}
    setHistory(seq);
  };
  const [showReverse,setShowReverse]=useState(false);
  const reverse=history.slice().reverse().map(invertSizedMove);
  const solve=()=>{
    cancel();setBusy(true);setSearch(null);
    try {
      const worker=new Worker(new URL('../cube/solver.worker.js',import.meta.url),{type:'module'});
      workerRef.current=worker;
      const finish=result=>{if(workerRef.current!==worker)return;setSearch({state,result});cancel();};
      worker.onmessage=({data})=>finish(data.result);
      worker.onerror=()=>finish({solved:false,limitReason:'Search worker failed'});
      worker.postMessage({state,id:1});
    } catch(error){setSearch({state,result:{solved:false,limitReason:error.message}});cancel();}
  };
  return <section className="max-w-5xl mx-auto space-y-4">
    <h1 className="text-xl font-bold">Multi-size Cube Lab</h1>
    <p className="text-sm text-slate-600">Experimental simulator with bounded 2×2 IDA* search. Larger cube search solvers are pending.</p>
    <div className="flex flex-wrap gap-2">{[2,3,4,5].map(n=><button key={n} type="button" aria-pressed={n===size} className={'px-4 py-2 rounded border '+(n===size?'bg-cyan-100':'bg-white')} onClick={()=>{cancel();setSearch(null);setSize(n);setHistory([]);setShowReverse(false);}}>{n}×{n}</button>)}</div>
    <div className="h-[420px] bg-slate-100 rounded-xl overflow-hidden"><Canvas camera={{position:[5,4,5],fov:40}}><ambientLight intensity={1.5}/><directionalLight position={[5,8,5]} intensity={2}/><Stickers size={size} state={state}/><OrbitControls enablePan={false}/></Canvas></div>
    <div className="flex flex-wrap gap-2 items-center"><strong>{state===solvedState(size)?'Solved':'Scrambled'}</strong><button className="border rounded px-3 py-2" onClick={scramble}>Scramble</button><button className="border rounded px-3 py-2" onClick={()=>setHistory(h=>h.slice(0,-1))} disabled={!history.length}>Undo</button><button className="border rounded px-3 py-2" onClick={()=>setHistory([])}>Reset</button><button className="border rounded px-3 py-2" onClick={()=>setShowReverse(v=>!v)}>Show inverse history</button></div>
    <div className="flex flex-wrap gap-2">{[...moves,...wide].map(m=><button key={m} className="bg-white border rounded px-3 py-2 font-mono" onClick={()=>add(m)}>{m}</button>)}</div>
    {size===2&&<div className="bg-white border rounded p-3 space-y-2"><button className="border rounded px-3 py-2" disabled={busy} onClick={solve}>{busy?'Searching…':'Solve 2×2 with IDA*'}</button>{busy&&<button className="border rounded px-3 py-2" onClick={cancel}>Cancel search</button>}{search?.state===state&&<div className="text-sm">{search.result.solved?<><p>{search.result.solutionLength} moves · {search.result.nodesExpanded} expanded · {search.result.executionTimeMs.toFixed(1)} ms</p><p>{search.result.moves.join(' ')}</p><button className="border rounded px-3 py-2" onClick={()=>setHistory(h=>[...h,...search.result.moves])}>Apply validated solution</button></>:<p>{search.result.limitReason}</p>}</div>}</div>}
    {showReverse&&<div className="bg-white border rounded p-3 text-sm"><strong>Inverse move history (not a search solver)</strong><p className="break-words">{reverse.join(' ')||'No moves'}</p><button className="border rounded px-3 py-2 mt-2" onClick={()=>setHistory(h=>[...h,...h.slice().reverse().map(invertSizedMove)])}>Apply inverse sequence</button></div>}
  </section>;
}
