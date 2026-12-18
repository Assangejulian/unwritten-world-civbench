import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import * as E from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {publicControllers} from '../src/environment/controllers.mjs';
import runtime from './browser-runtime.cjs';

// Use the real client and turn engine in memory. Never open a listening socket or a save file.
const out=path.resolve(process.argv[2]||'output/feature-work-ui');
await mkdir(out,{recursive:true});
const browser=await runtime.load('playwright').chromium.launch({
  headless:true,executablePath:runtime.chromiumExecutable(),
  args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-networking']
});
try{
  for(const mode of ['2d','3d']){
    const g=E.createGame({players:2,seed:'R53-LAND-15',barbarians:false,size:'small',playMode:'turns',autosaveEnabled:false});
    const p=g.players[0];p.manual=true;
    E.applyAction(g,p,{type:'found',unit:1});
    p.techs.push('irrigation');p.civics.push('conservation');
    const core=g.map.tiles[g.cities[0].tile];
    const tiles=g.map.tiles.filter(t=>t.territoryCity===g.cities[0].id&&t.row>core.row&&!g.units.some(u=>u.tile===t.id)).slice(0,2);
    const builders=tiles.map((t,i)=>{
      Object.assign(t,{terrain:'grass',feature:i?null:'marsh',resource:null,improvement:null,hill:false});
      return E.addUnit(g,0,'builder',t.id);
    });
    E.refreshVisibility(g);
    const sim=new GameSimulation(g),errors=[],orders=[];
    const page=await browser.newPage({viewport:{width:1366,height:820},deviceScaleFactor:1,reducedMotion:'reduce'});
    try{
      page.setDefaultTimeout(16000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url()),key=decodeURIComponent(url.pathname);
        if(url.origin!=='http://plot.test')return route.abort();
        const respond=json=>route.fulfill({json});
        try{
          if(key==='/health')return respond({service:'local',features:{}});
          if(key==='/api/state'){
            const view=Number(url.searchParams.get('view')??-1),revision=orders.length+1;
            const session={...sim.state(view),world:1,speed:1,revision,busy:false,controllers:publicControllers(g,view)};
            if(Number(url.searchParams.get('since'))===revision)return respond({unchanged:true,session});
            return respond({game:E.snapshot(g,view,{manualOptionsOnly:true}),session});
          }
          if(key==='/api/action'){
            const {action,player,view}=req.postDataJSON();
            assert.equal(player,0);assert.equal(view,0);assert.equal(action.turn,g.turn);
            sim.command(p,action);orders.push(action);
            return respond({ok:true,queued:0,immediate:true});
          }
          if(key==='/api/observation')return respond(E.observation(g,p));
          if(key.startsWith('/api/'))return respond({ok:true,drivers:[],entries:[]});
          const base=key.endsWith('.mjs')&&existsSync('src'+key)?'src':'web';
          const file=path.resolve(base,key==='/'?'index.html':key.slice(1));
          if(!file.startsWith(path.resolve(base)+path.sep)||!existsSync(file))return route.fulfill({status:404});
          return route.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
        }catch(e){errors.push(key+' '+e.message);return route.fulfill({status:500,json:{error:e.message}});}
      });
      await page.addInitScript(mode=>{
        localStorage.setItem('hex.uiStyle','B');
        localStorage.setItem('hex-civilizations-renderer',mode);
        localStorage.setItem('hex.audio.music','0');
      },mode);
      await page.goto('http://plot.test/',{waitUntil:'domcontentloaded'});
      await page.locator('#menu-continue').click();
      await page.waitForFunction(()=>window.__civ&&!__civ.menuShown&&__civ.renderer.renderedFrames>0,null,{timeout:45000});
      await page.evaluate(()=>__civ.focusPlayer(0));
      assert.equal(await page.evaluate(()=>__civ.renderer.painted),mode==='2d');
      await page.mouse.move(683,452);
      await page.mouse.wheel(0,-360);
      await page.mouse.move(180,712);
      const wet=()=>page.evaluate(id=>!!__civ.renderer.reliefProfiles.get(id)?.marsh,tiles[0].id);
      assert(await wet());
      for(const [i,type] of ['clearMarsh','plantForest'].entries()){
        const u=builders[i],t=tiles[i];
        await page.evaluate(uid=>{
          const unit=__civ.game.units.find(v=>v.id===uid);
          __civ.selectTile(__civ.game.map.tiles[unit.tile],null,unit);
        },u.id);
        const button=page.locator('[data-cud-key="a:'+type+'"]');
        await button.waitFor();
        await button.locator('.order-art').evaluate(img=>img.decode());
        await page.waitForTimeout(550);
        await page.screenshot({path:path.join(out,mode+'-'+type+'-dock.jpg'),quality:85});
        await button.click();
        const modal=page.locator('dialog.construction-consent');
        await modal.waitFor();
        const title=await modal.locator('h2').innerText();
        assert(title.includes(i?'植林':'清除沼泽'));
        await page.keyboard.press('Escape');
        await modal.waitFor({state:'detached'});
        assert.equal(orders.length,i);
        await button.click();
        await modal.waitFor();
        await page.screenshot({path:path.join(out,mode+'-'+type+'.jpg'),quality:85});
        await modal.locator('[data-site-accept]').click();
        await page.waitForFunction(({id,feature})=>__civ.game.map.tiles[id].feature===feature,{id:t.id,feature:i?'forest':null});
        assert.equal(orders.length,i+1);assert.equal(orders[i].type,type);
        assert.equal(await wet(),false);
        console.log('PASS',mode,type,title,JSON.stringify(orders[i]));
      }
      await page.waitForTimeout(850);
      await page.screenshot({path:path.join(out,mode+'-completed.jpg'),quality:85});
      assert.deepEqual(errors,[]);
    }catch(e){
      console.error(errors.slice(0,4),await page.evaluate(()=>[window.__civ?.session?.mode,window.__civ?.game?.visuals?.view,document.querySelector('#civ-unit-dock')?.legalActions?.map(a=>a.type)]));
      throw e;
    }finally{sim.dispose();await page.close();}
  }
}finally{await browser.close();}
