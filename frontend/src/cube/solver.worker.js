import {solveTwoByTwo} from './twoByTwoSolver.js';
self.onmessage = ({data}) => {
  const {state, limits, id} = data;
  try {
    self.postMessage({id,state,result:solveTwoByTwo(state,limits)});
  } catch(error) {
    self.postMessage({id,state,result:{solved:false,limitReason:error.message}});
  }
};
