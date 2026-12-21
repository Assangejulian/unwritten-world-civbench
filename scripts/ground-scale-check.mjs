// Render real units at two map distances. Measure posed skins and the whole
// party separately: helmets, weapons and the support crew affect the bounds.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {addUnit,refreshVisibility,snapshot} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';

const out=path.resolve(import.meta.dirname,'..',process.env.HCX_CHECK_OUTPUT||'output/playwright/ground-scale');
await fs.mkdir(out,{recursive:true});
const server=spawn(process.execPath,[path.resolve(import.meta.dirname,'../art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1300,height:760},reducedMotion:'reduce'});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
  await page.goto(url);
  const ranks=[
    ['warrior','swordsman','manatarms','musket','rifleman','infantry','spearman','pikeman','hatamoto_samurai'],
    ['scout','horseman','knight','cavalry','maurya_war_elephant','heavychariot','settler','missionary','apostle'],
    ['catapult','trebuchet','bombard','cannon','artillery','siegetower','hwacha','batteringram','archer'],
    ['tank','modernarmor','mechanized','rocketartillery','antiair','sam','giantdeathrobot','ambulance','builder']
  ];
  const {g,p,tile}=field();
  for(const [y,row] of ranks.entries())for(const [x,type] of row.entries())addUnit(g,p.id,type,tile(10+x,7+y*2).id);
  addUnit(g,p.id,'crossbow',tile(18,13).id);
  refreshVisibility(g);
  await page.evaluate(async({world,center})=>{
    const {MapRenderer}=await import('/map3d.js');
    window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.mapFx.weather=0;r.mapFx.daylight=0;r.setMapFx('detail',2,false);
    r.setState(world);
    window.draw=zoom=>{
      r.cam=r.position(world.map.tiles[center]);r.targetCam=null;r.zoom=zoom;r.time=.9;
      r.menuOpen=false;r.dirty=true;r.unitFrame=true;
      try{r.render();}finally{r.menuOpen=true;}
    };
  },{world:snapshot(g,p.id),center:tile(14,10).id});
  const samples=[];
  for(const zoom of [1.98,.7]){
    await page.evaluate(z=>draw(z),zoom);
    await page.waitForFunction(()=>!r.civilians.companies.pending.size&&r.textureReady&&r.biomeReady&&r.modelsReady);
    const group=await page.evaluate(async z=>{
      const T=await import('/vendor/three/three.module.js');
      draw(z);
      if(Math.abs(r.zoom-z)>.001)throw Error('Unexpected camera clamp: '+r.zoom);
      return Object.fromEntries(r.unitHits.filter(h=>h.model).map(({model:m})=>{
        const bounds=new T.Box3().setFromObject(m,true),size=bounds.getSize(new T.Vector3());
        const head=m.joints.head?.getWorldPosition(new T.Vector3());
        const party=m.formation||[];
        for(const a of party)bounds.expandByObject(a,true);
        const full=bounds.getSize(new T.Vector3());
        const point=head?.clone().project(r.camera);
        return [m.name,{count:party.length+1,scale:m.scale.y,height:size.y,
          head:head?head.y-m.position.y:null,extent:Math.max(full.x,full.z),x:m.position.x,z:m.position.z,
          picked:point?r.hitUnit((1+point.x)*r.width/2,(1-point.y)*r.height/2)?.type??null:null}];
      }));
    },zoom);
    samples.push(group);
    await page.screenshot({path:path.join(out,'ground-'+zoom+'.jpg'),quality:94});
    await fs.writeFile(path.join(out,'ground-'+zoom+'.json'),JSON.stringify(group,null,2));
    assert.deepEqual(Object.keys(group).sort(),[...ranks.flat(),'crossbow'].sort());
    const {swordsman,manatarms,missionary,apostle,infantry,knight,tank,modernarmor,siegetower,giantdeathrobot}=group;
    assert.equal(swordsman.count,2);
    assert.equal(manatarms.count,3);
    assert.equal(knight.count,2);
    // Compare joint heights, not the ends of polearms or ceremonial hats.
    for(const pair of [[swordsman,manatarms],[missionary,apostle],[group.spearman,group.pikeman]]){
      assert.equal(pair[0].scale,pair[1].scale);
      assert(Math.abs(pair[0].head/pair[1].head-1)<.08);
    }
    assert(infantry.head<knight.head&&knight.height<siegetower.height);
    assert(giantdeathrobot.height>1.25*siegetower.height);
    assert(tank.extent>infantry.extent&&modernarmor.extent>tank.extent);
    for(const type of ['catapult','trebuchet','cannon','bombard','artillery'])assert(group[type].extent>20,type);
    for(const [type,unit] of Object.entries(group))assert(unit.extent<49,type);
    for(const type of ['builder','crossbow'])assert.equal(group[type].picked,type);
    // A forward rank's badge must not intercept clicks on a rear figure.
    if(zoom===.7)for(const [type,actor] of Object.entries(group)){
      if(actor.head!==null)assert.equal(actor.picked,type,'Head pick for '+type);
    }
    console.log('PASS ground scale scene',zoom);
  }
  const [close,far]=samples;
  for(const [type,actor] of Object.entries(close)){
    const ratio=far[type].scale/actor.scale;
    assert(ratio>1&&ratio<1.26,type);
  }
  assert.deepEqual(errors,[]);
}finally{await browser?.close();server.kill();}
