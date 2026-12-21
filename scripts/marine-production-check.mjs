import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import * as E from '../src/engine.mjs';
import {isWater,improvementFor,harvestSpec,RESOURCES,PRODUCTION,tileYield} from '../src/rules.mjs';
import {allocateLuxuries} from '../src/luxury-allocation.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {productionSlots} from '../web/production-slots.js';
import runtime from './browser-runtime.cjs';

const types=['fish','crabs','turtles'],out=resolve('output/playwright/shoal');
const settings={players:2,size:'small',seed:'sea-1',barbarians:false,naturalWondersEnabled:false,autosaveEnabled:false,playMode:'turns'};
const g=E.createGame(settings),deposits=world=>world.map.tiles.filter(t=>types.includes(t.resource)).map(t=>[t.id,t.resource]);
for(const k of types){
  const plots=g.map.tiles.filter(t=>t.resource===k);assert(plots.length>0);
  assert(plots.every(t=>isWater(t)));
  const t={...plots[0],owner:0,visible:true,district:null,improvement:null};
  const p={id:0,techs:['sailing','celestial']};
  assert.equal(improvementFor(p,t),'fishery');
  assert.notEqual(improvementFor(p,{...t,terrain:'grass'}),'fishery');
  assert.equal(!!harvestSpec(p,t),k!=='turtles');
  const y=tileYield(t,p),empty=tileYield({...t,resource:null},p);
  for(const key of ['food','science','gold'])assert.equal(y[key]-empty[key],RESOURCES[k][key]||0);
}
assert.deepEqual(deposits(g),deposits(E.createGame(settings)));
assert.deepEqual(deposits(g),deposits(E.restore(E.serialize(g))));
const luxury=allocateLuxuries(Array.from({length:6},(_,id)=>({id,population:1})),{turtles:2,crabs:3},()=>0);
assert.deepEqual([...luxury.count.values()],[1,1,1,1,0,0]);
assert.deepEqual([...productionSlots.keys()],Object.keys(PRODUCTION).sort());
console.log('PASS fishery, harvest, yields, four-city luxury allocation, seeded coast, save round trip and',productionSlots.size,'production stamps');
if(process.argv.includes('--render'))await checkBrowser();

async function checkBrowser(){
  await mkdir(out,{recursive:true});
  const [p]=g.players;g.units=[];
  const flat=(col,row)=>g.map.tiles[row*g.map.width+col];
  const x=Math.floor(g.map.width/2),y=2*Math.floor(g.map.height/4);
  for(let j=-3;j<=4;j++)for(let i=-6;i<=6;i++){
    const t=flat(x+i,y+j);
    Object.assign(t,{terrain:j<0?'grass':'coast',feature:null,resource:null,camp:false,ruin:false,hill:false,river:false,riverEdges:[]});
    delete t.cityState;delete t.cityStateTerritory;
  }
  const city=E.foundCity(g,p,E.addUnit(g,p.id,'settler',flat(x,y-1).id));
  for(const [i,k] of types.entries())flat(x-1+i,y).resource=k;
  flat(x-2,y-1).resource='cattle';
  flat(x-1,y-1).resource='deer';
  flat(x+1,y-1).resource='horses';
  for(const player of g.players)assignController(player,player.id===0?'human':'inactive');
  E.refreshVisibility(g);p.techs.push('pottery');
  E.applyAction(g,p,{type:'produce',item:'granary',city:city.id});
  city.production.progress=E.orderCost(g,city)*.53;
  const match=await MatchRuntime.create({...settings,seats:[{seat:0,kind:'human'},{seat:1,kind:'inactive'}]});
  await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
  const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
  const host=await listen(match,{port:0});
  let browser;
  try{
    browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
      args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    for(const mode of ['3d','2d']){
      const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,420));});
      await page.addInitScript(mode=>{
        localStorage.setItem('hex-civilizations-renderer',mode);
        localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
        window.bakes=0;
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
          if(img?.src?.endsWith('/order-models/production.webp'))window.bakes++;
          return draw.call(this,img,...args);
        };
      },mode);
      await page.goto(host.url+'/?access='+token);
      await page.waitForFunction(()=>window.__appBooted&&window.__civ?.renderer?.modelsReady&&__civ.renderer.resourceReady,null,{timeout:65000});
      for(const [distance,zoom]of [['normal',1.98],['close',4.3]]){
        await page.evaluate(({id,zoom})=>{
          const r=__civ.renderer;r.targetCam=null;r.zoom=zoom;r.cam=r.position(r.game.map.tiles[id]);r.cam.y-=22;r.markCameraDirty();r.render();
        },{id:flat(x,y).id,zoom});
        await page.waitForTimeout(distance==='normal'?2500:1050);
        await page.screenshot({path:resolve(out,mode+'-'+distance+'.png'),clip:distance==='close'?
          {x:180,y:75,width:1080,height:540}:{x:360,y:190,width:720,height:440}});
      }
      const stats=await page.evaluate(()=>{
        const r=__civ.renderer;r.render();
        return {labels:r.labelBlocks.filter(b=>b.production),bakes:window.bakes,
          meshes:r.resourceGroup.children.filter(m=>m.name.startsWith('marine-')&&m.visible).map(m=>[m.name,m.count,m.geometry.index.count/3]),clock:r.marineClock?.value};
      });
      console.log(mode,JSON.stringify(stats));
      assert.deepEqual(errors,[]);
      assert.deepEqual(stats.meshes.map(m=>m[0]).sort(),types.map(k=>'marine-'+k).sort());
      assert(stats.bakes>0);assert.equal(stats.labels[0].production,'granary');assert(stats.labels[0].productionTurns>0);
      const checks=await page.evaluate(()=>{
        const r=__civ.renderer,meshes=()=>r.resourceGroup.children.filter(m=>m.visible&&m.name.startsWith('marine-'));
        const m=meshes()[0],old=r.marineClock.value;
        r.time+=.4;r.dirty=true;r.render();const reused=meshes()[0]===m&&r.marineClock.value>old;
        r.reduced=true;r.dirty=true;r.render();const stopped=r.marineClock.value===0;
        r.showResources=false;r.dirty=true;r.render();const hidden=!r.resourceGroup.visible;
        r.showResources=true;r.zoom=1.16;r.markCameraDirty();r.render();
        return {reused,stopped,hidden,far:meshes().filter(m=>m.userData.maxZoom===1.42).length};
      });
      assert.deepEqual(checks,{reused:true,stopped:true,hidden:true,far:3});
      if(mode==='3d'){
        const proof=await page.evaluate(async()=>{
          const {drawCityLabel}=await import('/city-label.js');
          const canvas=Object.assign(document.createElement('canvas'),{width:798,height:468}),ctx=canvas.getContext('2d');
          ctx.fillStyle='#263338';ctx.fillRect(0,0,798,468);ctx.scale(2,2);
          const c=__civ.game.cities[0],p=__civ.game.players[0];
          for(const [i,item] of ['granary','airport','archer','tank','pyramids','spaceport','fighter','moon'].entries()){
            drawCityLabel(ctx,{...c,production:{...c.production,item}},p,9+197*(i%2),9+56*Math.floor(i/2));
          }
          return canvas.toDataURL('image/png');
        });
        await writeFile(resolve(out,'city-banners.png'),Buffer.from(proof.split(',')[1],'base64'));
      }
      await page.close();
    }
    console.log('PASS both map modes, visibility, motion, LOD, city stamps and ETA');
  }finally{
    await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
  }
}
