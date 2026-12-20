// The test owns its world, HTTP listener and browser context. No save files.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {TECHS,CIVICS,isWater} from '../src/rules.mjs';
import {neighbors} from '../src/world.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {captureLaunchSite} from '../web/launch-site.js';
import runtime from './browser-runtime.cjs';

function prepared(){
  const g=E.createGame({players:2,size:'small',seed:'LOW-ORBIT-54',barbarians:false,
    autosaveEnabled:false,climateEnabled:false,naturalWondersEnabled:false,gameSpeed:'blitz',playMode:'turns'});
  g.settings.victories=['science','score'];
  g.settings.playMode='turns';
  for(const player of g.players){
    assignController(player,'human');
    const unit=g.units.find(u=>u.owner===player.id&&u.type==='settler');
    E.applyAction(g,player,{type:'found',unit:unit.id});
  }
  const p=g.players[0],c=g.cities.find(c=>c.owner===p.id);
  p.techs=Object.keys(TECHS);p.civics=Object.keys(CIVICS);p.civic=p.research=null;
  const port=neighbors(g.map,g.map.tiles[c.tile]).find(t=>t.owner===p.id&&!isWater(t)&&!t.district&&t.terrain!=='mountain');
  assert(port);
  port.territoryCity=c.id;port.district={item:'spaceport',kind:'district',city:c.id};
  c.districts.push({item:'spaceport',tile:port.id});c.buildings.push('spaceport');
  E.refreshVisibility(g);
  return g;
}

const g=prepared(),p=g.players[0],city=g.cities[0],home=g.map.tiles[city.tile];
const port=g.map.tiles[city.districts.find(d=>d.item==='spaceport').tile];
const area=neighbors(g.map,port).filter(t=>t.id!==home.id);
for(const t of area)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null});
for(const t of [home,port,...area.slice(0,3)])t.road=true;
area[0].district={item:'campus',kind:'district',city:city.id};
area[1].terrain='coast';area[1].hill=false;area[1].feature=null;area[1].road=false;
area[2].feature='forest';area[3].terrain='mountain';
port.riverEdges=[0,1];port.river=true;
area[0].riverEdges=[3];area[0].river=true;
area[1].riverEdges=[4];area[1].river=true;
E.addUnit(g,p.id,'tank',area[4].id);
E.applyAction(g,p,{type:'produce',city:city.id,item:'satellite'});
city.production.progress=E.orderCost(g,city);
E.finishTurn(g,{actions:false});
const seat=E.snapshot(g,0),site=captureLaunchSite(seat,0,'satellite');
assert.equal(site.tile,port.id);assert.equal(site.city,city.id);
assert.equal(captureLaunchSite(E.snapshot(g,-1),-1,'satellite').tile,port.id);
assert.equal(captureLaunchSite(seat,1,'satellite'),null);
assert.equal(captureLaunchSite(seat,0,'moon'),null);
assert.equal(captureLaunchSite(E.snapshot(g,1),1,'satellite'),null);
assert(site.tiles.some(c=>c.city&&c.id===home.id));
assert(site.units.some(u=>u.type==='tank'));assert(site.tiles.some(t=>t.road));
const hidden=structuredClone(seat);hidden.map.tiles[area[4].id].visible=false;
hidden.map.tiles[area[0].id].hidden=true;
const redacted=captureLaunchSite(hidden,0,'satellite');
assert(!redacted.units.some(u=>u.type==='tank'));assert(!redacted.tiles.some(t=>t.id===area[0].id));
hidden.visuals.events=[];assert.equal(captureLaunchSite(hidden,0,'satellite').tile,site.tile);
hidden.cities[0].districts.push({item:'spaceport',tile:home.id});
assert.equal(captureLaunchSite(hidden,0,'satellite'),null);
assert.equal(captureLaunchSite(null,0,'satellite'),null);
console.log('PASS projected launch, legacy journal, city, unit, road, fog and seat boundaries',site.tile,site.units);
if(process.argv.includes('--render')){
  const input=process.argv.indexOf('--projection');
  const projected=input<0?site:JSON.parse(await readFile(process.argv[input+1],'utf8'));
  assert(Number.isSafeInteger(projected.tile)&&projected.tile>=0,'Expected a projected launch tile ID');
  const waters=input>=0||process.argv.includes('--waters');
  const stage=process.argv.includes('--baseline')?'before':'after';
  const out=new URL('../output/playwright/'+(waters?'waters/'+projected.tile+'/'+stage:'site')+'/',import.meta.url);
  await mkdir(out,{recursive:true});
  const match=await MatchRuntime.create({players:2,size:'small',autosaveEnabled:false});
  const host=await listen(match,{port:0});
  let browser;
  try{
    browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
      args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    await page.route('**/favicon.ico',route=>route.fulfill({status:204}));
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error'||e.text().includes('unavailable'))errors.push(e.text().slice(0,240));});
    await page.goto(host.url+'/rules.mjs');
    const stats=await page.evaluate(async site=>{
      const gl=WebGL2RenderingContext.prototype,loc=gl.getUniformLocation,set=gl.uniform1f;
      const time=new WeakSet();window.waterFrames=[];
      gl.getUniformLocation=function(program,name){
        const at=loc.call(this,program,name);
        if(at&&name==='tide')time.add(at);
        return at;
      };
      gl.uniform1f=function(at,value){
        if(time.has(at))waterFrames.push(value);
        return set.call(this,at,value);
      };
      const {makeCinema}=await import('/space-cinema.js');
      const canvas=document.createElement('canvas');
      document.body.replaceChildren(canvas);document.body.style.margin=0;
      canvas.style.cssText='width:100vw;height:100vh;display:block';
      const t=performance.now();window.film=makeCinema(canvas,'satellite',site);
      await film.ready;
      return {...film.siteStats,loadMs:performance.now()-t};
    },projected);
    console.log(stats,errors);
    for(const [name,t]of [['overview',0],['approach',2.1],['ignition',4.1],['ascent',7.1]]){
      await page.evaluate(t=>film.draw(t),t);
      await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:94});
    }
    const frames=await page.evaluate(()=>{film.dispose();return waterFrames;});
    assert.deepEqual(errors,[]);
    assert.equal(stats.tile,projected.tile);
    if(stage==='after'){
      assert(stats.lakes+stats.seas>0&&stats.waterFaces>0&&stats.waterFaces<336*336*2);
      assert(stats.reeds&&stats.boulders&&stats.sources&&stats.mouths);
      assert.equal(stats.openMouths,stats.mouths);
      assert(new Set(frames).size>=3,'The river and wave shaders must advance with the flight');
    }
    assert(stats.roads&&stats.rivers&&stats.units.some(([,key])=>key==='tank'));
    assert(stats.models.some(([id])=>projected.tiles.some(t=>t.city&&id===t.id)));
    console.log('PASS launch site frames and models');
  }finally{await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();}
}
