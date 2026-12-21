import {parentPort} from 'node:worker_threads';
import {indexMap} from './world.mjs';
import {observation} from './engine.mjs';
let tiles;
parentPort.on('message',({id,game,changes,player,options})=>{
 try{
  if(changes){for(const [i,tile] of changes)tiles[i]=tile;}
  else tiles=game.map.tiles;
  // Keep reusable data detached from derived fields written during evaluation.
  game.map.tiles=tiles.map(t=>{
   const copy={...t};
   if(Array.isArray(t.riverEdges))copy.riverEdges=t.riverEdges.slice();
   return copy;
  });
  indexMap(game.map);
  const started=performance.now(),result=observation(game,game.players[player],options);
  parentPort.postMessage({id,result,ms:performance.now()-started});
 }
 catch(error){parentPort.postMessage({id,error:error.message});}
});
