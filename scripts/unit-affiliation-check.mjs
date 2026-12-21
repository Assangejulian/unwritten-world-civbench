// Headless, in-memory seat. The browser sees only its projected units.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import * as CS from '../src/city-states.mjs';
import {unitFactionName} from '../web/city-owner-view.js';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

const {g,p,q,z,tile}=field();
for(const player of g.players)assignController(player,'human');
Object.assign(g.settings,{playMode:'turns',autosaveEnabled:false});
p.relations[q.id].status=q.relations[p.id].status='war';
p.met=[q.id];q.met=[p.id];z.met=[];
const a=E.addUnit(g,p.id,'warrior',tile(12,10).id);
const b=E.addUnit(g,q.id,'warrior',tile(13,10).id);
const worker=E.addUnit(g,q.id,'builder',b.tile);
worker.linkedUnit=b.id;b.linkedUnit=worker.id;
const state={id:1,name:'日内瓦',tile:tile(9,10).id,type:'science',hp:200,envoys:{},met:[0],wars:[],capturedBy:null,levyUntil:0};
g.cityStates.states.push(state);g.map.tiles[state.tile].cityState=state.id;CS.initializeCityStates(g);
const ally=E.addUnit(g,CS.cityStateOwner(state.id),'archer',tile(11,10).id);
ally.cityState=state.id;
const raider=E.addUnit(g,-1,'scout',tile(12,9).id);
const stranger=E.addUnit(g,z.id,'warrior',tile(24,14).id);
E.refreshVisibility(g);
assert.equal(unitFactionName(g,stranger,p.id),'未相遇文明');
assert.equal(unitFactionName(g,stranger,-1),z.short);
assert.equal(unitFactionName(g,ally,z.id),'未知城邦');
assert.equal(unitFactionName(g,{...raider,mutiny:true},p.id),'叛军');
assert.equal(unitFactionName(E.snapshot(g,p.id),ally,p.id),'日内瓦城邦');

const out=new URL('../output/playwright/affiliation/',import.meta.url);
await mkdir(out,{recursive:true});
const match=await MatchRuntime.create({players:3,size:'small',seats:[0,1,2].map(seat=>({seat,kind:'human'}))});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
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
      const hits=r.unitHits.filter(h=>h.unit?.id===id);
      for(const hit of hits.sort((a,b)=>Number(b.kind==='badge')-Number(a.kind==='badge'))){
        const x=hit.x+hit.width/2,y=hit.y+hit.height/2;
        if(r.hitUnit(x,y,true)?.id===id&&document.elementFromPoint(x,y)?.id==='map')return {x,y};
      }
      throw Error('No visible badge '+id+' on '+tile+', hits: '+hits.map(h=>h.kind)+' visible: '+game.units.map(u=>u.id));
    },u);
    const hover=async(u,expected,name)=>{
      const at=await point(u);
      await page.mouse.move(at.x,at.y);
      const selector=name==='target'||name==='neutral'?'#combat-hover':'#hover';
      await page.waitForFunction(({selector,expected})=>{const el=document.querySelector(selector);return el&&!el.hidden&&[...el.querySelectorAll('[data-unit-faction]')].some(v=>v.textContent.includes(expected))&&Number(getComputedStyle(el).opacity)>.99;},{selector,expected});
      const body=await page.locator(selector).innerText();
      assert(!body.includes(z.short));
      if(name)await shot(name);
      return body;
    };
    const click=async(u,button='right')=>{const at=await point(u);await page.mouse.click(at.x,at.y,{button});};
    try{
      assert.equal(await page.evaluate(id=>__civ.game.units.some(u=>u.id===id),stranger.id),false);
      const stack=await hover(b,q.short,'civilization');
      assert(stack.includes('勇士')&&stack.includes('建造者'),stack);
      await hover(ally,'日内瓦城邦','city-state');
      await hover(raider,'蛮族','barbarian');
      await click(a);
      await page.waitForFunction(id=>__civ.renderer.orders.some(order=>order.type==='attack'&&order.targetUnit===id),b.id);
      await hover(ally,'日内瓦城邦','neutral');
      await hover(b,q.short,'target');
      assert((await page.locator('#order-hint').innerText()).includes('基础'));
      await click(b);
      // PR 11 keeps the preview on a context click. Only a primary click attacks.
      assert((await page.locator('#combat-hover').innerText()).includes(q.short));
      await shot('context-preview');
      await page.keyboard.press('Escape');
      await page.locator('#combat-hover').waitFor({state:'hidden'});
      await hover(raider,'蛮族');
      const moveRaider=destination=>match.read(()=>{
        const live=match.game;
        live.units.find(u=>u.id===raider.id).tile=destination;
        E.refreshVisibility(live);
      });
      await moveRaider(tile(24,16).id);
      await page.evaluate(()=>__civ.refresh(true));
      await page.waitForFunction(id=>!__civ.game.units.some(u=>u.id===id)&&document.getElementById('hover').hidden,raider.id);
      await moveRaider(raider.tile);
      await match.read(()=>{match.game.players[0].met=[];});
      await page.evaluate(()=>__civ.refresh(true));
      await page.waitForFunction(()=>!__civ.game.players[0].met.includes(1));
      const masked=await hover(b,'未相遇文明','unknown');
      assert(!masked.includes(q.short));
      await match.read(()=>{match.game.players[0].met=[1];});
      assert.deepEqual(commands,[]);
      assert.deepEqual(errors,[]);
      console.log('PASS',mode,'visible factions, linked units, city-state, barbarian, selected target and context preview');
    }catch(error){
      console.error(errors,await page.evaluate(()=>({hover:document.getElementById('hover').innerText,unit:__civ.renderer.hoveredUnit,orders:document.getElementById('order-hint').innerText})));
      await shot('error');throw error;
    }finally{await page.close();}
  }
}finally{await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();}
