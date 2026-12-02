import React from 'react';
export default function SolutionHistoryPage({records,onReplay,onClear}){
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='cubemind-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="max-w-5xl mx-auto space-y-4">
 <h1 className="text-xl font-bold">Solution history</h1>
 <p className="text-sm text-slate-500">Recent 3×3 solve results stored in this browser.</p>
 <div className="flex gap-2"><button disabled={!records.length} onClick={download} className="border rounded px-3 py-2 text-sm disabled:opacity-40">Export JSON</button><button disabled={!records.length} onClick={()=>{if(window.confirm('Clear all saved solve records?'))onClear();}} className="border rounded px-3 py-2 text-sm disabled:opacity-40">Clear history</button></div>
 {!records.length&&<p>No saved solves yet.</p>}
 {records.map(record=>{const r=record.result;return <article key={record.id} className="bg-white border rounded-xl p-4 space-y-2">
 <div className="flex justify-between flex-wrap gap-2"><strong>{r.algorithm}</strong><span className="text-xs text-slate-500">{new Date(record.createdAt).toLocaleString()}</span></div>
 <p className="text-sm">{r.solved&&r.validated?'Verified solution':r.limitReason||'Incomplete or unverified'}</p>
 <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">{[['Moves',r.solutionLength],['Time (ms)',r.executionTimeMs],['Expanded',r.nodesExpanded],['Memory (bytes)',r.memoryMeasured?r.peakMemoryBytes:null]].map(([label,value])=><div key={label} className="bg-slate-50 p-2 rounded">{label}<div className="font-mono">{value??'—'}</div></div>)}</div>
 <p className="font-mono text-xs break-words">{r.moves?.join(' ')}</p>
 <button disabled={!r.solved||!r.validated||!Array.isArray(r.moves)} onClick={()=>onReplay(record.state,r)} className="border rounded px-3 py-1 text-xs disabled:opacity-40">Replay solution</button>
 </article>;})}
 </section>;
}
