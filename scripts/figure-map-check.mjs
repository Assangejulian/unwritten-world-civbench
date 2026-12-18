// Native, save-free map and gallery coverage for each authored character.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {figures} from '../web/figure-profiles.js';
import {addUnit,applyAction,refreshVisibility,snapshot} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
import {addFigureUnit,batchOutput,mountPilot,pilotArgs,pilotIds} from './figure-pilot-check.mjs';
const root=path.resolve(import.meta.dirname,'..');
const {keys,batch,pilot}=pilotArgs(process.argv.slice(2));
const out=batch?batchOutput(batch):path.resolve(root,process.env.HCX_CHECK_OUTPUT||(pilot?'output/figures-r5/map':'output/playwright/figure-map'));
const roles=pilot?pilotIds(keys,batch):keys.length?keys:Object.keys(figures);
await fs.mkdir(out,{recursive:true});
// The cameraman has a separate gallery GLB but never a game-side unit ID.
const roster=[...new Set(roles.map(id=>id==='journalist_operator'?'journalist':id))];
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim()+(pilot?'?figures=r5-pilot':'');
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1180,height:550},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|TypeError/.test(m.text()))errors.push(m.text().slice(0,210));});
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/unit-gallery.css"><style>body{margin:0;background:#142622}#terrain-3d,#map{display:block;position:absolute;inset:0;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
  await page.route('**/unit-gallery.css',route=>route.fulfill({contentType:'text/css',path:path.join(root,'web/unit-gallery.css')}));
  if(pilot)await mountPilot(page,roster);
  await page.goto(url);
  await page.evaluate(async()=>{
    const {MapRenderer}=await import('/map3d.js');
    window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.mapFx.weather=0;r.mapFx.daylight=0;
    window.draw=(detail=0,zoom=1.98)=>{
      r.setMapFx('detail',detail,false);r.zoom=zoom;r.time=.9;r.targetCam=null;
      r.menuOpen=false;r.dirty=true;r.unitFrame=true;
      try{r.render();}finally{r.menuOpen=true;}
    };
  });
  const result=[];
  for(let i=0;i<roster.length;i+=10){
    const {g,p,tile}=field(),group=roster.slice(i,i+10),names={};
    for(const [k,id] of group.entries()){
      const u=addFigureUnit(g,p.id,id,tile(10+2*(k%5),9+2*Math.floor(k/5)).id);
      names[u.id]=id;
    }
    refreshVisibility(g);
    await page.evaluate(({world,tile})=>{
      r.clearMovementPresentation();r.setState(world);r.cam=r.position(world.map.tiles[tile]);
    },{world:snapshot(g,p.id),tile:tile(14,10).id});
    for(const detail of [0,2]){
      await page.evaluate(detail=>draw(detail),detail);
      await page.waitForFunction(()=>!r.civilians.companies.pending.size&&r.textureReady&&r.biomeReady&&r.modelsReady);
      const test=await page.evaluate(async({detail,names,pilot,batch})=>{
        const T=await import('/vendor/three/three.module.js');
        draw(detail);
        const ids=[],checks=[],models=[],formations={};
        const ray=new T.Raycaster();
        let interview=null;
        for(const h of r.unitHits.filter(h=>h.model)){
          const a=h.model;
          const orientation=a.schemaVersion>=5&&a.scale.x>0;
          if(a.name!==names[h.unit.id]||a.field!==(detail===0)||!orientation||!a.clips||a.company.style!=='rigify')
            throw Error('Unexpected unit model '+[h.unit.type,a.name,a.field,a.company.style]);
          ids.push(a.name);
          models.push(a.name);
          const count={builder:2,settler:2,missionary:1,scout:1,swordsman:1,journalist:1}[a.name];
          if(count!==undefined&&a.formation.length!==count)throw Error('Unexpected group size '+a.name+' '+a.formation.length);
          if(!a.operator&&a.formation.length){
            const skins=new Set([a.skeleton]);
            for(const member of a.formation){
              if(member.name!==a.name||member.schemaVersion!==5||member.scale.x<=0||skins.has(member.skeleton))
                throw Error('Invalid formation member '+a.name);
              skins.add(member.skeleton);
            }
            formations[a.name]=skins.size;
          }
          if(a.name==='journalist'){
            const op=a.operator;
            if(!op||a.formation[0]!==op||op.joints.root_B)throw Error('Press crew');
            {
              if(op.name!=='journalist_operator'||op.schemaVersion!==5||op.scale.x<=0||op.joints.press)
                throw Error('Wrong R5 camera operator');
              const {loadCompany}=await import('/company-models.js');
              if(op.rigSource!==await loadCompany(op.name,detail===0))throw Error('Operator LOD mismatch');
              models.push(op.name);
              const lift=a.position.y-r.surfaceHeight(a.position.x,a.position.z);
              const floor=[a.reporter,op].map(person=>{
                const p=person.getWorldPosition(new T.Vector3());
                return p.y-r.surfaceHeight(p.x,p.z)-lift;
              });
              if(floor.some(error=>!Number.isFinite(error)||Math.abs(error)>1e-4))throw Error('Press floor '+floor);
              interview={floor,id:h.unit.id,reporter:a.name,operator:op.name};
            }
          }
          {
            for(const person of a.operator?[a,a.operator]:[a]){
              const pos=person.joints.head.getWorldPosition(new T.Vector3()).project(r.camera);
              const x=(1+pos.x)*r.width/2,y=(1-pos.y)*r.height/2;
              let picked=false;
              for(let dx=-3;dx<=3&&!picked;dx++)for(let dy=-3;dy<=3&&!picked;dy++){
                if(!pilot||a.operator||batch>=2){
                  // A badge hit alone cannot prove the camera operator
                  // participates in the single party's geometry pick.
                  ray.setFromCamera({x:2*(x+dx)/r.width-1,y:1-2*(y+dy)/r.height},r.camera);
                  if(!ray.intersectObject(person,false).length)continue;
                }
                picked=r.hitUnit(x+dx,y+dy)?.id===h.unit.id;
              }
              checks.push(picked);
            }
          }
        }
        return {ids,models,checks,interview,formations,failed:[...r.civilians.companies.failed]};
      },{detail,names,pilot,batch});
      assert.deepEqual(test.failed,[]);
      assert.deepEqual(test.ids.sort(),[...group].sort());
      {
        const expected=group.includes('journalist')?[...group,'journalist_operator']:[...group];
        assert.deepEqual([...test.models].sort(),expected.sort());
        assert.deepEqual(test.checks,expected.map(()=>true));
      }
      if(batch){
        // Capture the full composited viewport. The map canvas alone
        // contains the HUD while the renderer owns a sibling WebGL canvas.
        assert.deepEqual(await page.locator('#terrain-3d').boundingBox(),await page.locator('#map').boundingBox());
        await page.screenshot({path:path.join(out,detail===0?'map-field.jpg':'map-gallery.jpg'),quality:89});
      }
      result.push({detail,...test});
    }
    console.log('PASS map',group.join(','));
  }
  if(roster.includes('journalist')){
    await page.evaluate(async()=>{const {inspectUnit}=await import('/unit-gallery.js');inspectUnit('journalist');});
    const gallery=page.locator('#unit-gallery');
    await gallery.locator('output').waitFor({state:'hidden'});
    await page.waitForTimeout(220);
    await gallery.locator('canvas').screenshot({path:path.join(out,'press.png')});
    const work=gallery.locator('[data-clip="work"]');
    if(!pilot||await work.isVisible()){
      await work.click();
      await page.waitForTimeout(220);
      await gallery.locator('canvas').screenshot({path:path.join(out,'interview.png')});
    }else{
      assert.equal(await page.evaluate(async()=>!!(await (await import('/company-models.js')).loadCompany('journalist')).clips.work),false);
      console.log('SKIP interview action, no captured work clip');
    }
    await gallery.locator('[data-close]').click();
    await gallery.waitFor({state:'detached'});
  }
  // Use real combat journals and the normal map clock. The nocked arrow
  // must disappear as the existing projectile effect starts, and melee
  // actors must move into contact without teleporting or copying orders.
  const extra=batch===1?['rifleman','ranger','specops']:batch===2?['scout','slinger','warakaq']:
    ['rifleman','ranger','specops','scout','slinger','warakaq','pikeman','pikeandshot','skirmisher','persian_immortal','janissary','warriormonk','musket','crossbow'];
  for(const type of [...extra,'archer','qin_crossbow','infantry','warrior','spearman','swordsman','roman_legion','hatamoto_samurai',
                     'manatarms','wuju_guard','praetorian_guard','zulu_impi']){
    if(!roster.includes(type))continue;
    if(pilot&&!await page.evaluate(async id=>!!(await (await import('/company-models.js')).loadCompany(id)).clips.attack,type)){
      console.log('SKIP attack',type,'no captured action in this GLB');
      continue;
    }
    const {g,p,q,tile}=field();
    p.relations[q.id].status=q.relations[p.id].status='war';
    const ranged=['archer','crossbow','qin_crossbow','warakaq','slinger','skirmisher','persian_immortal'].includes(type);
    const actor=addUnit(g,p.id,type,tile(12,10).id);
    // Only selected GLBs are mounted in an isolated pilot session.
    const target=addUnit(g,q.id,pilot?type:'warrior',tile(ranged&&!['slinger','skirmisher'].includes(type)?14:13,10).id);
    const view=()=>{refreshVisibility(g);return structuredClone(snapshot(g,p.id));};
    const before=view();
    applyAction(g,p,{type:'attack',unit:actor.id,targetUnit:target.id});
    const after=view();
    const test=await page.evaluate(async({before,after,id})=>{
      r.clearMovementPresentation();r.reduced=false;r.setState(before);r.zoom=4.9;
      r.setMapFx('detail',2,false);
      r.cam=r.position(before.map.tiles[before.units[0].tile]);r.cam.x+=50;r.targetCam=null;
      const frame=t=>{
        r.time=t;r.menuOpen=false;r.unitFrame=true;
        try{r.render();}finally{r.menuOpen=true;}
        return r.unitHits.find(h=>h.model&&h.unit.id===id)?.model;
      };
      frame(2);
      const deadline=performance.now()+14000;
      while(r.civilians.companies.pending.size){
        if(performance.now()>deadline)throw Error('Missing combat model');
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      const initial=frame(2),start=initial.position.x,original=JSON.stringify(after.units);
      const events=initial.events?.attack;
      r.setState(after);
      const event=r.effects.find(e=>e.kind==='attack');
      const cue=t=>frame(event.started+t*event.duration);
      const release=events?.releasePhase;
      // Start the blend on wind-up before probing either side of release.
      if(release!=null)cue(.08);
      const a=cue(release==null ? .32 : Math.max(0,release-.04));
      // R5 hides the nocked arrow with a morph. R4 scaled the arrow joint.
      const arrowVisibility=m=>m.rigSource?1-m.parts[0].morphTargetInfluences?.[0]:m.joints.arrow?.scale.x;
      const nocked=arrowVisibility(a);
      r.combatSprites.used.clear();
      const b=cue(release==null ? .40 : Math.min(1,release+.02)),released=arrowVisibility(b);
      const projectiles=[...r.combatSprites.used];
      const actor=cue(events?.impactPhase??.50),contact=r.civilians.contacts.get(event),tip=contact?.origin||contact;
      const onScreen=tip?.x>0&&tip.x<r.width&&tip.y>0&&tip.y<r.height;
      return {baked:actor.lastClip===actor.clips.attack,onScreen,advance:actor.position.x-start,
        nocked,released,projectiles,unchanged:JSON.stringify(after.units)===original};
    },{before,after,id:actor.id});
    assert(test.baked&&test.onScreen&&test.unchanged,JSON.stringify({type,test}));
    if(type==='archer'&&(!pilot||Number.isFinite(test.nocked)))assert(test.nocked>.99&&test.released<.01,JSON.stringify(test));
    if(['archer','persian_immortal'].includes(type))assert(test.projectiles.includes('arrow'));
    if(['skirmisher','qin_crossbow','crossbow'].includes(type))assert(test.projectiles.includes('bolt'));
    if(type==='slinger'||type==='warakaq')assert(test.projectiles.includes('stone'));
    if(['infantry','rifleman','ranger','specops','musket','janissary'].includes(type))assert(test.projectiles.includes('bullet'));
    else if(!ranged)assert(test.advance>20,JSON.stringify({type,test}));
    console.log('PASS attack',type);
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(out,'map.json'),JSON.stringify(result,null,2));
}finally{await browser?.close();server.kill();}
