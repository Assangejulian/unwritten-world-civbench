// A disposable human seat exercises the real target hover, including long modifier lists.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {assignController} from '../src/environment/controllers.mjs';
const {g,p,q,tile}=field();
for(const player of g.players)assignController(player,'human');
Object.assign(g.settings,{playMode:'turns',autosaveEnabled:false});
p.relations[q.id].status=q.relations[p.id].status='war';p.techs=['printing'];p.civics=['militarytradition'];q.civics=['militarytradition'];
const a=E.addUnit(g,p.id,'infantry',tile(12,10).id), b=E.addUnit(g,q.id,'infantry',tile(13,10).id);
const c=E.addUnit(g,q.id,'spearman',tile(12,9).id);
E.addUnit(g,p.id,'scout',tile(13,11).id);E.addUnit(g,p.id,'scout',tile(11,10).id);
E.addUnit(g,q.id,'infantry',tile(14,10).id);
Object.assign(tile(12,10),{owner:0,river:true,riverEdges:[0]});
Object.assign(tile(13,10),{owner:1,river:true,riverEdges:[3],hill:true,feature:'forest'});
b.fortified=true;b.hp=91;a.hp=89;
E.refreshVisibility(g);

const out=new URL('../output/playwright/combat-breakdown/',import.meta.url);
await mkdir(out,{recursive:true});
const match=await MatchRuntime.create({players:3,size:'small',seats:g.players.map(player=>({seat:player.id,kind:'human'}))});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,p.id,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
let browser;
try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:process.platform==='win32'?['--use-angle=d3d11','--mute-audio']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
  for(const mode of process.argv.length>2?process.argv.slice(2):['2d','3d']){
    const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
    const errors=[],commands=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(new URL(r.url()).pathname==='/api/action')commands.push(r.postDataJSON().action);});
    const shot=name=>page.screenshot({path:fileURLToPath(new URL(mode+'-'+name+'.png',out))});
    await page.addInitScript(mode=>localStorage.setItem('hex-civilizations-renderer',mode),mode);
    page.setDefaultTimeout(18000);
    try{
      await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:80000});
      const focus=async()=>{
        await page.waitForFunction(()=>__civ.renderer.width===innerWidth);
        await page.evaluate(tile=>{
          const {game,renderer:r}=__civ;
          r.targetCam=null;r.cam=r.position(game.map.tiles[tile]);r.zoom=innerWidth<500?1.75:2.5;
          r.markCameraDirty();r.render();
        },a.tile);
        await page.waitForTimeout(400);
      };
      const point=u=>page.evaluate(({id,tile})=>{
        const {game,renderer:r}=__civ;
        const hits=r.unitHits.filter(h=>h.unit?.id===id);
        for(const hit of hits){
          const x=hit.x+hit.width/2,y=hit.y+hit.height/2;
          if(r.hitUnit(x,y,true)?.id===id&&document.elementFromPoint(x,y)?.id==='map')return [x,y];
        }
        const pt=r.screen(game.map.tiles[tile]);
        return [pt.x,pt.y];
      },u);
      await focus();
      await page.mouse.click(...await point(a),{button:'right'});
      await page.waitForFunction(id=>__civ.renderer.orders.some(o=>o.type==='attack'&&o.targetUnit===id),b.id);
      const card=page.locator('#combat-hover');
      const preview=await page.evaluate(id=>__civ.renderer.orders.find(o=>o.targetUnit===id).hint,b.id);
      const hover=async u=>{
        await page.mouse.move(...await point(u));
        await page.waitForFunction(tile=>__civ.renderer.combatAim?.to===tile,u.tile);
        await card.waitFor();
      };
      const check=async()=>{
        await page.locator('#combat-hover.expanded').waitFor();
        const values=await card.locator('.duel-strength b').allTextContents();
        assert.deepEqual(values.map(Number),[preview.defense,preview.strength]);
        for(const [side,items] of [['own',preview.attackModifiers],['enemy',preview.defenseModifiers]]){
          const mods=card.locator('.duel-mods[data-side='+side+'] .duel-mod:not(.base):visible b');
          const numbers=await mods.allTextContents();
          assert.deepEqual(numbers.map(Number).sort((x,y)=>x-y),items.filter(m=>m.value).map(m=>m.value).sort((x,y)=>x-y));
        }
        const box=await card.boundingBox(),view=page.viewportSize();
        assert(box.x>=0&&box.y>=0&&box.x+box.width<=view.width&&box.y+box.height<=view.height);
        assert(await card.evaluate(el=>el.clientWidth>=el.scrollWidth-1&&el.clientHeight>=el.scrollHeight-1));
      };
      // Capture insertion synchronously, before slow rendering can overtake the dwell timer.
      await page.evaluate(()=>{
        const root=document.querySelector('#order-hint');
        const observer=new MutationObserver(()=>{
          const card=root.querySelector('#combat-hover');
          if(!card)return;
          window.initialSummary=[...card.querySelectorAll('.summary')].filter(e=>e.offsetHeight>0).length;
          observer.disconnect();
        });
        observer.observe(root,{childList:true});
      });
      await hover(b);
      assert.equal(await page.evaluate(()=>window.initialSummary),2);
      await hover(c);await page.waitForTimeout(700);
      assert.equal(await page.evaluate(()=>__civ.renderer.combatAim.to),c.tile);
      await hover(b);await check();
      assert.equal(await page.locator('#civ-unit-dock').isVisible(),false);
      await shot('desktop');
      await page.mouse.move(5,250);await card.waitFor({state:'detached'});
      await page.setViewportSize({width:390,height:844});
      await focus();await hover(b);await check();
      await shot('narrow');
      await page.keyboard.press('Escape');await card.waitFor({state:'detached'});
      // Stress only the renderer with a synthetic worst-case breakdown.
      // The seat and its pending command list must remain untouched.
      await page.evaluate(async hint=>{
        const {combatPanel}=await import('/unit-orders.js');
        const a={type:'warrior',hp:100},b={type:'infantry',hp:75};
        const units={warrior:{name:'一次性攻击无人机'},infantry:{name:'玛丽亚努战车弓手'}};
        hint.defenseModifiers=Array.from({length:24},(_,i)=>({key:'修正 '+(i+1),value:1}));
        const panel=combatPanel({a,b,units,hint,labels:{},attackerFaction:'甲',defenderFaction:'乙',action:{},esc:String,fmt:String});
        document.body.append(panel);
      },preview);
      await card.locator('.duel-paging').waitFor();
      const list=card.locator('.duel-breakdown');
      assert(await card.locator('.duel-name strong').evaluateAll(names=>names.every(n=>n.scrollHeight<=n.clientHeight+1)));
      for(let i=0;i<4;i++)await page.keyboard.press('PageDown');
      assert(await list.evaluate(el=>el.scrollTop+el.clientHeight>=el.scrollHeight-1));
      await page.keyboard.press('PageUp');
      assert(await list.evaluate(el=>el.scrollTop+el.clientHeight<el.scrollHeight-1));
      await card.evaluate(el=>el.remove());
      assert.deepEqual(errors,[]);assert.deepEqual(commands,[]);
      console.log('PASS',mode,'hover switch, attack and defense modifiers, bounded narrow layout, overflow navigation and no attack');
    }catch(error){console.error(errors);await shot('failure').catch(()=>{});throw error;}
    finally{await page.close();}
  }
}finally{
  await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
