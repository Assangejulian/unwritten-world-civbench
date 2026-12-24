import * as THREE from './vendor/three/three.module.js';
import {districtStage,BUILDINGS,DIRECTIONS,NATURAL_WONDERS,cityWallTier,isWater,civilizationEra} from '/rules.mjs';
import {PARK_FRAMES,parkPlacement} from './facility-expansion.js';
import {loadMiniature} from './miniature-loader.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {militaryDistrict} from './fortification-models.js';
import {beacon,facade,illuminate} from './miniature-light.js';
import {INVENTORY} from './riverlands-catalog.js';
import {Wayside,TRAIN_SCALE} from './wayside.js';
import {MODEL_ZOOM,activeFarm,adjoiningFarm,fieldCrop,structureDensity,airfield,airfieldWidth,aqueductWidth,cityAttachmentSlots,paintedStructureSize,miniatureWidth,miniatureScaleLimit,worksiteWidth} from './structure-layout.js';
import {cityBodyCondition} from './facility-condition.js';
import {precinctKey,uniqueCityKeys} from './unique-structures.js';
import {Streetscape} from './streetscape.js';
import {distantPlot} from './distant-plots.js';
import {buildStage} from './building-stages.js';
import {hearthMaterial} from './village-art.js';
import {updateWallRearHealth} from './siege-art.js';
import {tunnelMouths} from './road-art.js';
import {crownPivot} from './woodland.js';

const catalog=new Map(INVENTORY.map(e=>[e.key,e]));
export const TREE_ZOOM=1.6;
export const FRINGE_ZOOM=2.25;
export {MODEL_ZOOM};
const ports=new Set(['harbor','shipyard','lighthouse','seaport','fishery','royal_dockyard']);
const winds=`
  float tag=motionTag.x;
  float t=miniatureTime;
  #ifdef USE_INSTANCING
    t+=fract(instanceMatrix[3].z*.124)*6.28;
  #endif
  if(tag==1.){
    vec2 field=position.xz;
    #ifdef USE_INSTANCING
      field=(instanceMatrix*vec4(position,1.)).xz;
    #endif
    transformed.x+=.079*position.y*sin(miniatureTime*2.+field.x*.21+field.y*.12);
  }
  if(tag==2.)transformed.z+=2.3*sin(t*.82);
  if(tag==3.)transformed.y-=.46*(.5+.5*sin(t*1.57+position.x*.12));
  if(tag==4.)transformed.y+=.21*sin(t*2.+position.x*.64);
  if(tag==8.)transformed.y+=.125*sin(t*2.55+position.x*1.8+position.z*.72);
  if(tag==13.||tag==14.||tag==21.||tag==23.||tag>=30.&&tag<42.){
    // The mill faces the stream. The fair wheel is turned with the plaza;
    // translate its gondolas by the change in hub offset, keeping them upright.
    vec2 axis=tag==13.?vec2(1.,0.):vec2(cos(.48),sin(.48));
    vec2 v=vec2(dot(position.xz,axis),position.y)-(tag==13.?vec2(0.,3.6):tag==21.?vec2(9.,5.):tag==23.?vec2(-5.,5.):vec2(0.,9.26));
    if(tag>=30.)v=7.66*vec2(cos((tag-30.)*.5235988),sin((tag-30.)*.5235988));
    float a=t*(tag==13.||tag==21.||tag==23.?.64:.19);
    vec2 delta=mat2(cos(a),sin(a),-sin(a),cos(a))*v-v;
    transformed.xz+=axis*delta.x;
    transformed.y+=delta.y;
  }
  if(tag>=18.&&tag<=20.){
    transformed.x+=.61*sin(t*1.56-tag*1.27);
    transformed.y+=.56*cos(t*1.42-tag*1.15);
  }
  if(tag==22.){
    float flutter=sin(2.68*t+position.x*.54+position.z*.23);
    transformed.z+=.39*clamp(4.07-position.y,0.,.36)*flutter;
  }
  #ifdef USE_INSTANCING
    if(tag==17.)transformed.x+=7.*sin(t*.61);
  #endif
  if(tag>=10.&&tag<=12.){
    // Pumpjack: the beam, bridle and drive rods meet at opposite ends
    // of the same stroke. The source deck is turned 0.48 radians in plan.
    vec2 axis=vec2(cos(.48),sin(.48));
    float angle=.185*sin(t*1.59);
    if(tag==10.){
      vec2 v=vec2(dot(position.xz,axis)+5.,position.y-14.);
      vec2 delta=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*v-v;
      transformed.xz+=axis*delta.x;
      transformed.y+=delta.y;
    }else if(tag==11.)transformed.y-=8.14*sin(angle);
    else{
      float joint=clamp((position.y-5.29)/8.67,0.,1.);
      transformed.xz+=axis*mix(.97*cos(t*1.59),5.26*(cos(angle)-1.),joint);
      transformed.y+=5.26*sin(angle);
    }
  }
  if(tag>=5.&&tag<=7.){
    vec2 pivot=tag==5.?vec2(-10.,16.):tag==6.?vec2(9.,19.):vec2(-1.,12.);
    float a=t*.61;
    transformed.xy=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy-pivot);
  }`;

// Estimate local sky exposure once per city mesh. A small roof-height
// grid shades narrow streets and the bases of towers without another pass.
const flight=`
  float body=motionTag.y;
  float span=position.x-body;
  float t=miniatureTime;
  #ifdef USE_INSTANCING
    t+=fract(instanceMatrix[3].z*.124)*12.6;
  #endif
  // Short bursts of asynchronous strokes, then a banked glide. Rotate
  // around the shoulder, preserving the span of each individual wing.
  float stroke=smoothstep(-.6,.18,sin(t*1.77+body*.27));
  float beat=.59*stroke*sin(t*12.4+body*1.75);
  transformed.x=body+span*cos(beat);
  transformed.y+=abs(span)*sin(beat)+.68*sin(.93*t+body*.49);
  #ifdef USE_INSTANCING
    float heading=t*.54+.18*sin(t*.91);
    float bank=.23+.14*sin(t*.91);
    transformed.y+=span*sin(bank)+1.13*sin(t*.76);
    transformed.xz=mat2(cos(heading),sin(heading),-sin(heading),cos(heading))*
      (transformed.xz+vec2(17.+1.65*sin(t*.67),3.));
  #endif
`;

function cityOcclusion(geometry){
  const pos=geometry.attributes.position,col=geometry.attributes.color;
  const {min,max}=geometry.boundingBox;
  const side=48,k=(side-1)/Math.max(max.x-min.x,max.z-min.z);
  const roofs=new Float32Array(side*side);
  const cell=i=>Math.round((pos.getZ(i)-min.z)*k)*side+Math.round((pos.getX(i)-min.x)*k);
  for(let i=0;i<pos.count;i++){
    const j=cell(i);
    roofs[j]=Math.max(roofs[j],pos.getY(i)-min.y);
  }
  // Keep the occupied roof cells for banner placement, not a single rise
  // baked at one angle. The same skyline serves every instance of this era.
  const peaks=[];
  for(let j=0;j<roofs.length;j++)if(roofs[j]+min.y>0){
    peaks.push(min.x+j%side/k,roofs[j]+min.y,min.z+Math.floor(j/side)/k);
  }
  geometry.userData.skyline={peaks:new Float32Array(peaks),halfCell:.5/k};
  const rays=[1,-1,side,-side,side+1,side-1,-side+1,-side-1];
  for(let i=0;i<pos.count;i++){
    const j=cell(i),height=pos.getY(i)-min.y;
    let occlusion=0;
    for(const ray of rays){
      let shade=0;
      for(const step of [1,3,6]){
        const other=j+ray*step;
        if(other<0||other>=roofs.length||Math.abs(other%side-j%side)>step)continue;
        const gap=roofs[other]-height;
        if(gap>0)shade=Math.max(shade,gap/(gap+step*1.8));
      }
      occlusion+=shade;
    }
    const sky=1-.59*occlusion/rays.length-.12*Math.max(0,1-height/5);
    col.setXYZ(i,col.getX(i)*sky,col.getY(i)*sky,col.getZ(i)*(.12+.88*sky));
  }
  col.needsUpdate=true;
}

export async function loadRiverland(key,clock,studio=false,sky={value:new THREE.Vector4(0,0,0,0)}){
  const entry=catalog.get(key);
  const mesh=await loadMiniature(`/assets/map-3d/${entry.id}-${key}.glb`);
  const {material,geometry}=mesh,tag=geometry.getAttribute('uv1');
  const birds=key==='birds';
  if(birds&&tag){
    // Each wing in wayside.py is a quad starting at the shoulder.
    const p=geometry.getAttribute('position');
    for(let i=0;i<tag.count;i++)tag.setY(i,p.getX(i-i%4));
  }
  if(tag)geometry.setAttribute('motionTag',tag);
  if(!studio&&tag&&['farm','furrows','harvester'].includes(key)&&tag.array.includes(24)){
    // Keep the complete diorama and its bounding box for the turntable
    // and authored scale. Only the buildings, fences and tools go on land.
    const indices=geometry.index.array.filter(i=>tag.getX(i)===0);
    geometry.setIndex(new THREE.BufferAttribute(indices,1));
    geometry.userData.fieldProps=true;
  }
  const city=!studio&&key.startsWith('city-');
  if(city)cityOcclusion(geometry);
  const falls=!!tag&&(key.endsWith('_falls')||['milford_sound','yosemite_valley','three_gorges_dam'].includes(key));
  const lantern=key==='lighthouse',lit=geometry.hasAttribute('_lamp');
  if(lit)material.roughness=.61;
  if(lantern&&studio)mesh.add(beacon(clock));
  const foliage=studio&&(key==='forest'||key==='jungle');
  const coated=geometry.hasAttribute('_finish');
  material.customProgramCacheKey=()=>`riverlands:${city}:${!!tag}:${studio}:${falls}:${lit}:${lantern}:${foliage}:${coated}:${birds}`;
  material.onBeforeCompile=shader=>{
    // At tree scale a whole atlas brush mark would read as a dark stain.
    if(foliage)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      diffuseColor.rgb*=mix(vec3(.76),texture2D(map,vMapUv).rgb,.26);`);
    if(tag){
      shader.uniforms.miniatureTime=clock;
      shader.vertexShader='attribute vec2 motionTag;uniform float miniatureTime;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(birds?flight:winds));
    }
    if(falls){
      // Flow is locked to the curtain; foam moves separately along its foot.
      shader.vertexShader='varying vec3 cascade;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        cascade=vec3(position.xy,step(8.5,motionTag.x));
        #include <project_vertex>`);
      shader.fragmentShader='uniform float miniatureTime;varying vec3 cascade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float streak=cascade.x*5.3+.26*sin(cascade.y*.64+miniatureTime*2.1);
        float fall=cascade.y*.77+miniatureTime*4.2;
        float threads=sin(streak+1.7*sin(streak*1.61))*.55+sin(streak*2.87)*.45;
        float glints=smoothstep(.16,.95,threads)*(.61+.39*sin(fall+streak*1.17));
        float mist=1.-smoothstep(.6,3.7,cascade.y+.6*threads);
        diffuseColor.rgb+=cascade.z*vec3(.38,.49,.55)*(glints+.6*mist);
      `);
    }
    facade(shader,coated,sky);
    if(lit||lantern)illuminate(shader,lantern);
    if(city)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Cool reflected sky on shaded facades, warmer light on roof edges.
      float roofFace=smoothstep(.45,.95,dot(normal,vec3(0.,.8,.6)));
      float cityKey=smoothstep(-.38,.82,dot(normal,normalize(vec3(-.64,.74,.2))));
      outgoingLight+=diffuseColor.rgb*mix(vec3(.065,.095,.15),vec3(.33,.255,.16),cityKey)
        *mix(.82,1.16,roofFace)*(1.-.71*skyState.y)*(1.-skyState.z*.42);
      #include <opaque_fragment>`);
    else if(!studio)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*mix(vec3(1.,.92,.82),vec3(.14,.23,.51),skyState.y)
        *(.21+.49*max(0.,dot(normal,vec3(-.55,.28,.77))))*(1.-skyState.z*.29);
      #include <opaque_fragment>`);
  };
  return mesh;
}

// Map the authored root to ground level relative to the mid-LOD crown pivot.
function canopyGeometry(mesh,key){
  const pine=key==='forest',g=mesh.geometry;
  if(pine)g.scale(.079,.052,.079);
  else g.scale(.108,.114,.108);
  g.translate(0,-crownPivot[key],0);
  // Bake shade and sunlit leaf tips into the authored canopy once. The
  // foliage shares the original vertex format, atlas budget and draw call.
  const colors=g.getAttribute('color'),p=g.getAttribute('position');
  for(let i=0;i<colors.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const crown=Math.min(1,Math.max(0,pine?y*1.16:y*.48+.47));
    const light=.77+.42*crown+.11*Math.sin(x*18+z*13+y*8)*Math.cos(z*19-y*15);
    const leaf=colors.getY(i)>colors.getX(i);
    const shade=leaf?light:1;
    colors.setXYZ(i,Math.min(1,colors.getX(i)*1.94*shade*(leaf?.91+.26*crown:1)),
      Math.min(1,colors.getY(i)*(pine?1.82:1.48)*shade),
      Math.min(1,colors.getZ(i)*2.06*(leaf?1.1-.17*crown:1)));
  }
  // Sort once on decode. A single index range toggles all fine sprays,
  // lianas and buttresses without another mesh, material or draw call.
  const fringe=g.getAttribute('_fringe');
  if(fringe&&g.index){
    const core=[],fine=[],ids=g.index.array;
    for(let i=0;i<ids.length;i+=3){
      const list=fringe.getX(ids[i])>.5?fine:core;
      list.push(ids[i],ids[i+1],ids[i+2]);
    }
    g.userData.coreCount=core.length;
    g.setIndex(core.concat(fine));
    g.deleteAttribute('_fringe');
  }
  g.userData.canopy=key;
  g.computeBoundingSphere();
  mesh.material.map.image.close();mesh.material.map.dispose();mesh.material.dispose();
  return g;
}

// The source atlases batch many tiles in one non-indexed mesh. Collapse just
// the triangles being replaced, preserving the draw call, UVs and depth data.
function mask(entry,on){
  if(!entry.geometry)return;
  if(!!entry.masked===on)return;
  const {geometry,start,end}=entry;
  if(!geometry.index){
    const count=geometry.attributes.position.count;
    const ids=count>65535?new Uint32Array(count):new Uint16Array(count);
    for(let i=0;i<count;i++)ids[i]=i;
    geometry.setIndex(new THREE.BufferAttribute(ids,1).setUsage(THREE.DynamicDrawUsage));
  }
  const index=geometry.index;
  for(let i=start;i<end;i++)index.array[i]=on?start:i;
  // Off-camera chunks may not reach the GPU for many turns. Coalesce writes
  // rather than retaining one queued upload range per visit to a tile.
  const range=index.updateRanges[0];
  if(range){
    const lo=Math.min(range.start,start),hi=Math.max(range.start+range.count,end);
    range.start=lo;range.count=hi-lo;
  }else index.addUpdateRange(start,end-start);
  index.needsUpdate=true;
  entry.masked=on;
}

function facing(r,t,key){
  if(key==='furrows'||key==='harvester'){
    const stagger=Math.sin(t.id*7.31+(t.variant??0)*.613);
    return key==='furrows'?3.13*stagger:-.42+.56*stagger;
  }
  if(key==='open-pit')return .38*Math.sin(t.id*3.87);
  if(key==='farm'){
    // Keep the farmhouse on the outer edge of adjoining fields.
    const east=!!adjoiningFarm(r.index,t,0),west=!!adjoiningFarm(r.index,t,3);
    if(east!==west)return east?1.06:-.29;
    return ((t.variant??t.id)%7-3)*.14;
  }
  if(!ports.has(key)&&key!=='canal'&&key!=='aqueduct')return 0;
  for(let i=0;i<6;i++){
    const [dq,dr]=DIRECTIONS[i],near=r.index.get(`${t.q+dq},${t.r+dr}`);
    if(!near||near.hidden)continue;
    if(ports.has(key)?!isWater(near):isWater(near)||key==='aqueduct'&&(near.river||near.terrain==='mountain')){
      return i*Math.PI/3-(ports.has(key)?Math.PI/2:0);
    }
  }
  return 0;
}

function roofRise(r,t,{peaks,halfCell},scale,y){
  // Only on static rebuilds. Cities are axis aligned; the back corner of
  // each cell bounds its projected roof even when the board turns.
  const p=r.position(t),{s,c}=r.viewAngle;
  const x=p.x+(r.renderOffset||0)-Math.sign(s)*halfCell*scale,z=p.y-Math.sign(c)*halfCell*scale;
  const base=r.screen(t).y;
  let top=base;
  for(let i=0;i<peaks.length;i+=3){
    top=Math.min(top,r.project(x+peaks[i]*scale,z+peaks[i+2]*scale,y+peaks[i+1]*scale).y);
  }
  return (base-top)/r.zoom;
}

function seat(r,t,key,width,shape,resource){
  const {x,y:z}=r.position(t),box=shape.boundingBox;
  const original=shape.userData.span;
  const w=original?.[0]??box.max.x-box.min.x,d=original?.[2]??box.max.z-box.min.z;
  const span=t.naturalWonder?Math.max(w,d):w;
  const scale=Math.min(miniatureScaleLimit(key),width/span);
  const ground=r.heightAt(t);
  let h=ground;
  if(!isWater(t)&&!resource&&!shape.userData.fieldProps&&key!=='machu_picchu'){
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      h=Math.max(h,Math.min(ground+1.6,r.surfaceHeight(x+width*.34*Math.cos(a),z+width*.26*Math.sin(a))));
    }
  }
  const angle=facing(r,t,key);
  const matrix=new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(scale,scale,scale));
  if(resource&&!isWater(t)){
    // Unlike buildings, resource clusters have no retaining walls. Fit a
    // tangent plane to the cluster's footprint without tipping stems or legs.
    const d=width*.32;
    matrix.elements[1]=scale*(r.surfaceHeight(x+d,z)-r.surfaceHeight(x-d,z))/(2*d);
    matrix.elements[9]=scale*(r.surfaceHeight(x,z+d)-r.surfaceHeight(x,z-d))/(2*d);
  }
  const inset=t.naturalWonder&&t.terrain==='mountain'?1.18:0;
  matrix.setPosition(x+(r.renderOffset||0),h+.08-inset,z);
  return {id:t.id,matrix,depth:z*.8+h*.6+scale*(.8*box.max.z+.36*box.max.y),
    cityRise:shape.userData.skyline?roofRise(r,t,shape.userData.skyline,scale,h+.08-inset):0};
}

export class Riverlands{
  constructor(renderer){
    this.renderer=renderer;
    this.structures=new Map();
    this.resources=new Map();
    this.models=new Map();
    this.trains=new Map();
    this.trees=new Map();
    this.pending=new Set();
    this.failed=new Set();
    this.batches=new Map();
    this.masks=new Set();
    this.depths=new Map();
    this.cityRises=new Map();
    this.roofHeights=new Map();
    this.attachments=new Map();
    this.streets=new Streetscape();
    this.wayside=new Wayside(this);
    this.clock={value:0};
    this.sites=new Map();this.runways=new Map();
    this.variants=new Set();
  }

  loadRelief(){
    if(this.reliefRequested)return;
    this.reliefRequested=true;
    const ticket='relief-miniatures';
    this.pending.add(ticket);
    new GLTFLoader().loadAsync('/assets/relief-miniatures.glb').then(({scene})=>{
      const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.93,flatShading:true});
      for(const mesh of scene.children){
        const g=mesh.geometry;
        g.userData.span=mesh.userData.span;
        g.computeBoundingBox();g.computeBoundingSphere();
        this.models.set('distant:shape:'+mesh.name,{geometry:g,material});
      }
      this.renderer.dirty=true;
    }).catch(error=>{
      this.failed.add(ticket);console.warn('Plot relief unavailable',error);
    }).finally(()=>this.pending.delete(ticket));
  }

  // Share the geometry and atlas. A plain material has no blade rotation,
  // beacon, lit windows or running machinery when the plot leaves sight.
  memory(key){
    const id='memory:'+key;
    if(!this.models.has(id)){
      const source=this.models.get(key),material=source.material.clone();
      material.color.multiplyScalar(.84);
      this.models.set(id,{geometry:source.geometry,material});
    }
    return id;
  }

  stage(key,name){
    const id=name+':'+key;
    if(!this.models.has(id))this.models.set(id,buildStage(this.models.get(key),key,name,this.renderer.sky.state));
    this.variants.delete(id);this.variants.add(id);
    return id;
  }

  placeFire(t,site,key){
    const r=this.renderer;
    for(const point of this.models.get(key).geometry.userData.fires||[]){
      if(!this.models.has('embers')){
        const material=hearthMaterial();
        material.uniforms.clock=this.clock;
        const geometry=new THREE.PlaneGeometry(16,20).rotateX(-Math.asin(.6)).translate(0,3.2,-2.4);
        this.models.set('embers',{geometry,material});
      }
      const v=new THREE.Vector3(...point).applyMatrix4(site.matrix);
      const scale=Math.min(1.33,site.matrix.getMaxScaleOnAxis()*1.25);
      const matrix=new THREE.Matrix4().makeScale(scale,scale,scale).setPosition(v);
      if(!this.sites.has('embers'))this.sites.set('embers',[]);
      this.sites.get('embers').push({id:t.id,matrix});
      if(r.inView(t,0))this.animated=true;
    }
  }

  beginRoutes(){
    for(const m of this.trains.values())m.visible=false;
  }
  endRoutes(){
    for(const [key,m] of this.trains)if(!m.visible){
      m.removeFromParent();this.trains.delete(key);
    }
  }
  freight(id,cycle,x,z,heading){
    const r=this.renderer,model=this.models.get('train');
    if(!model){this.request('train');return false;}
    const key=cycle+':'+id,dx=Math.cos(heading),dz=Math.sin(heading);
    const h=n=>r.surfaceHeight(x+dx*n,z+dz*n);
    const h0=h(-8),h1=h(8);
    if(!Number.isFinite(h0+h1))return false;
    let m=this.trains.get(key);
    if(!m){
      m=new THREE.Mesh(model.geometry,model.material);
      m.name='Trade service';m.receiveShadow=true;
      r.worldSprites.group.add(m);this.trains.set(key,m);
    }
    // Share the locomotive geometry, but use the route's own progress. Tag 17
    // only moves decorative instanced trains, never the simulation's merchant.
    m.visible=true;m.rotation.order='YXZ';m.rotation.y=-heading;
    m.rotation.z=Math.atan2(h1-h0,16);
    m.scale.setScalar(TRAIN_SCALE);
    m.position.set(x+cycle*(r.cameraBounds?.period||0),Math.max(h(0),(h0+h1)/2)+.49,z);
    return true;
  }
  request(key){
    if(this.pending.has(key)||this.failed.has(key)||!catalog.has(key))return;
    this.pending.add(key);
    const r=this.renderer;
    loadRiverland(key,key==='birds'?this.renderer.treeClock:this.clock,false,this.renderer.sky?.state).then(mesh=>{
      if(key==='forest'||key==='jungle'){
        const g=canopyGeometry(mesh,key);
        this.trees.set(key,g);
        const seen=new Set(),replacement=g.clone();
        const terrain=[r.terrainGroup,...Array.from(r.worldCopies.values(),root=>root.children[0])];
        for(const group of terrain)for(const tree of group.children){
          if(!tree.isInstancedMesh||tree.geometry.userData.canopy!==key)continue;
          seen.add(tree.geometry);
          tree.geometry=replacement;
          // A previous frame may have drawn only the visible prefix.
          tree.count=tree.instanceMatrix.count;
          tree.computeBoundingSphere();
        }
        for(const old of seen)old.dispose();
        r.cullKey=null;r.gpu.shadowMap.needsUpdate=true;
      }else{
        this.models.set(key,mesh);
        if(key==='outpost'||key==='tunnel')r.cullKey=null;
      }
      r.dirty=true;
    }).catch(error=>{
      this.failed.add(key);
      if(!['forest','jungle','tunnel'].includes(key))this.loadRelief();
      console.warn(`Detailed model unavailable for ${key}:`,error);
    }).finally(()=>this.pending.delete(key));
  }

  canopy(key,fallback){
    if(this.trees.has(key))return this.trees.get(key).clone();
    const g=fallback();
    g.userData.canopy=key;
    return g;
  }

  begin(){
    this.sites.clear();this.runways.clear();this.depths.clear();this.cityRises.clear();this.roofHeights.clear();this.attachments.clear();
    this.streets.sites.clear();
    this.previousRamparts=this.streets.ramparts.size;
    this.streets.ramparts.clear();
    this.wayside.sites.clear();
    this.nextMasks=new Set();
    this.animated=false;
  }

  placeAttachments(tile,city){
    if(!city||city.remembered)return;
    const keys=uniqueCityKeys(city);
    if(!keys.length)return;
    const r=this.renderer,p=r.position(tile),walled=!!cityWallTier(city);
    const slots=cityAttachmentSlots(keys.length,walled);
    for(const [i,key] of keys.entries()){
      const gate=!!BUILDINGS[key]?.wallLevel;
      if(!catalog.has(key))continue;
      const model=this.models.get(key);
      if(!model){this.request(key);continue;}
      // Use the same slot order and lateral limits as the painted fallback.
      // A gate straddles the front of the existing wall, never a second plot.
      const box=model.geometry.boundingBox,slot=slots[i];
      const halfWidth=Math.max(-box.min.x,box.max.x);
      const size=Math.min(slot.width/(2*halfWidth),(gate?20:13)/(box.max.z-box.min.z),
        (gate?25:15)/box.max.y);
      // Follow the two front edges of the hex; checking only X lets the
      // outside corner of a second annex protrude into the neighboring plot.
      const edge=35-(Math.abs(slot.offsetX)+halfWidth*size)/Math.sqrt(3);
      const setback=keys.length===1?Infinity:edge-box.max.z*size-.35;
      const x=p.x+slot.offsetX,z=p.y+Math.min(gate?21.42:walled?15.2:20.6,setback);
      const matrix=new THREE.Matrix4().makeScale(size,size,size);
      matrix.setPosition(x+(r.renderOffset||0),r.surfaceHeight(x,z)+.34,z);
      if(!this.attachments.has(tile.id))this.attachments.set(tile.id,new Set());
      this.attachments.get(tile.id).add(key);
      const level=Math.max(cityBodyCondition(city),gate&&city.walls<(city.wallMax||100)*.7?city.walls<=0?2:1:0);
      const id=level?this.stage(key,level===2?'ruin':'damaged'):key;
      if(!this.sites.has(id))this.sites.set(id,[]);
      this.sites.get(id).push({id:tile.id,matrix});
    }
  }

  // A new institution occupies the near corner, leaving the district's own
  // silhouette visible even after a research or industrial modernization.
  placeInstitution(t,key){
    const item=t.district.stage;
    if(!item||item===key||item===t.district.item||!catalog.has(item))return;
    const model=this.models.get(item);
    if(!model){this.request(item);return;}
    const r=this.renderer,p=r.position(t),b=model.geometry.boundingBox;
    const a=Math.max(Math.abs(b.min.x),b.max.x),d=Math.max(Math.abs(b.min.z),b.max.z);
    const size=Math.min(6.5/a,5.6/d,10/b.max.y);
    const x=p.x+13,z=p.y+17;
    const matrix=new THREE.Matrix4().makeScale(size,size,size);
    matrix.setPosition(x+(r.renderOffset||0),isWater(t)?r.heightAt(t):r.surfaceHeight(x,z)+.24,z);
    if(!this.sites.has(item))this.sites.set(item,[]);
    this.sites.get(item).push({id:t.id,matrix});
  }

  place(t,unique,city){
    const model=this.detail(t,unique,city);
    return model||this.renderer.streetClearance&&distantPlot(this,t);
  }
  detail(t,unique,city){
    const r=this.renderer;
    if(t.hidden)return;
    const far=!['waterpark','airport'].includes(t.district?.item)&&r.zoom<(t.cityId!=null?1.03:t.camp?1.6:MODEL_ZOOM),memory=t.visible===false;
    if(memory){
      // Only the projected district stage or recorded city appearance may
      // inform this model. Ignore other live information about the owner.
      city=null;
      if(t.construction&&!t.district)return;
    }
    if(!memory&&r.zoom>=TREE_ZOOM&&['forest','jungle'].includes(t.feature)&&!this.trees.has(t.feature))this.request(t.feature);
    if(!memory&&r.zoom>=TREE_ZOOM&&r.mapFx.contact>0&&t.feature==='forest'&&t.terrain==='grass'&&!t.hill&&!this.trees.has('jungle'))this.request('jungle');
    if(t.village||t.fort||t.depot)return;
    if((t.camp&&!far)||(!t.camp&&!memory&&t.tunnel&&t.terrain==='mountain')){
      if(r.zoom<1.6)return;
      if(t.camp){
        const p=r.position(t);
        return this.wayside.add('outpost',t,p.x,p.y,r.heightAt(t)+.26)?'outpost':null;
      }
      for(const {x,z,yaw} of tunnelMouths(r,t)){
        if(!this.wayside.add('tunnel',t,x,z,r.surfaceHeight(x,z)+.26,yaw))return;
      }
      return 'tunnel';
    }
    const facility=this.structures.get(t.id),resource=r.showResources&&this.resources.get(t.id);
    let key,width,entry,stage;
    const density=t.district||t.construction?structureDensity(r.index,t):0;
    const siteWork=!memory&&t.construction&&!t.district?t.construction:null;
    if(t.camp){key='outpost';width=31;}
    else if(siteWork){
      stage=siteWork.stage==='building'?'building':'started';
      key=precinctKey(siteWork)||siteWork.item;
      if(far||!catalog.has(key)&&!['barracks','missilesilo'].includes(key)){
        key=stage==='building'?'construction':'survey';
        stage=null;
      }
      width=worksiteWidth(siteWork,density);
      entry=facility;
    }else if(t.naturalWonder){
      if(!NATURAL_WONDERS[t.naturalWonder]||!catalog.has(t.naturalWonder))return;
      key=t.naturalWonder;
      width=isWater(t)?51:t.terrain==='mountain'?56:53;
    }else if(t.district?.kind==='wonder'){
      key=t.district.item;
      if(!catalog.has(key))return;
      width=paintedStructureSize('wonder',key,density).width;
    }else if(t.cityState){key='cityState';width=47;}
    else if(t.ruin){key='ruin';width=37;}
    else if(unique){
      if(!catalog.has(unique))return;
      key=unique;width=paintedStructureSize('district',key,density).width;
      if(cityBodyCondition(city))stage='damaged';
    }else if(t.district?.item==='waterpark'){
      const frame=t.district.stage||districtStage('waterpark',city);
      key=PARK_FRAMES.includes(frame)?frame:'waterpark';width=parkPlacement(key,density).width;
    }else if(['barracks','missilesilo'].includes(t.district?.item)){
      key=t.district.item;width=density===2?35:43;
    }else if(t.district?.item==='aqueduct'){
      key='aqueduct';width=aqueductWidth(density);
    }else if(t.district?.item==='airport'){
      const frame=t.district.stage||districtStage('airport',city);
      key=frame==='hangar'||frame==='terminal'?frame:'airport';
      if(key!=='airport'&&!this.models.has(key)){
        this.request(key);
        key='airport';
      }
      width=airfieldWidth(density);
    }else if(t.improvement&&catalog.get(t.improvement)?.group==='城邦改良'){
      key=t.improvement;width=37;
    }else if(facility){
      if(memory&&t.cityId!=null&&!facility.remembered)return;
      entry=facility;
      if(facility.condition)stage=facility.condition===2?'ruin':'damaged';
    }else if(t.district||t.cityId!=null||t.improvement)return;
    else if(resource)entry=resource;
    else if(t.archaeology){key=t.archaeology==='shipwreck'?'shipwreck':'archaeology';width=26;}
    else return;
    if(!siteWork&&t.pillaged&&t.district?.kind!=='wonder'&&(t.improvement||t.district))stage='ruin';
    if(entry&&!siteWork)({key,width}=entry);
    if(key==='farm'||key==='mine'){
      const era=memory?0:civilizationEra(r.game.players[t.owner]);
      if(key==='mine'&&era>=4){
        key=era>=5?'open-pit':'steam-mine';
        if(key==='open-pit')width=31;
      }
      if(key==='farm'&&!stage&&!far&&!memory){
        const neighbors=DIRECTIONS.map((_,i)=>adjoiningFarm(r.index,t,i)).filter(Boolean);
        const crop=fieldCrop(t),inner=neighbors.some(n=>n.id<t.id);
        // Scattered farmsteads in long belts; never put two interior yards
        // side by side or switch their placement when the camera moves.
        const rank=n=>Math.sin(n.id*9.61+(n.variant??0)*.17);
        const yard=!t.hill&&!crop&&neighbors.length>=3&&rank(t)>.85&&neighbors.every(n=>rank(t)>rank(n));
        const terrace=r.reliefProfiles.get(t.id)?.terrace;
        if(terrace||inner&&!yard){
          if(era>=5&&t.id%5===0&&!crop&&!t.hill)key='harvester';
          else if(crop||Math.sin(t.id*73.15)>.07&&neighbors.length>2){
            // An uninterrupted crop plot needs no repeated sheaves of
            // wheat in the middle of a flooded paddy or a fruit orchard.
            if(entry)this.nextMasks.add(entry);
            const p=r.position(t);
            this.depths.set(t.id,p.y*.8+r.heightAt(t)*.6);
            this.streets.crops(r,t,terrace?'terrace':'plot');
            if(r.zoom>=1.65&&r.inView(t,0))this.animated=true;
            return;
          }else key='furrows';
        }
      }
    }
    if(!siteWork&&t.district?.item==='theater'&&(t.district.stage==='archaeological_museum'||city?.buildings?.includes('archaeological_museum'))&&
       ['amphitheater','museum','theater'].includes(key))key='archaeological_museum';
    // The flat atlas only knows the preceding tier. Resolve the actual
    // district here and leave its atlas visible until the new mesh is ready.
    if(!far&&!siteWork&&!t.district?.variant&&['campus','theater','barracks'].includes(t.district?.item)){
      const upgrade=t.district.stage||districtStage(t.district.item,city);
      if(['datacenter','mediahub','cybercommand'].includes(upgrade)){
        if(this.models.has(upgrade))key=upgrade;
        else this.request(upgrade);
      }
    }
    const special=key==='barracks'||key==='missilesilo';
    if(special){
      const fallback='distant:shape:'+key;
      if(!this.models.has(fallback))this.models.set(fallback,militaryDistrict(key,false));
    }
    if(far&&!special)this.loadRelief();
    let id=far?'distant:shape:'+key:key;
    if(!this.models.has(id)&&!far){
      this.request(key);
      id='distant:shape:'+key;
    }
    const model=this.models.get(id);
    if(!model)return;
    const detailed=id===key;
    if(entry&&detailed&&!memory)this.nextMasks.add(entry);
    if(t.district||siteWork||t.cityId!=null)width=miniatureWidth(key,width,density);
    if(key==='furrows')width*=.91+.085*Math.sin(t.id*42.39);
    const site=seat(r,t,key,width,model.geometry,!!entry&&entry===resource);
    if(t.district?.variant&&!siteWork&&detailed&&!memory&&!stage&&r.zoom>=TREE_ZOOM){
      if(precinctKey(t.district)===key)this.placeInstitution(t,key);
      else this.streets.district(r,t,site);
    }
    if(!siteWork&&detailed&&!memory&&activeFarm(t))this.streets.crops(r,t,key,site);
    if(detailed&&!memory&&!stage&&!siteWork&&r.zoom>=TREE_ZOOM&&isWater(t)&&
      (key==='harbor'||key==='shipyard'||key==='seaport'))this.streets.gangway(r,t,key,site);
    if(stage&&detailed){
      id=this.stage(key,stage);
      if(!memory)this.placeFire(t,site,id);
    }else if(stage&&!detailed){
      site.matrix.scale(new THREE.Vector3(1,stage==='ruin'?.48:.78,1));
      site.tint=stage==='ruin'?0x7d6b5d:0xbb9c84;
    }
    if(memory&&detailed&&!stage)id=this.memory(key);
    if(site.cityRise&&!memory&&detailed){
      this.cityRises.set(t.id,site.cityRise);
      this.placeAttachments(t,r.citiesById.get(t.cityId));
    }
    if(id==='mine'&&r.structureLightingTrial){
      site.tint=({snow:0xdaf0ff,tundra:0xe1efff,desert:0xffdfae,grass:0xefffd7})[t.terrain];
    }
    if(t.district?.item==='airport'&&!memory){
      // Local coordinates in aviation.py. Keep the enlarged wings on the
      // runway side of the hangar doors, including when the LOD changes.
      const e=site.matrix.elements;
      this.runways.set(t.id,{unit:e[0],y:e[13]+airfield.y*e[5],x:airfield.x*e[0],z:airfield.z*e[0],span:airfield.span*e[0]});
    }
    if(!memory&&(t.cityId!=null||t.district||t.improvement||t.fort)){
      const e=site.matrix.elements;
      this.roofHeights.set(t.id,e[13]+model.geometry.boundingBox.max.y*e[5]);
    }
    if(detailed&&!memory)this.depths.set(t.id,site.depth);
    if(!this.sites.has(id))this.sites.set(id,[]);
    this.sites.get(id).push(site);
    if(detailed&&!memory&&!stage&&(key==='lighthouse'||model.geometry.hasAttribute('motionTag'))&&r.inView(t,0))this.animated=true;
    return id;
  }

  finish(){
    if(this.previousRamparts||this.streets.ramparts.size)updateWallRearHealth(this.renderer);
    for(const e of this.masks)if(!this.nextMasks.has(e))mask(e,false);
    for(const e of this.nextMasks)mask(e,true);
    this.masks=this.nextMasks;
    this.sync(this,'riverlands');
    this.sync(this.streets,'street');
    this.sync(this.wayside,'wayside');
    // Evict cold cut meshes, never the shared GLB atlas or a visible batch.
    for(const key of this.variants){
      if(this.variants.size<=24)break;
      if(this.sites.has(key)||this.wayside.sites.has(key))continue;
      for(const layer of [this,this.wayside]){
        const batch=layer.batches.get(key);
        if(batch){batch.removeFromParent();batch.dispose();layer.batches.delete(key);}
      }
      const {geometry,material}=this.models.get(key);
      geometry.dispose();material.dispose();
      this.models.delete(key);this.variants.delete(key);
    }
  }

  sync(layer,prefix){
    const r=this.renderer,group=r.worldSprites.group;
    let changed=false;
    for(const [key,batch] of layer.batches){
      if(layer.sites.has(key)||!batch.visible)continue;
      batch.visible=false;batch.count=0;changed=true;
    }
    for(const [key,sites] of layer.sites){
      let batch=layer.batches.get(key);
      if(!batch||batch.instanceMatrix.count<sites.length){
        if(batch){
          group.remove(batch);
          const light=batch.beacon;
          if(light){light.geometry.dispose();light.material.dispose();light.dispose();}
          batch.dispose();
        }
        const {geometry,material}=layer.models.get(key);
        batch=new THREE.InstancedMesh(geometry,material,Math.max(4,sites.length*2));
        batch.receiveShadow=true;
        batch.castShadow=!key.startsWith('ears:')&&!['train','birds','shuttle','embers'].includes(key);
        batch.name=prefix+':'+key;
        if(key==='lighthouse'){
          batch.beacon=beacon(this.clock,batch.instanceMatrix.count);
          batch.beacon.instanceMatrix=batch.instanceMatrix;
          batch.add(batch.beacon);
        }
        layer.batches.set(key,batch);group.add(batch);
      }
      if(batch.count===sites.length&&batch.visible&&batch.placements&&sites.every((s,i)=>
        s.tint===batch.placements[i].tint&&s.matrix.equals(batch.placements[i].matrix)))continue;
      batch.count=sites.length;batch.visible=true;
      if(batch.beacon)batch.beacon.count=batch.count;
      batch.placements=sites;
      sites.forEach((s,i)=>{
        batch.setMatrixAt(i,s.matrix);
        if(key==='mine'||key.startsWith('distant:shape:'))batch.setColorAt(i,new THREE.Color(s.tint??0xffffff));
      });
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
      batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();changed=true;
    }
    if(changed)r.gpu.shadowMap.needsUpdate=true;
  }
}
