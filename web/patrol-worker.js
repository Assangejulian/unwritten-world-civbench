import {civilianShape} from './civilian-figure.js';
import {patrolDetail} from './patrol-detail.js';

self.onmessage=({data:{types,guide}})=>{
  const buffers=[];
  function pack(g){
    const index=g.index.array;
    buffers.push(index.buffer);
    const attributes=Object.entries(g.attributes).map(([name,a])=>{
      buffers.push(a.array.buffer);
      return [name,a.array,a.itemSize,a.normalized];
    });
    return {index,attributes};
  }
  const parties=types.map(type=>{
    const {geometry,...party}=civilianShape(type,true,type==='trader'?guide:null);
    return {type,...party,geometry:pack(geometry),detail:pack(patrolDetail(geometry))};
  });
  self.postMessage(parties,buffers);
};
