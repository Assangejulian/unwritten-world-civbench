// Offline Rigify motion pass. Run from the game checkout with
// node art-source/figures-r4/motion.mjs <source> <target> [role ...]
// Both roots contain gallery/ and field/. All coordinates below use the
// game's reflected standing space, +Y up, +Z facing the opponent.
import * as T from '../../web/vendor/three/three.module.js';
import {GLTFLoader} from '../../web/vendor/three/addons/loaders/GLTFLoader.js';
import {figureClips} from '../../web/figure-clips.js';
import {castCompany,poseCompany} from '../../web/company-models.js';
import path from 'node:path';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const [src,dst,...only]=process.argv.slice(2);
assert(src&&dst&&path.resolve(src)!==path.resolve(dst),'Specify distinct source and target roots');
const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4();
const sub=(a,b)=>a.clone().sub(b),add=(a,b)=>a.clone().add(b);
const mean=points=>points.reduce((s,p)=>s.add(p),V()).divideScalar(points.length);
const rot=(p,q)=>p.clone().applyQuaternion(q);
const turn=(p,q,at,to)=>rot(sub(p,at),q).add(to);
const rad=Math.PI/180,angles=(x=0,y=0,z=0)=>Q().setFromEuler(new T.Euler(x*rad,y*rad,z*rad,'YXZ'));
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const win=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
const rounded=p=>p.toArray().map(x=>+x.toFixed(3));
function frame(axis,other){
  const x=axis.clone().normalize(),z=V().crossVectors(x,other).normalize();
  return Q().setFromRotationMatrix(M().makeBasis(x,V().crossVectors(z,x),z));
}
// Shape-preserving Hermite interpolation. Zero slopes at direction
// reversals give the weapon its brief hang before it takes the lead.
function curve(rows,t){
  let i=0;
  while(i<rows.length-2&&rows[i+1][0]<t)i++;
  const a=rows[i],b=rows[i+1],dt=b[0]-a[0],u=Math.min(1,Math.max(0,(t-a[0])/dt));
  return a.slice(1).map((x,k)=>{
    const j=k+1,y=b[j];
    const slope=i=>(rows[i+1][j]-rows[i][j])/(rows[i+1][0]-rows[i][0]);
    const m=i=>{
      if(!i||i===rows.length-1)return 0;
      const l=slope(i-1),r=slope(i);
      return l*r<=0?0:2*l*r/(l+r);
    };
    return x+(y-x)*u*u*(3-2*u)+u*(1-u)*dt*((1-u)*m(i)-u*m(i+1));
  });
}

// Rebuild only the two edited clips. Do not quantize or resample the
// other clips. Repack referenced views to avoid retaining dead buffers.
class Bake{
  async load(id,tier,file){
    this.id=id;this.tier=tier;
    const data=await fs.readFile(file);
    const length=data.readUInt32LE(12);
    this.doc=JSON.parse(data.toString('utf8',20,20+length));
    this.views=this.doc.bufferViews.map(v=>data.subarray(28+length+(v.byteOffset||0),28+length+(v.byteOffset||0)+v.byteLength));
    const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
    const model=scene.children[0];
    model.clips=figureClips(model,animations);
    this.actor=castCompany(id,model);
    this.pose('attack',0);
    return this;
  }
  pose(clip,t){
    const m=this.actor;
    m.lastClip=null;poseCompany(m,clip,t);m.updateMatrixWorld(true);m.skeleton.update();
  }
  accessor(list,width){
    const bytes=Buffer.from(new Float32Array(list).buffer);
    const view=this.views.push(bytes)-1;
    this.doc.bufferViews.push({buffer:0,byteLength:bytes.length});
    const a={bufferView:view,componentType:5126,type:width===1?'SCALAR':'VEC'+width,count:list.length/width};
    if(width===1)Object.assign(a,{min:[list[0]],max:[list.at(-1)]});
    return this.doc.accessors.push(a)-1;
  }
  replace(name,poses){
    const clip=this.doc.animations.find(c=>c.name===name);
    clip.samplers=[];clip.channels=[];
    const seconds=this.actor.clips[name].duration;
    let all,ends,half;
    for(const [i,node] of this.doc.skins[0].joints.entries()){
      for(const [key,width,attr] of [['translation',3,'position'],['rotation',4,'quaternion'],['scale',3,'scale']]){
        const dense=poses.length>65&&isHand(this.actor.skeleton.bones[i].name);
        const sparse=poses.length>65&&!dense;
        const values=(sparse?poses.filter((_,i)=>!(i%2)):poses).map(p=>p[i][attr].toArray());
        if(width===4)for(let j=1;j<values.length;j++)
          if(values[j].reduce((s,v,k)=>s+v*values[j-1][k],0)<0)values[j]=values[j].map(v=>-v);
        const flat=values.every(v=>v.every((x,i)=>Math.abs(x-values[0][i])<1e-6));
        const source=this.doc.nodes[node][key]??(key==='scale'?[1,1,1]:key==='rotation'?[0,0,0,1]:[0,0,0]);
        if(flat&&values[0].every((x,i)=>Math.abs(x-source[i])<1e-6))continue;
        const input=flat?(ends??=this.accessor([0,seconds],1)):sparse?
          (half??=this.accessor(values.map((_,i)=>seconds*i/(values.length-1)),1)):
          (all??=this.accessor(poses.map((_,i)=>seconds*i/(poses.length-1)),1));
        const output=this.accessor((flat?[values[0],values[0]]:values).flat(),width);
        const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
        clip.channels.push({target:{node,path:key},sampler});
      }
    }
  }
  writeMesh(){
    const attrs=this.doc.meshes[0].primitives[0].attributes,geometry=this.actor.geometry;
    geometry.computeBoundingBox();
    for(const key of ['POSITION','NORMAL']){
      const acc=this.doc.accessors[attrs[key]],a=geometry.attributes[key.toLowerCase()].array;
      assert(!this.doc.bufferViews[acc.bufferView].byteStride);
      Buffer.from(a.buffer,a.byteOffset,a.byteLength).copy(this.views[acc.bufferView],acc.byteOffset||0);
      if(key==='POSITION')for(const k of ['min','max'])acc[k]=geometry.boundingBox[k].toArray();
    }
  }
  async save(file){
    const g=structuredClone(this.doc),acc=[],views=[],mapped=new Map(),placed=new Map(),blocks=[];
    let off=0;
    const copy=i=>{
      if(mapped.has(i))return mapped.get(i);
      const a=g.accessors[i];
      assert(a&&!a.sparse);
      const j=a.bufferView;
      if(!placed.has(j)){
        const v={...g.bufferViews[j],byteOffset:off},b=this.views[j],pad=Buffer.alloc((-b.length)&3);
        placed.set(j,views.push(v)-1);blocks.push(b,pad);off+=b.length+pad.length;
      }
      const index=acc.push({...a,bufferView:placed.get(j)})-1;
      mapped.set(i,index);return index;
    };
    assert(!g.images?.length);
    for(const m of g.meshes)for(const p of m.primitives){
      p.indices=copy(p.indices);
      for(const k in p.attributes)p.attributes[k]=copy(p.attributes[k]);
    }
    for(const s of g.skins)s.inverseBindMatrices=copy(s.inverseBindMatrices);
    for(const a of g.animations)for(const s of a.samplers){s.input=copy(s.input);s.output=copy(s.output);}
    g.accessors=acc;g.bufferViews=views;g.buffers[0].byteLength=off;
    const text=Buffer.from(JSON.stringify(g)),json=Buffer.concat([text,Buffer.alloc((-text.length)&3,32)]);
    const ints=(...a)=>Buffer.from(new Uint32Array(a).buffer);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,Buffer.concat([ints(0x46546c67,2,28+json.length+off,json.length,0x4e4f534a),json,ints(off,0x004e4942),...blocks]));
  }
}

// A sword and its wrapped hilt are rigid attachments, either a child
// joint (earlier exporter) or fully weighted to the weapon hand. Exclude
// the blended cuff and skin. Use the full mesh as both tiers' reference.
function weaponVertices(m){
  const {skinIndex,skinWeight,_alloy}=m.geometry.attributes;
  const j=m.skeleton.bones.indexOf(m.joints.held||m.joints['DEF-handR']),out=[];
  for(let i=0;i<skinIndex.count;i++)
    if(skinIndex.getX(i)===j&&skinWeight.getX(i)===1&&(m.joints.held||Math.round(_alloy.getY(i)*255)===95))out.push(i);
  // The exporter places rigid props in a contiguous run. Isolated
  // fully weighted cuff rings precede the weapon on some characters.
  const runs=[];
  for(const i of out){
    if(runs.at(-1)?.at(-1)!==i-1)runs.push([]);
    runs.at(-1).push(i);
  }
  return runs.sort((a,b)=>b.length-a.length)[0];
}
const locate=(m,i)=>m.getVertexPosition(i,V()).applyMatrix4(m.matrixWorld);
function reference(m){
  const id=m.name,worker=id==='builder',sword=id==='swordsman';
  const p=weaponVertices(m).map(i=>locate(m,i)),avg=(i,n)=>mean(p.slice(i,i+n));
  const position=k=>m.joints[k].getWorldPosition(V());
  const wrist=position('DEF-handR');
  let axis,grip,cross,tip;
  if(worker){
    grip=position('held');
    const head=avg(484,194);
    axis=sub(head,grip).normalize();
    const edge=p.slice(815).reduce((l,r)=>l.x<r.x?l:r);
    cross=sub(edge,head).normalize();tip=edge;
  }else if(sword){
    grip=position('held');tip=p.reduce((a,b)=>a.y<b.y?a:b);
    axis=sub(tip,grip).normalize();cross=sub(avg(171,16),avg(310,16)).normalize();
  }else{
    assert.equal(p.length,558,id+' unexpected right-hand prop');
    axis=sub(avg(20,10),avg(0,10)).normalize();
    grip=avg(10,10).addScaledVector(axis,.004*avg(0,10).distanceTo(avg(20,10))/.26);
    tip=avg(546,12);
    cross=['hatamoto_samurai','wuju_guard'].includes(id)?sub(grip,tip):sub(avg(210,10),avg(230,10));
  }
  // Fit the grip to the natural index-to-pinky line in the closed hand.
  // Keep the point away from the face during the resting carry.
  const palm=sub(grip,wrist).normalize();
  const knuckles=sub(position('DEF-f_index01R'),position('DEF-f_pinky01R')).normalize();
  const middle=sub(position('DEF-f_middle01R'),wrist).normalize();
  const forward=knuckles.clone().addScaledVector(middle,sword?1.22:1.32).normalize();
  if(worker)forward.set(-.66,.49,.57).normalize();
  const base=frame(forward,palm);
  const q=base.clone().multiply(frame(axis,cross).invert());
  return {id,grip,axis,base,q,forward,worker};
}
function fitWeapon(m,ref){
  const {q,grip,axis,id}=ref;
  const j=m.skeleton.bones.indexOf(m.joints.held||m.joints['DEF-handR']);
  const skin=m.skeleton.bones[j].matrixWorld.clone().multiply(m.skeleton.boneInverses[j]);
  const local=skin.clone().invert(),{position,normal}=m.geometry.attributes;
  const normalMatrix=M().copy(local).multiply(M().makeRotationFromQuaternion(q)).multiply(skin);
  const hand=weaponVertices(m);
  assert(hand.length>55);
  for(const i of hand){
    const p=locate(m,i).sub(grip);
    // Add room behind the dominant fist for the second palm. The blade,
    // pick head and hand guard retain their original dimensions.
    if(id==='hatamoto_samurai'||id==='builder'){
      const d=p.dot(axis),extra=id==='builder' ? .44 : .255;
      p.addScaledVector(axis,-extra*smooth(-d,.16,.61));
    }
    p.applyQuaternion(q);
    p.add(grip).applyMatrix4(local);
    position.setXYZ(i,p.x,p.y,p.z);
    const n=V().fromBufferAttribute(normal,i).transformDirection(normalMatrix);
    normal.setXYZ(i,n.x,n.y,n.z);
  }
}

const reflect=M().makeScale(-1,1,1);
const mirror=p=>V(-p.x,p.y,p.z);
const isHand=n=>/^DEF-(hand|f_|thumb|palm)/.test(n);
const worldPosition=b=>V().setFromMatrixPosition(b);
function orient(p,q,a,b){
  return M().makeRotationFromQuaternion(q).setPosition(sub(b,rot(a,q))).multiply(p);
}
function blend(a,b,t){
  const x=V(),y=V(),p=Q(),q=Q(),l=V(),r=V();
  a.decompose(x,p,l);b.decompose(y,q,r);
  return M().compose(x.lerp(y,t),p.slerp(q,t),l.lerp(r,t));
}
function solve(a,b,c,A,C,pole){
  const u=b.distanceTo(a),v=c.distanceTo(b),d=A.distanceTo(C);
  const n=sub(C,A).normalize();
  const h=(d*d+u*u-v*v)/(2*d);
  const across=pole.clone().addScaledVector(n,-n.dot(pole)).normalize();
  const B=A.clone().addScaledVector(n,h).addScaledVector(across,Math.sqrt(Math.max(0,u*u-h*h)));
  const upper=Q().setFromUnitVectors(sub(b,a).normalize(),sub(B,A).normalize());
  const fore=Q().setFromUnitVectors(sub(c,b).normalize(),sub(C,B).normalize());
  return {B,upper,fore};
}

function rig(m,ref){
  const bones=m.skeleton.bones;
  const original=Object.fromEntries(bones.map(b=>[b.name,b.matrixWorld.clone()]));
  const bind=Object.fromEntries(bones.map((b,i)=>[b.name,m.skeleton.boneInverses[i]]));
  const p=k=>worldPosition(original['DEF-'+k]),wrist=p('handR');
  const center=mean([p('thighR'),p('thighL')]);
  const fist={};
  // Mirror the closed finger transforms through the bind plane. The open
  // off hand curls around the handle as it arrives, then relaxes on exit.
  for(const k in original)if(isHand(k)&&k.endsWith('L')){
    const right=k.slice(0,-1)+'R';
    fist[k]=reflect.clone().multiply(original[right]).multiply(bind[right]).multiply(reflect).multiply(bind[k].clone().invert());
  }
  function pose(plan){
    const {body,step,weapon,join,energy,guard,clearance}=plan;
    const [drop,travel,lean,yaw,roll,shift,gaze]=body;
    const hips=angles(0,yaw*.33,roll*.24),chest=angles(lean,yaw,roll);
    const root=add(center,V(shift,-drop,travel));
    const hip=k=>turn(p(k),hips,center,root);
    const trunk=k=>turn(p(k),chest,center,root);
    const moved={};
    function place(k,q,start,end){
      moved['DEF-'+k]=orient(original['DEF-'+k],q,start,end);
    }
    const neck=trunk('spine005');
    for(const key in original){
      if(!key.startsWith('DEF-'))continue;
      const k=key.slice(4);
      if(/^(spine00[56]|lid|eye|ear|nose|teeth|chin|jaw|lip|brow|cheek|forehead|temple)/.test(k)){
        place(k,angles(gaze,yaw*.14,roll*.18),p('spine005'),neck);
      }else if(/^spine/.test(k)){
        const weight=({spine:.12,spine001:.46,spine002:.80})[k]??1;
        place(k,hips.clone().slerp(chest,weight),center,root);
      }else if(/^pelvis/.test(k))place(k,hips,center,root);
      else if(/^(shoulder|breast)/.test(k))place(k,chest,center,root);
    }
    const arms={};
    for(const side of ['R','L']){
      const sign=side==='R'?-1:1;
      const a=p('thigh'+side),b=p('shin'+side),c=p('foot'+side);
      const toe=side===step[0]?V(sign*step[1],step[2],step[3]):V();
      const A=hip('thigh'+side),C=add(c,toe);
      const relaxed=sub(b,a).addScaledVector(sub(c,a),-.5).normalize();
      const pole=relaxed.lerp(V(.315*sign,0,1),energy*.89);
      const {B,upper,fore}=solve(a,b,c,A,C,pole);
      for(const s of ['','001']){
        place('thigh'+side+s,upper,a,A);
        place('shin'+side+s,fore,b,B);
      }
      if(original['DEF-knee-helper'+side])place('knee-helper'+side,upper,a,A);
      place('foot'+side,Q(),c,C);
      if(original['DEF-toe'+side])place('toe'+side,Q(),c,C);
      const shoulder=trunk('upper_arm'+side),elbow=p('forearm'+side),base=p('upper_arm'+side),hand=p('hand'+side);
      arms[side]={sign,shoulder,base,elbow,hand,radius:base.distanceTo(elbow)+elbow.distanceTo(hand)-.026};
    }
    const [x,y,z,pitch,pan,bank]=weapon;
    const orientation=angles(-pitch,pan,bank);
    const axis=rot(V(0,0,1),orientation),edge=rot(V(0,-1,0),orientation),lateral=rot(V(1,0,0),orientation);
    const hold=V(x,y,z);
    const spacing=ref.worker ? .71 : .678;
    const palms={};
    for(const side of ['R','L']){
      const left=side==='L',offset=sub(ref.grip,wrist);
      const basis=left?frame(mirror(ref.forward),mirror(offset)):ref.base;
      const across=left ? -1.23 : ref.worker ? .38 : ref.id==='hatamoto_samurai' ? 1.65 : 1.08;
      const direction=add(edge,lateral.clone().multiplyScalar(across));
      const q=frame(axis,direction).multiply(basis.clone().invert());
      const relative=rot(left?mirror(offset):offset,q).negate();
      if(left)relative.addScaledVector(axis,-spacing);
      palms[side]={q,relative};
    }
    // Solve a single two-hand target in the reachable intersection. This
    // preserves both upper-arm lengths and prevents independent wrist drift.
    for(let j=0;j<8;j++)for(const side of ['L','R']){
      if(side==='L'&&!join)continue;
      const {shoulder,radius}=arms[side];
      const delta=add(hold,palms[side].relative).sub(shoulder);
      const d=delta.length();
      if(d>radius)hold.addScaledVector(delta,radius/d-1);
    }
    for(const side of ['R','L']){
      const left=side==='L';
      const {sign,shoulder:A,base:a,elbow:b,hand:c,radius}=arms[side];
      const target=add(hold,palms[side].relative),q=palms[side].q;
      const shield=angles(guard[3],guard[4],guard[5]);
      const free=add(c,V(...guard.slice(0,3)));
      const old=left?free:c;
      const weight=left?join:energy;
      const C=old.clone().lerp(target,weight);
      if(!left)C.add(clearance);
      if(A.distanceTo(C)>radius)C.sub(A).setLength(radius).add(A);
      const idlePole=sub(b,a).addScaledVector(sub(c,a),-.5).normalize();
      const pole=idlePole.lerp(V(sign*1.18,left?-.94:-.64,-.28),energy*.99);
      const {B,upper,fore}=solve(a,b,c,A,C,pole);
      const hand=(left?shield:Q()).slerp(q,weight);
      const twist=hand.clone().multiply(fore.clone().invert());
      const hinge=sub(C,B).normalize();
      const along=hinge.dot(V(twist.x,twist.y,twist.z));
      twist.set(hinge.x*along,hinge.y*along,hinge.z*along,twist.w).normalize();
      // Distribute wrist roll through the distal half of the forearm.
      // The sine remains continuous when the principal angle wraps.
      const lower=Q().setFromAxisAngle(hinge,1.28*twist.w*hinge.dot(V(twist.x,twist.y,twist.z))).multiply(fore);
      for(const s of ['','001']){
        place('upper_arm'+side+s,upper,a,A);
        place('forearm'+side+s,s?lower:fore,b,B);
      }
      if(original['DEF-elbow-helper'+side])place('elbow-helper'+side,upper,a,A);
      for(const k in original)if(isHand(k)&&k.endsWith(side)){
        if(!left)moved[k]=orient(original[k],hand,c,C);
        else{
          const relaxed=orient(original[k],shield,c,C);
          moved[k]=weight?blend(relaxed,orient(fist[k],q,mirror(wrist),C),weight):relaxed;
        }
      }
    }
    const out=bones.map(b=>{
      const pos=V(),q=Q(),size=V();
      if(!moved[b.name])return {position:b.position.clone(),quaternion:b.quaternion.clone(),scale:b.scale.clone()};
      b.parent.matrixWorld.clone().invert().multiply(moved[b.name]).decompose(pos,q,size);
      return {position:pos,quaternion:q.normalize(),scale:size};
    });
    return out;
  }
  return pose;
}

// Weapon paths are separate from torso paths. The hips initiate the
// transfer before the hands and the point passes them late in the cut.
// Columns: phase, grip xyz, pitch, yaw and roll (degrees).
const cuts={
  hatamoto_samurai:[
    [.04,-1.45,5.42,2.08,29,-14,-9],
    [.17,-.38,6.33,2.94,32,-10,0],
    [.29,-.71,8.71,2.26,85,-18,9],
    [.348,-1.12,9.19,2.13,109,-16,17],
    [.405,-.97,8.96,2.71,87,-12,14],
    [.46,-.44,7.85,4.08,33,-6,6],
    [.50,-.20,6.72,4.90,-12,10,-5],
    [.558,.28,5.66,4.44,-28,16,-11],
    [.638,.23,5.63,4.03,-27,16,-11],
    [.75,.01,6.06,3.72,-7,5,-4],
    [.834,-.48,6.15,3.27,13,-10,3],
    [.97,-1.59,5.55,1.86,24,-13,0]],
  builder:[
    [.06,-1.87,5.42,1.39,44,-20,0],
    [.19,-1.14,6.55,2.32,56,-19,6],
    [.323,-1.59,8.24,1.79,112,-13,4],
    [.385,-1.35,8.08,2.44,95,-12,3],
    [.446,-1.04,7.36,3.31,52,-9,0],
    [.50,-.69,6.03,3.88,-5,3,-6],
    [.567,-.23,4.90,3.13,-33,14,-9],
    [.65,-.28,4.93,3.09,-32,12,-7],
    [.792,-.75,5.83,2.51,8,5,-5],
    [.937,-1.74,5.48,1.61,43,-12,0]],
  swordsman:[
    [.05,-2.41,5.56,1.58,40,-8,3],
    [.17,-2.58,6.93,1.89,54,-38,19],
    [.296,-2.65,8.14,1.28,78,-56,28],
    [.356,-2.72,8.28,1.53,82,-71,19],
    [.427,-2.23,8.09,2.59,46,-48,7],
    [.50,-.88,6.94,4.05,-8,14,-21],
    [.559,.11,5.72,3.45,-35,27,-29],
    [.652,-.13,5.48,2.89,-39,21,-25],
    [.774,-1.46,5.57,2.03,-19,0,-12],
    [.90,-2.32,6.12,1.78,31,-9,2]],
  manatarms:[
    [.04,-1.68,5.33,1.8,19,-8,0],
    [.18,-2.01,7.21,1.53,48,-35,4],
    [.31,-1.82,9.17,.86,113,-21,7],
    [.371,-1.67,9.37,1.16,128,-7,3],
    [.44,-1.53,8.42,2.93,61,-2,0],
    [.5,-1.13,6.96,3.96,-9,9,-5],
    [.59,-.83,5.18,3.17,-44,12,-2],
    [.7,-.99,5.35,2.65,-34,7,3],
    [.89,-1.67,6.11,2.09,17,-9,0]],
  wuju_guard:[
    [.05,-1.88,5.62,2.14,22,-20,-7],
    [.21,-2.87,6.99,1.41,45,-67,18],
    [.327,-3.01,7.82,.49,54,-105,41],
    [.404,-2.69,7.67,1.96,31,-77,33],
    [.47,-1.95,7.33,3.56,9,-17,12],
    [.50,-1.15,6.79,4.18,-10,9,-11],
    [.563,-.41,5.69,3.79,-28,31,-24],
    [.637,-.43,5.64,3.42,-35,29,-24],
    [.761,-1.44,5.26,2.11,-27,-14,-8],
    [.916,-1.88,5.76,1.96,6,-20,-4]],
  roman_legion:[
    [.04,-1.86,5.52,1.85,23,-5,-2],
    [.17,-1.85,6.68,1.91,31,-10,5],
    [.28,-1.92,6.46,1.25,16,-4,19],
    [.365,-1.85,6.38,.91,8,5,27],
    [.437,-1.61,6.43,2.44,6,8,32],
    [.5,-1.07,6.53,4.34,4,15,35],
    [.536,-1.01,6.53,4.39,4,15,35],
    [.614,-1.48,6.35,2.54,11,9,27],
    [.717,-1.81,6.31,1.57,17,9,19],
    [.9,-1.87,5.98,1.83,19,-8,1]],
  praetorian_guard:[
    [.06,-1.82,5.52,1.73,12,-5,0],
    [.185,-2.04,6.54,2.01,11,-11,-4],
    [.309,-2.53,7.93,2.04,27,-28,-12],
    [.381,-2.58,8.09,2.18,24,-34,-16],
    [.454,-1.66,7.74,3.27,4,-2,-26],
    [.50,-.91,7.27,4.32,-11,12,-38],
    [.561,-.76,6.86,4.04,-15,13,-40],
    [.632,-1.14,6.22,2.99,-12,5,-21],
    [.771,-1.92,5.86,2.03,3,-9,6],
    [.9,-1.84,6.01,2.18,19,-13,0]]
};
const dig=[
  [.04,-1.61,5.68,1.58,42,-19,0],
  [.17,-1.01,6.03,2.38,39,-10,2],
  [.28,-1.22,7.61,2.39,71,-14,6],
  [.38,-1.7,8.97,1.61,123,-17,7],
  [.421,-1.69,8.91,1.70,124,-17,7],
  [.485,-1.49,8.04,3.14,85,-15,0],
  [.537,-.93,6.08,4.36,23,-7,0],
  [.581,-.54,3.35,4.13,-39,-2,0],
  [.616,-.43,2.87,3.79,-62,0,0],
  [.653,-.46,2.95,3.73,-59,0,0],
  [.70,-.46,2.878,3.65,-62,0,0],
  [.755,-.65,3.39,3.64,-45,-4,0],
  [.841,-1.06,4.99,2.62,-1,-12,0],
  [.966,-1.69,5.58,1.48,38,-19,0]];
const guardPath=[
  [.04,-1.87,5.31,1.82,24,-13,-3],
  [.19,-1.88,6.04,2.21,34,-17,-2],
  [.38,-1.57,7.13,2.37,66,-11,0],
  [.54,-1.46,7.26,2.23,77,-5,1],
  [.68,-1.51,7.11,2.29,66,-2,0],
  [.82,-1.67,6.34,2.39,33,6,-1],
  [.956,-1.87,5.4,1.84,21,-7,-2]];
const bow=[
  [.04,-1.68,5.45,2.07,27,-13,0],
  [.19,-.37,6.16,2.96,28,0,0],
  [.34,-.17,6.81,2.96,56,0,0],
  [.49,-.13,6.27,3.34,21,1,0],
  [.562,-.12,5.93,3.57,10,1,0],
  [.64,-.16,6.02,3.47,14,0,0],
  [.763,-.26,6.54,3.11,32,-3,0],
  [.835,-.45,6.11,2.94,24,-10,0],
  [.96,-1.43,5.48,2.04,22,-11,0]];

// Torso keys: phase, sink, forward transfer, forward lean, shoulder yaw,
// side tilt, lateral transfer, gaze pitch. The planted foot moves only
// during the two marked swing intervals.
const start=[0,0,0,0,0,0,0,0],end=[1,0,0,0,0,0,0,0];
const digBody=[start,[.16,.17,.07,4,-8,2,-.04,14],[.34,.12,-.14,-4,-19,3,-.19,18],
  [.429,.105,-.14,-6,-18,2,-.16,17],[.50,.38,.21,11,1,2,-.09,21],
  [.564,.89,.51,33,13,6,.01,32],[.62,1.25,.71,49,17,7,.08,42],
  [.66,1.21,.69,48,17,7,.09,42],[.717,1.16,.67,43,14,6,.07,41],
  [.827,.61,.43,24,-2,2,.03,24],[.943,.12,.05,5,-4,1,0,10],end];
const guardBody=[start,[.25,.13,.03,0,-5,0,0,0],[.414,.16,.14,2,-12,0,0,4],
  [.57,.24,.18,7,-10,1,.06,10],[.74,.2,.14,4,-6,1,0,3],end];
const samuraiBody=[start,[.14,.22,.02,2,-7,0,-.05,1],[.286,.30,-.1,-5,-20,2,-.14,2],
  [.356,.25,.04,-4,-14,3,-.12,3],[.43,.44,.62,6,1,2,-.11,7],
  [.5,.69,.99,15,18,-2,-.075,12],[.566,.8,1.04,20,26,-4,.04,17],
  [.645,.75,.96,17,24,-4,.03,14],[.763,.51,.65,8,4,0,-.12,9],[.886,.2,.11,3,-6,1,-.07,3],end];
function combatBody(id){
  const stab=id==='roman_legion',builder=id==='builder',heavy=id==='manatarms';
  const yaw=builder?19:stab?31:id==='wuju_guard'?33:27;
  return [start,[.14,.22,.02,1,-12,1,-.1,2],
    [.285,.36,-.14,-3,-yaw,3,-.26,2],[.35,.31,-.05,-2,-yaw*.76,4,-.19,4],
    [.419,.40,.38,5,yaw*.26,2,-.1,6],
    [.49,.59,.77,12,yaw,-2,.02,9],[.552,.65,.84,heavy?19:14,yaw+6,-4,.09,12],
    [.632,.59,stab ? .45 : .74,11,stab?8:yaw,-3,.07,10],
    [.785,.39,.32,3,1,1,-.02,5],[.9,.18,.07,2,-5,1,0,1],end];
}
function plan(id,clip,t){
  const worker=id==='builder',katana=id==='hatamoto_samurai',work=clip==='work';
  const two=worker||katana,foot=katana?'R':'L';
  const energy=win(t,0,.16,.829,1);
  const join=two?win(t,.018,.195,.792,.964):0;
  const swing=(a,b)=>Math.sin(Math.PI*smooth(t,a,b))**2;
  const plant=work&&!worker?0:win(t,.217,.397,.72,.897);
  const step=[foot,.08*plant,.34*(swing(.217,.397)+swing(.72,.897))*(work&&!worker?0:1),plant*(katana ? 1.14 : worker ? .49 : .54)];
  const weapon=curve(work?worker?dig:katana?bow:guardPath:cuts[id],t);
  if(work&&katana)weapon[1]-=.13;
  const body=curve(work?worker?digBody:guardBody:katana?samuraiBody:combatBody(id),t);
  if(work&&katana){
    const respect=win(t,.298,.565,.582,.76);
    body[2]+=respect*10;body[3]*=.25;body[6]+=respect*12;
  }
  const brace=win(t,.023,.237,.364,.516),follow=win(t,.318,.507,.601,.867);
  const shield=id==='swordsman';
  const guard=two?[0,0,0,0,0,0]:
    [shield?-.38*brace+.21*follow:.17*brace+.56*follow,
      .34*brace-.10*follow,(shield ? .83 : .57)*brace+.08*follow,
      -3*brace,-(shield?27:8)*brace+3*follow,3*brace];
  // Carry the pommel outside the hip before crossing the belt. This is
  // confined to the one-hand transfer, never to the two-hand grip.
  const clearance=V();
  if(two){
    const avoid=win(t,.006,.072,.097,.19)+win(t,.799,.896,.924,.995);
    clearance.set(-.61*avoid,0,.49*avoid);
  }
  return {body,step,weapon,join,energy,guard,clearance};
}

// Verify the actual packed GLB with the same sampler used on the map.
// Grip slip is measured only while the supporting hand is fully closed.
function audit(input,result,ref){
  const {actor:a,id,tier}=result,{actor:m}=input;
  const weapon=weaponVertices(a),two=id==='builder'||id==='hatamoto_samurai';
  const palm=(o,s)=>o.joints['DEF-hand'+s],inv=s=>m.skeleton.boneInverses[m.skeleton.bones.indexOf(palm(m,s))];
  const right=palm(m,'R').matrixWorld.clone().invert();
  const point=ref.grip.clone().addScaledVector(ref.forward,-(ref.worker ? .71 : .678)).applyMatrix4(right);
  const support=ref.grip.clone().applyMatrix4(right).applyMatrix4(inv('R').clone().invert())
    .applyMatrix4(reflect).applyMatrix4(inv('L'));
  const feet=['R','L'].map(s=>a.joints['DEF-foot'+s]);
  const stationary=feet.map(b=>b.getWorldPosition(V()));
  const bounds={},stats={};
  let tip;
  for(const clip of ['attack','work']){
    const box=new T.Box3();
    let low=Infinity,slip=0,clear=Infinity,plant=0,angle=0,frame=0;
    const prev=a.skeleton.bones.map(b=>b.quaternion.clone());
    for(let i=0;i<=240;i++){
      const t=i/240;
      result.pose(clip,t);
      const head=a.joints.head.getWorldPosition(V());
      for(const j of weapon){
        const point=locate(a,j);box.expandByPoint(point);
        low=Math.min(low,point.y);clear=Math.min(clear,head.distanceTo(point));
        if(clip==='attack'&&i===120&&(!tip||point.z>tip.z))tip=point;
      }
      if(two&&t>=.20&&t<=.785)slip=Math.max(slip,
        point.clone().applyMatrix4(palm(a,'R').matrixWorld)
          .distanceTo(support.clone().applyMatrix4(palm(a,'L').matrixWorld)));
      const drift=feet.map((b,i)=>b.getWorldPosition(V()).distanceTo(stationary[i]));
      plant=Math.max(plant,Math.min(...drift));
      a.skeleton.bones.forEach((b,j)=>{
        const delta=prev[j].angleTo(b.quaternion)/rad;
        if(i&&delta>angle){angle=delta;frame=i;}
        prev[j].copy(b.quaternion);
      });
    }
    bounds[clip]=[...rounded(box.min),...rounded(box.max)];
    stats[clip]={toolFloor:+low.toFixed(4),headCenter:+clear.toFixed(3),supportDrift:+slip.toFixed(5),
      stationaryDrift:+plant.toFixed(5),maxStepDeg:+angle.toFixed(2),at:frame};
    assert(low>=0&&plant<.001&&slip<.01&&angle<15,id+' '+tier+' '+clip+' '+JSON.stringify(stats[clip]));
    if(ref.worker&&clip==='work')assert(low<.035,'The pick needs to reach the ground');
  }
  return {id,tier,motion:{strike:rounded(tip),bounds},stats};
}
const clips=['attack','work'];
const file=(folder,tier,id)=>path.join(folder,tier,id+'.glb');
const report=[];
for(const id of only.length?only:Object.keys(cuts)){
  let ref;
  for(const tier of ['gallery','field']){
    const bake=await new Bake().load(id,tier,file(src,tier,id));
    const m=bake.actor;
    ref??=reference(m);
    fitWeapon(m,ref);
    bake.writeMesh();
    // Two early rigs used different resting arm poses for work and
    // combat. Match the idle loop exactly at both ends of the new clips.
    bake.pose('idle',0);
    const rest=m.skeleton.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone(),scale:b.scale.clone()}));
    bake.pose('attack',0);
    const solvePose=rig(m,ref);
    for(const clip of clips){
      const steps=id==='builder'||id==='hatamoto_samurai'?128:64;
      const poses=Array.from({length:steps+1},(_,i)=>{
        const t=i/steps,pose=solvePose(plan(id,clip,t));
        const amount=win(t,0,.094,.91,1);
        if(amount<1&&m.joints.held)pose.forEach((p,i)=>{
          p.position.lerp(rest[i].position,1-amount);
          p.quaternion.slerp(rest[i].quaternion,1-amount);
          p.scale.lerp(rest[i].scale,1-amount);
        });
        return pose;
      });
      bake.replace(clip,poses);
    }
    const target=file(dst,tier,id);
    await bake.save(target);
    const record=audit(bake,await new Bake().load(id,tier,target),ref);
    report.push(record);
    const mesh=bake.doc.nodes.find(n=>n.mesh===0);
    (mesh.extras??={}).swing=record.motion;
    await bake.save(target);
    if(tier==='gallery')console.log(id,record.motion.strike,JSON.stringify(record.stats));
  }
}
await fs.writeFile(path.join(dst,'motion.json'),JSON.stringify(report,null,2)+'\n');
