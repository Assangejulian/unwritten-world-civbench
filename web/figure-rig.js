// Blender-native figures keep the complete glTF transform tree. Meshes
// and armatures may be siblings, and one skin can drive several PBR parts.
import * as T from './vendor/three/three.module.js';
import {localClips,bindPlayback,poseLocal} from './figure-clips.js';

export const stage0Roles=new Set(['infantry','hatamoto_samurai','roman_legion']);
export const batch1Roles=new Set([
  'journalist_operator','journalist','visitor_scientist_modern','rockband','archaeologist',
  'naturalist','fieldmedic','ranger','specops','rifleman'
]);
export const batch2Roles=new Set([
  'builder','settler','militaryengineer','scout','slinger','warakaq','zulu_impi','envoy'
]);
export const batch3Roles=new Set([
  'manatarms','praetorian_guard','wuju_guard','warrior','spearman','swordsman','pikeman','pikeandshot','skirmisher','persian_immortal'
]);
export const batch4Roles=new Set(['qin_crossbow','janissary','warriormonk','musket','archer','crossbow']);
export const batch5Roles=new Set(['missionary','apostle','inquisitor','guru','great_person','surgeon']);
export const batch6Roles=new Set([
  'visitor_general','visitor_writer','visitor_artist','visitor_musician','visitor_engineer',
  'visitor_merchant','visitor_scientist','visitor_scientist_renaissance'
]);
export const pilotBatches=[stage0Roles,batch1Roles,batch2Roles,batch3Roles,batch4Roles,batch5Roles,batch6Roles];
// The restored medic ships directly with the game, outside the historical pilot batches.
export const pilotRoles=new Set(['herbalist',...pilotBatches.flatMap(group=>[...group])]);
const clean=name=>T.PropertyBinding.sanitizeNodeName(name);
const metadata=value=>typeof value==='string'?JSON.parse(value):value;

export function figureSchema(gltf){
  let version=Number(gltf.userData?.schemaVersion)||0;
  gltf.scene.traverse(node=>{version=Math.max(version,Number(node.userData.schemaVersion)||0);});
  return version;
}

function readEvents(data,joints){
  const byClip=Object.create(null);
  function merge(value,action){
    const events=metadata(value);
    if(!events)return;
    if(Array.isArray(events)){for(const event of events)merge(event,action);return;}
    if(typeof events!=='object')throw Error('Expected a figure event object');
    for(const key of ['impactPhase','releasePhase','weaponTipBone']){
      if(events[key]==null)continue;
      const name=(events.clip||events.action||action||'attack').split('|').at(-1).toLowerCase();
      const entry=byClip[name]??={};
      if(key==='weaponTipBone'){
        const bone=clean(events[key]);
        if(!joints.has(bone))throw Error('Unknown weapon tip '+bone);
        entry[key]=bone;
      }else{
        const phase=events[key];
        if(!Number.isFinite(phase)||phase<0||phase>1)throw Error('Invalid '+key+' in '+name);
        entry[key]=phase;
      }
    }
    if(!action)for(const key of ['idle','move','attack','work','work_pick','hurt','death','turn'])
      if(events[key])merge(events[key],key);
  }
  merge(data.userData?.events);
  data.scene.traverse(n=>merge(n.userData.events));
  for(const clip of data.animations)merge(clip.userData?.events,clip.name);
  return byClip;
}

export function rigSource(data){
  const schemaVersion=figureSchema(data);
  if(schemaVersion<5)throw Error('Missing schemaVersion on pilot figure');
  const {scene,animations}=data;
  const parts=[],nodes=new Map();
  let stride,pivotFoot;
  scene.updateMatrixWorld(true);
  scene.traverse(n=>{
    if(n.matrixWorld.determinant()<=0)throw Error('Reflected or singular pilot transform '+n.name);
    // Blender stores the full gait distance in metres. Apply the armature
    // conversion exactly once before comparing with map displacement.
    if(n.userData.pivotFoot)pivotFoot=n.userData.pivotFoot;
    if(Number.isFinite(n.userData.strideMeters)&&n.userData.strideMeters>0)
      stride=n.userData.strideMeters*n.matrixWorld.getMaxScaleOnAxis();
    if(n.name)nodes.set(n.name,n);
    if(!n.isSkinnedMesh)return;
    const {position,uv,normal,skinIndex,skinWeight}=n.geometry.attributes;
    if(!position||!uv||!normal||!skinIndex||!skinWeight||!n.material.isMeshStandardMaterial)
      throw Error('Invalid PBR skin '+n.name);
    if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
    parts.push(n);
  });
  const skeleton=parts[0]?.skeleton;
  if(!skeleton?.bones.some(b=>b.parent?.isBone)||parts.some(p=>p.skeleton!==skeleton))
    throw Error('Pilot figures require a shared hierarchical skin');
  const events=readEvents(data,new Set(nodes.keys()));
  const clips=localClips(nodes,animations);
  const counts=parts.reduce((sum,p)=>sum+(p.geometry.index?.count??p.geometry.attributes.position.count)/3,0);
  return {schemaVersion,scene,parts,clips,events,counts,stride,pivotFoot};
}

// Three applies the occlusion map to its own indirect terms. Add the map's
// daylight contribution after that chunk so each bounce is attenuated once.
function reflectMapSky(material,sky){
  material.onBeforeCompile=shader=>{
    shader.uniforms.rigSky=sky;
    shader.fragmentShader='uniform vec4 rigSky;\n'+shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
       float rigVisibility=1.;
       #ifdef USE_AOMAP
         rigVisibility=ambientOcclusion;
       #endif
       vec3 skyBounce=mix(vec3(.99,1.,1.),vec3(1.,.745,.581),rigSky.x);
       skyBounce=mix(skyBounce,vec3(.14,.206,.429),rigSky.y)*(1.-.36*rigSky.z);
       vec3 rigN=inverseTransformDirection(normal,viewMatrix);
       float hemi=saturate(rigN.y*.5+.5);
       float fill=saturate(dot(rigN,normalize(vec3(-.52,.74,.42)))*.67+.41);
       float rim=pow(1.-saturate(dot(normal,geometryViewDir)),3.)*(.18+.82*hemi);
       vec3 bounced=mix(vec3(.228,.267,.332),vec3(.64,.54,.423),fill);
       vec3 rigAmbient=rigVisibility*skyBounce;
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*rigAmbient*(bounced+vec3(.093,.101,.137)*rim);
       reflectedLight.indirectSpecular+=material.specularColor*rigAmbient*(.075+.45*hemi*hemi+.12*rim);`);
  };
  material.customProgramCacheKey=()=>'r51-map-occlusion';
}

export function castRig(type,source,profile,sky=null){
  const actor=new T.Group(),copies=new Map(),materials=new Map();
  const joints=Object.create(null);
  const duplicate=node=>{
    const copy=node.clone(false);
    copies.set(node,copy);
    if(copy.name)joints[copy.name]=copy;
    for(const child of node.children)copy.add(duplicate(child));
    return copy;
  };
  actor.add(duplicate(source.scene));
  const original=source.parts[0].skeleton;
  const bones=original.bones.map(b=>copies.get(b));
  if(bones.some(b=>!b))throw Error('Detached skin joint in '+type);
  const skeleton=new T.Skeleton(bones,original.boneInverses.map(m=>m.clone()));
  const parts=source.parts.map(src=>{
    const part=copies.get(src);
    if(!materials.has(src.material)){
      const mat=src.material.clone();
      if(sky)reflectMapSky(mat,sky);
      materials.set(src.material,mat);
    }
    part.material=materials.get(src.material);
    part.bind(skeleton,src.bindMatrix);
    part.receiveShadow=true;
    // Bound in primitive-local space, including Blender's unit scale.
    // The same bound serves frustum culling and picking at full reach.
    const inverse=src.matrixWorld.clone().invert();
    part.boundingSphere=new T.Sphere(new T.Vector3(0,5,0),18).applyMatrix4(inverse);
    return part;
  });
  joints.head??=joints['DEF-spine006']||joints['DEF-head']||joints.Head;
  actor.name=type;
  actor.joints=joints;
  actor.schemaVersion=source.schemaVersion;
  actor.rigSource=source;
  actor.skeleton=skeleton;actor.parts=parts;
  actor.material=parts[0].material;
  actor.events=source.events;
  actor.clips=source.clips;
  actor.company={...profile,bones:bones.length,triangles:source.counts};
  // Map hits intentionally use a non-recursive ray against each actor.
  // Keep the entire armature and all primitives under one selectable unit.
  actor.raycast=(ray,hits)=>{for(const part of parts)part.raycast(ray,hits);return false;};
  actor.ghostOpacity=opacity=>{
    for(const mat of materials.values()){
      mat.transparent=true;mat.opacity=opacity;
    }
  };
  actor.releaseRig=()=>{
    skeleton.dispose();
    for(const mat of materials.values())mat.dispose();
  };
  bindPlayback(actor);
  const event=actor.events.attack;
  if(event?.weaponTipBone&&actor.clips.attack&&event.impactPhase!=null){
    // Sample once in unscaled actor space for the melee approach distance.
    if(source.reach===undefined){
      poseLocal(actor,'attack',event.impactPhase,1,0,null);
      source.reach=joints[event.weaponTipBone].getWorldPosition(new T.Vector3()).z;
      actor.playback.last=null;
    }
    actor.reach=source.reach;
  }
  return actor;
}
