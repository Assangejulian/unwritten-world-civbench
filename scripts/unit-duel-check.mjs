// Headless, in-memory seat. The browser sees only its projected units.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {UNITS} from '../src/rules.mjs';
import {duelOutcome} from '../web/unit-orders.js';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

const {g,p,q,tile}=field();
for(const player of g.players)assignController(player,'human');
Object.assign(g.settings,{playMode:'turns',autosaveEnabled:false});
p.relations[q.id].status=q.relations[p.id].status='war';
p.civics=[];q.civics=[];
const city=E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(13,8).id));
Object.assign(city,{walls:51,wallMax:80,hp:172});
city.buildings.push('walls');
const a=E.addUnit(g,p.id,'warrior',tile(12,10).id);
const b=E.addUnit(g,q.id,'spearman',tile(13,10).id);
const archer=E.addUnit(g,p.id,'archer',tile(12,9).id);
a.hp=81;
b.hp=74;b.fortified=true;tile(13,10).hill=true;
for(const [x,y] of [[11,9],[11,11],[14,10],[14,11],[12,12]])tile(x,y).feature='forest';
E.refreshVisibility(g);
for(const [from,target] of [[a,b],[archer,b],[archer,city]]){
  const moves=E.legalActions(g,p,{pathsForUnit:from.id});
  const action=moves.find(v=>v.type==='attack'&&(v.targetUnit===target.id||v.targetCity===target.id));
  assert(action,'Missing attack from '+from.id+' to '+target.id);
}
const dry=(own,hint)=>duelOutcome({a:own,b,units:UNITS,hint});
assert.equal(dry({...a,hp:5},{retaliation:30,expectedDamage:10}).result,'我方阵亡');
assert.equal(dry(a,{retaliation:0,ranged:true,expectedDamage:90}).foe.after,0);
assert.equal(dry(a,{civilianCapture:true,expectedDamage:90}).foe.loss,0);
assert.deepEqual(dry({type:'drone',hp:32,maxHp:40},{expectedDamage:63}).own,{before:32,cap:40,after:0,loss:32});
const out=new URL('../output/playwright/duel/',import.meta.url);
await mkdir(out,{recursive:true});
const match=await MatchRuntime.create({players:3,size:'small',seats:[0,1,2].map(seat=>({seat,kind:'human'}))});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
  args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  for(const mode of ['3d','2d']){
    const page=await browser.newPage({viewport:{width:1440,height:850}});
    page.setDefaultTimeout(20000);
    const errors=[],commands=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',r=>{if(new URL(r.url()).pathname==='/api/action')commands.push(r.postDataJSON().action);});
    const shot=name=>page.screenshot({path:fileURLToPath(new URL(mode+'-'+name+'.jpg',out)),quality:91,timeout:60000});
    await page.addInitScript(mode=>{
      localStorage.setItem('hex-civilizations-renderer',mode);
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
    },mode);
    await page.goto(host.url+'/?access='+token);
    await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:90000});
    await page.waitForTimeout(500);
    await page.evaluate(id=>{
      const {game,renderer:r}=__civ;
      r.targetCam=null;r.cam=r.position(game.map.tiles[id]);r.zoom=2.75;r.markCameraDirty();r.render();
    },a.tile);
    await page.waitForTimeout(550);
    const point=async u=>page.evaluate(({id,tile})=>{
      const {renderer:r,game}=__civ;
      if(id===-1)return r.screen(game.map.tiles[tile]);
      const hits=r.unitHits.filter(h=>h.unit?.id===id);
      for(const hit of hits.sort((a,b)=>Number(b.kind==='badge')-Number(a.kind==='badge'))){
        const x=hit.x+hit.width/2,y=hit.y+hit.height/2;
        if(r.hitUnit(x,y,true)?.id===id&&document.elementFromPoint(x,y)?.id==='map')return {x,y};
      }
      const here=r.screen(game.map.tiles[tile]);
      for(const dx of [0,13,-13,24,-24])for(const dy of [0,12,-12,22]){
        const x=here.x+dx,y=here.y+dy;
        if(document.elementFromPoint(x,y)?.id==='map'&&r.pick(x,y)?.id===tile&&!r.hitUnit(x,y,true))return {x,y};
      }
      throw Error('No visible badge '+id+' on '+tile+', hits: '+hits.map(h=>h.kind)+' visible: '+game.units.map(u=>u.id));
    },u);
    const click=async(u,button='right')=>{const at=await point(u);await page.mouse.click(at.x,at.y,{button});};
    const aim=async u=>{
      const at=await point(u);
      await page.mouse.move(at.x,at.y);
      const card=page.locator('#combat-hover');
      await card.waitFor();
      await page.waitForFunction(()=>[...document.querySelectorAll('#combat-hover img')].every(i=>i.complete&&i.naturalWidth));
      return card;
    };
    const pick=async u=>{
      await click(u);await page.waitForFunction(id=>__civ.selection?.id===id&&__civ.renderer.orders.some(v=>v.type==='attack'&&v.unit===id),u.id);
    };
    const onScreen=async card=>{
      const r=await card.boundingBox(),w=page.viewportSize();
      assert(r&&r.x>=0&&r.x+r.width<=w.width+1&&r.y>=0&&r.y+r.height<=w.height,JSON.stringify({r,w}));
      assert(r.width<=440,'Forecast should leave the surrounding map visible');
      assert.equal(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      if(await card.getAttribute('id')==='combat-hover'){
        assert.equal(await card.evaluate(el=>el.scrollHeight<=el.clientHeight+1),true,'No hidden rows');
      }
    };
    try{
      await pick(a);
      const card=await aim(b);
      await onScreen(card);
      const box=await card.boundingBox();
      assert(box.height<=250,'Compact melee preview');
      console.log(mode,'melee',box.width,box.height);
      assert.deepEqual(await card.locator('article').evaluateAll(es=>es.map(el=>el.dataset.side)),['enemy','own']);
      assert((await card.innerText()).includes(q.short));
      assert((await card.innerText()).includes(p.short));
      const readings=el=>el.locator('.duel-meter').evaluateAll(items=>items.map(i=>({...i.dataset})));
      const hit=await readings(card);
      assert(hit.every(i=>Number(i.after)<Number(i.before)));
      await shot('melee');
      await click(b);
      const confirm=page.locator('#combat-forecast');
      await confirm.waitFor();await onScreen(confirm);
      assert.deepEqual(await readings(confirm),hit);
      await shot('confirm');
      await confirm.locator('[data-abort]').click();
      await pick(archer);
      await aim(b);
      assert((await card.innerText()).includes('无反击'));
      assert.equal((await readings(card))[1].after,String(archer.hp));
      await shot('ranged');
      await aim({id:-1,tile:city.tile});
      await card.locator('.wall').waitFor();
      const [inside,wall]=await readings(card);
      assert.equal(Number(inside.max),200);assert(Number(wall.max)>=51);
      await shot('walls');
      await page.mouse.move(20,105);await card.waitFor({state:'detached'});
      const update=async(hp,destination)=>{
        await match.read(()=>{
          const live=match.game;
          live.units.find(u=>u.id===a.id).hp=hp;
          live.units.find(u=>u.id===b.id).tile=destination;
          E.refreshVisibility(live);
        });
        await page.evaluate(()=>__civ.refresh(true));
      };
      await update(5,b.tile);
      await pick(a);await aim(b);
      assert((await card.innerText()).includes('我方阵亡'));
      assert.equal((await readings(card))[1].after,'0');
      await shot('lethal');
      await update(5,tile(26,16).id);
      await card.waitFor({state:'detached'});
      assert.equal(await page.evaluate(id=>__civ.game.units.some(u=>u.id===id),b.id),false);
      await update(a.hp,b.tile);
      await pick(archer);
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(id=>{const r=__civ.renderer;r.targetCam=null;r.cam=r.position(__civ.game.map.tiles[id]);r.zoom=1.68;r.markCameraDirty();r.render();},a.tile);
      await page.waitForTimeout(460);
      await aim(b);await onScreen(card);await shot('narrow');
      await click(b);await confirm.waitFor();await onScreen(confirm);await shot('narrow-confirm');
      await page.keyboard.press('Escape');await confirm.waitFor({state:'detached'});
      assert.deepEqual(commands,[]);
      if(mode==='2d'){
        await click(b);await confirm.waitFor();
        await confirm.locator('[data-engage]').click();
        await page.waitForFunction(({id,hp})=>__civ.game.units.find(u=>u.id===id)?.hp<hp,{id:b.id,hp:b.hp});
        assert.equal(commands.length,1);
        assert.equal(commands[0].type,'attack');
        assert.equal(commands[0].targetUnit,b.id);
        assert.equal(commands[0].hint,undefined);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',mode,'duel, mirrored estimates, walls, ranged, narrow and cancel');
    }catch(error){
      console.error(errors,await page.evaluate(()=>({selection:__civ.selection,hover:__civ.renderer.hoveredUnit,tile:__civ.renderer.hovered,hint:document.getElementById('order-hint').innerText})));
      await shot('failed');throw error;
    }finally{await page.close();}
  }
}finally{await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();}
