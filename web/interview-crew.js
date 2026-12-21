import * as T from './vendor/three/three.module.js';

// The original press crew has two disjoint sets of bones and vertices.
// Keep only the cameraman. Removing vertices as well as indices makes
// the discarded reporter invisible to bounds, lighting and ray tests.
export function cameraSource(source){
  const {geometry,skeleton}=source;
  const split=skeleton.bones.findIndex(b=>b.name==='root_B');
  if(split<=0||!skeleton.bones.slice(split).every(b=>b.name.endsWith('_B')))
    throw Error('Unknown press rig');
  const skin=geometry.attributes.skinIndex;
  let count=0;
  while(count<skin.count&&skin.getX(count)<split)count++;
  for(let i=count;i<skin.count;i++)if(skin.getX(i)<split)throw Error('Unexpected press vertex order');
  const body=new T.BufferGeometry();
  for(const [name,a] of Object.entries(geometry.attributes)){
    body.setAttribute(name,new T.BufferAttribute(a.array.slice(0,count*a.itemSize),a.itemSize,a.normalized));
  }
  body.setIndex(new T.BufferAttribute(geometry.index.array.filter(i=>i<count),1));
  body.computeBoundingBox();
  // Drop the old parent so the original full crew geometry can be collected.
  const bones=skeleton.bones.slice(0,split);
  for(const b of bones)if(b.parent===source)b.removeFromParent();
  return {geometry:body,userData:{},skeleton:{
    bones,boneInverses:skeleton.boneInverses.slice(0,split)
  }};
}

export function pairInterview(mesh,operator){
  if(mesh.rigSource){
    // Each Blender scene keeps its complete skin, sockets and armature.
    // Placement belongs to the outer groups, never to animated root bones.
    const reporter=new T.Group();
    reporter.add(...mesh.children);
    reporter.position.set(2.47,0,.65);
    operator.position.set(-2.47,0,-.65);
    mesh.add(reporter,operator);
    mesh.reporter=reporter;
    mesh.operator=operator;
    mesh.formation=[operator];
    const fade=mesh.ghostOpacity,release=mesh.releaseRig;
    mesh.ghostOpacity=opacity=>{fade(opacity);operator.ghostOpacity(opacity);};
    mesh.releaseRig=()=>{release();operator.releaseRig();};
    return;
  }
  // The Rigify figure reflects X. Cancel that reflection on its legacy
  // companion, keeping the camera on the original shoulder.
  const reporter=new T.Group();
  reporter.position.set(-2.47,0,.65);
  for(const b of mesh.skeleton.bones)if(b.parent===mesh)reporter.add(b);
  operator.scale.x=-1;
  operator.position.set(.69,0,-.14);
  mesh.add(reporter,operator);
  mesh.reporter=reporter;
  mesh.operator=operator;
}

export function plantInterview(mesh,r,x,z,surface,size,onGround){
  const c=Math.cos(mesh.rotation.y)*size,s=Math.sin(mesh.rotation.y)*size;
  // Sample the slope at each pelvis separately. The map origin, badge
  // and hit record still belong to the single interview party.
  function ground(actor,dx,dz){
    const wx=x+c*dx+s*dz,wz=z-s*dx+c*dz;
    const plot=r.tileAtWorld(wx,wz);
    const visible=plot&&!plot.hidden&&plot.visible!==false;
    actor.position.y=visible?(r.surfaceHeight(wx,wz)-surface)/size:0;
    if(visible)onGround?.(actor,wx,wz);
  }
  if(mesh.rigSource){
    const {reporter,operator}=mesh;
    ground(reporter,reporter.position.x,reporter.position.z);
    ground(operator,operator.position.x,operator.position.z);
  }else{
    ground(mesh.reporter,2.47,.65);
    ground(mesh.operator,-2.446,-.856);
  }
}
