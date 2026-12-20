import * as THREE from './vendor/three/three.module.js';
import {loadMiniature} from './miniature-loader.js';

const MODEL='/assets/map-3d/016-village.glb',MIN_ZOOM=1.2;

export const loadVillageMesh=()=>loadMiniature(MODEL);

// One depth-tested quad per hearth. Wind, smoke and coals share the map clock;
// no particle objects, texture uploads or independent animation loop.
export function hearthMaterial(){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 local;
      varying float phase;
      void main(){
        local=uv*vec2(16.,20.)-vec2(8.,4.);
        vec4 pos=vec4(position,1.);
        phase=0.;
        #ifdef USE_INSTANCING
          phase=fract(instanceMatrix[3].z*.074)*6.28;
          pos=instanceMatrix*pos;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float phase;
      uniform float clock;
      void main(){
        float t=clock+phase;
        vec2 p=local;
        float smoke=0.;
        for(int i=0;i<6;i++){
          float k=float(i);
          float age=fract(t*.31+k/6.);
          float drift=5.2*age*age+age*sin(t*1.32+k*2.);
          vec2 q=(p-vec2(drift,1.35+12.*age))/vec2(.64+1.8*age,1.56+age);
          smoke+=.115*exp(-dot(q,q))*sin(3.14159*age);
        }
        float flicker=.9+.10*sin(t*6.7)+.07*sin(t*11.1);
        float glow=exp(-dot(p,p)*.19)*flicker;
        p.x+=.29*sin(p.y*2.1+t*4.)*smoothstep(0.,1.9,p.y);
        p.y=(p.y-.52)/flicker;
        float flame=1.-smoothstep(.32,1.22,length(p*vec2(1.+p.y*.32,.68)));
        float heat=max(flame,glow*.56);
        vec3 color=mix(vec3(.85,.76,.65),vec3(2.8,.36,.025),smoothstep(.0,.2,heat));
        color+=vec3(1.,1.3,.26)*flame;
        gl_FragColor=vec4(color,max(smoke,heat));
      }`
  });
}

class VillageModel{
  constructor(mesh){
    this.shape=mesh.geometry;
    this.straw=mesh.material;
    this.straw.map.anisotropy=4;
    // The map sun is behind the roofs. Add warm reflected light to the
    // camera-facing plaster, retaining the baked pigment and contact shadows.
    this.straw.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float fill=clamp(dot(normal,vec3(-.54,.19,.78)),0.,1.);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.89,.78)*(.14+.63*fill);
        #include <opaque_fragment>`);
    };
    this.fire=hearthMaterial();
    // +Z faces the player. Fire pit is 4.25 units in front of the village origin.
    this.plane=new THREE.PlaneGeometry(16,20).rotateX(-Math.asin(.6)).translate(0,7.8,1.05);
    this.sites=[];
  }
  inView(r){
    if(r.viewAngle)return this.sites.some(p=>{
      if(!p.lit)return false;
      const q=r.project(p.x,p.z,p.y);
      return q.x>=-12&&q.x<=r.width+12&&q.y>=-40&&q.y<=r.height+40;
    });
    return this.sites.some(p=>p.lit&&Math.abs(p.x-r.cam.x)*r.zoom<r.width/2+12&&
      Math.abs((p.z-r.cam.y)*.6-p.y*.8)*r.zoom<r.height/2+40);
  }
  sync(r,sites){
    if(sites.length===this.sites.length&&sites.every((p,i)=>p.lit===this.sites[i].lit&&p.equals(this.sites[i])))return;
    this.sites=sites;
    // Both meshes live with the static viewport paint, including wrapped copies.
    if(!this.huts||sites.length>this.huts.instanceMatrix.count){
      const group=r.worldSprites.group,capacity=Math.max(4,sites.length*2);
      if(this.huts){
        group.remove(this.huts,this.hearths);
        this.huts.dispose();this.hearths.dispose();
      }
      this.huts=new THREE.InstancedMesh(this.shape,this.straw,capacity);
      this.huts.name='village-roundhouses';
      this.huts.castShadow=this.huts.receiveShadow=true;
      this.hearths=new THREE.InstancedMesh(this.plane,this.fire,capacity);
      this.hearths.name='village-hearths';
      group.add(this.huts,this.hearths);
    }
    const m=new THREE.Matrix4();
    for(const batch of [this.huts,this.hearths]){
      const points=batch===this.hearths?sites.filter(p=>p.lit):sites;
      batch.visible=!!points.length;batch.count=points.length;
      points.forEach((p,i)=>batch.setMatrixAt(i,m.makeTranslation(p.x,p.y,p.z)));
      batch.instanceMatrix.needsUpdate=true;
      batch.computeBoundingSphere();
    }
    r.gpu.shadowMap.needsUpdate=true;
  }
}

export function placeVillage(r,tile,sites){
  if(tile.hidden||tile.cityState||tile.pillaged)return false;
  if(!r.villageRequested){
    r.villageRequested=true;
    loadVillageMesh().then(mesh=>{
      r.villageModel=new VillageModel(mesh);
      r.dirty=true;
    }).catch(error=>{r.villageModelError=error.message;});
  }
  if(!r.villageModel)return false;
  const {x,y:z}=r.position(tile);
  // The skirt extends below the patio. Seat it on the highest interior ridge,
  // sampling the actual relief triangles rather than changing the tile elevation.
  let height=r.heightAt(tile);
  for(const radius of [8,14])for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    height=Math.max(height,r.surfaceHeight(x+radius*Math.cos(a),z+radius*.78*Math.sin(a)));
  }
  const point=new THREE.Vector3(x+(r.renderOffset||0),height+.06,z);
  point.lit=tile.visible!==false&&r.zoom>=MIN_ZOOM;
  sites.push(point);
  return true;
}
