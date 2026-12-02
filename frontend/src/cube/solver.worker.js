import {solveCenters} from './centerSolver.js';
import {solveTwoByTwo} from './twoByTwoSolver.js';
self.onmessage = ({data}) => {
  const {state, limits, id, size, task} = data;
  try {
    self.postMessage({id,state,result:task==='centers'?solveCenters(state,size,limits):solveTwoByTwo(state,limits)});
  } catch(error) {
    self.postMessage({id,state,result:{solved:false,limitReason:error.message}});
  }
};
