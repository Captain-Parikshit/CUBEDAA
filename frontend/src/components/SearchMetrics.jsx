import React,{useState} from 'react';
export default function SearchMetrics({result}){
 const [metric,setMetric]=useState('nodesExpanded');
 if(!result)return null;
 const history=Array.isArray(result.thresholdHistory)?result.thresholdHistory:[];
 const max=Math.max(1,...history.map(r=>Number(r[metric])||0));
 return <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
 <h2 className="font-semibold text-sm">Search analysis — {result.algorithm}</h2>
 <p className="text-xs text-slate-500">Recorded search metrics, not a live search tree.</p>
 <div className="grid grid-cols-2 gap-2 text-xs">
 {['nodesVisited','nodesExpanded','executionTimeMs','solutionLength'].map(k=><div key={k} className="bg-slate-50 rounded p-2">{k}<div className="font-mono font-semibold">{result[k]??'Unavailable'}</div></div>)}
 </div>
 {history.length>0?<><label className="text-xs">Threshold metric <select value={metric} onChange={e=>setMetric(e.target.value)} className="border rounded p-1"><option value="nodesExpanded">Expanded nodes</option><option value="nodesVisited">Visited nodes</option><option value="elapsedMs">Elapsed milliseconds</option></select></label>
 {history.map((r,i)=><div key={i} className="text-xs"><div className="flex justify-between"><span>Threshold {r.threshold}</span><span>{r[metric]??'—'}</span></div><div className="h-3 bg-slate-100 rounded"><div className="h-full bg-cyan-600 rounded" style={{width:100*(Number(r[metric])||0)/max+'%'}}/></div></div>)}</>:<p className="text-xs text-slate-500">No threshold trace returned by this algorithm.</p>}
 </section>;
}
