// Private match with synthetic contacts and no desktop server or disk saves.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {dist,TECHS,CIVICS} from '../src/rules.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {projectSeat} from '../src/environment/projection.mjs';
import {settlementLens} from '../src/player-planning.mjs';

const g=E.createGame({players:3,seed:'LEDGER-91',size:'small',playMode:'turns',autosaveEnabled:false,barbarians:false});
g.players.forEach(o=>assignController(o,'human'));
const [p,ally,stranger]=g.players;
for(const o of [ally,stranger]){
 const u=g.units.find(v=>v.owner===o.id&&v.type==='settler');
 E.applyAction(g,o,{type:'found',unit:u.id});
}
const settler=g.units.find(u=>u.owner===p.id&&u.type==='settler');
const nearby=g.map.tiles.filter(t=>dist(t,g.map.tiles[settler.tile],g.map)<=6).map(t=>t.id);
p.visible=p.explored=nearby;
p.met=[ally.id];ally.met=[p.id,stranger.id];stranger.met=[ally.id];
ally.techs=Object.keys(TECHS).slice(0,3);ally.civics=Object.keys(CIVICS).slice(0,2);
E.event(g,'diplomacy',ally.short+' 向 '+stranger.short+' 宣战。',null,null,null,[ally.id,stranger.id]);
E.event(g,'diplomacy',stranger.short+' 与 '+ally.short+' 达成和约。');
E.event(g,'production','hidden production',stranger.id,settler.tile);
E.event(g,'explore','private village',ally.id,settler.tile);
E.event(g,'science',ally.short+' 完成 载人登月。',null,null,null,[ally.id]);
E.event(g,'climate','public climate');
const hidden=g.events.slice(2,6).map(e=>e.id);
for(const view of [E.snapshot(g,p.id),projectSeat(g,p.id,{profile:'benchmark'})]){
 const known=view.players[ally.id],unknown=view.players[stranger.id];
 const y=E.empireYields(g,ally);
 assert.deepEqual(known.publicProgress,{science:y.science,culture:y.culture,techs:3,civics:2});
 assert(!known.techs&&!known.civics&&!known.research&&!unknown.publicProgress&&!unknown.victory);
 assert(!unknown.leaderKey&&!unknown.driver&&unknown.name!==stranger.name&&unknown.short!==stranger.short);
 assert(!view.events.some(e=>hidden.includes(e.id)||e.audience||e.witnesses));
 assert.equal(view.events[0].text,'public climate');assert(view.events[1].text.includes('登月'));
}
assert.equal(E.snapshot(g,-1).events.filter(e=>hidden.includes(e.id)).length,4);
const later=E.restore(E.serialize(g));later.players[0].met.push(2);
assert(!E.snapshot(later,0).events.some(e=>e.id===hidden.at(-1)),'no retroactive war headlines');
console.log('PASS player and benchmark contacts, private village rewards, legacy and new dispatches, observer');
if(process.argv.includes('--render'))await render();

async function render(){
 const {default:runtime}=await import('./browser-runtime.cjs');
 const out=new URL('../output/playwright/chronicle/',import.meta.url);
 await mkdir(out,{recursive:true});
 const flat=process.argv.includes('--2d');
 const match=await MatchRuntime.create({players:3,size:'small',seats:g.players.map(o=>({seat:o.id,kind:'human'}))});
 await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
 const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
 const me=match.game.players[0];me.visible=me.explored=nearby;me.met=[ally.id];
 const expected=settlementLens(match.game,me,settler.id);
 assert.deepEqual([...new Set(expected.map(v=>v.tier))].sort(),['blocked','legal','recommended','unscored']);
 assert(!(await match.events(token)).events.some(e=>hidden.includes(e.id)));
 const host=await listen(match,{port:0});let browser;
 try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
   args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];let calls=0;
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('request',req=>{if(req.url().includes('/api/unit-plan?')&&!req.url().includes('tile='))calls++;});
  await page.addInitScript(flat=>{
   if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
   localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
  },flat);
  const shot=name=>page.screenshot({path:fileURLToPath(new URL(name+(flat?'-2d':'')+'.jpg',out)),quality:91});
  await page.goto(host.url+'/?access='+token);
  await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:90000});
  await page.waitForTimeout(600);
  await page.evaluate(tile=>{
   const r=__civ.renderer;r.targetCam=null;r.cam=r.position(__civ.game.map.tiles[tile]);r.zoom=1.9;r.markCameraDirty();r.render();
  },settler.tile);
  await page.waitForTimeout(400);
  const point=await page.evaluate(u=>{
   const r=__civ.renderer,h=r.unitHits?.findLast(h=>h.unit?.id===u.id);
   return h?{x:h.x+h.width/2,y:h.y+h.height/2}:r.screen(__civ.game.map.tiles[u.tile]);
  },settler);
  // The opening settler may already be selected with a linked escort. A second
  // right-click on a selected stack intentionally cycles to the other unit.
  if(await page.evaluate(id=>__civ.selection?.id===id,settler.id)){
   await page.waitForFunction(()=>__civ.renderer.settlementLens?.size>0);
   await page.mouse.click(point.x,point.y);
   await page.waitForFunction(()=>!__civ.selection&&!__civ.renderer.settlementLens);
  }
  const beforeSelect=calls;
  await page.mouse.click(point.x,point.y,{button:'right'});
  await page.waitForFunction(id=>__civ.selection?.id===id&&__civ.renderer.settlementLens?.size>0,settler.id);
  const selectedCalls=calls;
  assert(selectedCalls>=1&&selectedCalls<=beforeSelect+1,'selection must reuse or fetch a single unit plan');
  await page.evaluate(()=>__civ.refresh(true));
  await page.waitForTimeout(850);
  assert.equal(calls,selectedCalls,'unchanged state polls should reuse the selected lens');
  assert.deepEqual(await page.evaluate(()=>[...__civ.renderer.settlementLens.values()]),expected);
  assert(await page.locator('#settlement-legend').isVisible());await shot('settler');
  await page.mouse.click(point.x,point.y);
  await page.waitForFunction(()=>!__civ.selection&&!__civ.renderer.settlementLens);
  await page.locator('#civ-rankings-btn').evaluate(el=>el.click());
  await page.locator('[data-cr-tab="overview"]').first().click();
  const drawer=page.locator('#civ-rankings');
  await drawer.locator('[data-progress-sort="techs"]').click();
  assert.deepEqual(await drawer.locator('[data-progress-player]').evaluateAll(els=>els.map(el=>+el.dataset.progressPlayer)),[1,0]);
  assert(!(await drawer.innerText()).includes(stranger.name));
  await shot('rankings');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(350);
  assert(await drawer.locator('.cr-body').evaluate(b=>b.scrollWidth<=b.clientWidth+1));
  assert(await drawer.locator('.cr-progress').evaluate(table=>{
   const heads=[...table.rows[0].cells].map(cell=>cell.getBoundingClientRect().right);
   return [...table.rows].every(tr=>[...tr.cells].every((cell,i)=>Math.abs(cell.getBoundingClientRect().right-heads[i])<1));
  }),'all columns must line up on mobile');
  await shot('rankings-mobile');
  await page.route('**/api/state?delay=*',async route=>{
   await new Promise(resolve=>setTimeout(resolve,300));
   await route.fulfill({json:{ok:true}});
  });
  const delays=await page.evaluate(async()=>{
   await __civ.api('state?delay=test-only');
   return __civ.slowOperations;
  });
  assert(delays.length<=32&&delays.some(row=>row.kind==='state'&&row.ms>=250));
  assert(!JSON.stringify(delays).includes('test-only'));
  assert.deepEqual(errors,[]);
  console.log('PASS real right-click settlement bands, stable refresh, left-click cancel, ranked contacts and narrow viewport');
 }finally{
  await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
 }
}
