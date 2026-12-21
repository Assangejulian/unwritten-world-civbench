import {Worker} from 'node:worker_threads';
// Other nations' remembered terrain (about 1.2 MB each late game) is private and not read by
// one player's observation; omitting it shrinks the structured clone on the main thread.
export function slimObservationWorld(game,map,player){
 const {history,reviewMetrics,...world}=game;
 return {...world,map,players:game.players.map(o=>o.id===player||!o.knownTiles?o:(({knownTiles,...rest})=>rest)(o))};
}
// The same worker often evaluates three consecutive decisions on a 7k-tile map.
// Compare actual fields, including additions and deletions, even within a single turn.
// Mutable records (districts, forts, etc.) always travel with the current request.
function remember(tile){
 const copy={...tile};
 if(Array.isArray(tile.riverEdges))copy.riverEdges=tile.riverEdges.slice();
 return {copy,keys:Object.keys(tile)};
}
function unchanged(tile,{copy,keys}){
 let i=0;
 for(const key in tile){
  if(keys[i++]!==key)return false;
  const value=tile[key],last=copy[key];
  if(key==='riverEdges'&&Array.isArray(value)&&Array.isArray(last)){
   if(value.length!==last.length)return false;
   for(let j=0;j<value.length;j++)if(typeof value[j]!=='number'||value[j]!==last[j])return false;
  }else if(!Object.is(value,last)||value!==null&&typeof value==='object')return false;
 }
 return i===keys.length;
}
function tileChanges(slot,tiles){
 if(!slot.baseline||slot.baseline.length!==tiles.length){
  slot.baseline=tiles.map(remember);
  return null;
 }
 const changes=[];
 for(let i=0;i<tiles.length;i++){
  const tile=tiles[i];
  if(unchanged(tile,slot.baseline[i]))continue;
  slot.baseline[i]=remember(tile);changes.push([i,tile]);
 }
 return changes;
}
// Workers receive detached world copies; authoritative admission and impact remain on the server.
export class ObservationPool{
 constructor(limit=2,{maxQueue=64,timeout=15000}={}){this.limit=limit;this.maxQueue=maxQueue;this.timeout=timeout;this.workers=[];this.queue=[];this.sequence=0;this.disposed=false;this.stats={jobs:0,cloneMs:0,computeMs:0};}
 prepare(game,player,options={}){
  if(this.disposed)return Promise.reject(Error('Observation pool has been disposed.'));
  if(this.queue.length>=this.maxQueue)return Promise.reject(Error('Observation queue is full.'));
  return new Promise((resolve,reject)=>{this.queue.push({id:++this.sequence,game,gameId:game.id,player:player.id,options,resolve,reject});this.pump();});
 }
 cancelFor(gameId){
  const kept=[];
  for(const job of this.queue){
   if(gameId===undefined||job.gameId===gameId)job.reject(Error('Observation request cancelled.'));
   else kept.push(job);
  }
  this.queue=kept;
 }
 spawn(){
  const worker=new Worker(new URL('./observation-worker.mjs',import.meta.url)),slot={worker,job:null,timer:null};worker.unref();
  worker.on('message',message=>{const job=slot.job;if(!job||message.id!==job.id)return;clearTimeout(slot.timer);slot.timer=null;slot.job=null;worker.unref();if(message.error)job.reject(Error(message.error));else {this.stats.jobs++;this.stats.computeMs+=message.ms;job.resolve(message.result);}this.pump();});
  const failed=error=>{const index=this.workers.indexOf(slot);if(index<0)return;clearTimeout(slot.timer);slot.timer=null;this.workers.splice(index,1);slot.job?.reject(error);slot.job=null;void worker.terminate();this.pump();};
  slot.failed=failed;
  worker.on('error',failed);worker.on('exit',code=>{if(!this.disposed)failed(Error('Observation worker exited: '+code));});this.workers.push(slot);return slot;
 }
 pump(){
  if(this.disposed)return;
  while(this.queue.length){let slot=this.workers.find(s=>!s.job);if(!slot&&this.workers.length<this.limit)slot=this.spawn();if(!slot)return;
   const job=this.queue.shift(),{index,...map}=job.game.map;slot.job=job;slot.worker.ref();
   clearTimeout(slot.timer);slot.timer=this.timeout>0?setTimeout(()=>{if(slot.job===job)slot.failed(Error('Observation worker timed out.'));},this.timeout):null;slot.timer?.unref?.();
   try{
    const start=performance.now(),changes=tileChanges(slot,map.tiles);
    if(changes)delete map.tiles;
    slot.worker.postMessage({id:job.id,game:slimObservationWorld(job.game,map,job.player),changes,player:job.player,options:job.options});
    this.stats.cloneMs+=performance.now()-start;
   }catch(error){slot.baseline=null;clearTimeout(slot.timer);slot.timer=null;slot.job=null;slot.worker.unref();job.reject(error);}
  }
 }
 dispose(){this.disposed=true;for(const job of this.queue.splice(0))job.reject(Error('Observation pool has been disposed.'));for(const slot of this.workers.splice(0)){clearTimeout(slot.timer);slot.timer=null;slot.job?.reject(Error('Observation pool has been disposed.'));void slot.worker.terminate();}}
}
