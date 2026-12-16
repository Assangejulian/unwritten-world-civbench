// Offline skin and contact regression. Sample transitions between extremes too.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {Box3,Group,Matrix4,Ray,Vector3,Quaternion,Triangle} from '../web/vendor/three/three.module.js';
import {GLTFLoader} from '../web/vendor/three/addons/loaders/GLTFLoader.js';
import {companies as roster,visitors} from '../web/company-catalog.js';
const companies={...roster,...visitors};
import {castCompany,poseCompany} from '../web/company-models.js';
import {soles} from '../web/company-soles.js';
import {titanStride} from '../web/company-titan.js';

const dir=process.env.COMPANY_OUTPUT||'web/assets/companies';
const loader=new GLTFLoader(),requested=process.argv.slice(2);
const actors=requested.length?requested:Object.keys(companies).filter(k=>
  ['foot','ride','elephant','chariot'].includes(companies[k].family)||k==='giantdeathrobot');
const pos=(bone,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(bone.matrixWorld);
const peaks={},counts={rigs:0,poses:0,rises:0};
const coreSkeletons=new Map();
const reference=new Map();
// Surface distances avoid false gaps at the middle of a long, flat prop.
// The study joint carries an object in the chest frame on seven portraits.
function studyProbe(m,key){
  const support=m.joints.support;
  const grip=support?'LR':{
    visitor_writer:'R',visitor_artist:'R',visitor_musician:'LR',
    visitor_engineer:'L',visitor_merchant:'L',visitor_scientist:'L',visitor_scientist_modern:'L',
  }[key];
  if(!grip)return null;
  const joints=m.joints,item=support?joints.held:joints.study;
  const slot=m.skeleton.bones.indexOf(item);
  assert(slot!==-1,key);
  const {position,skinIndex}=m.geometry.attributes,vertices=[],triangles=[];
  const index=m.geometry.index,scratch=new Vector3(),first={};
  for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===slot){
    vertices[i]=new Vector3().fromBufferAttribute(position,i).applyMatrix4(m.skeleton.boneInverses[slot]);
  }
  for(let i=0;i<index.count;i+=3){
    const a=vertices[index.getX(i)],b=vertices[index.getX(i+1)],c=vertices[index.getX(i+2)];
    if(a&&b&&c)triangles.push(new Triangle(a,b,c));
  }
  assert(triangles.length>0,key);
  return at=>{
    for(const side of grip){
      const hand=pos(joints['hand'+side],side==='L'?.001:-.001,-.143,.137);
      const palm=item.worldToLocal(hand);
      first[side]??=palm.clone();
      const travel=support?'supportTravel':key==='visitor_musician'?'luteTravel':'studySlip';
      record(travel,palm.distanceTo(first[side]),at+side);
      let near=Infinity;
      for(const tri of triangles)near=Math.min(near,tri.closestPointToPoint(palm,scratch).distanceToSquared(palm));
      record(support?'supportSurface':'studyGap',Math.sqrt(near),at+side);
    }
  };
}

// Work in the lute's own frame. The strings rise from the soundboard
// towards the bridge, so a wrist-to-prop distance misses buried fingers.
function pluckingHand(m){
  if(m.name!=='visitor_musician')return null;
  const {position,skinIndex}=m.geometry.attributes;
  const hand=[];
  for(let i=0;i<position.count;i++){
    const name=m.skeleton.bones[skinIndex.getX(i)].name;
    if(name==='handL'||/^digit.*L$/.test(name))hand.push(i);
  }
  const along=new Vector3(.855,.519,.028).normalize();
  const up=new Vector3(-.519,.855,0).normalize();
  const normal=along.clone().cross(up);
  const origin=new Vector3(-.422,5.972-6.187,1.257-1.423);
  const point=new Vector3(),toLute=new Matrix4();
  return at=>{
    let depth=Infinity;
    toLute.copy(m.joints.study.matrixWorld).invert().multiply(m.matrixWorld);
    for(const i of hand){
      point.fromBufferAttribute(position,i);
      m.applyBoneTransform(i,point).applyMatrix4(toLute).sub(origin);
      const x=point.dot(along),h=Math.abs(point.dot(up)),z=point.dot(normal);
      if(x<-.96||x>.99||h>.71)continue;
      assert.ok(z>.463,at+' finger through soundboard');
      if(x>=-.621&&h<.179)depth=Math.min(depth,z-(.536-.02*x));
    }
    record('stringGap',Math.abs(depth),at);
  };
}

// Use the actual exported skin to catch low cuffs, toes and sweeping hems.
// A pin at the ankle cannot detect a tilted toe passing through the floor.
function floorProbe(m){
  const {position:p,skinWeight:w,skinIndex:i}=m.geometry.attributes;
  const standing=soles[m.name];
  const footOwner=(standing||m.joints.press||m.joints.dais)&&m.skeleton.bones.map(b=>
    /^foot[LR]$/.test(b.name)?1:/^foot[LR]_B$/.test(b.name)?2:0);
  const rows=[];
  for(let k=0;k<p.count;k++){
    if(!m.joints.body&&p.getY(k)>3.3)continue;
    const a=i.getX(k),b=i.getY(k);
    rows.push(p.getX(k),p.getY(k),p.getZ(k),a*16,b*16,w.getX(k));
  }
  const v=new Float32Array(rows);
  return at=>{
    m.skeleton.update();
    const t=m.skeleton.boneMatrices;
    let lowest=Infinity,owner=0,lead=Infinity,partner=Infinity;
    for(let k=0;k<v.length;k+=6){
      const x=v[k],y=v[k+1],z=v[k+2],a=v[k+3],b=v[k+4],weight=v[k+5];
      const h=t[a+1]*x+t[a+5]*y+t[a+9]*z+t[a+13];
      const py=weight===1?h:h*weight+(1-weight)*(t[b+1]*x+t[b+5]*y+t[b+9]*z+t[b+13]);
      if(py<lowest){lowest=py;owner=a/16;}
      if(footOwner){
        if(standing&&m.skeleton.bones[a/16].name==='footR')partner=Math.min(partner,py);
        else if(footOwner[a/16]===1)lead=Math.min(lead,py);
        if(footOwner[a/16]===2)partner=Math.min(partner,py);
      }
    }
    // A correct operator contact must not mask a floating second actor.
    if(m.joints.press){
      record('pressSink',Math.max(0,-lead,-partner),at);
      record('pressLift',Math.max(lead,partner),at);
    }else if(m.joints.dais){
      // The front actor can rest on a knee. The helper remains standing.
      record('bootSink',Math.max(0,-lead,-partner),at);
      record('helperLift',partner,at);
      record('crewSink',Math.max(0,-lowest),at);
    }
    // Test both actual soles at rest and the lowest supporting foot in motion.
    if(standing){
      const bottom=Math.min(lead,partner);
      record('strideSink',Math.max(0,-bottom),at);
      record('strideLift',bottom,at);
      if(at.includes('/idle/')&&!['visitor_scientist_renaissance','visitor_scientist_modern'].includes(m.name)){
        // Compare against the neutral plane of this shoe, not a universal ankle height.
        record('idleLift',Math.max(lead,partner),at);
        const y=Math.min(...standing.toe.map(point=>point[1]));
        for(const side of ['L','R'])for(const z of [-.32,.78])for(const x of [-.17,.17]){
          const corner=pos(m.joints['foot'+side],x,y,z);
          record('idleSole',Math.abs(corner.y),at+side);
        }
      }
    }
    record('belowGround',-lowest,at+'#'+m.skeleton.bones[owner].name);
  };
}
// Check the helper's articulated fingers against the canvas and side pockets.
// The raised leather loops sit outside these volumes and allow a normal grip.
function packProbe(m){
  const {skinIndex}=m.geometry.attributes;
  const hands=m.skeleton.bones.map(b=>/^(?:hand|digit(?:Tip)?[0-3])[LR]_B$/.test(b.name));
  const vertices=[];
  for(let i=0;i<skinIndex.count;i++)if(hands[skinIndex.getX(i)])vertices.push(i);
  assert(vertices.length,'missing helper hands');
  const chest=new Matrix4(),point=new Vector3();
  return at=>{
    chest.copy(m.joints.chest.matrixWorld).invert().multiply(m.matrixWorld);
    let depth=0;
    for(const i of vertices){
      const {x,y,z}=m.getVertexPosition(i,point).applyMatrix4(chest);
      const back=Math.max(Math.min(.743-Math.abs(x),z+1.784),Math.min(1.091-Math.abs(x),z+1.597));
      depth=Math.max(depth,Math.min(back,y-.414,1.887-y,-.827-z));
    }
    record('handInPack',depth,at);
  };
}
// A trace can have perfectly attached ends and still cross the horse.
// Test its middle segments against the rigid triangles of the posed trunk,
// neck and chest. The attachment rings themselves sit inside the fittings.
function traceProbe(m){
  const j=m.joints;
  if(!j.bitL&&!j.leadL)return;
  const {position,skinIndex,skinWeight}=m.geometry.attributes,index=m.geometry.index;
  const paths=[];
  for(const suffix of ['','_T'])for(const side of ['L','R']){
    const base=j.leadL?'cord':'rein',last=j.leadL?7:8;
    if(!j[base+side+'0'+suffix])continue;
    paths.push(Array.from({length:last-1},(_,i)=>j[base+side+(i+1)+suffix]));
  }
  const solids=[];
  for(const name of ['bridle','mount','chest','bridle_T','mount_T']){
    const bone=j[name];
    if(!bone)continue;
    const id=m.skeleton.bones.indexOf(bone),inverse=m.skeleton.boneInverses[id];
    const vertices=[],batches=[];
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)===id&&skinWeight.getX(i)===1)
        vertices[i]=new Vector3().fromBufferAttribute(position,i).applyMatrix4(inverse);
    }
    let batch;
    for(let i=0;i<index.count;i+=3){
      const a=vertices[index.getX(i)],b=vertices[index.getX(i+1)],c=vertices[index.getX(i+2)];
      if(!a||!b||!c)continue;
      if(!batch||batch.faces.length>=96){
        batch={box:new Box3(),faces:[]};
        batches.push(batch);
      }
      batch.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      batch.faces.push(a,b,c);
    }
    solids.push({bone,batches});
  }
  const ray=new Ray(),frame=new Matrix4(),hit=new Vector3(),limit=new Box3();
  const points=Array.from({length:7},()=>new Vector3());
  return at=>{
    for(const {bone,batches} of solids){
      frame.copy(bone.matrixWorld).invert();
      for(const path of paths){
        path.forEach((b,i)=>points[i].setFromMatrixPosition(b.matrixWorld).applyMatrix4(frame));
        for(let i=1;i<path.length;i++){
          const a=points[i-1],b=points[i];
          limit.makeEmpty().expandByPoint(a).expandByPoint(b);
          ray.origin.copy(a);
          ray.direction.subVectors(b,a).normalize();
          const d=a.distanceToSquared(b);
          for(const {box,faces} of batches){
            if(!box.intersectsBox(limit))continue;
            for(let k=0;k<faces.length;k+=3){
              if(!ray.intersectTriangle(faces[k],faces[k+1],faces[k+2],false,hit))continue;
              if(hit.distanceToSquared(a)<d){
                record('traceCrossing',1,at+'#'+path[i].name+'/'+bone.name);
                return;
              }
            }
          }
        }
      }
    }
    record('traceCrossing',0,at);
  };
}

function record(test,v,at){
  assert(Number.isFinite(v),test+' at '+at+' is not finite');
  if(!peaks[test]||peaks[test].value<v)peaks[test]={value:v,at};
}
for(const key of actors)for(const field of [false,true]){
  const raw=await readFile(path.join(dir,field?'field':'',key+'.glb'));
  const {scene}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  const m=castCompany(key,scene.children[0]),j=m.joints;
  const {family,prop}=companies[key];
  const {skinIndex:index,skinWeight:weight}=m.geometry.attributes;
  for(let i=0;i<weight.count;i++){
    assert.ok(Math.abs(weight.getX(i)+weight.getY(i)-1)<.0001);
    assert.ok(index.getX(i)<m.skeleton.bones.length&&index.getY(i)<m.skeleton.bones.length);
  }
  // A rigid grip's prop has its own joint. A loose part bound to the
  // hand can look correct at rest and then swing away during an action.
  let initialBase;
  if(j.support){
    const p=new Vector3(),bones=m.skeleton.bones;
    for(let i=0;i<index.count;i++){
      const id=index.getX(i),bone=bones[id];
      if(bone!==j.handL&&bone!==j.handR)continue;
      p.fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.skeleton.boneInverses[id]);
      record('handRadius',p.length(),key+' '+bone.name);
    }
  }
  const core=m.skeleton.bones.filter(b=>!/^(?:(?:lid|brow|pupil|digit(?:Tip)?[0-3])[LR]|jaw)(?:_\w+)?$/.test(b.name));
  if(j.pupilL){
    assert(!field,key+' detail bones in field rig');
    assert.equal(j.jaw.parent,j.head);
    for(const side of ['L','R']){
      assert.equal(j['pupil'+side].parent,j['lid'+side]);
      assert.equal(j['brow'+side].parent,j.head);
    }
    const eyeRange=[],jawRange=[],secondEye=[],speaking=[];
    if(j.dais||j.press)assert(m.partner?.pupilL,key+' missing second actor');
    for(let n=0;n<=32;n++){
      poseCompany(m,'idle',n/32);
      eyeRange.push(j.pupilL.position.x-j.pupilL.rest.x);
      if(m.partner?.pupilL)secondEye.push(m.partner.pupilL.position.x-m.partner.pupilL.rest.x);
      assert(Math.abs(j.pupilR.position.x-j.pupilR.rest.x-eyeRange.at(-1))<1e-6,key+' gaze');
      poseCompany(m,'work',n/32);
      jawRange.push(j.jaw.rotation.x);
      if(j.press)speaking.push(m.partner.jaw.rotation.x);
    }
    assert(Math.max(...eyeRange)-Math.min(...eyeRange)>.019,key+' gaze range');
    if(secondEye.length){
      assert(Math.max(...secondEye)-Math.min(...secondEye)>.019,key+' second actor gaze range');
      assert(secondEye.some((p,i)=>Math.abs(p-eyeRange[i])>.012),key+' synchronized gaze');
    }
    if(j.press)assert(Math.max(...speaking)-Math.min(...speaking)>.095,key+' voice');
    if(key==='rockband')assert(Math.max(...jawRange)-Math.min(...jawRange)>.095,key+' vocal motion');
  }
  const binding=core.map(b=>[b.name,b.parent.name,...b.rest]);
  if(!field)coreSkeletons.set(key,binding);
  else assert.deepEqual(binding,coreSkeletons.get(key),key+' field binding');
  const fixed=new Quaternion(),sample=[];
  const surface=floorProbe(m),study=studyProbe(m,key),pickStrings=pluckingHand(m);
  const pack=key==='modernat'?packProbe(m):null;
  if(family==='foot'&&j.held&&!field){
    const points=m.geometry.attributes.position,held=m.skeleton.bones.indexOf(j.held);
    for(let i=0;i<index.count;i++)if(index.getX(i)===held){
      sample.push(new Vector3().fromBufferAttribute(points,i).applyMatrix4(m.skeleton.boneInverses[held]));
    }
  }
  poseCompany(m,'idle',.1,1,true);fixed.copy(j.head.quaternion);
  poseCompany(m,'move',.9,1,true);assert(fixed.equals(j.head.quaternion),key+' reduced motion');
  const trace=traceProbe(m);
  counts.rigs++;
  for(const action of ['idle','move','work','attack','hurt','death',...(j.body?['strike']:[])]){
    let prior,first,rotations,priorFeet;
    for(let n=0;n<=40;n++){
      const phase=n/40,at=key+'/'+action+'/'+n;
      poseCompany(m,action,phase);m.updateMatrixWorld(true);
      if(action!=='death'||j.body)surface(at);
      if(pack&&action!=='death')pack(at);
      if(study)study(at);
      if(pickStrings&&action==='work')pickStrings(at);
      if(trace&&action!=='death')trace(at);
      const head=pos(j.head,0,.5,.18),chest=j.chest?pos(j.chest,0,1.68,0):null;
      const hands=[];
      if(chest)for(const side of ['L','R']){
        const hand=pos(j['hand'+side],0,-.143,.137);
        hands.push(hand);
        if(family==='foot'){
          record('handInsideChest',1-hand.distanceTo(chest),at+side);
          record('handInsideHead',.68-hand.distanceTo(head),at+side);
        }
      }
      if(j.rosary&&action!=='death'){
        const grip=pos(j.handL,.001,-.143,.137);
        record('beadGap',pos(j.rosary).distanceTo(grip),at);
        record('beadRise',pos(j.rosary,0,-2,0).y-grip.y+1.769,at);
      }
      if(j.plant&&action!=='death'){
        const base=pos(j.plant);
        if(action==='idle'){
          record('staffContact',Math.abs(base.y-.019),at);
          initialBase??=base.clone();
          record('staffDrift',base.distanceTo(initialBase),at);
        }else record('staffSink',-base.y,at);
      }
      if(sample.length&&['idle','move','work','attack'].includes(action)){
        for(const p of sample){
          const pt=p.clone().applyMatrix4(j.held.matrixWorld);
          record('propFloor',-pt.y,at);
          record('propHead',.553-pt.distanceTo(head),at);
          record('propTorso',.741-pt.distanceTo(chest),at);
        }
      }
      if(action!=='death'&&(j.dais||j.press)){
        for(const [side,f] of [['L',-1],['R',1]]){
          const palm=pos(j['hand'+side],-.001*f,-.143,.137);
          if(j.press){
            const point=f<0?pos(j.press,-1.053,-1.362,-.26):pos(j.press,.566,-.985,-.078);
            record('cameraGrip',point.distanceTo(palm),at+side);
            const axis=f<0?new Vector3(-.591,-.012,-.006):new Vector3(.187,.794,-.172);
            axis.transformDirection(j.press.matrixWorld);
            const fingers=new Vector3(0,1,0).transformDirection(j['hand'+side].matrixWorld);
            record('cameraAxis',axis.distanceTo(fingers),at+side);
          }else{
            const work=action==='work'?Math.sin(Math.PI*phase):0;
            const point=pos(j.pivot,.626*f,-.053+.071*f-.058*work,-1.904);
            record('frontGrip',point.distanceTo(palm),at+side);
            if(action!=='move'){
              const rear=pos(m.partner['hand'+side],-.001*f,-.143,.137);
              record('crewGrip',rear.distanceTo(pos(j.chest,.681*f,1.139,key==='modernat'?-2.249:-1.964)),at+side);
            }
          }
        }
        if(j.press){
          const b=m.partner;
          const mic=new Vector3(0,1,0).transformDirection(b.voice.matrixWorld);
          record('micAxis',mic.distanceTo(new Vector3(0,1,0).transformDirection(b.handL.matrixWorld)),at);
          if(action==='idle'||action==='work'){
            const eyecup=j.head.worldToLocal(pos(j.press,.115,.364,-1.197));
            record('eyepiece',eyecup.distanceTo(new Vector3(.222,.63,.92)),at);
          }
          record('sleeveSpace',.806-pos(j.elbowR).distanceTo(pos(b.elbowL)),at);
          record('micGrip',pos(b.voice).distanceTo(pos(b.handL,.001,-.143,.137)),at);
          record('micLevel',Math.abs(pos(b.voice,0,.604,0).distanceTo(pos(b.head,0,.198,.517))-1),at);
        }
      }
      if(family==='foot'&&action==='idle'){
        if(j.dais){
          // The front rank is on one or both knees. Check the bend and
          // contacts against the kneeling artwork instead of a standing hip.
          const b=m.partner;
          const shoulders=pos(j.head).sub(pos(j.chest));
          const angle=Math.atan2(Math.hypot(shoulders.x,shoulders.z),shoulders.y);
          record('crewBend',Math.abs(angle-.471),at);
          record('crewKnee',Math.abs(pos(j.shinL).y-.52),at);
          record('crewSole',Math.abs(pos(b.footL).y-.456),at);
          record('crewClearance',1-pos(b.head).distanceTo(head),at);
        }else{
          record('lean',Math.abs(pos(j.head).z-pos(j.pelvis).z),at);
        }
        record('hipRatio',pos(j.pelvis).y/(head.y+.75),at);
      }
      if(family==='foot'&&(key==='pikeman'||['long','cross','tube','tripod'].includes(prop))&&['idle','work','move','attack'].includes(action)){
        assert.equal(j.support?.parent,j.held,at+' missing support');
        const contact=pos(j.support);
        record('supportGap',hands[0].distanceTo(contact),at);
      }
      if(key==='visitor_scientist'){
        assert.equal(j.dial?.parent,j.handR,at+' astrolabe detached');
        assert.ok(pos(j.dial).distanceTo(pos(j.handR,-.001,-.143,.137))<.001,at+' instrument slipped');
      }
      if(key==='visitor_artist'||key==='visitor_writer'){
        assert.equal(j.reed?.parent,j.handL,at+' brush detached');
        assert.ok(pos(j.reed).distanceTo(pos(j.handL,.001,-.143,.137))<.001,at+' brush slipped');
      }
      if(key==='visitor_general'||key==='visitor_scientist_renaissance'){
        const left=key!=='visitor_general',grip=left?j.handL:j.handR;
        assert.equal(j.charter?.parent,grip,at+' scroll detached');
        assert.ok(pos(j.charter).distanceTo(pos(grip,left?.001:-.001,-.143,.137))<.001,at+' scroll slipped');
      }
      if(key==='naturalist'){
        assert.equal(j.pencil?.parent,j.handR,at+' pencil detached');
        assert.equal(j.pages?.parent,j.chest,at+' notebook detached');
        const nib=j.pages.worldToLocal(pos(j.pencil,0,-.423,.108));
        const palm=j.pages.worldToLocal(pos(j.handL,.001,-.143,.137));
        assert.ok(nib.x>.1&&nib.x<.96&&Math.abs(nib.z)<.68,at+' outside the page');
        assert.ok(Math.abs(nib.y-.255*nib.x-.184)<.001,at+' pencil off paper');
        assert.ok(palm.distanceTo(new Vector3(-1.04,-.07,-.382))<.001,at+' cover slipped');
      }
      if(key==='inquisitor'){
        // The bound volume stays against the chest through recoil and collapse.
        const support=j.chest.worldToLocal(pos(j.handL,.001,-.143,.137));
        assert.ok(support.distanceTo(new Vector3(-.681,1.267,1.581))<.001,at+' prayer book slipped off palm');
      }
      if(key==='great_person'||key==='apostle'||key==='archaeologist'||key==='surgeon'){
        const left=key!=='surgeon',item=left?(j.brush||j.folio):j.held,hand=left?j.handL:j.handR;
        assert.ok(item?.parent===hand,at+' detached item');
        const pad=pos(hand,left?.001:-.001,-.143,left?.137:.243);
        assert.ok(pos(item).distanceTo(pad)<.001,at+' item off palm');
      }
      if(key==='archaeologist'||key==='envoy'||key==='militaryengineer'){
        const grip=j.held;
        const axis=new Vector3(0,1,0).applyQuaternion(grip.quaternion);
        record('gripAxis',Math.hypot(axis.x,axis.z),at);
        record('gripSeat',Math.abs(grip.position.z-.286),at);
      }
      if(key==='rockband'&&action!=='death'){
        assert.ok(j.guitar);
        const local=p=>j.guitar.worldToLocal(p.clone()).applyAxisAngle(new Vector3(0,0,1),-.392);
        const neck=local(pos(j.handR,-.001,-.143,.137)),body=local(pos(j.handL,.001,-.143,.137));
        record('fret',Math.hypot(neck.y-.044,neck.z-.224),at);
        record('pick',Math.hypot(body.x-.087,body.z-.336),at);
        if(!field)assert(j.digitTip0R&&j.digitTip3R);
      }
      if(!field&&family==='foot'&&action==='idle'&&j.lidL)record('blinkClosure',1-j.lidL.scale.y,at);
      if(family==='ride'&&action!=='death'){
        const size=-j.footL.rest.y/1.867;
        for(const side of ['L','R']){
          const right=key==='han_cavalry'||key==='keshig'||side==='R'&&(key==='cuirassier'||key==='courser');
          const palm=pos(right?j.handR:j.handL,(right?-.001:.001)*size,-.143*size,.137*size);
          record('reinHand',palm.distanceTo(pos(j['rein'+side+'8'])),at+side);
          record('reinBit',pos(j['bit'+side]).distanceTo(pos(j['rein'+side+'0'])),at+side);
        }
        const ground=['foreL','foreR','hindR','hindL'].map(k=>pos(j[k+'Hoof'],0,-.436,0).y);
        record('hoofContact',Math.abs(Math.min(...ground)),at);
        record('saddle',Math.abs(pos(j.pelvis).y-pos(j.mount).y-(key==='camelrider'?2.901:2.367)),at);
      }
      if(family==='elephant'&&action!=='death'){
        const ground=['foreL','foreR','hindR','hindL'].map(k=>pos(j[k+'Hoof'],0,-.487,0).y);
        record('paddedFoot',Math.abs(Math.min(...ground)),at);
        const draw=j.head_C?.711:.782;
        for(const side of j.head_C?['L','R']:['L']){
          const palm=pos(j['hand'+side],(side==='R'?-.001:.001)*draw,-.143*draw,.137*draw);
          record('leadHand',palm.distanceTo(pos(j['cord'+side+'7'])),at+side);
          record('leadBand',pos(j['lead'+side]).distanceTo(pos(j['cord'+side+'0'])),at+side);
        }
        record('trunkGround',.253-pos(j.trunk3,0,.571,.39).y,at);
        if(j.head_C){
          record('passenger',1.447-pos(j.head_C).distanceTo(head),at);
          const floor=pos(j.mount,0,4.241,0).y;
          for(const side of ['L','R']){
            const sole=pos(j['foot'+side+'_C'],0,-.255,.327);
            record('seatSole',Math.abs(sole.y-floor),at+side);
            record('seatKnee',.943-(pos(j['thigh'+side+'_C']).x-pos(j['shin'+side+'_C']).x),at+side);
          }
        }
      }
      if(family==='chariot'&&action!=='death'){
        assert(j.mount_T&&j.bridle_T,key+' incomplete chariot team');
        const solo=key==='heavychariot';
        assert.equal(!!j.head_C,!solo,key+' incorrect chariot crew');
        const size=-j.footL.rest.y/2.056;
        for(const [side,f] of [['L',-1],['R',1]]){
          const palm=pos(solo?j.handR:j['hand'+side],(solo?-.001:-.001*f)*size,-.143*size,.137*size);
          const suffix=f>0?'_T':'',strap=side;
          record('driver',pos(j['rein'+strap+'8'+suffix]).distanceTo(palm),at+side);
          record('ring',pos(j['bit'+strap+suffix]).distanceTo(pos(j['rein'+strap+'0'+suffix])),at+side);
          record('footboard',Math.abs(pos(j['foot'+side],0,-.441*size,0).y-1.973),at+side);
        }
        if(!solo){
          record('passenger',1.447-pos(j.head_C).distanceTo(head),at);
          const scale=-j.footL_C.rest.y/2.056;
          for(const side of ['L','R']){
            record('footboard',Math.abs(pos(j['foot'+side+'_C'],0,-.441*scale,0).y-1.973),at+side+'_C');
          }
        }
        for(const tag of ['','_T']){
          const scale=j['mount'+tag].rest.y/5;
          const ground=['foreL','foreR','hindR','hindL'].map(k=>pos(j[k+'Hoof'+tag],0,-.436*scale,0).y);
          record('teamHoof',Math.abs(Math.min(...ground)),at+tag);
        }
      }
      if(j.body&&action==='death'){
        const left=pos(j['knee-1']),right=pos(j.knee1);
        if(n===17)assert(left.y<1.32&&right.y>3.5,at+' expected one planted knee');
        if(n>=18)record('kneeDrift',Math.hypot(left.y-1.283,left.z-1.18),at);
        if(n===40)assert(head.y<2.1&&right.y<1.32&&pos(j['clutch-1']).y<1.5,at+' collapse');
      }
      if(j.body&&action!=='death'){
        const feet=[-1,1].map(s=>pos(j['pad'+s],0,-.792,0));
        record('footContact',Math.abs(Math.min(feet[0].y,feet[1].y)),at);
        if(action==='move'){
          for(const [i,foot] of feet.entries()){
            foot.z+=phase*titanStride;
            if(priorFeet&&Math.max(foot.y,priorFeet[i].y)<1e-5)
              record('stepSlip',foot.distanceTo(priorFeet[i]),at+'#'+i);
          }
          priorFeet=feet;
        }
        assert.equal(j.radiance.parent,j.clutch1);
        const lens=pos(j.radiance);
        const petals=Array.from({length:6},(_,i)=>pos(j['iris'+i]));
        const center=petals.reduce((p,v)=>p.add(v),new Vector3()).multiplyScalar(1/6);
        record('irisCenter',center.distanceTo(lens),at);
        if(action==='attack'&&n===15){
          assert(petals.every(p=>p.distanceTo(lens)>.577),at+' emitter remains closed');
          const fist=pos(j['clutch-1']);
          assert(fist.y>8.6&&fist.z>5&&fist.x>0&&lens.y>9,at+' arms do not brace together');
        }
        if(action==='strike'&&n===17){
          assert(j['knuckle2'].rotation.z>.4,at+' fist');
          assert(petals.every(p=>p.distanceTo(lens)<.49),at+' emitter open on contact');
        }
      }
      if(n===10||n===29){
        for(const bone of core){
          const slot=at+'/'+bone.name;
          if(!field)reference.set(slot,bone.matrixWorld.clone());
          else assert(bone.matrixWorld.equals(reference.get(slot)),slot+' pose changed on zoom');
        }
      }
      const angles=m.skeleton.bones.map(b=>b.quaternion.clone());
      if(rotations)for(const [i,q] of angles.entries())
        record('boneStep',q.angleTo(rotations[i]),at+'#'+m.skeleton.bones[i].name);
      rotations=angles;
      const points=[head,...hands];
      for(const [i,p] of points.entries()){
        assert(Number.isFinite(p.length()),at);
        if(prior)record('frameDelta',p.distanceTo(prior[i]),at+'#'+i);
        if(n===40&&['idle','move','work'].includes(action))record('loopGap',p.distanceTo(first[i]),at+'#'+i);
      }
      if(n===0)first=points;
      prior=points;counts.poses++;
    }
  }
  if(j.press){
    // Check unaligned action and stride clocks as well as the steady gait.
    poseCompany(m,'move',.91,1,true);
    m.updateMatrixWorld(true);
    surface(key+'/still');
    counts.poses++;
    for(let n=0;n<128;n++)for(const blend of [.125,.25,.5,.75,1]){
      const phase=n/128;
      poseCompany(m,blend===1?'move':'work',phase,blend,false,blend===1?null:(phase+.317)%1);
      m.updateMatrixWorld(true);
      surface(key+'/'+(field?'field':'near')+'/stride/'+n+'/'+blend);
      counts.poses++;
    }
  }
  if(j.dais){
    // A complete gait and a settled kneel can both pass while the toe box
    // sinks halfway through the transition. Sample the actual shoe surfaces.
    for(let step=1;step<32;step++)for(let n=0;n<20;n++){
      poseCompany(m,'move',n/20,step/32);
      m.updateMatrixWorld(true);
      surface(key+'/rise/'+step+'/'+n);
      if(pack)pack(key+'/rise/'+step+'/'+n);
      counts.rises++;
    }
  }
  if(j.body){
    // Scrubbing the collapse must neither restart the plume on idle nor
    // replace the optional callback that belongs to an aircraft's trail.
    const vapour=m.vapour;
    assert.equal(vapour?.parent,m);
    assert.equal(vapour.visible,false);
    poseCompany(m,'death',.532);
    assert.equal(m.vapour,vapour);
    assert.equal(vapour.visible,true);
    assert.equal(vapour.material.uniforms.phase.value,.532);
    poseCompany(m,'idle',.223);
    assert.equal(vapour.visible,false);
    assert(m.power.value.x>.9&&m.power.value.z===0);
    poseCompany(m,'work',.47);
    assert(m.power.value.y>0&&m.power.value.x>.9);
    assert.equal(vapour.visible,false);
    const stage=new Group();
    let released=0;
    for(const resource of [vapour.geometry,vapour.material])
      resource.addEventListener('dispose',()=>released++);
    stage.add(m);
    stage.remove(m);
    assert.equal(vapour.parent,null);
    assert.equal(m.vapour,null);
    assert.equal(released,2);
  }
  m.skeleton.dispose();m.geometry.dispose();m.material.dispose();
}
// Distances use model space. The head and chest values are clearance
// probes at the central volumes, not full triangle collision tests.
const limits={beadGap:.009,beadRise:0,staffContact:.003,staffDrift:.003,staffSink:.02,pick:.036,fret:.036,belowGround:.056,irisCenter:.024,lean:.24,hipRatio:.49,handInsideChest:0,handInsideHead:0,propFloor:.02,propHead:0,propTorso:0,
  studySlip:.001,studyGap:.195,luteTravel:.345,stringGap:.039,
  handRadius:.85,supportSurface:.164,supportTravel:.025,supportGap:.025,frameDelta:.8,boneStep:.45,loopGap:1e-5,footContact:1e-4,
  kneeDrift:.012,stepSlip:1e-4,idleSole:1e-4,strideSink:1e-5,strideLift:.01,idleLift:.005,pressSink:1e-5,pressLift:.005,bootSink:1e-5,crewSink:1e-5,helperLift:.01,handInPack:0,gripAxis:1e-5,gripSeat:.027,
  traceCrossing:0,reinHand:.001,reinBit:.001,leadHand:.001,leadBand:.001,hoofContact:.004,saddle:.26,
  driver:.001,ring:.001,footboard:.075,paddedFoot:.005,trunkGround:0,passenger:0,seatSole:.021,seatKnee:0,teamHoof:.005,
  micAxis:.001,eyepiece:.164,sleeveSpace:0,
  crewBend:.114,crewKnee:.085,crewSole:.079,crewGrip:.001,frontGrip:.001,cameraGrip:.001,cameraAxis:.004,micGrip:.001,micLevel:.43,crewClearance:0};
for(const [metric,tolerance] of Object.entries(limits)){
  if(!peaks[metric]&&requested.length)continue;
  const {value,at}=peaks[metric];
  assert(value<=tolerance,metric+' at '+at+' reached '+value);
}
if(!requested.length)assert(peaks.blinkClosure.value>.9);
console.log('PASS',counts,peaks);
