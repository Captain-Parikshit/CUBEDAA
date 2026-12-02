const fs = require('fs');
const algorithms = ['ASTAR','IDASTAR','KOCIEMBA','BFS','DFS'];
const base = process.env.BENCH_URL || 'http://localhost:3001';
const depths = [2,4,6,10,15,20];
const trials = Number(process.env.BENCH_TRIALS || 3);
const limits = {maxDepth:20,maxNodes:1000000,maxMemoryMB:512,timeoutMs:15000};
async function post(route,body){
 const res=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await res.json();
 if(!res.ok||data.ok===false)throw Error(data.error||'HTTP '+res.status);
 return data;
}
async function main(){
 if(!Number.isInteger(trials)||trials<1||trials>100)throw Error('BENCH_TRIALS must be 1–100');
 const rows=[],cases=[];
 for(const depth of depths)for(let trial=0;trial<trials;trial++){
  const sample=await post('scramble',{length:depth});
  if(typeof sample.state!=='string'||sample.state.length!==54)throw Error('Invalid scramble response');
  cases.push({depth,trial,state:sample.state,moves:sample.moves});
  // Rotate execution order to reduce systematic warm-up bias.
  const order=algorithms.slice(trial%5).concat(algorithms.slice(0,trial%5));
  for(const algorithm of order){
   const start=performance.now();
   try{
    const r=await post('solve',{state:sample.state,algorithm,limits});
    rows.push({depth,trial,algorithm,solved:r.solved===true&&r.validated===true,validated:r.validated===true,solutionLength:r.solutionLength,executionTimeMs:r.executionTimeMs,nodesVisited:r.nodesVisited,nodesExpanded:r.nodesExpanded,peakMemoryBytes:r.peakMemoryBytes,memoryMeasured:r.memoryMeasured,limitReason:r.limitReason||'',wallTimeMs:performance.now()-start});
   }catch(e){rows.push({depth,trial,algorithm,solved:false,error:e.message,wallTimeMs:performance.now()-start});}
  }
  console.log('Completed depth',depth,'trial',trial+1);
 }
 const fields=[...new Set(rows.flatMap(Object.keys))];
 const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 fs.writeFileSync('benchmark-results.json',JSON.stringify({createdAt:new Date().toISOString(),limits,cases,rows},null,2));
 fs.writeFileSync('benchmark-results.csv',[fields.map(csv).join(','),...rows.map(r=>fields.map(f=>csv(r[f])).join(','))].join('\n'));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
