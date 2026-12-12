import assert from 'node:assert/strict';
import {citizenPressures} from '../src/domestic.mjs';
import {suzerain} from '../src/city-states.mjs';
import {activeGovernor,governorHas} from '../src/governors.mjs';
import {operationalWonder} from '../src/wonder-status.mjs';
import {dist} from '../src/rules.mjs';

function pressureByScan(g){
  const result=new Map();
  for(const c of g.cities){
    const totals=new Map(),sources=[];
    for(const other of g.cities){
      if(!g.players[other.owner]?.alive)continue;
      const d=dist(g.map.tiles[c.tile],g.map.tiles[other.tile],g.map);if(d>9)continue;
      const v=(other.owner!==c.owner&&governorHas(g,other,'gov_curator','bb')?1.5:1)*other.population*
        (1-d*.1)*(other.isCapital&&other.originalOwner===other.owner?1.25:1)*
        (d<=6&&operationalWonder(g,'forbidden',other.owner)&&g.wonders.forbidden.city===other.id?1.25:1);
      totals.set(other.owner,(totals.get(other.owner)||0)+v);
      if(other.owner!==c.owner)sources.push({city:other.id,owner:other.owner,name:other.name,pressure:v});
    }
    const foreign=[...totals].filter(([id])=>id!==c.owner).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
    sources.sort((a,b)=>b.pressure-a.pressure||a.city-b.city);
    result.set(c.id,{own:totals.get(c.owner)||0,foreign:foreign?.[1]||0,foreignOwner:foreign?.[0]??null,
      foreignPressures:[...totals].filter(([id])=>id!==c.owner).map(([owner,pressure])=>({owner,pressure})),source:sources[0]||null});
  }
  return result;
}

let seed=20261211;
const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
const world=(width,height,wrapX,count)=>{
  const g={turn:100,wonders:{},players:Array.from({length:16},(_,id)=>({id,alive:id!==12,governors:{roster:{}}})),
    cities:[],map:{width,height,wrapX,tiles:Array.from({length:width*height},(_,id)=>{
      const r=Math.floor(id/width);return {id,r,q:id%width-Math.floor(r/2)};
    })}};
  const slots=g.map.tiles.map(t=>t.id);
  for(let i=0;i<count&&slots.length;i++){
    const tile=slots.splice(next(slots.length),1)[0],owner=i%17<16?i%17:-1000000;
    g.cities.push({id:count-i,owner,originalOwner:i%5===0?0:owner,tile,population:1+next(25),isCapital:i%9===0,name:'Fixture '+i});
  }
  for(const p of g.players){
    const cities=g.cities.filter(c=>c.owner===p.id);
    if(cities.length){
      p.governors.roster.gov_curator={city:cities[0].id,promotions:['bb'],establishedAt:p.id%3===0?2100:100};
      p.governors.roster.gov_diplomat={city:cities.at(-1).id,promotions:p.id%2?['b']:['a'],establishedAt:100};
    }
  }
  if(g.cities.length)g.wonders.forbidden={city:g.cities[0].id};
  return g;
};

let geometry=0;
for(const width of [4,18,19,21,29,84,128])for(const wrap of [false,true])for(const count of [8,48,125,320]){
  const g=world(width,38,wrap,count);
  assert.deepEqual(citizenPressures(g),pressureByScan(g),[width,wrap,count].join(':'));
  geometry++;
}
const odd=world(40,32,true,65);
odd.map.tiles[odd.cities[0].tile].q+=.5;
assert.deepEqual(citizenPressures(odd),pressureByScan(odd),'noncanonical imported geometry safely falls back');
console.log('PASS '+(geometry+1)+' indexed pressure matrices, exact sum order, wrap seams, capitals, governors and wonder effects');

function suzerainBySort(g,s){
  if(!s||s.capturedBy!==null)return null;
  const a=g.players.filter(p=>p.alive&&!s.wars.includes(p.id)).map(p=>{
    const n=s.envoys[p.id]||0;return {id:p.id,n:n+(n>0&&activeGovernor(g,p,'gov_diplomat','b')?2:0)};
  }).sort((x,y)=>y.n-x.n||x.id-y.id);
  return a[0]?.n>=3&&a[0].n>(a[1]?.n||0)?a[0].id:null;
}
const g=world(30,22,true,64);
for(let i=0;i<360;i++){
  const s={capturedBy:i%11===0?0:null,envoys:{},wars:[]};
  for(const p of g.players){
    if(next(5))s.envoys[p.id]=next(9);
    if(next(9)===0)s.wars.push(p.id);
  }
  assert.equal(suzerain(g,s),suzerainBySort(g,s),String(i));
}
assert.equal(suzerain(g,{capturedBy:null,envoys:{0:4,2:4},wars:[]}),null);
assert.equal(suzerain(g,{capturedBy:null,envoys:{0:4,2:4},wars:[2]}),0);
console.log('PASS 362 suzerain comparisons including tie, threshold, occupation, war and governor bonus');
