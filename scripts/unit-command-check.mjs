// Real seat, temporary HTTP listener, no save files or player browser state.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {neighbors} from '../src/world.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

function prepare(){
  const g=E.createGame({players:2,size:'small',seed:'ORDER-48',barbarians:false,
    autosaveEnabled:false,climateEnabled:false,naturalWondersEnabled:false,playMode:'turns'});
  g.settings.playMode='turns';
  for(const player of g.players){
    assignController(player,'human');
    const settler=g.units.find(u=>u.owner===player.id&&u.type==='settler');
    E.applyAction(g,player,{type:'found',unit:settler.id});
    player.relations[1-player.id].status='war';player.met=[1-player.id];
  }
  const p=g.players[0],c=g.cities.find(c=>c.owner===p.id),adjacent=neighbors(g.map,g.map.tiles[c.tile]);
  p.gold=500;p.techs=['archery'];
  for(const t of adjacent)Object.assign(t,{terrain:'plains',hill:false,feature:null,river:false,owner:0,territoryCity:c.id});
  const [guard,scout,enemy]=[g.units.find(u=>u.owner===0&&u.type==='warrior'),g.units.find(u=>u.owner===0&&u.type==='scout'),g.units.find(u=>u.owner===1&&u.type==='warrior')];
  Object.assign(guard,{type:'slinger',tile:c.tile,hp:55,moves:2,acted:false});
  Object.assign(scout,{type:'warrior',tile:adjacent[2].id,hp:80,moves:2,acted:false});
  const other=neighbors(g.map,adjacent[2]).find(t=>t.id!==c.tile&&adjacent.includes(t));
  Object.assign(other,{hill:true});
  Object.assign(enemy,{tile:other.id,hp:76,moves:2,acted:false,fortified:true});
  const spare=g.units.find(u=>u.owner===1&&u.type==='scout');
  Object.assign(spare,{owner:0,tile:adjacent[4].id===other.id?adjacent[5].id:adjacent[4].id,hp:50,moves:3,acted:false});
  E.refreshVisibility(g);
  return {g,p,guard,scout,enemy,spare,c};
}
const {g,p,guard,scout,enemy,spare,c}=prepare();
const upgrade=E.unitUpgradeOptions(g,p,guard).find(o=>o.item==='archer');
assert(upgrade?.available,JSON.stringify(upgrade));
const actions=E.legalActions(g,p,{pathsForUnit:scout.id});
for(const unit of [guard,scout,spare]){
  const opts={pathsForUnit:unit.id,nativeRoutes:false};
  const full=E.legalActions(g,p,opts).filter(a=>a.unit===unit.id);
  const scoped=E.observation(g,p,{...opts,onlyUnit:unit.id});
  assert.deepEqual(Object.keys(scoped),['legalActions']);
  assert.deepEqual(scoped.legalActions,full);
}
const foreign={...g.map.tiles[spare.tile]};
g.map.tiles[spare.tile].owner=null;
assert(E.unitUpgradeOptions(g,p,spare).every(o=>o.reasons.includes('需要返回己方领土')));
g.map.tiles[spare.tile].owner=foreign.owner;
assert.throws(()=>E.applyAction(g,p,{type:'upgrade',unit:guard.id,item:'archer',expectedCost:upgrade.goldCost+1}),/变化|变动/);
const attack=actions.find(a=>a.type==='attack'&&a.unit===scout.id&&a.targetUnit===enemy.id);
assert(attack);
const move=actions.find(a=>a.type==='move'&&a.unit===spare.id&&g.map.tiles[a.tile].owner===0&&a.tile!==spare.tile&&neighbors(g.map,g.map.tiles[spare.tile]).some(t=>t.id===a.tile));
assert(move);
{
  const {g,p,scout}=prepare();
  const site=neighbors(g.map,g.map.tiles[scout.tile]).find(t=>!g.cities.some(c=>c.tile===t.id)&&!g.units.some(u=>u.tile===t.id));
  const state={id:100,name:'Outpost',tile:site.id,type:'science',hp:200,envoys:{},met:[0],wars:[0],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(state);site.cityState=state.id;
  const strike=E.legalActions(g,p,{onlyUnit:scout.id}).find(a=>a.type==='attackCityState'&&a.state===state.id);
  assert(strike?.hint.expectedDamage>0&&strike.hint.retaliation>0);
  const before=scout.hp;E.applyAction(g,p,{type:strike.type,unit:scout.id,state:state.id});
  assert(Math.abs(state.hp-200+strike.hint.expectedDamage)<=strike.hint.expectedDamage*.1+1);
  assert(Math.abs(scout.hp-before+strike.hint.retaliation)<=strike.hint.retaliation*.1+1);
}
console.log('PASS scoped order parity, upgrade quotes, territorial restrictions and city-state combat');
const workTile=neighbors(g.map,g.map.tiles[c.tile]).find(t=>t.id!==move.tile&&!g.units.some(u=>u.tile===t.id));
const builder=E.addUnit(g,p.id,'builder',workTile.id);
E.refreshVisibility(g);
const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'human'}]});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const out=new URL('../output/playwright/unit-command/',import.meta.url);
await mkdir(out,{recursive:true});
let browser,page;
const errors=[],orders=[],requests=[];
const shot=name=>page.screenshot({path:fileURLToPath(new URL(name+(process.argv.includes('--2d')?'-2d':'')+'.jpg',out)),quality:90,timeout:60000});
try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  page=await browser.newPage({viewport:{width:1440,height:850}});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('request',r=>{
    const url=new URL(r.url());
    if(url.pathname==='/api/action')orders.push(r.postDataJSON().action);
    if(url.pathname==='/api/observation')requests.push(url.searchParams.get('unit'));
  });
  page.on('response',async r=>{if(r.status()>=400&&r.url().includes('/api/'))console.log(r.status(),await r.text().catch(()=>''));});
  await page.addInitScript(flat=>{
    if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
    localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
  },process.argv.includes('--2d'));
  await page.goto(host.url+'/?access='+token);
  await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:90000});
  await page.waitForTimeout(500);
  await page.evaluate(id=>{
    const {game,renderer:r}=__civ;
    r.targetCam=null;r.cam=r.position(game.map.tiles[id]);r.zoom=2.6;r.markCameraDirty();r.render();
  },c.tile);
  await page.waitForTimeout(300);
  async function click(tile,unit,button='right'){
    const {x,y}=await page.evaluate(({tile,unit})=>{
      const {game,renderer:r}=__civ;
      const h=unit!=null&&r.unitHits?.findLast(h=>h.unit?.id===unit);
      const t=game.map.tiles[tile];
      const p=h?{x:h.x+h.width/2,y:h.y+h.height/2}:[0,-1,1].map(shift=>r.screen({...t,q:t.q+shift*game.map.width})).sort((a,b)=>Math.abs(a.x-innerWidth/2)-Math.abs(b.x-innerWidth/2))[0];
      if(!unit){
        const {x,y}=p;
        for(const [dx,dy] of [[0,0],[25,20],[-25,8],[34,0],[-32,-20]]){
          if(document.elementFromPoint(x+dx,y+dy)?.id==='map'&&!r.hitUnit(x+dx,y+dy,true)&&r.pick(x+dx,y+dy)?.id===tile)return {x:x+dx,y:y+dy};
        }
        throw Error('No unobstructed location on tile '+tile+' at '+x+','+y);
      }
      return p;
    },{tile,unit});
    await page.mouse.click(x,y,{button});
  }
  const pick=async u=>{
    await click(u.tile,u.id);
    await page.waitForFunction(id=>__civ.selection?.type==='unit'&&__civ.selection.id===id,u.id);
  };
  const forecast=page.locator('#combat-hover');
  await pick(scout);
  await pick(guard);
  assert.equal(orders.length,0,'Selecting an adjacent ally must not swap the units');
  await pick(scout);
  await click(move.tile,undefined,'left');
  await page.waitForFunction(()=>!__civ.selection);
  await pick(scout);
  await page.waitForFunction(()=>__civ.renderer.orders.some(o=>o.type==='attack'));
  await click(enemy.tile,enemy.id);
  await forecast.waitFor();
  assert.equal(orders.length,0);
  const estimate=await forecast.innerText();
  assert.match(estimate,/受伤/);assert.match(estimate,/驻防/);
  for(const [side,hp,damage] of [['own',scout.hp,attack.hint.retaliation],['enemy',enemy.hp,attack.hint.expectedDamage]]){
    const meter=forecast.locator('[data-side="'+side+'"] .duel-meter');
    assert.equal(Number(await meter.getAttribute('data-before')),hp);
    assert.equal(Number(await meter.getAttribute('data-after')),hp-Math.round(damage));
  }
  await shot('battle');
  await page.mouse.move(5,5);
  await forecast.waitFor({state:'detached'});
  assert.equal(orders.length,0);
  await click(enemy.tile,enemy.id);await forecast.waitFor();
  await page.keyboard.press('Escape');await forecast.waitFor({state:'detached'});
  assert.equal(orders.length,0);
  await pick(scout);
  await page.waitForFunction(()=>__civ.renderer.orders.some(o=>o.type==='attack'));
  await click(enemy.tile,enemy.id,'left');
  await page.waitForFunction(id=>__civ.game.units.find(u=>u.id===id).acted,scout.id);
  assert.equal(orders.filter(o=>o.type==='attack').length,1);
  assert(match.game.units.find(u=>u.id===enemy.id).hp<enemy.hp);
  console.log('PASS ground cancel, right target, projected losses, modifiers and left attack');
  await pick(guard);
  const upgradeButton=page.locator('[data-cud-key="u:archer"]');
  await upgradeButton.hover();
  await shot('upgrade');
  await upgradeButton.click();
  assert.equal(match.game.players[0].gold,p.gold);
  await page.locator('#unit-panel [data-commit-order="archer"]').click();
  await page.waitForFunction(id=>__civ.game.units.find(u=>u.id===id).type==='archer',guard.id);
  assert.equal(match.game.players[0].gold,p.gold-upgrade.goldCost);
  assert.equal(match.game.units.find(u=>u.id===guard.id).hp,guard.hp);
  await page.keyboard.press('Escape');
  await pick(spare);
  await click(move.tile);
  await page.waitForFunction(({id,tile})=>__civ.game.units.find(u=>u.id===id).tile===tile,{id:spare.id,tile:move.tile});
  await shot('recovery');
  await page.locator('[data-care="recover"]').click();
  await page.waitForFunction(id=>__civ.game.units.find(u=>u.id===id).stance==='recover',spare.id);
  assert.equal(match.game.units.find(u=>u.id===spare.id).hp,spare.hp+18);
  await shot('recovering');
  await page.locator('[data-care="wake"]').click();
  await page.waitForFunction(id=>!__civ.game.units.find(u=>u.id===id).stance,spare.id);
  await page.keyboard.press('Escape');
  await pick(builder);
  await page.waitForFunction(id=>__civ.renderer.orders.some(o=>o.type==='move'&&o.tile===id),c.tile);
  await click(c.tile,guard.id);
  await page.waitForFunction(({id,tile})=>__civ.game.units.find(u=>u.id===id).tile===tile,{id:builder.id,tile:c.tile});
  assert(orders.some(o=>o.type==='move'&&o.unit===builder.id&&o.tile===c.tile));
  const stack=match.game.units.filter(u=>u.tile===c.tile);
  assert.equal(stack.length,2);
  assert(stack.every(u=>u.linkedUnit===undefined));
  await page.waitForTimeout(850);
  await shot('stack');
  await click(c.tile);
  const previous=await page.evaluate(()=>__civ.selection.id);
  await click(c.tile);
  await page.waitForFunction(id=>__civ.selection.id!==id,previous);
  assert.deepEqual(new Set([previous,await page.evaluate(()=>__civ.selection.id)]),new Set([guard.id,builder.id]));
  console.log('PASS right-click a military unit to share its tile, then cycle between the two independent units');
  assert.deepEqual(errors,[]);
  assert(!requests.includes(null),'Unit orders must not request full observations');
  console.log('PASS upgrade in city, right move, recovery on home territory and wake',requests);
}catch(error){
  if(page){
    console.log(await page.evaluate(()=>({selection:__civ.selection,order:document.getElementById('order-hint')?.textContent,dock:document.getElementById('civ-unit-dock')?.innerText})).catch(()=>null),orders,requests);
    await shot('failed').catch(()=>{});
  }
  throw error;
}finally{
  await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
