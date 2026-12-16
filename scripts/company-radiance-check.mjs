// Play real simulation events through the world renderer at a controlled time.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {beginWar} from '../src/warfare.mjs';
import {attackTiming} from '../web/unit-combat.js';
import {addUnit,refreshVisibility,snapshot,event,applyAction} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..'),dir=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/company-radiance');
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
// Sample the actual canvas result away from the joints, badges and impact.
// A visible mesh with a broken shader, depth test or zero alpha fails here.
async function trace(before,after,points){
  const image=async buf=>runtime.load('sharp')(buf).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const [{data:a,info:{width,height}},{data:b}]=await Promise.all([image(before),image(after)]);
  return points.map(([x,y])=>{
    let blue=0,green=0,red=0,lit=0;
    const col=Math.round((x+1)*width*.5),row=Math.round((1-y)*height*.5);
    assert(col>=4&&col<width-4&&row>=4&&row<height-4,'Beam outside viewport');
    for(let h=row-4;h<=row+4;h++)for(let w=col-4;w<=col+4;w++){
      const k=3*(width*h+w),db=b[k+2]-a[k+2];
      if(db>blue){blue=db;red=b[k]-a[k];green=b[k+1]-a[k+1];}
      if(db>42&&b[k+1]>a[k+1]+21)lit++;
    }
    return {col,row,red,green,blue,lit};
  });
}
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1120,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,240));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
  if(process.env.COMPANY_OUTPUT)await page.route('**/assets/companies/**',route=>{
    const name=new URL(route.request().url()).pathname.split('/companies/')[1];
    if(!/^(?:field\/)?[\w-]+\.glb$/.test(name))return route.abort();
    return route.fulfill({path:path.resolve(process.env.COMPANY_OUTPUT,name)});
  });
  await page.goto(url);
  await page.evaluate(async()=>{
    const {MapRenderer}=await import('/map3d.js');
    window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.mapFx.daylight=0;r.mapFx.weather=0;
    Object.defineProperty(r,'actionTime',{get:()=>r.time});
    window.draw=(zoom=3.8,phase=0)=>{
      if(window.hit)r.time=hit.started+phase*hit.duration;
      r.cam=r.position(r.game.map.tiles[window.center]);r.targetCam=null;r.zoom=zoom;
      r.menuOpen=false;r.unitFrame=true;r.dirty=true;
      try{r.render();}finally{r.menuOpen=true;}
      const m=r.unitHits.find(h=>h.kind==='sprite'&&h.unit.type==='giantdeathrobot')?.model;
      if(!m)return {};
      const j=m.joints,world=b=>b.getWorldPosition(b.position.clone());
      const arm=world(j.hinge1),lens=world(j.radiance);
      const info={field:m.field,on:!!m.beam?.visible,position:m.position.toArray(),point:r.civilians.contacts.get(window.hit),reach:m.worldToLocal(world(j['clutch-1'])).z};
      if(info.on){
        const u=m.beam.material.uniforms,to=u.toWorld.value;
        Object.assign(info,{
          trace:[.28,.5,.73].map(v=>lens.clone().lerp(to,v).project(r.camera).toArray()),
          anchor:u.fromWorld.value.distanceTo(lens),alignment:lens.clone().sub(arm).normalize().dot(to.clone().sub(arm).normalize()),
          distance:to.distanceTo(lens),phase:u.phase.value,heat:u.heat.value,echo:u.echo.value,
          charge:u.charge.value,progress:u.progress.value,lens:lens.toArray(),to:to.toArray()
        });
      }
      return info;
    };
  });
  const {release,flight,impact}=attackTiming('giantdeathrobot','shell'),reports=[];
  for(const [name,ranged,x,d] of [['pulse',true,14,2],['seam',true,31,2],['strike',false,15,1]]){
    const {g,p,q,tile}=field();
    g.map.wrapX=name==='seam';
    p.techs=['fusion',...(ranged?['futuretech']:[])];
    beginWar(g,p,q,event);
    const a=addUnit(g,p.id,'giantdeathrobot',tile(x,10).id);
    const b=addUnit(g,q.id,'tank',tile((x+d)%32,10).id);
    refreshVisibility(g);
    const before=snapshot(g,p.id);
    applyAction(g,p,{type:'attack',unit:a.id,targetUnit:b.id});
    const after=snapshot(g,p.id);
    assert.equal(after.visuals.events.find(e=>e.kind==='attack')?.actor.ranged,ranged);
    await page.evaluate(({before,mid})=>{
      window.hit=null;window.center=mid;r.reduced=false;r.clearMovementPresentation();r.time=0;
      r.setState(before);draw();
    },{before,mid:tile((x+1)%32,10).id});
    await page.waitForFunction(()=>!r.civilians.companies.pending.size&&r.biomeReady&&r.textureReady&&r.modelsReady);
    const idle=await page.evaluate(after=>{
      const idle=draw();
      r.setState(after);window.hit=r.effects.find(e=>e.kind==='attack');
      if(!hit)throw new Error('Missing attack in map event queue');
      return idle;
    },after);
    assert.equal(idle.on,false);
    const at=(phase,z=3.8)=>page.evaluate(([phase,z])=>draw(z,phase),[phase,z]);
    const save=tag=>page.screenshot({path:path.join(dir,name+'-'+tag+'.png')});
    if(ranged){
      const charge=await at(release-.053);
      assert(charge.on&&charge.charge>.7&&!charge.heat);
      const pre=await save('charge');
      const travel=await at(release+.5*flight);
      assert(travel.on&&travel.heat>.95&&Math.abs(travel.progress-.5)<.0001);
      const mid=await save('travel');
      const contact=await at(impact+.018);
      assert(contact.echo>0&&contact.progress===1&&contact.heat>.74);
      assert(contact.distance>30&&contact.distance<145,JSON.stringify(contact));
      const end=await save('contact');
      const pixels={travel:await trace(pre,mid,travel.trace),contact:await trace(pre,end,contact.trace)};
      assert(pixels.travel[0].lit>=3&&!pixels.travel[2].lit,JSON.stringify(pixels));
      assert(pixels.contact.every(p=>p.lit>4&&p.blue>66),JSON.stringify(pixels));
      const levels=[];
      await page.evaluate(()=>{
        const m=r.unitHits.find(h=>h.model?.beam)?.model;
        window.releaseCount={geometry:0,material:0};
        for(const k in releaseCount)m.beam[k].addEventListener('dispose',()=>releaseCount[k]++);
      });
      for(const z of [.62,2.8]){
        await at(impact,z);
        await page.waitForFunction(()=>!r.civilians.companies.pending.size);
        const info=await at(impact,z);
        assert(info.on&&info.field===(z<1.5));
        levels.push(info);
      }
      const disposed=await page.evaluate(()=>releaseCount);
      assert.deepEqual(disposed,{geometry:1,material:1});
      for(const h of [travel,contact,...levels]){
        assert(h.anchor<.0001&&h.alignment>.99999,JSON.stringify(h));
        assert(h.to.every((v,i)=>Math.abs(v-contact.to[i])<.0001));
      }
      const flags=await page.evaluate(()=>{
        const tile=r.game.map.tiles[hit.target.tile];
        tile.visible=false;const memory=draw(2.8,.54).on;tile.visible=true;
        tile.hidden=true;const hidden=draw(2.8,.54).on;tile.hidden=false;
        r.reduced=true;const reduced=draw(2.8,.54).on;r.reduced=false;
        const restored=draw(2.8,.54).on;
        const expired=draw(2.8,1.01).on;
        return [memory,hidden,reduced,restored,expired];
      });
      assert.deepEqual(flags,[false,false,false,true,false]);
      reports.push({name,charge,travel,contact,pixels,levels,disposed,flags});
    }else{
      const strike=await at(.5);
      assert.equal(strike.on,false);
      assert(strike.reach>idle.reach+1.5,JSON.stringify({idle,strike}));
      assert(strike.point&&strike.position[0]>idle.position[0]+30);
      assert(strike.position[0]<idle.position[0]+56);
      await save('contact');
      const after=await at(.999);
      assert(Math.abs(after.position[0]-idle.position[0])<.15);
      reports.push({name,idle,strike,after});
    }
    console.log('PASS',name);
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(dir,'anchors.json'),JSON.stringify(reports,null,2));
}finally{await browser?.close();server.kill();}
