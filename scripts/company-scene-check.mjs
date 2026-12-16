// Test the pieces that have no standalone humanoid rig, including the people
// on the cart, the deck and the observation post. Positions are in model units.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Box3,Vector3,Matrix4} from '../web/vendor/three/three.module.js';
import {GLTFLoader} from '../web/vendor/three/addons/loaders/GLTFLoader.js';
import {companies,passages} from '../web/company-catalog.js';
import {castCompany,poseCompany} from '../web/company-models.js';

const selected=process.argv.slice(2);
const files=process.env.COMPANY_OUTPUT||'web/assets/companies';
const loader=new GLTFLoader();
const keys=selected.length?selected:Object.keys({...companies,...passages}).filter(key=>
  !companies[key]||['fleet','works','air'].includes(companies[key].family)&&key!=='giantdeathrobot');
const peaks={},counts={models:0,frames:0};
function measure(metric,x,at){
  assert(Number.isFinite(x),at+' invalid '+metric);
  if(!peaks[metric]||x>peaks[metric].value)peaks[metric]={value:x,at};
}
const point=(actor,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(actor.matrixWorld);
// Use points in the rigid parts' own frames. A screen can be upright or
// folded on a moving unit, so the test plane rotates with the hinge.
function clearance(m){
  const {bones,boneInverses}=m.skeleton;
  const {skinIndex,position}=m.geometry.attributes;
  const points=bone=>{
    const id=bones.indexOf(bone),vertices=[];
    for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===id)
      vertices.push(new Vector3().fromBufferAttribute(position,i).applyMatrix4(boneInverses[id]));
    assert(vertices.length,bone.name+' empty');
    return vertices;
  };
  const {monitor0,station0,optics0,pod0}=m.joints;
  const lid=points(monitor0),frame=new Box3().setFromPoints(lid);
  const lens=points(optics0),feet=points(pod0).filter(v=>v.y<-1.4);
  assert(feet.length,m.name+' landing gear');
  const p=new Vector3(),matrix=new Matrix4();
  return at=>{
    matrix.copy(monitor0.matrixWorld).invert().multiply(optics0.matrixWorld);
    let gap=Infinity;
    for(const v of lens)gap=Math.min(gap,frame.distanceToPoint(p.copy(v).applyMatrix4(matrix)));
    measure('lidClearance',-gap,at);
    matrix.copy(monitor0.matrixWorld).invert().multiply(pod0.matrixWorld);
    let tip=Infinity;
    for(const v of feet)tip=Math.min(tip,frame.distanceToPoint(p.copy(v).applyMatrix4(matrix)));
    measure('strutClearance',-tip,at);
    matrix.copy(station0.matrixWorld).invert().multiply(monitor0.matrixWorld);
    const scale=monitor0.rest.y/1.863;
    // The shallow keyboard occupies the middle of the case, inside its hinges.
    let bottom=Infinity;
    for(const v of lid){
      p.copy(v).applyMatrix4(matrix);
      if(Math.abs(p.x)<1.013*scale&&Math.abs(p.z)<.572*scale)bottom=Math.min(bottom,p.y);
    }
    if(Number.isFinite(bottom))measure('fold',1.604*scale-bottom,at);
  };
}
function rolling(m,track){
  const {bones,boneInverses}=m.skeleton;
  const {skinIndex,position}=m.geometry.attributes;
  const {links,span,radius,base,travel}=track;
  assert(Number.isInteger(travel)&&travel>0&&links>travel);
  const table=new Map();
  const run=Array.from({length:links},(_,i)=>{
    const bone=m.joints['link'+i],id=bones.indexOf(bone),corners=[];
    assert(bone&&bone.parent===m.joints.root);
    table.set(id,corners);
    return {bone,corners};
  });
  for(let i=0;i<position.count;i++){
    const id=skinIndex.getX(i),points=table.get(id);
    if(points)points.push(new Vector3().fromBufferAttribute(position,i).applyMatrix4(boneInverses[id]));
  }
  const pitch=(4*span+2*Math.PI*radius)/links;
  const sample=run.find(({bone})=>bone.rest.z>span-.45&&bone.rest.y<=base+.0001).bone;
  for(const {corners} of run)assert(corners.length>0,m.name+' empty track link');
  return (u,at)=>{
    let floor=Infinity;
    for(let i=0;i<links;i++){
      const {bone,corners}=run[i],a=bone.position,b=run[(i+1)%links].bone.position;
      const over=Math.max(0,Math.abs(a.z)-span);
      measure('path',Math.abs(Math.hypot(over,a.y-base-radius)-radius),at);
      measure('spacing',Math.abs(a.distanceTo(b)-pitch),at);
      const q=bone.matrixWorld.elements;
      for(const v of corners)floor=Math.min(floor,q[1]*v.x+q[5]*v.y+q[9]*v.z+q[13]);
    }
    // A moving pad travels backwards along the bottom while the hull moves
    // forwards. The bottom contact must not dip on entry to either bend.
    if(u<1&&sample.rest.z-u*travel*pitch>=-span)
      measure('travel',Math.abs(sample.position.z-sample.rest.z+u*travel*pitch),at);
    measure('pad',Math.abs(floor-.004),at);
  };
}

function checkCrew(m,at){
  if(m.joints.scope_C){
    const j=m.joints;
    // Compare in the rolling frame of the launch, including the toe and heel.
    const inverse=j.root.matrixWorld.clone().invert();
    for(const [side,y,z,span] of [['L',2.955,2.284,.9465],['R',1.961,-.844,1.012]]){
      const boot=j['foot'+side+'_C'];
      for(const d of [-.348,.921]){
        const sole=point(boot,0,-.423,d).applyMatrix4(inverse);
        measure('step',Math.abs(sole.y-y),at+side);
        assert(Math.abs(sole.z-z)<span,at+side+' off step');
      }
    }
    const glass=point(j.scope_C,0,.881*.983,0);
    measure('eyeCup',glass.distanceTo(point(j.head_C,.227,.64,.606)),at);
    measure('spyglass',point(j.scope_C).distanceTo(point(j.handR_C,0,-.16,.25)),at);
  }
  if(m.joints.head_cab){
    const j=m.joints;
    for(const [side,f] of [['L',-1],['R',1]]){
      const wrist=point(j['hand'+side+'_cab'],-.001*f*.248,-.155*.248,.246*.248);
      const handle=point(j.root_cab,.312*f,1.575,.429);
      measure('cab',wrist.distanceTo(handle)/.248,at+side);
      const shoulder=point(j['arm'+side+'_cab']).applyMatrix4(j.root_cab.matrixWorld.clone().invert());
      measure('shoulder',1.43-shoulder.y,at+side);
    }
  }
  const tower=m.name==='siegetower',ram=m.name==='batteringram';
  for(const [slot,a] of Object.entries(m.operators||{})){
    const deck=tower&&slot!=='C'?6.924:m.name==='trebuchet'&&slot==='D'?1.742:.016;
    const size=-a.shinL.rest.y/1.959;
    let min=Infinity;
    const label=at+'/'+slot;
    for(const [side,f] of [['L',-1],['R',1]]){
      const palm=point(a['hand'+side],-.001*f*size,-.143*size,.137*size);
      const head=point(a.head,0,.49*size,.164*size);
      measure('crewHead',.792-palm.distanceTo(head)/size,label+side);
      // Grips are measured through the centre of a closed fist. The last
      // coordinate in each row is the direction of the rail in its own frame.
      const handle=(bone,x,y,z,axis,metric='handle')=>{
        const hand=a['hand'+side];
        const center=point(hand,-.001*f*size,-.155*size,.246*size);
        const direction=point(hand,-.001*f*size,.845*size,.246*size).sub(center).normalize();
        const target=point(bone,x,y,z);
        const rail=point(bone,x+(axis==='x'),y+(axis==='y'),z+(axis==='z')).sub(target).normalize();
        measure(metric,center.distanceTo(target)/size,label+side);
        measure('inclination',1-Math.abs(direction.dot(rail)),label+side);
      };
      const root=m.joints.root;
      if(ram||tower&&slot==='C'){
        handle(root,a.root.rest.x+f*size*1.18,tower?2.807:3.04,tower?-3.062:-4.459,'x');
      }else if(tower){
        if(slot==='E')handle(root,-1.561,8.978,.449+f*.389,'z','rail');
        else handle(root,.279-f*.389,8.978,-1.517,'x','rail');
      }else if(m.name==='trebuchet'){
        if(slot==='C')handle(root,-.834+.524*f,2.594,-4.316,'x','timber');
        else handle(root,-2.538+.473*f,4.11,1.541,'x','timber');
      }else if(m.name==='hwacha'&&slot==='C'){
        handle(root,-1.189,3.665,-5.268+.824*f,'z','tiller');
      }else if(a.fieldglass){
        handle(a.fieldglass,.583*f*size,-.071*size,.107*size,'y','observe');
        if(at.endsWith('/work/20')){
          const cup=point(a.fieldglass,.259*f*size,0,-.583*size);
          measure('eyepiece',cup.distanceTo(point(a.head,.259*f*size,.641*size,.699*size))/size,label+side);
        }
      }else if(m.name==='balloon'){
        handle(root,3.809,2.506,.61+.589*f,'z','trolley');
      }else if(a.case&&side==='R'){
        handle(a.case,0,0,0,'x','case');
      }
      for(const z of [-.32,.78]){
        const foot=point(a['foot'+side],0,-.432*size,z*size);
        min=Math.min(min,foot.y);
      }
    }
    measure('deck',Math.abs(min-deck),label);
  }
}
for(const key of keys){
  const saved=new Map();
  for(const field of [false,true]){
    const raw=await readFile(join(files,field?'field':'',key+'.glb'));
    const {scene}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
    const m=castCompany(key,scene.children[0]),j=m.joints;
    m.field=field;
    const profile=scene.children[0].userData.water;
    const wash=m.getObjectByName('Bow wash'),smoke=m.getObjectByName('Funnel smoke');
    let disposed=0;
    if(m.company.family==='fleet'){
      assert(wash&&profile,key+' missing waterline');
      assert(profile.length>0&&profile.breadths.length===25&&
        profile.breadths.every(w=>Number.isFinite(w)&&w>=0),key+' invalid waterline');
      if(!field)saved.set('water',profile);
      else assert.deepEqual(profile,saved.get('water'),key+' different field waterline');
      assert.equal(!!smoke,!!profile.funnels?.length,key+' missing plume');
      if(smoke)assert.equal(smoke.parent,j.root);
      for(const part of [wash.geometry,wash.material,smoke,smoke?.material]){
        part?.addEventListener('dispose',()=>disposed++);
      }
    }else assert(!wash&&!smoke,key+' stray water');
    const bones=m.skeleton.bones.filter(b=>!/^(?:(?:lid|brow|pupil|digit(?:Tip)?[0-3])[LR]|jaw)(?:_\w+)?$/.test(b.name));
    const rests=bones.map(b=>[b.name,b.parent.name,...b.rest]);
    if(!field)saved.set('bind',rests);
    else assert.deepEqual(rests,saved.get('bind'),key+' different field rig');
    const route=scene.children[0].userData.tracks;
    const tracked=['tank','modernarmor','rocketartillery','antiair','sam'].includes(key);
    assert.equal(!!route,tracked,key+' incorrect tread rig');
    if(route){
      if(!field)saved.set('route',route);
      else assert.deepEqual(route,saved.get('route'),key+' different field tread path');
    }
    const checkRoll=route?rolling(m,route):null;
    const discs=m.getObjectByName('Rotor sweep');
    const hubs=bones.filter(b=>m.company.family==='air'&&/^(rotor|fan|prop)\d+$/.test(b.name));
    const checkGap=j.monitor0?clearance(m):null;
    const glow=m.getObjectByName('Flight glow');
    if(key==='jetfighter')assert(glow&&glow.parent===j.trail);
    let released=0,quenched=false;
    if(glow)glow.material.addEventListener('dispose',()=>{quenched=true;});
    if(j.station0)assert.equal(hubs.length,key==='swarmdrone'?8:2,key+' rotor count');
    if(hubs.length){
      assert.equal(discs?.count,hubs.length,key+' missing rotor');
      for(const x of [discs,discs.material])x.addEventListener('dispose',()=>released++);
    }
    const pose=(action,u,still=false)=>{
      poseCompany(m,action,u,1,still);
      m.updateMatrixWorld(true);
      if(glow){
        if(still)assert.equal(glow.material.uniforms.time.value,0);
        if(action==='death'&&u===1&&!still)assert(!glow.visible);
        if(glow.visible){
          const base=new Vector3(0,0,0).applyMatrix4(glow.matrixWorld);
          measure('jet',base.distanceTo(point(j.trail)),key+'/'+action+'/'+u);
          assert(glow.scale.z>0&&Number.isFinite(glow.scale.z));
        }
      }
      if(wash){
        const w=wash.material.uniforms;
        assert.equal(wash.visible,w.visiblePart.value>.014,key+' wake visibility');
        if(action==='death'&&u===1)assert(!wash.visible,key+' wake after sinking');
        if(action!=='death')assert(wash.visible,key+' no wake');
        assert.equal(w.running.value,!still&&action==='move'?1:0,key+' idle trail');
        assert.equal(w.elapsed.value,still?0:u*Math.PI*2,key+' water clock');
        if(profile.oars&&wash.visible){
          const [count,x,z]=profile.oars;
          const tips=w.tips.value;
          assert.equal(tips.length,2*count);
          for(let i=0;i<count;i++)for(const f of [-1,1]){
            const bone=j['sweep'+(f===1?'R':'L')+i];
            const tip=point(bone,f*x-bone.rest.x,.085-bone.rest.y,z);
            const ring=tips[i+(f>0?count:0)].clone().applyMatrix4(wash.matrixWorld);
            measure('blade',ring.distanceTo(tip),key+'/'+action+'/'+u);
            if(profile.rowHandles){
              const id=bone.name.slice(5),[grip,spacing]=profile.rowHandles;
              for(const sign of [-1,1]){
                const hand=id+(sign<0?'A':'B'),fore=j['draw'+hand];
                const handle=new Vector3(f*x-bone.rest.x,.085-bone.rest.y,z).multiplyScalar(-grip+sign*f*spacing);
                const target=point(bone,...handle);
                const offset=handle.add(bone.rest).sub(j['row'+id].rest).sub(j['pull'+hand].rest).sub(fore.rest);
                measure('rowing',point(fore,...offset).distanceTo(target),key+'/'+action+'/'+u+'/'+hand);
              }
            }
          }
        }
        if(smoke){
          assert.equal(smoke.visible,!field&&!still&&w.visiblePart.value>.01,key+' smoke visibility');
          assert.equal(smoke.count,profile.funnels.length*8);
          if(smoke.visible){
            assert(smoke.instanceMatrix.array.every(Number.isFinite));
            const [x,y,z]=profile.funnels[0],stem=new Matrix4();
            smoke.getMatrixAt(0,stem);
            const age=u%1;
            const expected=point(j.root,x+.27*age*Math.sin(11*age),y+.028+3.593*age,
              z-(2.04+2.369*w.running.value)*age*age+.15*age*Math.sin(11*age));
            const puff=new Vector3().setFromMatrixPosition(stem).applyMatrix4(smoke.matrixWorld);
            measure('funnel',puff.distanceTo(expected),key+'/'+action+'/'+u);
          }
        }
      }
      if(discs){
        assert.equal(discs.visible,!still,key+' reduced motion rotor');
        assert.equal(m.shutter.value,still?0:1,key+' rotor exposure');
        const envelopes=[];
        if(!still)for(const [i,bone] of hubs.entries()){
          const matrix=new Matrix4();
          discs.getMatrixAt(i,matrix);
          assert(matrix.elements.every(Number.isFinite)&&Math.abs(matrix.determinant())>1e-8);
          const c=new Vector3().setFromMatrixPosition(matrix).applyMatrix4(discs.matrixWorld);
          const sample=key+'/'+action+'/'+u+'/'+bone.name;
          measure('hub',c.distanceTo(point(bone)),sample);
          const axis=bone.name.startsWith('rotor')?[0,1,0]:bone.name.startsWith('fan')?[1,0,0]:[0,0,1];
          const normal=new Vector3(0,0,1).transformDirection(matrix).transformDirection(discs.matrixWorld);
          measure('sweep',1-Math.abs(normal.dot(new Vector3(...axis).transformDirection(bone.matrixWorld))),sample);
          if(j.station0){
            // Compare the full blade sweep, including the space traversed
            // between sampled angles and between adjacent members of a swarm.
            const radius=matrix.getMaxScaleOnAxis();
            for(const [p,r] of envelopes)measure('overlap',radius+r-p.distanceTo(c),sample);
            envelopes.push([c,radius]);
          }
        }
      }
      return bones.map(b=>b.matrixWorld.clone());
    };
    assert.deepEqual(pose('move',.241,true),pose('attack',.897,true),key+' reduced motion');
    for(const action of ['idle','move','work','attack','hurt','death']){
      let first;
      for(let i=0;i<=40;i++){
        const state=pose(action,i/40),at=key+'/'+action+'/'+i;
        if(!i)first=state;
        if(i===40&&['move','idle','work'].includes(action)){
          for(const [k,w] of state.entries()){
            for(let q=0;q<16;q++)measure('loop',Math.abs(w.elements[q]-first[k].elements[q]),at+'/'+bones[k].name);
          }
        }
        if(i===7||i===19||i===29){
          if(!field)saved.set(at,state);
          else assert.deepEqual(state,saved.get(at),at+' different field pose');
        }
        assert(state.every(mat=>mat.elements.every(Number.isFinite)),at+' invalid joint');
        if(action!=='death'){
          checkCrew(m,at);
          checkGap?.(at);
          if(action==='move')checkRoll?.(i/40,at);
          if(j.station0)measure('station',Math.abs(point(j.station0).y-j.station0.rest.y),at);
          if(j.envelope)measure('winch',Math.abs(point(j.wheelReel).y-1.481),at);
          if(j.pivot&&key!=='artillery'&&j.wheel0L)measure('axle',Math.abs(point(j.wheel0L).y-j.wheel0L.rest.y),at);
        }
        counts.frames++;
      }
    }
    counts.models++;
    m.skeleton.dispose();m.geometry.dispose();m.material.dispose();
    if(discs){
      const tags=m.geometry.attributes._alloy;
      let painted=0;
      for(let i=0;i<tags.count;i++)if(Math.abs(tags.getY(i)-183/255)<.001)painted++;
      assert(painted>hubs.length*10,key+' missing blade surfaces');
      assert.equal(released,2,key+' rotor disposal');
    }
    if(glow)assert(quenched,key+' plume disposal');
    if(wash)assert.equal(disposed,smoke?4:2,key+' water and smoke disposal');
  }
}
const limits={jet:1e-5,fold:0,strutClearance:-.015,lidClearance:-.003,sweep:1e-6,step:.004,eyeCup:.002,spyglass:.002,blade:1e-5,rowing:1e-5,funnel:1e-5,overlap:0,hub:1e-5,deck:1e-5,handle:.001,crewHead:0,
  path:1e-5,spacing:.003,travel:1e-5,pad:.004,
  case:.001,cab:.001,shoulder:0,inclination:.001,observe:.001,eyepiece:.001,trolley:.001,timber:.001,tiller:.001,rail:.001,loop:1e-5,station:1e-5,winch:1e-5,axle:1e-5};
for(const [key,limit] of Object.entries(limits)){
  if(!peaks[key]&&selected.length)continue;
  const {value,at}=peaks[key];
  assert(value<=limit,key+' at '+at+' reached '+value);
}
console.log('PASS',counts,peaks);
