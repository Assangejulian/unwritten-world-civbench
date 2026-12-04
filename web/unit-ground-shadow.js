import * as THREE from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {groundShadowRay} from './structure-shadow.js';

const LONG=8,WIDE=4,STRIDE=7,VERTICES=(LONG+4)*WIDE*6,LIMIT=512;
const indices=[0,1,WIDE+1,WIDE+1,1,WIDE+2];

export function unitShadowFootprint(x,z,height,rx,rz,sun,receiver,tracked=false,contactHalfWidth=0){
  const ground=receiver(x,z);
  if(!Number.isFinite(ground)||!(sun[1]>0))return null;
  const ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},length=Math.hypot(ray.x,ray.z);
  if(length<1e-5)return null;
  const [fx,fz]=[ray.x/length,ray.z/length];
  const hit=groundShadowRay(x,z,ground+height,ray,receiver);
  if(!hit)return null;
  const reach=Math.min(34,hit.drop*length);
  const contactOn=tracked||contactHalfWidth>0;
  const far=reach+(hit.clipped?0:rz*.62),near=-rz,grid=[],vertices=[];
  for(let j=0;j<=LONG;j++){
    const u=j/LONG,along=near+(far-near)*u;
    for(let i=0;i<=WIDE;i++){
      const side=i/WIDE*2-1,across=side*rx,px=x+fx*along-fz*across,pz=z+fz*along+fx*across,y=receiver(px,pz);
      grid.push(Number.isFinite(y)?[px,y+.38,pz,along,side]:null);
    }
  }
  for(let j=0;j<LONG;j++)for(let i=0;i<WIDE;i++){
    const p=indices.map(n=>grid[n+j*(WIDE+1)+i]);
    // Do not interpolate through the fog boundary or paint onto a water tile.
    if(p.some(v=>v===null))continue;
    for(const v of p)vertices.push(...v,reach,contactOn?1:0);
  }
  // Separate the contact under the horizontal track silhouette from the
  // sun-elongated shadow. The wide part stays centered on the hull.
  const contact=contactOn?{x,z:z+.8,halfWidth:contactHalfWidth||14.5,halfDepth:tracked?4.4:4.9}:null;
  if(contact){
    const body=[];
    for(let j=0;j<=4;j++)for(let i=0;i<=WIDE;i++){
      const u=i/WIDE*2-1,v=j/4*2-1,px=x+u*contact.halfWidth,pz=contact.z+v*contact.halfDepth,h=receiver(px,pz);
      body.push(Number.isFinite(h)?[px,h+.38,pz,u,v,0,2]:null);
    }
    for(let j=0;j<4;j++)for(let i=0;i<WIDE;i++){
      const p=indices.map(n=>body[n+j*(WIDE+1)+i]);
      if(p.every(Boolean))for(const v of p)vertices.push(...v);
    }
  }
  return {vertices,reach,ground,contact,tip:[x+fx*reach,z+fz*reach],clipped:hit.clipped};
}

// Ships sit on the water; aircraft project a separate soft silhouette from
// the rendered flight pose. Both use the same world sun as land units.
export function surfaceUnitShadowFootprint(x,z,sun,receiver,{kind,height=0,heading=0,large=false,hull=0}){
  const sea=kind==='sea'||kind==='transport',ground=receiver(x,z);
  if(!Number.isFinite(ground)||!(sun[1]>0))return null;
  const ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},drop=sea?(large?9:6):Math.min(72,Math.max(0,height));
  const hit=groundShadowRay(x,z,ground+drop,ray,receiver);
  if(!hit||!sea&&hit.clipped)return null;
  const altitude=sea?0:drop/72,drone=kind==='drone';
  let phi=heading;if(sea)phi=Math.max(-.5,Math.min(.5,Math.atan(Math.tan(phi))));
  const cosine=Math.cos(phi),sine=Math.sin(phi);
  const rx=sea?(hull||(large?19:14)):drone?6+altitude*4:(large?15:12)+altitude*4;
  const rz=sea?(large?8.4:6.1):drone?5+altitude*4:(large?13:10)+altitude*4;
  const [cx,cz]=sea?[x+(hit.x-x)*.56,z+(hit.z-z)*.56]:[hit.x,hit.z];
  const mode=sea?3:drone?5:4,grid=[],vertices=[];
  for(let j=0;j<=WIDE;j++)for(let i=0;i<=WIDE;i++){
    const u=i/WIDE*2-1,v=j/WIDE*2-1,px=cx+u*rx*cosine-v*rz*sine,pz=cz+u*rx*sine+v*rz*cosine;
    const y=receiver(px,pz);
    grid.push(Number.isFinite(y)?[px,y+(sea?.20:.35),pz,u,v,altitude,mode]:null);
  }
  for(let j=0;j<WIDE;j++)for(let i=0;i<WIDE;i++){
    const points=indices.map(n=>grid[n+j*(WIDE+1)+i]);
    if(points.every(Boolean))for(const v of points)vertices.push(...v);
  }
  return {vertices,kind,ground,hull:sea?rx:0,reach:Math.hypot(cx-x,cz-z),tip:[cx,cz],clipped:hit.clipped};
}

export class UnitGroundShadows{
  constructor(renderer,sun){
    this.renderer=renderer;this.sun=sun;this.cache=new Map();this.instances=[];this.last=[];this.nextId=0;
    const geometry=new THREE.BufferGeometry();
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false,
      vertexShader:`attribute vec4 shadowData;varying vec4 shadowUV;
      void main(){shadowUV=shadowData;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`varying vec4 shadowUV;
      void main(){
        if(shadowUV.w>2.5){
          vec2 p=abs(shadowUV.xy);
          float height=shadowUV.z;
          if(shadowUV.w<3.5){
            float hull=1.0-smoothstep(.22,1.0,length(vec2(p.x,p.y/(.83+.17*(1.0-p.x)))));
            gl_FragColor=vec4(.020,.044,.061,.61*hull);return;
          }
          float soft=1.0-smoothstep(.10,1.0,length(p));
          float body=(1.0-smoothstep(.08,.31,p.y))*(1.0-smoothstep(.42,1.0,p.x));
          float wings=(1.0-smoothstep(.15,.46,abs(shadowUV.x+.06)+p.y*.18))*(1.0-smoothstep(.27,1.0,p.y));
          float contour=shadowUV.w>4.5?soft:mix(max(body,wings),soft,.22+height*.33);
          gl_FragColor=vec4(.043,.054,.060,contour*mix(.62,.37,height));return;
        }
        if(shadowUV.w>1.5){
          float mask=1.0-smoothstep(.35,1.0,length(shadowUV.xy));
          gl_FragColor=vec4(.045,.060,.053,.76*mask);return;
        }
        float along=shadowUV.x,side=abs(shadowUV.y),reach=shadowUV.z;
        float progress=clamp(along/max(1.0,reach),0.0,1.0);
        bool tracked=shadowUV.w>.5;
        float edge=1.0-smoothstep(.27,1.0,side/(tracked?mix(.89,.41,progress):(.82+.18*progress)));
        float tip=1.0-smoothstep(.62,1.0,progress);
        float start=smoothstep(-3.8,0.75,along);
        float core=1.0-smoothstep(.10,1.0,length(vec2(along/6.0,side)));
        float castAlpha=edge*tip*start*(tracked?.34:.53);
        gl_FragColor=vec4(.045,.060,.053,1.0-(1.0-castAlpha)*(1.0-core*(tracked?0.0:.61)));
      }`});
    this.mesh=new THREE.Mesh(geometry,material);this.mesh.visible=false;this.mesh.frustumCulled=false;
    this.mesh.name='unit-ground-shadows';this.mesh.renderOrder=22;renderer.scene.add(this.mesh);
  }
  begin(){this.instances.length=0;this.hits=0;this.solves=0;}
  add(id,x,z,large,offset,tracked=false,alternate=null,contactHalfWidth=0){
    if(this.instances.length>=LIMIT)return;
    const r=this.renderer,snap=v=>Math.round(v*4)/4;
    x=snap(x);z=snap(z);
    const kind=alternate?.kind??'land',sea=kind==='sea'||kind==='transport',air=kind==='air'||kind==='drone';
    const height=alternate?Math.round(alternate.height*2)/2:0,heading=alternate?Math.round(alternate.heading*16/Math.PI)*Math.PI/16:0;
    const key=[r.terrainRevision??0,r.unitShadowFogRevision??0,x,z,large,tracked,kind,height,heading,alternate?.hull??0,contactHalfWidth].join(':');
    let entry=this.cache.get(id);
    if(entry?.key===key){this.hits++;this.cache.delete(id);}
    else{
      const receiver=(wx,wz)=>{
        const tile=r.tileAtWorld(wx,wz);
        if(!tile||tile.hidden||tile.visible===false)return null;
        const water=isWater(tile);
        if(!air&&water!==sea)return null;
        return r.surfaceHeight(wx,wz);
      };
      const footprint=alternate?surfaceUnitShadowFootprint(x,z,this.sun,receiver,{kind,height,heading,large,hull:alternate.hull})
        :unitShadowFootprint(x,z,large?24:21,large?8.4:6.6,large?6.4:5.1,this.sun,receiver,tracked,contactHalfWidth);
      entry={id:++this.nextId,unitId:id,key,footprint};this.solves++;
    }
    this.cache.set(id,entry);
    if(this.cache.size>LIMIT)this.cache.delete(this.cache.keys().next().value);
    if(entry.footprint?.vertices.length)this.instances.push({entry,offset});
  }
  end(){
    const {instances,mesh}=this,geo=mesh.geometry;
    this.stats={casters:instances.length,solves:this.solves,hits:this.hits,triangles:0,samples:instances.slice(0,4).map(({entry,offset})=>({reach:entry.footprint.reach,ground:entry.footprint.ground,tip:[entry.footprint.tip[0]+offset,entry.footprint.tip[1]],clipped:entry.footprint.clipped,contact:entry.footprint.contact,kind:entry.footprint.kind??'land'}))};
    mesh.visible=!!instances.length;
    if(!mesh.visible){this.last=[];geo.setDrawRange(0,0);return;}
    if(this.last.length===instances.length&&instances.every(({entry,offset},i)=>this.last[i][0]===entry.id&&this.last[i][1]===offset)){
      this.stats.triangles=geo.drawRange.count/3;return;
    }
    this.last=instances.map(({entry,offset})=>[entry.id,offset]);
    const capacity=VERTICES*2**Math.ceil(Math.log2(instances.length));
    if(!this.position||this.position.count<capacity){
      geo.dispose();
      this.position=new THREE.BufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
      this.params=new THREE.BufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position',this.position);geo.setAttribute('shadowData',this.params);
    }
    let n=0;
    for(const {entry,offset} of instances){
      const {vertices}=entry.footprint;
      for(let i=0;i<vertices.length;i+=STRIDE){
        this.position.setXYZ(n,vertices[i]+offset,vertices[i+1],vertices[i+2]);
        this.params.setXYZW(n++,vertices[i+3],vertices[i+4],vertices[i+5],vertices[i+6]);
      }
    }
    for(const attr of [this.position,this.params]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;}
    geo.setDrawRange(0,n);this.stats.triangles=n/3;
  }
}
