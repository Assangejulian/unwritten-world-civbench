// Read-only R5 audit. Textures are decoded by Chromium and rendered
// through the game's own company loader and gallery, not stubbed in Node.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
import {pilotRoles,pilotBatches as groups} from '../web/figure-rig.js';
import {unitModelKey} from '../web/great-person-art.js';
import {addUnit} from '../src/engine.mjs';

const root=path.resolve(import.meta.dirname,'..');
const assets=path.resolve(root,process.env.HCX_R5_ROOT||'output/figures-r5');
// Map snapshots carry public class and era fields, never visitor model IDs.
export function addFigureUnit(game,owner,id,cell){
  const visitor=id.startsWith('visitor_');
  const unit=addUnit(game,owner,visitor?'great_person':id,cell);
  if(visitor){
    unit.greatPersonClass=id.split('_')[1];
    unit.greatPersonEra=id.endsWith('_modern')?6:id.endsWith('_renaissance')?3:0;
  }
  assert.equal(unitModelKey(unit),id);
  return unit;
}
function lateRig(id){
  const batch=groups.findIndex(group=>group.has(id));
  if(batch<3)return {};
  const primary=['janissary','warriormonk','archer'].includes(id)?'L':'R';
  const left=batch===4?primary==='L':!['pikeman','pikeandshot','surgeon','visitor_general','visitor_scientist_renaissance','visitor_musician'].includes(id);
  const coat=batch===5||(batch===6&&!['visitor_general','visitor_musician'].includes(id))||
    ['persian_immortal','janissary','warriormonk','archer','crossbow'].includes(id);
  const tasset=['manatarms','praetorian_guard','wuju_guard','warrior','spearman','pikeman','qin_crossbow','visitor_general'].includes(id);
  return {primary,left,weapon:batch<=4,garment:coat?'robe_':tasset?'tasset_':null};
}
const assetFile=(id,tier)=>{
  const batch=groups.findIndex(group=>group.has(id));
  assert(batch>=0,'Not a pilot unit '+id);
  const folder='batch'+batch;
  const base=!batch||path.basename(assets)===folder?assets:path.join(assets,folder);
  return path.join(base,tier,id+'.glb');
};
export const batchOutput=batch=>path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/figures-r5/batch'+Number(batch)+'/regression');
export const batch1Output=batchOutput(1);
export const pilotIds=(ids=[],batch=0)=>{
  // The original check used true to select the first batch.
  const selected=groups[Number(batch)];
  assert(selected,'Unknown batch '+batch);
  for(const id of ids)assert((batch?selected:pilotRoles).has(id),'Not a requested pilot unit '+id);
  return ids.length?ids:[...selected];
};
export function pilotArgs(args){
  const flags=args.filter(k=>/^--batch[1-6]$/.test(k));
  assert(flags.length<=1,'Run one batch at a time');
  const batch=flags.length?Number(flags[0].at(-1)):0;
  return {batch,pilot:batch>0||args.includes('--pilot'),keys:args.filter(k=>k!=='--pilot'&&!flags.includes(k))};
}
export async function mountPilot(page,ids){
  const mounted=new Set(ids);
  if(mounted.has('journalist'))mounted.add('journalist_operator');
  for(const id of mounted)for(const tier of ['gallery','field']){
    const file=assetFile(id,tier);
    await fs.access(file);
    await page.route('**/__figures-r5/'+tier+'/'+id+'.glb',route=>route.fulfill({contentType:'model/gltf-binary',path:file}));
  }
}

async function checkInterview(page,tier){
  return page.evaluate(async tier=>{
    const pilot=location.search.includes('r5-pilot');
    const T=await import('/vendor/three/three.module.js');
    const {castCompany,loadCompany,poseCompany}=await import('/company-models.js');
    const {plantInterview}=await import('/interview-crew.js');
    const {releaseCivilian}=await import('/civilian-motion.js');
    const field=tier==='field';
    const check=(ok,msg)=>{if(!ok)throw Error('Interview '+tier+' '+msg);};
    const [pair,reporter,camera]=await Promise.all([
      loadCompany('journalist',field),
      loadCompany('journalist',field,{pilot,solo:true}),
      loadCompany('journalist_operator',field,{pilot})
    ]);
    check(pair===await loadCompany('journalist',field,{pilot}),'pair cache');
    check(pair!==reporter&&!reporter.operatorSource&&pair.parts===reporter.parts&&pair.operatorSource===camera,'independent source cache');
    const actor=castCompany('journalist',pair);
    const copy=castCompany('journalist',pair);
    const op=actor.operator;
    check(op?.name==='journalist_operator'&&op.rigSource===camera&&op.schemaVersion===5,'operator source');
    check(!op.joints.root_B&&!op.joints.press&&op.parent===actor&&actor.reporter.parent===actor,'legacy attachment');
    check(op.skeleton!==actor.skeleton&&op.skeleton!==copy.operator.skeleton,'shared skeleton');
    check(actor.formation.length===1&&actor.formation[0]===op,'single selection group');
    actor.updateMatrixWorld(true);
    const bounds=[actor.reporter,op].map(a=>new T.Box3().setFromObject(a,true));
    const heights=bounds.map(b=>b.max.y-b.min.y),ratio=heights[1]/heights[0];
    check(ratio>=1.05&&ratio<=1.08,'height ratio '+ratio);
    check(bounds.every(b=>Math.abs(b.min.y)<.075),'sole height '+bounds.map(b=>b.min.y));
    const gap=bounds[0].min.x-bounds[1].max.x;
    check(gap>0,'overlapping lateral bounds '+gap);
    const actors=[actor,op];
    const matrices=actors.map(a=>{a.skeleton.update();return a.skeleton.boneMatrices.slice();});
    for(const action of ['idle','move','attack','work','turn','hurt','death']){
      poseCompany(actor,action,.58,1,false,.12,.07);
      actor.updateMatrixWorld(true);
      actor.traverse(n=>check(n.matrixWorld.determinant()>0,'reflection '+n.name));
      for(const [i,a] of actors.entries()){
        a.skeleton.update();
        if(Object.keys(a.clips).length)check(a.lastClip===(a.clips[action]||a.clips.idle),'action mismatch '+action);
        else check(matrices[i].every((v,k)=>v===a.skeleton.boneMatrices[k]),'static actor moved '+action);
      }
    }
    // Probe a sloping, rotated placement independently of the match terrain.
    const terrain={tileAtWorld:()=>({visible:true}),surfaceHeight:(x,z)=>.13*x-.21*z+2};
    const size=1.82,x=23,z=-9,center=terrain.surfaceHeight(x,z);
    actor.scale.setScalar(size);actor.position.set(x,center,z);
    const floor=[];
    for(const yaw of [0,.74,2.53,-1.55]){
      actor.rotation.y=yaw;
      plantInterview(actor,terrain,x,z,center,size);
      actor.updateMatrixWorld(true);
      for(const a of [actor.reporter,op]){
        const p=a.getWorldPosition(new T.Vector3());
        const error=Math.abs(p.y-terrain.surfaceHeight(p.x,p.z));
        check(error<1e-5,'terrain mismatch '+error);
        floor.push(error);
      }
    }
    terrain.tileAtWorld=()=>({hidden:true});
    plantInterview(actor,terrain,x,z,center,size);
    check(actor.reporter.position.y===0&&op.position.y===0,'hidden surface leak');
    const owned=actors.flatMap(a=>[a.skeleton,...new Set(a.parts.map(p=>p.material))]);
    let disposed=0;
    for(const resource of owned){
      const dispose=resource.dispose.bind(resource);
      resource.dispose=()=>{disposed++;dispose();};
    }
    for(const opacity of [.71,.25,0]){
      actor.ghostOpacity(opacity);
      check(actors.every(a=>a.parts.every(p=>p.material.transparent&&p.material.opacity===opacity)),'ghost opacity mismatch');
      check([copy,copy.operator].every(a=>a.parts.every(p=>p.material.opacity===1)),'opacity leaked to copy');
    }
    releaseCivilian(actor);releaseCivilian(copy);
    check(disposed===owned.length,'incomplete disposal '+disposed);
    return {heights,ratio,gap,maxFloorError:Math.max(...floor),disposed};
  },tier);
}

export async function checkPilot(requested,batch=0,{installed=false}={}){
  const ids=pilotIds(installed&&!requested.length?[...pilotRoles]:requested,batch),models=[],output=batch?batchOutput(batch):null;
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await runtime.load('playwright').chromium.launch({headless:true,
    executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const errors=[],legacy=[];
    const page=await browser.newPage({viewport:{width:800,height:620},reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{
      if(/\/assets\/companies\/(field\/)?journalist\.glb$/.test(r.url()))legacy.push(r.url());
    });
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
    // Route every request to local files. No server, save or match API.
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),file=url.pathname;
      if(url.host!=='pilot.test')return route.abort();
      if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/unit-gallery.css">'});
      const base=file.endsWith('.mjs')?'src':'web';
      const type=file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.css')?'text/css':'text/javascript';
      return route.fulfill({contentType:type,path:path.join(root,base,file)});
    });
    if(!installed)await mountPilot(page,ids);
    await page.goto('http://pilot.test/'+(installed?'':'?figures=r5-pilot'));
    let samples=0;
    for(const id of ids)for(const tier of ['gallery','field']){
      const {size:bytes}=await fs.stat(installed?path.join(root,'web/assets/figures',tier,id+'.glb'):assetFile(id,tier));
      if(installed)assert(bytes<=(tier==='field'?819200:2621440),id+' exceeds installed budget');
      if(batch&&tier==='gallery')assert(bytes<=2500000,id+' exceeds the gallery budget');
      const previous=legacy.length;
      const interview=id==='journalist'?await checkInterview(page,tier):null;
      assert.equal(legacy.length,previous,'R5 interview requested a legacy crew');
      const result=await page.evaluate(async({id,tier,rig,installed})=>{
        const T=await import('/vendor/three/three.module.js');
        const {GLTFLoader}=await import('/vendor/three/addons/loaders/GLTFLoader.js');
        const {castCompany,loadCompany,poseCompany}=await import('/company-models.js');
        const {releaseCivilian}=await import('/civilian-motion.js');
        const check=(x,msg)=>{if(!x)throw Error(id+' '+tier+' '+msg);};
        const field=tier==='field';
        const solo=id==='journalist';
        const source=await loadCompany(id,field,{solo});
        check(source===await loadCompany(id,field,{pilot:!installed,solo}),'figure cache');
        if(installed&&id==='herbalist'&&!field){
          const study=await loadCompany(id,false,{inspection:true});
          check(study!==source&&study.clips?.idle.duration===6,'missing authored herbalist study');
          check(study.skeleton.bones.some(b=>b.name.startsWith('DEF-f_index')),'missing finger rig');
          check(await loadCompany(id)===source,'inspection replaced the map LOD');
        }
        const actor=castCompany(id,source),copy=castCompany(id,source);
        const {joints,parts,skeleton}=actor;
        let motionSource;
        source.scene.traverse(n=>{
          if(n.userData.role)check(n.userData.role===id,'wrong GLB role '+n.userData.role);
          if(n.userData.motionSource)motionSource=n.userData.motionSource;
        });
        check(actor.schemaVersion>=5&&actor.scale.x>0,'schema or handedness');
        check(parts.every((p,i)=>p.skeleton===skeleton&&p.geometry===copy.parts[i].geometry&&p.material!==copy.parts[i].material),'material and geometry sharing');
        check(skeleton.bones.every((b,i)=>b!==copy.skeleton.bones[i]),'isolated skeletons');
        check(skeleton.bones.length<=(field?30:65),'joint budget exceeded');
        check(joints.head&&joints.socket_L&&joints.socket_R&&joints.tip_R?.parent===joints.socket_R,'sockets and head');
        check(joints.socket_R.parent===joints['DEF-handR']&&joints.socket_L.parent===joints['DEF-handL'],'hand hierarchy');
        const unit=new T.Vector3(),maps=new Set();
        const [min,max]=field?[3000,6000]:[10000,25000];
        check(source.counts>=min&&source.counts<=max,'triangle budget '+source.counts);
        check(!actor.operator,'single-person audit includes another actor');
        let normals=0;
        for(const part of parts){
          const {position,normal,uv,skinIndex,skinWeight}=part.geometry.attributes;
          check(position.count===normal.count&&normal.count===uv.count,'attributes');
          for(let i=0;i<normal.count;i++){
            check(Math.abs(unit.fromBufferAttribute(normal,i).lengthSq()-1)<.01,'vertex normal '+i);
            const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
            check(Math.abs(sum-1)<.001,'invalid skin weight at '+i);
            check(Math.max(skinIndex.getX(i),skinIndex.getY(i),skinIndex.getZ(i),skinIndex.getW(i))<skeleton.bones.length,'invalid joint at '+i);
          }
          normals+=normal.count;
          const mat=part.material;
          check(mat.isMeshStandardMaterial,'PBR material');
          check(mat.aoMap&&mat.aoMapIntensity>0,'missing ambient occlusion');
          for(const key of ['map','normalMap','metalnessMap','roughnessMap','aoMap']){
            check(!!mat[key],'absent '+key);
            const texture=mat[key];
            check(texture.image?.width>0&&texture.image?.height>0,'missing '+key);
            maps.add(texture);
          }
        }
        check(maps.size===3,'expected base colour, normal and one packed ORM');
        const image=parts[0].material.aoMap.image;
        const surface=document.createElement('canvas');
        surface.width=image.width;surface.height=image.height;
        const cv=surface.getContext('2d');
        cv.drawImage(image,0,0);
        const pixels=cv.getImageData(0,0,image.width,image.height).data;
        let darkest=255,lightest=0;
        for(let i=0;i<pixels.length;i+=4){
          darkest=Math.min(darkest,pixels[i]);lightest=Math.max(lightest,pixels[i]);
        }
        check(lightest-darkest>20,'missing contact occlusion in decoded ORM');
        actor.updateMatrixWorld(true);skeleton.update();
        // Find the physical blade or muzzle by skin ownership. No vertex
        // ranges, material names or assumed ordering survive a UV rebake.
        const right=skeleton.bones.indexOf(joints.socket_R),left=skeleton.bones.indexOf(joints.socket_L);
        const prop=[],leftProp=[],weighted=new Set();
        for(const part of parts){
          const {skinIndex,skinWeight}=part.geometry.attributes;
          for(let i=0;i<skinIndex.count;i++){
            for(let k=0;k<4;k++)if(skinWeight.getComponent(i,k)>.0001)weighted.add(skinIndex.getComponent(i,k));
            if(skinWeight.getX(i)<.99)continue;
            if(skinIndex.getX(i)===right)prop.push([part,i]);
            if(skinIndex.getX(i)===left)leftProp.push([part,i]);
          }
        }
        const weapon=rig.weapon||['infantry','hatamoto_samurai','roman_legion','specops','rifleman','ranger','scout','zulu_impi'].includes(id);
        const marker=weapon||['journalist_operator','archaeologist','naturalist','builder','envoy'].includes(id);
        if(marker&&rig.primary!=='L')check(prop.length>0,'right socket has no rigid geometry');
        if(rig.left)check(joints.tip_L?.parent===joints.socket_L,'left tip hierarchy');
        if(rig.left||['roman_legion','zulu_impi','settler','militaryengineer','slinger','warakaq'].includes(id))
          check(leftProp.length>0,'left socket has no rigid geometry');
        if(rig.garment||['journalist','visitor_scientist_modern','envoy'].includes(id)){
          for(const side of ['front','back','left','right']){
            const anchor=joints[(rig.garment||'robe_')+side];
            check(anchor?.parent===joints['DEF-spine']&&weighted.has(skeleton.bones.indexOf(anchor)),'unweighted garment '+side);
          }
        }
        function tipGap(node){
          const marker=node.getWorldPosition(new T.Vector3());
          let gap=Infinity;
          for(const [part,i] of node===joints.tip_L?leftProp:prop){
            part.getVertexPosition(i,unit).applyMatrix4(part.matrixWorld);
            gap=Math.min(gap,unit.distanceTo(marker));
          }
          return gap;
        }
        const mainTip=rig.primary==='L'?'tip_L':'tip_R';
        const gap=(rig.primary==='L'?leftProp:prop).length?tipGap(joints[mainTip]):null;
        if(marker)check(gap<.25,'tip does not reach mounted geometry '+gap);
        const box=new T.Box3().setFromObject(actor,true),height=box.max.y-box.min.y;
        check(height>8&&height<15,'unexpected game scale '+height);
        let cameraRatio;
        if(id==='journalist_operator'){
          const camera=new T.Box3();
          for(const [p,i] of prop)camera.expandByPoint(p.getVertexPosition(i,unit).applyMatrix4(p.matrixWorld));
          cameraRatio=(camera.max.y-camera.min.y)/height;
          check(cameraRatio>=.18&&cameraRatio<=.22,'camera height ratio '+cameraRatio);
        }
        const initial=skeleton.boneMatrices.slice();
        let samples=0;
        function verify(){
          actor.updateMatrixWorld(true);skeleton.update();
          check(skeleton.boneMatrices.every(Number.isFinite),'invalid bone matrix');
          actor.traverse(n=>check(n.matrixWorld.determinant()>0,'reflected '+n.name));
          samples++;
        }
        const names=Object.keys(actor.clips);
        if(!names.length){
          check(motionSource==='pending'&&!Object.keys(actor.events).length,'rest-only rig has motion or event metadata');
          for(const action of ['idle','move','attack','work','turn','hurt','death']){
            poseCompany(actor,action,.66,1,false,.25);
            verify();
            check(initial.every((x,i)=>x===skeleton.boneMatrices[i]),'rest-only rig must stay still');
          }
        }else{
          const reference=await new GLTFLoader().loadAsync((installed?'/assets/figures/':'/__figures-r5/')+tier+'/'+id+'.glb');
          const mixer=new T.AnimationMixer(reference.scene);
          for(const clip of reference.animations){
            const key=clip.name.split('|').at(-1).toLowerCase();
            const action=mixer.clipAction(clip);
            action.clampWhenFinished=true;action.setLoop(T.LoopOnce,1).play();
            const cue=actor.events[key]||{};
            if(key==='attack'&&weapon)check(cue.weaponTipBone===mainTip&&
              Number.isFinite(['infantry','specops','rifleman','ranger','archer','musket','janissary','qin_crossbow','crossbow','skirmisher','persian_immortal'].includes(id)?cue.releasePhase:cue.impactPhase),'missing captured attack event');
            const phases=new Set([0,.17,.41,.61,.82,.999,cue.impactPhase,cue.releasePhase]);
            for(const t of phases){
              if(t==null)continue;
              mixer.setTime(clip.duration*t);reference.scene.updateMatrixWorld(true);
              poseCompany(actor,key,t);verify();
              for(const bone of skeleton.bones){
                const dest=reference.scene.getObjectByName(bone.name);
                check(dest&&bone.matrixWorld.elements.every((v,k)=>Math.abs(v-dest.matrixWorld.elements[k])<.0001),
                  'local result differs from AnimationMixer at '+[key,t,bone.name].join(' '));
              }
              if(cue.weaponTipBone){
                const tip=joints[cue.weaponTipBone].getWorldPosition(unit);
                check(tip.toArray().every(Number.isFinite),'invalid tip at '+key+' '+t);
                if(t===cue.impactPhase||t===cue.releasePhase)
                  check(tipGap(joints[cue.weaponTipBone])<.25,'tip separated at '+key+' '+t);
              }
            }
            action.stop();
          }
        }
        if(installed){
          for(const name of ['idle','move','turn','hurt','death'])check(names.includes(name),'missing '+name);
          check(names.includes('attack')||names.includes('work'),'missing role action');
        }else{
          const live=await loadCompany(id,field,{pilot:false,solo});
          check(live!==source&&live.schemaVersion>=5,'preview must not alias the installed rig');
        }
        for(const m of [copy,actor])releaseCivilian(m);
        return {id,tier,motionSource,normals,triangles:source.counts,height:+height.toFixed(2),cameraRatio,joints:skeleton.bones.length,
          sockets:{right:prop.length,left:leftProp.length},textures:maps.size,occlusion:[darkest,lightest],names,samples,gap:gap==null?null:+gap.toFixed(4)};
      },{id,tier,rig:lateRig(id),installed});
      samples+=result.samples;
      result.bytes=bytes;
      if(interview)result.interview=interview;
      models.push(result);
      console.log('PASS',id,tier,result.joints,'joints,',result.normals,'normals,',result.textures,'textures, height',result.height,'tip gap',result.gap,result.names.join(',')||'rest only');
      if(tier==='gallery'){
        await page.evaluate(async id=>(await import('/unit-gallery.js')).inspectUnit(id),id);
        const dialog=page.locator('#unit-gallery');
        await dialog.locator('output').waitFor({state:'hidden',timeout:10000});
        assert.equal(await dialog.locator('select').inputValue(),id);
        const active=await dialog.locator('[data-clip]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.clip));
        assert.deepEqual(active.sort(),result.names.sort());
        if(output)await dialog.locator('canvas').screenshot({path:path.join(output,'gallery-'+id+'.jpg'),quality:88});
        await dialog.locator('canvas').dblclick();
        await page.waitForTimeout(80);
        await dialog.locator('[data-close]').click();
        await dialog.waitFor({state:'detached'});
      }
    }
    assert.deepEqual(errors,[]);
    if(output)await fs.writeFile(path.join(output,'motion.json'),JSON.stringify(models,null,2));
    console.log('PASS',ids.length*2,installed?'installed models,':'pilot models,',samples,'checks');
  }finally{await browser.close();}
}
