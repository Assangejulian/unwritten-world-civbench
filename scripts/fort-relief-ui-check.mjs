// Temporary seat and browser profile. Never touch the local game's saves.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {neighbors} from '../src/world.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

const g=E.createGame({players:2,size:'small',seed:'ORDER-48',barbarians:false,autosaveEnabled:false,
  climateEnabled:false,naturalWondersEnabled:false,playMode:'turns'});
for(const p of g.players){
  assignController(p,'human');
  E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===p.id&&u.type==='settler').id});
}
const city=g.cities.find(c=>c.owner===0),ring=neighbors(g.map,g.map.tiles[city.tile]);
for(const t of ring)Object.assign(t,{terrain:'plains',hill:false,feature:null,river:false,owner:0,
  territoryCity:city.id,road:true,resource:null});
ring[0].fort={owner:0,hp:160,style:'qin'};
const guard=g.units.find(u=>u.owner===0&&u.type==='warrior');
const first=g.units.find(u=>u.owner===0&&u.type==='scout');
const second=E.addUnit(g,0,'warrior',ring[4].id);
for(const [unit,slot,hp] of [[guard,0,100],[first,2,65],[second,4,30]]){
  Object.assign(unit,{type:'warrior',tile:ring[slot].id,hp,moves:2,acted:false});
}
E.refreshVisibility(g);
assert.equal(E.fortReliefTargets(g,g.players[0],guard).length,2);

const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'human'}]});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const out=new URL('../output/playwright/fort-relief/',import.meta.url);
const flat=process.argv.includes('--2d'),orders=[],errors=[];
let browser,page;
const shot=name=>page.screenshot({path:fileURLToPath(new URL(name+(flat?'-2d':'')+'.png',out))});
async function unitPoint(id){
  return page.evaluate(id=>{
    const {renderer:r,game}=__civ,unit=game.units.find(u=>u.id===id);
    const h=r.unitHits?.findLast(h=>h.unit?.id===id);
    const point=h?{x:h.x+h.width/2,y:h.y+h.height/2}:r.screen(game.map.tiles[unit.tile]);
    return [point.x,point.y];
  },id);
}
try{
  await mkdir(out,{recursive:true});
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  page=await browser.newPage({viewport:{width:1440,height:850}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(new URL(r.url()).pathname==='/api/action')orders.push(r.postDataJSON().action);});
  await page.addInitScript(flat=>{
    if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
    localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
  },flat);
  await page.goto(host.url+'/?access='+token);
  await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:90000});
  await page.evaluate(id=>{
    const {game,renderer:r}=__civ;
    r.targetCam=null;r.cam=r.position(game.map.tiles[id]);r.zoom=2.6;r.markCameraDirty();r.render();
  },city.tile);
  await page.waitForTimeout(500);
  const button=page.locator('[data-cud-key="a:fortRelief"]');
  const clickUnit=async id=>page.mouse.click(...await unitPoint(id),{button:'right'});
  const choose=async()=>{
    await button.click();
    await page.waitForFunction(()=>__civ.renderer.orders.some(o=>o.type==='fortRelief'));
    assert.deepEqual(await page.evaluate(()=>__civ.renderer.orders.map(o=>[o.type,o.targetUnit]).sort()),
      [['fortRelief',first.id],['fortRelief',second.id]].sort());
  };
  await clickUnit(guard.id);
  await button.waitFor();
  assert.match(await button.getAttribute('aria-label'),/烽火换防/);
  assert.equal(await page.evaluate(()=>__civ.renderer.orders.some(o=>o.type==='fortRelief')),false);
  await choose();
  await clickUnit(guard.id);
  assert.equal(await page.evaluate(()=>__civ.renderer.orders.filter(o=>o.type==='fortRelief').length),2);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!__civ.renderer.orders.some(o=>o.type==='fortRelief'));
  assert.deepEqual(orders,[]);
  if(!await button.isVisible())await clickUnit(guard.id);
  await choose();
  await page.mouse.move(...await unitPoint(second.id));
  await page.waitForFunction(()=>document.getElementById('order-hint').textContent.includes('30/100'));
  await shot('targets');
  await clickUnit(second.id);
  await page.waitForFunction(({id,tile})=>__civ.game.units.find(u=>u.id===id)?.tile===tile,
    {id:second.id,tile:guard.tile});
  assert.deepEqual(orders,[{type:'fortRelief',unit:guard.id,targetUnit:second.id}]);
  await page.waitForTimeout(1300);
  await clickUnit(second.id);
  await page.waitForFunction(()=>document.querySelector('[data-cud-key="a:fortRelief"]')?.disabled);
  assert.match(await button.getAttribute('aria-label'),/冷却 3 回合/);
  assert.equal(await button.textContent(),'3 回合');
  await shot('cooldown');
  // The seat host runs turns. Exercise alternate clock labels in the browser
  // without changing the server's simulation or sending any additional orders.
  const labels=await page.evaluate(({tile,id})=>{
    const {game,session}=__civ,fort=game.map.tiles[tile].fort;
    const label=()=>{
      __hexUi.selectTile(tile,id);
      return document.querySelector('[data-unit-action="fortRelief"]').textContent;
    };
    const result=[];
    session.mode='realtime';session.time=100;session.nextEconomy=120;
    result.push(label());
    delete fort.reliefUntilTurn;fort.reliefUntilTime=160;
    result.push(label());
    session.time=159.2;result.push(label());
    session.time=160;result.push(label());
    // Turns start at one. Convert the remaining time, even partway through a period.
    session.mode='turns';session.time=100;result.push(label());
    session.time=140;result.push(label());
    session.time=159.2;result.push(label());
    session.time=160;result.push(label());
    fort.hp=80;result.push(label());
    fort.hp=160;game.map.tiles[tile].roadPillaged=true;result.push(label());
    return result;
  },{tile:guard.tile,id:second.id});
  assert.deepEqual(labels.map(s=>s.split(' · ').at(-1)),['冷却 60 秒','冷却 60 秒','冷却 1 秒','烽火换防',
    '冷却 3 回合','冷却 1 回合','冷却 1 回合','烽火换防','需修复堡垒','需修复道路']);
  assert.deepEqual(errors,[]);
  console.log('PASS explicit fort relief, preview, cancellation, selected target, cooldown');
}catch(error){
  if(page){
    console.error(errors,orders,await page.evaluate(()=>({selection:__civ.selection,
      prompt:document.getElementById('order-hint')?.textContent})).catch(()=>null));
    await shot('failed').catch(()=>{});
  }
  throw error;
}finally{
  await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));
  match.simulation.dispose();
}
