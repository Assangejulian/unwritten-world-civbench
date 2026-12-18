// Drive both research trees through the real action/turn/restore path.
// Only progress credit is synthetic. This is deliberately not a balance benchmark.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';

const trees=[
  {cat:R.TECHS,type:'research',done:'techs',progress:'researchProgress',queue:'researchQueue',target:'futuretech'},
  {cat:R.CIVICS,type:'civic',done:'civics',progress:'civicProgress',queue:'civicQueue',target:'futurecivic'}
];
const rows=R.ERAS.map((era,index)=>({era,index,research:[],civic:[]}));
for(const {cat,type} of trees){
  for(const [key,node] of Object.entries(cat)){
    assert(Number.isInteger(node.era)&&rows[node.era]&&node.cost>0,key);
    assert(node.requires.every(r=>cat[r]&&cat[r].era<=node.era),key);
    const path=R.researchPath(cat,[],key),seen=new Set();
    for(const step of path){
      assert(!seen.has(step)&&cat[step].requires.every(k=>seen.has(k)),step);
      seen.add(step);
    }
    assert.equal(path.at(-1),key);
    const unlocks=R.researchUnlocks(key,type==='civic');
    assert(unlocks.length,key);
    rows[node.era][type].push({key,name:node.name,boost:node.boost||null,path,unlocks:unlocks.map(u=>u.n)});
  }
}
for(const [key,spec] of Object.entries(R.HARVESTS)){
  const text=R.RESOURCES[key].name;
  assert(R.TECHS[spec.tech].description.includes(text),key);
  assert(R.researchUnlocks(spec.tech).some(u=>u.k==='effect'&&u.n.includes('收获')&&u.n.includes(text)),key);
}
const start=()=>{
  const g=E.createGame({seed:'ERA-CATALOGUE-18',players:2,playMode:'turns',size:'small',maxTurns:400,barbarians:false,autosaveEnabled:false});
  for(const p of g.players){
    p.manual=true;
    E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===p.id&&u.type==='settler').id});
  }
  return g;
};
const plan=start();
for(const {cat,type,done,queue,target} of trees){
  const p=plan.players[0];
  E.applyAction(plan,p,{type,item:target});
  const route=R.researchPath(cat,p[done],target);
  assert.deepEqual([p[type],...p[queue]],route);
  const saved=E.restore(E.serialize(plan)).players[0];
  assert.deepEqual(saved[queue],p[queue]);
}
let g=start();
for(const row of rows){
  const n=row.index,initial=g.turn;
  while(trees.some(t=>row[t.type].some(a=>!g.players[0][t.done].includes(a.key)))){
    const p=g.players[0],picks=[];
    assert(!g.winner&&g.turn-initial<30,'stuck at '+n);
    for(const t of trees){
      const {type,cat,done,progress}=t;
      const todo=row[type].filter(a=>!p[done].includes(a.key));
      if(!todo.length)continue;
      const next=todo.find(a=>cat[a.key].requires.every(k=>p[done].includes(k)));
      assert(next,'no legal prerequisite in era '+n);
      E.applyAction(g,p,{type,item:next.key});
      const key=p[type];assert.equal(key,next.key);
      const cost=R.researchCost(g,key,type==='civic',false);
      p[progress][key]=cost-.01;
      picks.push({done,key});
    }
    E.finishTurn(g);
    for(const {done,key} of picks)assert(p[done].includes(key),'failed completion '+key);
  }
  const p=g.players[0];
  const restored=E.restore(E.serialize(g));
  for(const {done} of trees)assert.deepEqual(restored.players[0][done],p[done]);
  assert.equal(R.civilizationEra(p),n);
  row.rounds=g.turn-initial;
  row.score=p.age.score;
  row.ageIndex=g.ages.index;
  console.log('PASS',row.era,row.research.length,row.civic.length,'turns',row.rounds,'save restored');
  g=restored;
}
for(const {cat,done} of trees)assert.equal(new Set(g.players[0][done]).size,Object.keys(cat).length);
const out=process.env.HCX_CHECK_OUTPUT;
if(out){
  await mkdir(out,{recursive:true});
  await writeFile(join(out,'eras.json'),JSON.stringify({totalRounds:g.turn-1,rows},null,2)+'\n');
}
console.log('PASS',g.turn-1,'accelerated turns, all tiers, six harvest unlocks, both future paths');
