// Synthetic contacts and decisions, using the normal player turn UI.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {cityStateEnvoyBlock,dist,dedicationOptions} from '../src/rules.mjs';
import {ageTurn} from '../src/ages.mjs';
import {field} from './imperial-fixture.mjs';
import {beginWar} from '../src/warfare.mjs';
import {initializeGovernors} from '../src/governors.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {PlayerTaskDock,pendingSummary} from '../web/player-tasks.js';

function fixture(){
 const g=E.createGame({players:2,size:'small',seed:'SEAL-123',playMode:'turns',autosaveEnabled:false,barbarians:false,climateEnabled:false,naturalWondersEnabled:false});
 const p=g.players[0];
 g.players.forEach(o=>assignController(o,'human'));
 const home=E.foundCity(g,p,g.units.find(u=>u.owner===0&&u.type==='settler'));
 const t=g.map.tiles.find(t=>dist(g.map.tiles[home.tile],t,g.map)===5&&E.canSettle(g,p,t));
 const away=E.foundCity(g,p,E.addUnit(g,p.id,'settler',t.id));
 g.units=g.units.filter(u=>u.owner!==0);
 p.civics=['code','trade','empire'];initializeGovernors(g);
 p.faith=0;p.research='pottery';p.civic='craftsmanship';
 for(const city of [home,away])E.applyAction(g,p,{type:'produce',item:'warrior',city:city.id});
 const merchant=Object.assign(E.addUnit(g,p.id,'trader',home.tile),{tradeHome:home.id});
 E.refreshVisibility(g);
 const [blocked,target]=g.cityStates.states;
 for(const s of g.cityStates.states)s.met=s.met.filter(id=>id!==p.id);
 for(const s of [blocked,target])s.met.push(p.id);
 blocked.wars.push(p.id);p.envoys=1;
 return {g,p,home,away,merchant,blocked,target};
}
{
 const {g,p,target,blocked}=fixture(),dock=new PlayerTaskDock({},{cityStateEnvoyBlock});
 const view={game:E.snapshot(g,p.id),view:p.id};
 const cs=view.game.cityStates,recipients=cs.states;
 const visible=(review=false)=>{
   const data={tasks:[{kind:'envoy',state:target.id}]};
   dock.filterEnvoys(data,view,review);
   return data.tasks.length;
 };
 cs.states=[];assert.equal(visible(),0);
 cs.states=recipients;assert.equal(visible(),1);
 assert.equal(visible(true),0);
 view.game.turn++;assert.equal(visible(),0);
 cs.reserves[0].envoys++;assert.equal(visible(),1);
 assert.equal(visible(true),0);
 cs.states.find(s=>s.id===blocked.id).wars=[];
 assert.equal(visible(),1);
 console.log('PASS no envelope with no visible recipient, review persists until new envoys or new eligible states');
}
function offer(g,tier){
 const p=g.players[0],era=3,options=dedicationOptions(tier,era);
 p.age.tier=tier;
 p.age.pending={tier,count:tier==='heroic'?3:1,options,era,deadline:g.turn+3,index:g.ages.index};
 return options;
}
const tasks=g=>playerTasks(g,0).tasks;
const kinds=g=>tasks(g).map(t=>t.kind);
const f=fixture(),{g,p,home,away,merchant,target}=f;
const before=E.serialize(g),list=tasks(g);
assert.deepEqual(kinds(g),['governor','envoy','trade']);
assert.equal(list[1].state,target.id);
assert.equal(list[2].unit,merchant.id);
assert.equal(list[2].title,'建立贸易路线');
assert.match(pendingSummary(list),/总督、派遣使节、贸易路线/);
assert.equal(E.serialize(g),before);
assert.deepEqual(tasks(E.restore(before)),list);
const governor=list[0].governor;
E.applyAction(g,p,{type:'appointGovernor',governor});
assert.equal(tasks(g)[0].title,'派驻总督');
E.applyAction(g,p,{type:'assignGovernor',governor,city:home.id});
assert.deepEqual(kinds(g),['envoy','trade']);
E.applyAction(g,p,{type:'sendCityEnvoy',state:target.id});
assert.deepEqual(kinds(g),['trade']);
E.applyAction(g,p,{type:'trade',city:home.id,targetCity:away.id,unit:merchant.id});
assert.deepEqual(kinds(g),[]);
console.log('PASS read-only task generation, reload, title, vacant office, known peaceful city-state, trader and completion');
{
 const {g,p,target,merchant}=fixture();
 target.envoys[p.id]=100;
 merchant.acted=true;
 assert.deepEqual(kinds(g),['governor']);
 target.envoys[p.id]=0;target.met=[];
 merchant.acted=false;p.civics=p.civics.filter(v=>v!=='trade');
 assert.deepEqual(kinds(g),['governor']);
 p.civics.push('trade');p.explored=[merchant.tile];
 assert.equal(tasks(g).at(-1).title,'商人改驻');
 p.explored=[];
 assert.deepEqual(kinds(g),['governor']);
 p.manual=false;assert.deepEqual(kinds(g),[]);
 p.manual=true;g.turnOrder={order:[1,0],index:0};assert.deepEqual(kinds(g),[]);
}
{
 const {g,merchant}=fixture();
 g.units=g.units.filter(u=>u!==merchant);
 const opportunities=tasks(g).filter(t=>t.kind==='trade');
 assert.equal(opportunities.length,1);
 const reminder=opportunities[0];
 assert.equal(reminder.command,'trainTrader');assert.equal(reminder.vacancies,1);
 const copy=E.restore(E.serialize(g));
 E.applyAction(copy,copy.players[0],{type:'produce',item:'trader',city:reminder.city,queue:true});
 assert(!kinds(copy).includes('trade'));
 const fogged=E.restore(E.serialize(g));fogged.players[0].explored=[];
 assert(!kinds(fogged).includes('trade'));
 delete g.settings.traderRules;
 assert.equal(tasks(g).filter(t=>t.kind==='trade'&&t.city&&!t.unit).length,2);
}
console.log('PASS usable trade slots, no duplicate training or hidden markets, spent merchants, inactive seats and legacy routes');
{
 const {g,p,q,home,tile}=field();
 beginWar(g,p,q,E.event);
 const enemy=E.addUnit(g,q.id,'warrior',tile(4,3).id);E.refreshVisibility(g);
 const defense=()=>tasks(g).find(t=>t.kind==='defense'&&t.city===home.id);
 home.walls=0;assert(!defense());
 home.walls=100;assert(defense()?.targets.includes(enemy.id));
 home.attacked=true;assert(!defense());
 home.attacked=false;p.visible=p.visible.filter(id=>id!==enemy.tile);assert(!defense());
 console.log('PASS city defense only queues visible legal shots, never mere proximity');
}
for(const tier of ['normal','golden','heroic','dark']){
 const {g,p}=fixture();
 const choices=offer(g,tier),saved=E.serialize(g);
 assert.deepEqual(kinds(g),['age','governor','envoy','trade']);
 assert.equal(tasks(g)[0].modal,'age');
 assert.match(pendingSummary(tasks(g)),/时代献礼、总督/);
 assert(!playerTasks(g,1).tasks.some(t=>t.kind==='age'));
 assert.equal(E.serialize(g),saved);
 const timed=E.restore(saved);
 assert.deepEqual(tasks(timed),tasks(g));
 timed.turn=timed.players[0].age.pending.deadline;
 ageTurn(timed);
 assert(!kinds(timed).includes('age'));
 E.applyAction(g,p,{type:'ageBonus',items:choices.slice(0,p.age.pending.count)});
 assert.deepEqual(kinds(g),['governor','envoy','trade']);
}
console.log('PASS one owner-only reminder per tier until confirmation or automatic choice');
if(process.argv.includes('--render'))await render();
async function render(){
 const {default:runtime}=await import('./browser-runtime.cjs');
 const out=new URL('../output/playwright/council/',import.meta.url);
 await mkdir(out,{recursive:true});
 const match=await MatchRuntime.create({players:2,size:'small',seats:[0,1].map(seat=>({seat,kind:'human'}))});
 const {g,target,home,away,merchant}=fixture();
 const capacity=E.tradeCapacity(g,g.players[0]);
 assert.equal(capacity,1);
 const offerKeys=offer(g,'heroic');
 await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
 const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
 const host=await listen(match,{port:0});
 const compact=process.argv.includes('--compact'),suffix=compact?'-compact':'';
 let browser,page;
 const shot=async(name,clip)=>page.screenshot({path:fileURLToPath(new URL(name+suffix+'.png',out)),clip});
 try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
   args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  page=await browser.newPage({viewport:compact?{width:390,height:844}:{width:1440,height:900}});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname]);});
  await page.addInitScript(flat=>{
   if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
   localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
  },compact);
  await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded',timeout:75000});
  await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:75000});
  const orb=page.locator('#player-task-dock .pt-main');
  const hint=orb.locator(':scope > span');
  const hidden=async()=>assert.equal(await hint.isVisible(),false,'Unexpected task hint');
  const check=async (kind,asset=kind)=>{
   await page.locator('.pt-main.k-'+kind).waitFor();
   await page.mouse.move(0,0);
   await hidden();
   assert.equal(await orb.getAttribute('title'),null);
   const name=await orb.getAttribute('aria-label');
   assert(name && (await hint.textContent()).startsWith(name));
   const {width,height}=page.viewportSize(),clip={x:width-235,y:height-291,width:235,height:291};
   await shot(kind+'-idle',clip);
   await orb.hover();
   const {bg,delay}=await orb.evaluate(b=>({
    bg:getComputedStyle(b).backgroundImage,delay:getComputedStyle(b.querySelector('span')).transitionDelay
   }));
   assert(bg.includes(asset+'.webp'),bg);
   assert.equal(delay,'0.5s');
   await page.waitForTimeout(250);await hidden();
   await hint.waitFor({state:'visible',timeout:1500});
   await shot(kind,clip);
   await page.mouse.move(0,0);
   await hidden();
  };
  const close=async()=>{await page.keyboard.press('Escape');await page.locator('#modal[open]').waitFor({state:'hidden'});};
  const cards=page.locator('#b4-age[open] .era-card');
  await cards.first().waitFor();
  await cards.first().click();
  await page.locator('[data-b4-agelater]').click();
  await check('age');
  assert.equal(await page.locator('.pt-end-count').innerText(),'4');
  assert(await page.locator('.pt-end').isEnabled());
  await page.locator('[data-pt-cycle="1"]').click();
  await page.locator('.pt-main.k-governor').waitFor();
  await page.locator('[data-pt-cycle="-1"]').click();
  await page.locator('.pt-main.k-age').waitFor();
  await page.evaluate(()=>{
   const audio=__civ.audio,play=audio.play.bind(audio);
   window.deals=[];
   audio.play=async(...args)=>{
    const ok=await play(...args);
    if(args[0]==='era-deal')window.deals.push(ok);
    return ok;
   };
   audio.setPreferences({music:0,effects:.7,muted:false});
  });
  await orb.click();
  await cards.first().waitFor();
  await page.waitForFunction(()=>window.deals.length>0);
  assert.equal(await cards.first().getAttribute('aria-pressed'),'true');
  await cards.nth(1).click();
  await cards.nth(2).click();
  await page.evaluate(()=>__civ.refresh(true));
  assert.deepEqual(await page.evaluate(()=>window.deals),[true],'the whole deal plays once, including across selection and refresh');
  await page.locator('[data-b4-ageconfirm]').click();
  await page.locator('#b4-age[open]').waitFor({state:'hidden'});
  await page.locator('.pt-main.k-governor').waitFor();
  assert.deepEqual(match.game.players[0].age.bonuses,offerKeys.slice(0,3));
  assert.equal(await page.locator('.pt-main.k-age').count(),0);
  await page.evaluate(()=>__civ.audio.setPreferences({muted:true}));
  console.log('PASS Later, cycling, partial heroic selection, deal cue and confirmation');
  await check('governor');
  await page.locator('[data-pt-cycle="-1"]').hover();
  await page.waitForTimeout(550);await hidden();
  await page.locator('[data-pt-cycle="-1"]').focus();
  await page.keyboard.press('Tab');
  assert(await orb.evaluate(b=>b.matches(':focus-visible')));
  assert(await hint.isVisible(),'Tab focus should reveal the hint without delay');
  await page.keyboard.press('Tab');await hidden();
  assert.equal(await page.locator('.pt-end-count').innerText(),'3');
  assert(await page.locator('.pt-end').isEnabled());
  await page.locator('[data-pt-cycle="1"]').click();await check('envoy');
  assert.notEqual(await page.evaluate(()=>__civ.selection?.type),'unit');
  await page.locator('[data-pt-cycle="1"]').click();await check('trade','ic-route');
  await page.locator('[data-pt-cycle="1"]').click();await page.locator('.pt-main.k-governor').waitFor();
  await orb.click();
  await page.locator('[data-imperial-action*="appointGovernor"]').click();
  await page.locator('#ic-governor-assign').waitFor();await close();
  await page.waitForFunction(()=>document.querySelector('.pt-main')?.getAttribute('aria-label')==='派驻总督');
  await orb.click();await page.locator('#ic-governor-assign').click();
  await page.waitForFunction(()=>document.querySelector('.pt-main.k-envoy'));
  await close();
  await orb.click();
  await page.locator('.ic-world[data-tab="states"]').waitFor();
  assert.equal(await page.locator('[data-cs-pick].on').getAttribute('data-cs-pick'),String(target.id));
  await page.locator('.pt-main.k-trade').waitFor({state:'attached'});
  await close();
  await page.evaluate(()=>__civ.refresh(true));
  assert.equal(await page.locator('.pt-main.k-envoy').count(),0,'Reading the states page retires the reminder without consuming an envoy');
  assert.equal(match.game.players[0].envoys,1);
  await page.evaluate(()=>__civ.openModal('worldsystems'));
  await page.locator('[data-imperial-action*="sendCityEnvoy"]').click();
  await page.waitForFunction(()=>document.querySelector('.pt-main.k-trade'));
  await close();await orb.click();
  const offer=page.locator('.offers button[data-trade]').first();
  await offer.waitFor();
  // The third card taken via the orb grants one extra trade route.
  assert.equal(E.tradeCapacity(match.game,match.game.players[0]),capacity+1);
  assert.match(await page.locator('.trade-overview').innerText(),/0\s*\/\s*2\b/);
  assert.match(await page.locator('.relocations').innerText(),/有可用线路/);
  assert((await offer.innerText()).includes(away.name));
  // Reviewing a real route clears the reminder even across a refresh.
  await page.locator('.pt-main.k-end').waitFor({state:'attached'});
  await offer.click();
  await page.locator('.pt-main.k-trade[aria-label*="训练商人"]').waitFor();
  await check('trade','ic-route');
  await orb.click();
  await page.locator('#modal .cw-search').waitFor();
  assert.equal(await page.locator('.cw-search').inputValue(),'商人');
  assert.equal(await page.locator('.cw-row').count(),1);
  await shot('train-trader');
  await close();
  await page.evaluate(()=>__civ.refresh(true));
  await page.locator('.pt-main.k-end').waitFor();
  await check('end');
  assert.equal(await page.locator('.pt-end').count(),0);
  const live=match.game;
  assert.equal(Object.values(live.players[0].governors.roster)[0].city,home.id);
  assert.equal(live.cityStates.states.find(s=>s.id===target.id).envoys[0],1);
  assert(live.routes.some(r=>r.from===home.id&&r.to===away.id&&r.trader===merchant.id));
  assert.deepEqual(errors,[]);
  console.log('PASS real task cycle, appointment, assignment, returning to city-states, sending an envoy, trader dispatch and end-turn hourglass');
 }catch(error){
  if(page&&!page.isClosed()){
   console.error(await page.locator('#toast').textContent({timeout:1500}).catch(()=>page.url()));
   await shot('failure').catch(()=>{});
  }
  throw error;
 }
 finally{await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();}
}
