// 纪元律典 (ruleset 3) regression: catalogue integrity, vocabulary coverage, engine behaviour of the effect
// language (city/unit/national/tile rules, triggers, buffs, counters, combos, legacies, boosts), public
// opinion, cyber operations and save round trips. Never writes saves; old saves are read-only probes.
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import * as R from '../src/rules.mjs';
import {createGame,finishTurn,serialize,restore,cityYields,legalActions,applyAction,unitStrength,addUnit,boost,snapshot,observation,buildable as E_buildable} from '../src/engine.mjs';
import {EPOCH_VOCABULARY,epochEvent,epochState,epochCityBonuses,refreshEpoch,epochPeriod} from '../src/epoch.mjs';
import {LEADER_SIGNATURES,WONDER_DESIGN,NEW_WONDERS,NEW_GREAT_PEOPLE,GP_EPOCH_LEGACIES} from '../src/epoch-content.mjs';
import {CYBER_OPS,NEW_TECHS,NEW_CIVICS} from '../src/epoch-data.mjs';
import {cityOpinion,updateOpinion} from '../src/opinion.mjs';
import {cyberActions,cyberTurn} from '../src/cyber.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';
import {GREAT_PEOPLE} from '../src/heritage-data.mjs';
import {transferCityTerritory} from '../src/territory.mjs';
const root=new URL('../',import.meta.url),results=[];
const check=async(name,fn)=>{await fn();results.push(name);console.log('ok',name);};
const specs=[];
const collect=(label,spec)=>{if(spec)specs.push([label,spec]);};
for(const [k,s]of Object.entries(R.TECHS))collect('t:'+k,s.epoch);for(const [k,s]of Object.entries(R.CIVICS))collect('c:'+k,s.epoch);
for(const [k,s]of Object.entries(R.POLICIES)){collect('p:'+k,s.epoch);if(s.combo)collect('combo:'+k,s.combo.epoch);}
for(const [k,s]of Object.entries(R.GOVERNMENTS)){collect('g:'+k,s.epoch);if(s.legacy)collect('legacy:'+k,s.legacy.epoch);}
for(const [k,s]of Object.entries(LEADER_SIGNATURES))collect('l:'+k,s.e);for(const [k,s]of Object.entries(WONDER_DESIGN))collect('w:'+k,s);
for(const p of NEW_GREAT_PEOPLE)collect('gp:'+p.key,p.epoch);
for(const [k,e]of Object.entries(GP_EPOCH_LEGACIES))collect('gp-legacy:'+k,e);
const walk=(label,spec,out)=>{out.push([label,spec]);for(const e of spec.on||[])if(e.reward?.buff)walk(label+'/buff',e.reward.buff.spec,out);return out;};
const allSpecs=specs.flatMap(([l,s])=>walk(l,s,[]));
await check('catalogue integrity',async()=>{
 for(const key of Object.keys(NEW_TECHS))assert(R.TECHS[key],key);for(const key of Object.keys(NEW_CIVICS))assert(R.CIVICS[key],key);
 for(const [cat,name]of [[R.TECHS,'tech'],[R.CIVICS,'civic']]){for(const [k,s]of Object.entries(cat)){assert(s.epoch,name+' '+k+' needs an effect spec');assert(s.description&&s.description.length>4,name+' '+k+' description');for(const r of s.requires)assert(cat[r],k+' requires missing '+r);if(s.requires.length)assert(s.boost,name+' '+k+' needs a eureka/inspiration');}
  const seen=new Set(),stack=new Set(),visit=k=>{if(stack.has(k))throw Error('cycle at '+k);if(seen.has(k))return;stack.add(k);for(const r of cat[k].requires)visit(r);stack.delete(k);seen.add(k);};Object.keys(cat).forEach(visit);}
 for(const [k,s]of Object.entries(R.POLICIES)){assert(R.POLICY_TYPES[s.type],k);assert(R.CIVICS[s.civic],k+' civic');assert(s.description.length>4);if(s.combo)for(const w of s.combo.with)assert(R.POLICIES[w],k+' combo '+w);}
 for(const [k,s]of Object.entries(R.GOVERNMENTS)){assert(!s.civic||R.CIVICS[s.civic],k);assert.equal(Object.values(s.slotTypes).reduce((a,b)=>a+b,0),s.slots);assert(s.legacy?.periods>0);}
 const layouts={chiefdom:'1100',republic:'0211',oligarchy:'2101',autocracy:'1111',merchant:'1221',monarchy:'2112',theocracy:'2211',democracy:'1322',communism:'3311',fascism:'4112',digital:'1135',synthetic:'3115',technocracy:'1315'};
 for(const [key,layout] of Object.entries(layouts)){
   const types=R.governmentSlots({}, {},key);
   assert.equal(['military','economic','diplomatic','wildcard'].map(k=>types.filter(t=>t===k).length).join(''),layout,key);
 }
 const wonders=Object.fromEntries(['forbidden','alhambra','potala_palace','big_ben'].map((k,tile)=>[k,{city:1,tile}]));
 const realm={wonders,cities:[{id:1,owner:0}],map:{tiles:[{},{},{},{}]}};
 const extra=R.governmentSlots(realm,{id:0},'digital');
 assert.equal(extra.length,14);
 assert.deepEqual(extra.slice(10),['wildcard','military','diplomatic','economic']);
 realm.map.tiles[2].pillaged=true;
 assert.equal(R.governmentSlots(realm,{id:0},'digital').length,13);
 for(const l of R.LEADERS)assert(LEADER_SIGNATURES[l.key],'signature '+l.key);
 for(const k of Object.keys(WONDER_DESIGN))assert(R.WONDERS[k],'wonder '+k);
 const art=await readFile(new URL('web/unique-structures.js',root),'utf8');for(const w of NEW_WONDERS){assert(R.WONDERS[w.key]&&R.WONDERS[w.key].description.includes('传奇'));assert(art.includes(`"${w.key}":"wonders/${w.key}.png"`));const s=await stat(new URL(`web/assets/wonders/${w.key}.png`,root));assert(s.size>100000);}
 for(const p of NEW_GREAT_PEOPLE){const live=GREAT_PEOPLE.find(v=>v.key===p.key);assert(live&&live.effectDescription.includes('永久传承'),p.key);}
 for(const b of Object.keys(R.BUILDINGS).filter(k=>['datacenter','cybercommand','mediahub'].includes(k)))assert(R.BUILDINGS[b].description);
 assert(actionSpec('cyberOp'));for(const op of Object.values(CYBER_OPS))assert(R.TECHS[op.tech],op.name);
});
await check('effect vocabulary coverage',async()=>{
 const V=Object.fromEntries(Object.entries(EPOCH_VOCABULARY).map(([k,v])=>[k,new Set(v)])),bad=[];
 const city=w=>{const k=w.replace(/^!/,'');return V.city.has(k)||/^b:/.test(k)&&R.BUILDINGS[k.slice(2)]||/^gov:/.test(k)&&R.GOVERNMENTS[k.slice(4)]||/^policy:/.test(k)&&R.POLICIES[k.slice(7)];};
 for(const [label,s]of allSpecs){
  for(const r of s.city||[]){for(const w of [].concat(r.when||[]))if(!city(w))bad.push(label+' city '+w);if(r.per&&!V.per.has(r.per)&&!r.per.startsWith('counter:'))bad.push(label+' per '+r.per);for(const y of Object.keys({...r.flat,...r.mult}))if(!R.YIELD_LABELS[y])bad.push(label+' yield '+y);}
  for(const r of s.unit||[])for(const w of [].concat(r.when||[]))if(!V.unit.has(w.replace(/^!/,'')))bad.push(label+' unit '+w);
  for(const k of Object.keys(s.national||{}))if(!V.national.has(k))bad.push(label+' national '+k);
  for(const t of s.tiles||[]){if(t.imp&&!R.IMPROVEMENTS[t.imp])bad.push(label+' imp '+t.imp);if(t.resource&&!R.RESOURCES[t.resource])bad.push(label+' res '+t.resource);}
  for(const e of s.on||[]){if(!V.events.has(e.event))bad.push(label+' event '+e.event);if(e.when&&!V.eventWhen.has(e.when))bad.push(label+' when '+e.when);for(const k of Object.keys(e.reward||{}))if(!V.rewards.has(k))bad.push(label+' reward '+k);}
 }
 for(const [cat,n]of [[R.TECHS,'t'],[R.CIVICS,'c']])for(const [k,s]of Object.entries(cat))if(s.boost&&!V.boosts.has(s.boost.c))bad.push(n+':'+k+' boost '+s.boost.c);
 assert.deepEqual(bad,[]);
});
const world=(seed,leaders)=>createGame({players:leaders.length,size:'small',seed,leaders,leaderRulesVersion:2,barbarians:false});
const found=(g,p)=>{const u=g.units.find(u=>u.owner===p.id&&u.type==='settler');applyAction(g,p,{type:'found',unit:u.id});return g.cities.find(c=>c.owner===p.id);};
await check('city, tile, unit and national rules',async()=>{
 const g=world('EPOCH-RULES-1',['qin','ramesses','peter']),p=g.players[0],c=found(g,p);
 const base=cityYields(g,c).science;p.techs.push('writing');p.met=[1,2];refreshEpoch(g,p);assert.equal(epochCityBonuses(g,c).flat.science,2,'writing scales with met civs in the capital');assert(cityYields(g,c).science>base);
 const farm=g.map.tiles.find(t=>t.owner===p.id&&!t.cityId&&t.terrain!=='mountain'&&!['coast','ocean'].includes(t.terrain));farm.improvement='farm';const before=R.tileYield(farm,p).food;p.civics.push('craftsmanship','feudalism');refreshEpoch(g,p);assert.equal(R.tileYield(farm,p).food,before+1,'feudalism farm rule');
 const warrior=g.units.find(u=>u.owner===p.id&&u.type==='warrior');const s0=unitStrength(g,warrior);p.civics.push('code','state','training','militarytradition','defensive');p.policies=['standingarmy','conscription'];p.government='oligarchy';refreshEpoch(g,p);
 assert(R.nationalEffects(p,0).upkeepDiscount===.5);const s1=unitStrength(g,warrior);assert(s1>=s0+2+3+2+1,'combo, government and civic unit rules add strength '+s0+'->'+s1);
 assert(snapshot(g,0).players[0].epoch.combos.some(x=>x.name==='职业军队'));
});
await check('triggers, buffs, counters and legacies',async()=>{
 const g=world('EPOCH-RULES-2',['qin','ramesses','ashoka']),[qin,ram,ash]=g.players;const qc=found(g,qin),rc=found(g,ram);found(g,ash);
 const builder=addUnit(g,qin.id,'builder',qc.tile);const charges=builder.charges;
 qin.techs.push('pottery');epochEvent(g,qin,'researchComplete',{item:'pottery',firstOfEra:true});assert.equal(builder.charges,charges+1);assert(epochState(qin).buffs.some(b=>b.name==='车同轨'));assert((R.nationalEffects(qin,1).production||0)>=.15);
 const c0=epochCityBonuses(g,rc).flat.culture||0;epochEvent(g,ram,'wonderBuilt',{item:'pyramids',city:rc});epochEvent(g,ram,'wonderBuilt',{item:'oracle',city:rc});assert.equal(epochState(ram).counters.ramesses,2);assert.equal(epochCityBonuses(g,rc).flat.culture-c0,2);
 for(let i=0;i<4;i++)epochEvent(g,ash,'period',{});assert.equal(epochState(ash).counters.dharma,4);epochEvent(g,ash,'warDeclared',{});assert.equal(epochState(ash).counters.dharma,0);
 qin.government='chiefdom';for(let i=0;i<10;i++)epochPeriod(g,qin,{});assert(epochState(qin).legacies.includes('gov:chiefdom'));
 const back=restore(serialize(g));assert.deepEqual(back.players[1].epochState.counters,{ramesses:2});assert(back.players[0].epochState.legacies.includes('gov:chiefdom'));
});
await check('data-driven eurekas and inspirations',async()=>{
 const g=world('EPOCH-RULES-3',['sejong','alexander']),p=g.players[0];found(g,p);p.met=[1];
 finishTurn(g);assert(p.boosts.includes('writing'),'writing eureka after meeting a civilization');assert(p.boosts.includes('pottery'),'pottery eureka after founding');assert(p.inspirations.includes('code')||p.civics.includes('code'));
 assert(R.researchCost(g,'writing',false,true)/R.researchCost(g,'writing',false,false)>.7,'ruleset 3 eureka keeps 72% of the cost');
});
await check('public opinion radiation',async()=>{
 const g=world('EPOCH-RULES-4',['pericles','tokugawa']),[a,b]=g.players,ca=found(g,a),cb=found(g,b);
 const near=g.map.tiles.find(t=>t.id!==cb.tile&&R.dist(t,g.map.tiles[ca.tile],g.map)===3&&!['coast','ocean','mountain'].includes(t.terrain)&&!t.cityId);
 cb.tile=near.id;cb.population=1;ca.population=16;ca.buildings.push('monument','theater','amphitheater','museum','broadcast');a.techs.push('radio','computers','internet');a.civics.push('media','socialmedia');refreshEpoch(g,a);updateOpinion(g);
 const o=cityOpinion(g,cb);assert(o.foreign>o.own,'foreign opinion drowns the small city');assert(epochCityBonuses(g,cb).loyalty<0);
 const own=cityOpinion(g,ca);assert(own.net>0&&epochCityBonuses(g,ca).amenities>=1);
 assert(snapshot(g,1).opinion.every(x=>x.owner===1),'opinion view is own-city only');
});
await check('cyber operations',async()=>{
 const g=world('EPOCH-RULES-5',['peter','cleopatra']),[a,b]=g.players;found(g,a);found(g,b);a.met=[1];b.met=[0];
 a.techs.push('radio','computers');b.techs.push('pottery','writing');b.gold=500;refreshEpoch(g,a);a.manual=true;b.manual=true;
 const ops=cyberActions(g,a);assert(ops.some(x=>x.op==='datatheft'&&x.player===1));assert(legalActions(g,a).some(x=>x.type==='cyberOp'&&x.op==='financial'));
 applyAction(g,a,{type:'cyberOp',op:'financial',player:1});assert.equal(g.cyber.ops.length,1);
 assert.throws(()=>applyAction(g,a,{type:'cyberOp',op:'c2jam',player:1}),/科技|名额|目标/);
 g.turn+=3;if(g.realtime)g.realtime.time+=80;cyberTurn(g,{});assert.equal(g.cyber.ops.length,0);assert(g.cyber.reports.some(r=>r.player===0));
 const back=restore(serialize(g));assert.equal(back.cyber.version,1);assert(observation(back,back.players[0]).cyber.self.capacity>=1);
 assert.equal(snapshot(back,1).cyber.ops.length,0,'defender never sees foreign operations in flight');
});
await check('new units: camel rider, press crew, combat robot, drone swarm',async()=>{
 for(const k of ['camelrider','journalist','autonomousinfantry','swarmdrone']){assert(R.UNITS[k],k);for(const f of [k+'.webp',k+'-death.webp']){const st=await stat(new URL('web/assets/unit-poses/'+f,root));assert(st.size>20000,f);}}
 assert.equal(R.UNITS.autonomousinfantry.salary,0);assert(R.UNITS.autonomousinfantry.maintenance>0);assert(R.UNITS.autonomousinfantry.ignoreWounds);
 const g=world('EPOCH-UNITS',['saladin','pericles']),[a,b]=g.players,ca=found(g,a),cb=found(g,b);a.met=[1];b.met=[0];
 const desert=g.map.tiles.find(t=>t.terrain==='desert'&&!t.cityId)||g.map.tiles.find(t=>!t.cityId&&!['coast','ocean','mountain'].includes(t.terrain));const camel=addUnit(g,a.id,'camelrider',desert.id);desert.terrain='grass';const grass=unitStrength(g,camel);desert.terrain='desert';assert.equal(unitStrength(g,camel)-grass,6,'camel desert bonus');
 a.civics.push('media');a.manual=false;assert(!E_buildable(g,a,ca,'journalist'),'native AI does not train press crews');a.manual=true;assert(E_buildable(g,a,ca,'journalist'));
 const near=g.map.tiles.find(t=>R.dist(t,g.map.tiles[cb.tile],g.map)===1&&!['coast','ocean','mountain'].includes(t.terrain));const crew=addUnit(g,a.id,'journalist',near.id);a.knownCities={[cb.id]:{id:cb.id,owner:1,tile:cb.tile,name:cb.name}};a.visible=[...new Set([...(a.visible||[]),cb.tile,near.id])];
 const act=legalActions(g,a).find(x=>x.type==='report'&&x.unit===crew.id);assert(act&&act.targetCity===cb.id);const tourism=a.tourism||0;applyAction(g,a,act);
 assert(g.cyber.effects.some(e=>e.kind==='opinion'&&e.city===cb.id&&e.value===-8));assert((a.tourism||0)>tourism);assert.equal(crew.charges,1);assert(actionSpec('report'));
});
await check('ai policies and government use effect specs',async()=>{
 const g=world('EPOCH-RULES-6',['augustus','caesar']),p=g.players[0];found(g,p);p.civics.push('code','craftsmanship','trade','mysticism','empire','state');p.gold=999;
 const actions=legalActions(g,p).filter(a=>a.type==='government'||a.type==='policies');assert(actions.length>0);assert(actions.every(a=>Number.isFinite(a.hint.netBenefit)));
});
await check('same-size research changes and updated military effects invalidate caches',()=>{
 const g=world('EPOCH-CACHE',['pericles','tokugawa']),p=g.players[0],city=found(g,p);
 const baseProduction=epochCityBonuses(g,city).flat.production||0;
 p.techs=['pottery'];assert.equal(epochCityBonuses(g,city).flat.food,1);
 p.techs[0]='wheel';assert.equal(epochCityBonuses(g,city).flat.food,undefined);
 assert.equal(epochCityBonuses(g,city).flat.production-baseProduction,1);
 p.techs[0]='computers';assert.equal(R.nationalEffects(p,20).compute,2);
 p.techs[0]='quantum';assert.equal(R.nationalEffects(p,20).compute,10);
 p.policies=['conscription'];p.heritageEffects={fixture:{militaryPolicyEffectiveness:.1}};
 assert.equal(R.nationalEffects(p,20).upkeepDiscount,.55);
 const base=R.unitUpkeep('warrior').total;
 assert(Math.abs(R.unitUpkeep('warrior',p).total-base*.45)<.02);
 p.heritageEffects.fixture.militaryPolicyEffectiveness=.3;
 assert.equal(R.nationalEffects(p,20).upkeepDiscount,.65);
});
await check('discipline affects combat exactly once',()=>{
 const g=world('EPOCH-DISCIPLINE',['pericles','tokugawa']),p=g.players[0],city=found(g,p);
 const here=g.map.tiles[city.tile],near=g.map.tiles.find(t=>R.dist(t,here,g.map)===1&&!['coast','ocean','mountain'].includes(t.terrain));
 const warrior=addUnit(g,p.id,'warrior',here.id),enemy=addUnit(g,-1,'warrior',near.id);
 p.visible.push(near.id);
 const strength=()=>legalActions(g,p).find(a=>a.unit===warrior.id&&a.targetUnit===enemy.id).hint.strength;
 const base=strength();p.civics.push('code');p.policies=['discipline'];assert.equal(strength()-base,6);
 p.heritageEffects={fixture:{militaryPolicyEffectiveness:.5}};assert.equal(strength()-base,9);
 const bank=p.cultureBank||0;city.walls=40;enemy.hp=1;
 applyAction(g,p,{type:'cityAttack',city:city.id,targetUnit:enemy.id});
 assert.equal(p.cultureBank-bank,8);
 assert(p.boosts.includes('archery'));
});
await check('wonder legends reward immediate boosts and follow ownership transfers',()=>{
 const g=world('EPOCH-WONDER-TRANSFER',['pericles','tokugawa']),[p,q]=g.players,city=found(g,p);found(g,q);
 g.wonders.greatlibrary={owner:p.id,city:city.id};g.wonders.fast_telescope={owner:p.id,city:city.id};
 refreshEpoch(g,p);assert.equal(R.nationalEffects(p,20).compute,6);
 const bank=p.scienceBank||0;boost(g,p,'writing');boost(g,p,'writing');
 assert.equal(p.scienceBank-bank,15);
 city.owner=q.id;transferCityTerritory(g,city,q.id);
 assert.equal(R.nationalEffects(p,20).compute,undefined);
 assert.equal(R.nationalEffects(q,20).compute,6);
});
await check('opinion identity respects fog in nested city projections',()=>{
 const g=world('EPOCH-OPINION-FOG',['pericles','tokugawa']),[p,q]=g.players,city=found(g,p),other=found(g,q);
 p.met=[];city.opinion={local:1,own:1,foreign:3,foreignOwner:q.id,net:-2};
 other.opinion={local:4,own:4,foreign:1,foreignOwner:p.id,net:3};
 p.visible.push(other.tile);
 assert.equal(snapshot(g,p.id).cities.find(c=>c.id===city.id).opinion.foreignOwner,null);
 assert.equal(observation(g,p).cities.find(c=>c.id===city.id).opinion.foreignOwner,null);
 assert.equal(snapshot(g,p.id).cities.find(c=>c.id===other.id).opinion,undefined);
 assert.equal(snapshot(g,-1).cities.find(c=>c.id===city.id).opinion.foreignOwner,q.id);
 p.met.push(q.id);
 assert.equal(snapshot(g,p.id).cities.find(c=>c.id===city.id).opinion.foreignOwner,q.id);
 p.techs.push('internet');p.knownCities[other.id]={id:other.id,owner:q.id,tile:other.tile};
 other.buildings.push('factory');p.visible=p.visible.filter(id=>id!==other.tile);
 assert(cyberActions(g,p).some(a=>a.op==='disinformation'&&a.city===other.id));
 assert(!cyberActions(g,p).some(a=>a.op==='gridstrike'&&a.city===other.id));
 p.visible.push(other.tile);
 assert(cyberActions(g,p).some(a=>a.op==='gridstrike'&&a.city===other.id));
});
await check('old saves load with ruleset 3 (read-only)',async()=>{
 const files=existsSync(new URL('saves/',root))?(await readdir(new URL('saves/',root))).filter(f=>f.endsWith('.json')).sort():[];const pick=['autosave.json',...files.filter(f=>/before-new-mv1dbiah|before-great-person/.test(f))].filter(f=>existsSync(new URL('saves/'+f,root))).slice(0,2);
 if(!pick.length)console.log('   no local saves; old-save probe skipped');
 for(const f of pick){const g=restore(await readFile(new URL('saves/'+f,root),'utf8'));for(const p of g.players)assert(p.policies.every(k=>R.POLICIES[k]));finishTurn(g);restore(serialize(g));console.log('  ',f,'turn',g.turn);}
});
console.log(JSON.stringify({passed:true,checks:results.length}));
