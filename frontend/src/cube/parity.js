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

 // Try standard wide-turn PLL parity candidates in multiple orientations.
 // Never accept a sequence unless the full reduced state passes validation.
 export function tryParityCorrection(state,size){
   const before=inspectParity(state,size);
   if(before.valid3x3)return {solved:true,moves:[],parity:before};
   if(size!==4||before.cornerTwist||before.ollParity)return {solved:false,moves:[],limitReason:'Automatic correction unavailable for this parity case'};
   const base="Rw2 R2 U2 Rw2 R2 Uw2 Rw2 R2 Uw2".split(' ');
   const orientations=['URFLBD','ULBRFD','UFLBRD','UBRFLD'];
   const canonical='URFLBD';
   for(const orientation of orientations){
     const seq=base.map(m=>orientation[canonical.indexOf(m[0])]+m.slice(1));
     for(const moves of [seq,seq.slice().reverse().map(invertSizedMove)]){
       try{
         const next=applySizedMoves(state,size,moves),parity=inspectParity(next,size);
         if(parity.valid3x3)return {solved:true,moves,parity};
       }catch{/* Candidate did not preserve reduction. */}
     }
   }
   return {solved:false,moves:[],limitReason:'No validated PLL correction found'};
 }
