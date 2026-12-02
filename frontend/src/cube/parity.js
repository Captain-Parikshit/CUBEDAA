import {projectReducedCube} from './reduction.js';
import {solvedState,applySizedMoves,invertSizedMove} from './sizedCubeModel.js';
// Ordered facelets follow the standard URFDLB cubie orientation convention,
// translated to this project's ULFRBD face ordering.
const corners=[[8,27,20],[6,18,11],[0,9,38],[2,36,29],[47,26,33],[45,17,24],[51,44,15],[53,35,42]];
const edges=[[5,28],[7,19],[3,10],[1,37],[50,34],[46,25],[48,16],[52,43],[23,30],[21,14],[41,12],[39,32]];
const goal=solvedState(3);
const key=s=>s.slice().sort().join('');
function decode(state,groups){
 const identities=groups.map(g=>key(g.map(i=>goal[i])));
 const permutation=[],orientations=[];
 for(const g of groups){
   const stickers=g.map(i=>state[i]);
   const id=identities.indexOf(key(stickers));
   if(id<0||permutation.includes(id))throw new Error('Invalid or duplicate cubie');
   permutation.push(id);
   const reference=groups[id].map(i=>goal[i]);
   const orientation=stickers.indexOf(reference[0]);
   if(stickers.some((v,j)=>v!==reference[(j-orientation+g.length)%g.length]))throw new Error('Invalid cubie sticker order');
   orientations.push(orientation);
 }
 return {permutation,orientations};
}
function parity(p){let n=0;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)if(p[i]>p[j])n^=1;return n;}
export function inspectParity(state,size){
 const reduced=projectReducedCube(state,size);
 const c=decode(reduced,corners),e=decode(reduced,edges);
 const cornerTwist=c.orientations.reduce((a,b)=>a+b,0)%3;
 const ollParity=e.orientations.reduce((a,b)=>a+b,0)%2!==0;
 const pllParity=parity(c.permutation)!==parity(e.permutation);
 return {cornerTwist,ollParity,pllParity,valid3x3:cornerTwist===0&&!ollParity&&!pllParity};
}

// Generate correction candidates using inner slices expressed as wide + outer inverse.
const inner=(face,suffix='')=>[face+'w'+suffix,face+(suffix==='2'?'2':suffix==="'"?'':"'")];
const pll=[...inner('R','2'),'U2',...inner('R','2'),'Uw2',...inner('R','2'),'Uw2'];
// Standard wide-turn OLL candidate, with x rotation absorbed into subsequent face labels.
const oll="Rw U2 Rw U2 Rw' U2 Rw U2 Lw' U2 3Rw' U2 Rw U2 Rw' U2 Rw'".split(' ');
const orientations=['URFLBD','ULBRFD','UFLBRD','UBRFLD'];
function candidates(base){
 const out=[];
 for(const orientation of orientations){
   const seq=base.map(m=>m.replace(/[URFLBD]/,f=>orientation['URFLBD'.indexOf(f)]));
   out.push(seq,seq.slice().reverse().map(invertSizedMove));
 }
 return out;
}
export function tryParityCorrection(state,size){
 const before=inspectParity(state,size);
 if(before.valid3x3)return {solved:true,moves:[],parity:before};
 if(size!==4||before.cornerTwist)return {solved:false,moves:[],limitReason:'Automatic correction unavailable for this parity case'};
 const queue=[{state,moves:[],parity:before}],seen=new Set([state]);
 const score=p=>Number(p.ollParity)+Number(p.pllParity);
 for(let i=0;i<queue.length;i++){
   const node=queue[i];
   for(const seq of candidates(node.parity.ollParity?oll:pll)){
     try{
       const next=applySizedMoves(node.state,size,seq),parity=inspectParity(next,size);
       if(parity.cornerTwist||seen.has(next))continue;
       const moves=[...node.moves,...seq];
       if(parity.valid3x3)return {solved:true,moves,parity};
       if(score(parity)<score(node.parity)){seen.add(next);queue.push({state:next,moves,parity});}
     }catch{/* Reject candidates that do not preserve reduction. */}
   }
 }
 return {solved:false,moves:[],limitReason:'No validated parity correction found'};
}
