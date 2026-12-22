// Bounded, perspective-local snapshot history. Signatures never retain live engine references.
const isOmitted=v=>v===undefined||typeof v==='function'||typeof v==='symbol';
// The right-hand value always belongs to the detached JSON history. Omitted
// object fields have already been stripped there, including at nested levels.
function sameValue(a,b){
  if(Object.is(a,b))return true;
  if(typeof a==='number'&&typeof b==='number'){if(a===0&&b===0)return true;return !Number.isFinite(a)&&!Number.isFinite(b);}
  if(a==null||b==null||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)||Array.isArray(b)){
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++){const x=isOmitted(a[i])?null:a[i];if(!sameValue(x,b[i]))return false;}
    return true;
  }
  const keysA=Object.keys(a);
  let countA=keysA.length;
  for(let i=0;i<keysA.length;i++){
    const key=keysA[i],av=a[key];
    if(isOmitted(av)){countA--;continue;}
    const bv=b[key];
    if(!Object.hasOwn(b,key)||(av!==bv&&!sameValue(av,bv)))return false;
  }
  return countA===Object.keys(b).length;
}
function sameTile(tile,previous){
  // Large unexplored regions consist only of these six public fields.
  // Fall back to the full comparison for a new key or a fog transition.
  if(tile?.hidden===true&&previous?.hidden===true&&Number.isInteger(tile.id)&&
     tile.id===previous.id&&tile.q===previous.q&&tile.r===previous.r&&
     tile.col===previous.col&&tile.row===previous.row&&
     tile.q!=null&&tile.r!=null&&tile.col!=null&&tile.row!=null&&
     Object.keys(tile).length===6&&Object.keys(previous).length===6)return true;
  return sameValue(tile,previous);
}
function cloneJson(v){
  if(v===null||typeof v==='boolean'||typeof v==='string')return v;
  if(typeof v==='number')return Number.isFinite(v)?(v===0?0:v):null;
  if(Array.isArray(v)){const out=new Array(v.length);for(let i=0;i<v.length;i++){const e=v[i];out[i]=isOmitted(e)?null:cloneJson(e);}return out;}
  if(typeof v==='object'){if(typeof v.toJSON==='function')return cloneJson(v.toJSON());const out={};for(const k in v){if(!Object.hasOwn(v,k))continue;const val=v[k];if(!isOmitted(val))out[k]=cloneJson(val);}return out;}
  return undefined;
}
// Omniscient visual history is a bounded, ordered window. A player projection
// can redact a previously sent path when fog changes; always send it whole.
function appendVisualWindow(previous,current){
  if(previous?.view!==-1||current?.view!==-1||previous.epoch!==current.epoch)return null;
  if(!Number.isSafeInteger(current.epoch)||!Number.isSafeInteger(previous.sequence)||previous.sequence<0||
    !Number.isSafeInteger(current.sequence)||current.sequence<=previous.sequence)return null;
  const {events:old,sequence:baseSequence,...oldMeta}=previous;
  const {events:next,sequence,...meta}=current;
  if(!sameValue(oldMeta,meta)||!Array.isArray(old)||!Array.isArray(next)||!next.length)return null;
  const contiguous=(events,last)=>events.every((event,i)=>event?.id===last-events.length+i+1)
    &&(events.length?events[0].id>0:last===0);
  if(!contiguous(old,baseSequence)||!contiguous(next,sequence))return null;
  const appendCount=sequence-baseSequence, retained=next.length-appendCount;
  // An evicted base gives us no retained overlap to validate. Reset instead.
  if(appendCount>next.length||(old.length>0&&retained<=0)||retained>old.length)return null;
  const drop=old.length-retained;
  for(let i=0;i<retained;i++)if(!sameValue(old[drop+i],next[i]))return null;
  return {epoch:current.epoch,baseSequence,sequence,drop,events:next.slice(retained)};
}
export class StateTransport{
  constructor(limit=4){this.limit=limit;this.views=new Map();this.generation=0;}
  // generation changes on every history reset so callers can detect stale paced revisions.
  clear(){this.views.clear();this.generation++;}
  has(gameId,view,revision){const history=this.views.get(String(view));return !!history&&history[0]?.game.id===gameId&&history.some(entry=>entry.revision===revision);}
  response(gameId,revision,view,since,clientGame,makeSnapshot,{visualAppend=false}={}){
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
        nextTiles[i]=prevTiles&&prevTiles.length===tiles.length&&sameTile(t,prevTiles[i])?prevTiles[i]:cloneJson(t);
      }
      detached.map={...metaDetached,tiles:nextTiles};
      current={revision,game:detached,fieldNames,metadata:metaDetached};
      history.push(current);if(history.length>this.limit)history.shift();
    }
    const previous=clientGame===gameId?history.find(entry=>entry.revision===since):null;
    if(!previous||!sameValue(previous.metadata,current.metadata)||previous.game.map.tiles.length!==current.game.map.tiles.length)return {game:current.game};
    const fields={},tiles=[];let visualChange=null;
    for(const name of current.fieldNames){
      const cur=current.game[name],prev=previous.game[name];
      if(cur===prev||Object.hasOwn(previous.game,name)&&sameValue(cur,prev))continue;
      if(visualAppend&&view===-1&&name==='visuals'){
        visualChange=appendVisualWindow(prev,cur);
        if(visualChange)continue;
      }
      fields[name]=cur;
    }
    const curTiles=current.game.map.tiles,prevTiles=previous.game.map.tiles;
    for(let index=0;index<curTiles.length;index++){
      const cur=curTiles[index],prev=prevTiles[index];
      if(cur!==prev&&!sameValue(cur,prev))tiles.push(cur);
    }
    return {delta:{baseRevision:since,id:gameId,view,fields,tiles,...(visualChange?{visualAppend:visualChange}:{})}};
  }
}
