// Bounded, perspective-local snapshot history. Signatures never retain live engine references.
const isOmitted=v=>v===undefined||typeof v==='function'||typeof v==='symbol';
function sameValue(a,b){
  if(Object.is(a,b))return true;
  if(typeof a==='number'&&typeof b==='number'){if(a===0&&b===0)return true;return !Number.isFinite(a)&&!Number.isFinite(b);}
  if(a==null||b==null||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)||Array.isArray(b)){
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++){const x=isOmitted(a[i])?null:a[i],y=isOmitted(b[i])?null:b[i];if(!sameValue(x,y))return false;}
    return true;
  }
  let countA=0,countB=0;
  for(const k in a){if(!Object.hasOwn(a,k))continue;const av=a[k];if(isOmitted(av))continue;countA++;if(!Object.hasOwn(b,k))return false;if(!sameValue(av,b[k]))return false;}
  for(const k in b)if(Object.hasOwn(b,k)&&!isOmitted(b[k]))countB++;
  return countA===countB;
}
function cloneJson(v){
  if(v===null||typeof v==='boolean'||typeof v==='string')return v;
  if(typeof v==='number')return Number.isFinite(v)?(v===0?0:v):null;
  if(Array.isArray(v)){const out=new Array(v.length);for(let i=0;i<v.length;i++){const e=v[i];out[i]=isOmitted(e)?null:cloneJson(e);}return out;}
  if(typeof v==='object'){if(typeof v.toJSON==='function')return cloneJson(v.toJSON());const out={};for(const k in v){if(!Object.hasOwn(v,k))continue;const val=v[k];if(!isOmitted(val))out[k]=cloneJson(val);}return out;}
  return undefined;
}
export class StateTransport{
  constructor(limit=4){this.limit=limit;this.views=new Map();this.generation=0;}
  // generation changes on every history reset so callers can detect stale paced revisions.
  clear(){this.views.clear();this.generation++;}
  has(gameId,view,revision){const history=this.views.get(String(view));return !!history&&history[0]?.game.id===gameId&&history.some(entry=>entry.revision===revision);}
  response(gameId,revision,view,since,clientGame,makeSnapshot){
    const key=String(view);let history=this.views.get(key);
    if(!history){history=[];this.views.set(key,history);}
    if(history[0]?.game.id!==gameId)history.length=0;
    let current=history.find(entry=>entry.revision===revision);
    if(!current){
      const game=makeSnapshot(),detached={},fieldNames=[],latest=history.at(-1);
      for(const [name,value]of Object.entries(game))if(name!=='map'){
        if(isOmitted(value))continue;
        fieldNames.push(name);
        detached[name]=latest&&Object.hasOwn(latest.game,name)&&sameValue(value,latest.game[name])?latest.game[name]:cloneJson(value);
      }
      const {tiles,...metadata}=game.map;
      const metaDetached=latest&&sameValue(metadata,latest.metadata)?latest.metadata:cloneJson(metadata);
      const prevTiles=latest?.game.map.tiles;
      const nextTiles=new Array(tiles.length);
      for(let i=0;i<tiles.length;i++){
        const t=tiles[i];
        nextTiles[i]=prevTiles&&prevTiles.length===tiles.length&&sameValue(t,prevTiles[i])?prevTiles[i]:cloneJson(t);
      }
      detached.map={...metaDetached,tiles:nextTiles};
      current={revision,game:detached,fieldNames,metadata:metaDetached};
      history.push(current);if(history.length>this.limit)history.shift();
    }
    const previous=clientGame===gameId?history.find(entry=>entry.revision===since):null;
    if(!previous||!sameValue(previous.metadata,current.metadata)||previous.game.map.tiles.length!==current.game.map.tiles.length)return {game:current.game};
    const fields={},tiles=[];
    for(const name of current.fieldNames){
      const cur=current.game[name],prev=previous.game[name];
      if(cur!==prev&&(!Object.hasOwn(previous.game,name)||!sameValue(cur,prev)))fields[name]=cur;
    }
    const curTiles=current.game.map.tiles,prevTiles=previous.game.map.tiles;
    for(let index=0;index<curTiles.length;index++){
      const cur=curTiles[index],prev=prevTiles[index];
      if(cur!==prev&&!sameValue(cur,prev))tiles.push(cur);
    }
    return {delta:{baseRevision:since,id:gameId,view,fields,tiles}};
  }
}
