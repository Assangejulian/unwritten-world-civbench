import * as THREE from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {groundShadowRay} from './structure-shadow.js';

const LONG=8,WIDE=4,STRIDE=7,LIMIT=512;
const VERTICES=(LONG+1+5)*(WIDE+1),INDEX_COUNT=(LONG+4)*WIDE*6;
if(VERTICES*LIMIT>65536)throw new Error('Unit shadow batch no longer fits 16-bit indices');
const cellIndices=[0,1,WIDE+1,WIDE+1,1,WIDE+2];

function emitShadowGrid(grid,rows,vertices,indices){
  const remap=new Int16Array(grid.length).fill(-1);
  for(let j=0;j<rows;j++)for(let i=0;i<WIDE;i++){
    const at=j*(WIDE+1)+i;
    // Discard the whole cell, not individual triangles, at fog/water boundaries.
    if(!grid[at]||!grid[at+1]||!grid[at+WIDE+1]||!grid[at+WIDE+2])continue;
    for(const corner of cellIndices){
      const index=at+corner;
      if(remap[index]<0){remap[index]=vertices.length/STRIDE;vertices.push(...grid[index]);}
      indices.push(remap[index]);
    }
  }
}

export function unitShadowFootprint(x,z,height,rx,rz,sun,receiver,tracked=false,contactHalfWidth=0,profile=0,chassis=null){
  const ground=receiver(x,z);
  if(!Number.isFinite(ground)||!(sun[1]>0))return null;
  const ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},length=Math.hypot(ray.x,ray.z);
  if(length<1e-5)return null;
  const [fx,fz]=[ray.x/length,ray.z/length];
  const hit=groundShadowRay(x,z,ground+height,ray,receiver);
  if(!hit)return null;
  const reach=Math.min(34,hit.drop*length);
  const contactOn=tracked||contactHalfWidth>0||chassis;
  const far=reach+(hit.clipped?0:rz*.62),near=-rz,grid=[],vertices=[],indices=[];
  for(let j=0;j<=LONG;j++){
    const u=j/LONG,along=near+(far-near)*u;
    for(let i=0;i<=WIDE;i++){
      const side=i/WIDE*2-1,across=side*rx,px=x+fx*along-fz*across,pz=z+fz*along+fx*across,y=receiver(px,pz);
      grid.push(Number.isFinite(y)?[px,y+.38,pz,along,side,reach,profile||(contactOn?1:0)]:null);
    }
  }
  emitShadowGrid(grid,LONG,vertices,indices);
  // Separate the contact under the horizontal track silhouette from the
  // sun-elongated shadow. The wide part stays centered on the hull.
  const contact=chassis?{x,z,halfWidth:chassis.trackLength,halfDepth:chassis.trackBreadth}:
    contactOn?{x,z:z+.8,halfWidth:contactHalfWidth||14.5,halfDepth:tracked?4.4:4.9}:null;
  if(contact){
    const body=[],angle=chassis?.heading??0,c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<=4;j++)for(let i=0;i<=WIDE;i++){
      const u=i/WIDE*2-1,v=j/4*2-1,a=u*contact.halfWidth,b=v*contact.halfDepth;
      const px=x+a*c-b*s,pz=contact.z+a*s+b*c,h=receiver(px,pz);
      body.push(Number.isFinite(h)?[px,h+.38,pz,u,v,0,2]:null);
    }
    emitShadowGrid(body,4,vertices,indices);
  }
  return {vertices,indices,reach,ground,contact,tip:[x+fx*reach,z+fz*reach],clipped:hit.clipped};
}

// Ships sit on the water; aircraft project a separate soft silhouette from
// the rendered flight pose. Both use the same world sun as land units.
export function surfaceUnitShadowFootprint(x,z,sun,receiver,{kind,height=0,heading=0,large=false,hull=0,keel=false}){
  const sea=kind==='sea'||kind==='transport',ground=receiver(x,z);
  if(!Number.isFinite(ground)||!(sun[1]>0))return null;
  const ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},drop=sea?(large?9:6):Math.min(72,Math.max(0,height));
  const hit=groundShadowRay(x,z,ground+drop,ray,receiver);
  if(!hit||!sea&&hit.clipped)return null;
  const altitude=sea?0:drop/72,drone=kind==='drone';
  // The painted side view only banks slightly. A skinned hull can turn
  // through a full circle and the waterline has to follow it.
  let phi=heading;if(sea&&!keel)phi=Math.max(-.5,Math.min(.5,Math.atan(Math.tan(phi))));
  const cosine=Math.cos(phi),sine=Math.sin(phi);
  const rx=sea?(hull||(large?19:14)):drone?6+altitude*4:(large?15:12)+altitude*4;
  const rz=sea?(large?8.4:6.1):drone?5+altitude*4:(large?13:10)+altitude*4;
  const [cx,cz]=sea?[x+(hit.x-x)*.56,z+(hit.z-z)*.56]:[hit.x,hit.z];
  const mode=sea?3:drone?5:4,grid=[],vertices=[],indices=[];
  for(let j=0;j<=WIDE;j++)for(let i=0;i<=WIDE;i++){
    const u=i/WIDE*2-1,v=j/WIDE*2-1,px=cx+u*rx*cosine-v*rz*sine,pz=cz+u*rx*sine+v*rz*cosine;
    const y=receiver(px,pz);
    grid.push(Number.isFinite(y)?[px,y+(sea?.20:.35),pz,u,v,altitude,mode]:null);
  }
  emitShadowGrid(grid,WIDE,vertices,indices);
  return {vertices,indices,kind,ground,hull:sea?rx:0,reach:Math.hypot(cx-x,cz-z),tip:[cx,cz],clipped:hit.clipped};
}

export class UnitGroundShadows{
  constructor(renderer,sun){
    this.renderer=renderer;this.sun=sun;this.cache=new Map();this.instances=[];this.last=[];
    const geometry=new THREE.BufferGeometry();
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false,
      vertexShader:`attribute vec4 shadowData;varying vec4 shadowUV;
      void main(){shadowUV=shadowData;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      uniforms:{sunStrength:{value:1}},
      fragmentShader:`varying vec4 shadowUV;
      uniform float sunStrength;
      // Convex lobes form a continuous penumbra. Feather by pixel footprint
      // at distance, keeping a small, denser contact directly under the feet.
      float lobe(vec2 uv,vec2 center,vec2 scale,float softness){
        return 1.0-smoothstep(1.0-softness,1.0+softness,length((uv-center)/scale));
      }
      void main(){
        if(shadowUV.w>5.5){
          float reach=max(shadowUV.z,1.0);
          vec2 p=vec2(shadowUV.x/reach,abs(shadowUV.y));
          float aa=min(.36,.5*fwidth(p.y)+fwidth(p.x));
          float pen=.25+.24*clamp(p.x,0.0,1.0)+aa;
          bool mount=shadowUV.w>6.5,carriage=shadowUV.w>7.5;
          float track=carriage?.47:mount?.38:.235;
          float leg=lobe(p,vec2(.22,track),vec2(.289,mount?.218:.188),pen);
          // A little daylight between the ankles, joined by the upper legs.
          leg=max(leg,lobe(p,vec2(.36,0.),vec2(.19,mount?.61:.392),pen));
          vec2 body=carriage?vec2(.41,.68):mount?vec2(.265,.65):vec2(.247,.47);
          float shape=max(leg,lobe(p,vec2(carriage?.37:mount?.45:.61,0.),body,pen));
          shape=max(shape,lobe(p,vec2(mount?.76:.71,0.),vec2(.162,mount?.35:.63),pen));
          shape=max(shape,lobe(p,vec2(.906,0.),vec2(.115,mount?.205:.31),pen));
          float contact=1.0-smoothstep(.02,1.,length(vec2(shadowUV.x/(mount?5.6:3.35),p.y/.92)));
          contact=max(contact,.85*lobe(vec2(shadowUV.x,p.y),vec2(.1,track),vec2(mount?2.4:1.68,mount?.37:.27),.72));
          float fade=smoothstep(-.15,.015,p.x)*(1.-smoothstep(.76,1.,p.y));
          float alpha=1.-(1.-.59*contact)*(1.-.42*shape*fade*sunStrength);
          gl_FragColor=vec4(.030,.042,.059,alpha);return;
        }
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
  begin(){
    this.instances.length=0;this.hits=0;this.solves=0;
    const r=this.renderer;
    this.altitude=r.sky?.altitudeStep??16;
    this.light=[this.sun[0],this.sun[1]*this.altitude/16,this.sun[2]];
    this.mesh.material.uniforms.sunStrength.value=Math.min(1,(r.sun?.intensity??2.5)/2.5);
  }
  add(id,x,z,large,offset,tracked=false,alternate=null,contactHalfWidth=0){
    if(this.instances.length>=LIMIT)return;
    const r=this.renderer,snap=v=>Math.round(v*4)/4;
    x=snap(x);z=snap(z);
    const kind=alternate?.kind??'land',sea=kind==='sea'||kind==='transport',air=kind==='air'||kind==='drone';
    const height=alternate?Math.round(alternate.height*2)/2:0,heading=alternate?Math.round(alternate.heading*16/Math.PI)*Math.PI/16:0;
    const vehicle=tracked||!!alternate?.vehicle;
    const {trackLength,trackBreadth,keel}=alternate??{};
    // Only directional contacts need a new receiver when turning in place.
    const key=[r.terrainRevision??0,r.unitShadowFogRevision??0,this.altitude,x,z,large,tracked,vehicle,kind,height,
      sea||air||trackLength?heading:0,alternate?.hull??0,contactHalfWidth,trackLength,trackBreadth,keel,
      trackLength?r.structureRevision:0].join(':');
    let entry=this.cache.get(id);
    if(entry?.key===key){this.hits++;this.cache.delete(id);}
    else{
      const receiver=(wx,wz)=>{
        const tile=r.tileAtWorld(wx,wz);
        if(!tile||tile.hidden||tile.visible===false)return null;
        const water=isWater(tile);
        if(!air&&water!==sea)return null;
        // The normal .38 bias alone puts the contact below the .48 road.
        return r.surfaceHeight(wx,wz,tile)+(trackLength&&tile.road&&!tile.roadPillaged?.18:0);
      };
      const width=vehicle?Math.min(13,Math.max(6,alternate?.hull||8)):large?6.8:Math.min(4.7,Math.max(2.6,height*.253));
      const footprint=kind==='walker'?unitShadowFootprint(x,z,height,width,large||vehicle?4.9:3,this.light,receiver,false,0,vehicle?8:large?7:6,
          trackLength?{heading,trackLength,trackBreadth}:null)
        :alternate?surfaceUnitShadowFootprint(x,z,this.light,receiver,{kind,height,heading,large,hull:alternate.hull,keel})
        :unitShadowFootprint(x,z,large?24:21,large?8.4:6.6,large?6.4:5.1,this.light,receiver,tracked,contactHalfWidth);
      entry={key,footprint};this.solves++;
    }
    this.cache.set(id,entry);
    if(this.cache.size>LIMIT)this.cache.delete(this.cache.keys().next().value);
    if(entry.footprint?.indices.length)this.instances.push({entry,offset});
  }
  end(){
    const {instances,mesh}=this,geo=mesh.geometry;
    this.stats={casters:instances.length,solves:this.solves,hits:this.hits,triangles:0,vertices:0,updatedBytes:0,samples:instances.slice(0,4).map(({entry,offset})=>({reach:entry.footprint.reach,ground:entry.footprint.ground,tip:[entry.footprint.tip[0]+offset,entry.footprint.tip[1]],clipped:entry.footprint.clipped,contact:entry.footprint.contact,kind:entry.footprint.kind??'land'}))};
    mesh.visible=!!instances.length;
    if(!mesh.visible){this.last=[];geo.setDrawRange(0,0);return;}
    if(this.last.length===instances.length&&instances.every(({entry,offset},i)=>this.last[i].entry===entry&&this.last[i].offset===offset)){
      this.stats.triangles=geo.drawRange.count/3;this.stats.vertices=this.vertexCount;return;
    }
    const slots=2**Math.ceil(Math.log2(instances.length));
    const grow=!this.position||this.position.count<VERTICES*slots;
    const previous=grow?[]:this.last;
    if(grow){
      geo.dispose();
      this.position=new THREE.BufferAttribute(new Float32Array(VERTICES*slots*3),3).setUsage(THREE.DynamicDrawUsage);
      this.params=new THREE.BufferAttribute(new Float32Array(VERTICES*slots*4),4).setUsage(THREE.DynamicDrawUsage);
      this.index=new THREE.BufferAttribute(new Uint16Array(INDEX_COUNT*slots),1).setUsage(THREE.DynamicDrawUsage);
      // Three clears subranges after bufferSubData, but not after first bufferData.
      for(const attribute of [this.position,this.params,this.index])attribute.onUpload(()=>attribute.clearUpdateRanges());
      geo.setAttribute('position',this.position);geo.setAttribute('shadowData',this.params);geo.setIndex(this.index);
    }
    let n=0,k=0,vertexStart=Infinity,vertexEnd=0,indexStart=Infinity,indexEnd=0;
    this.last=instances.map(({entry,offset},i)=>{
      const {vertices,indices}=entry.footprint,prior=previous[i];
      const first=n,firstIndex=k,vcount=vertices.length/STRIDE;
      if(prior?.entry!==entry||prior.offset!==offset||prior.first!==n){
        vertexStart=Math.min(vertexStart,n);vertexEnd=n+vcount;
        for(let v=0;v<vertices.length;v+=STRIDE){
          const at=n+v/STRIDE;
          this.position.setXYZ(at,vertices[v]+offset,vertices[v+1],vertices[v+2]);
          this.params.setXYZW(at,vertices[v+3],vertices[v+4],vertices[v+5],vertices[v+6]);
        }
      }
      if(prior?.first!==n||prior.firstIndex!==k||prior.entry!==entry&&(
        prior.entry.footprint.indices.length!==indices.length||!indices.every((v,j)=>v===prior.entry.footprint.indices[j])
      )){
        indexStart=Math.min(indexStart,k);indexEnd=k+indices.length;
        for(let j=0;j<indices.length;j++)this.index.array[k+j]=n+indices[j];
      }
      n+=vcount;k+=indices.length;
      return {entry,offset,first,firstIndex};
    });
    // Merge ranges with queued writes: a scene may update twice before the GPU reads it.
    const update=(attr,start,end)=>{
      if(start===Infinity)return;
      for(const range of attr.updateRanges){start=Math.min(start,range.start/attr.itemSize);end=Math.max(end,(range.start+range.count)/attr.itemSize);}
      attr.clearUpdateRanges();attr.addUpdateRange(start*attr.itemSize,(end-start)*attr.itemSize);attr.needsUpdate=true;
      this.stats.updatedBytes+=(grow?attr.array.length:(end-start)*attr.itemSize)*attr.array.BYTES_PER_ELEMENT;
    };
    update(this.position,vertexStart,vertexEnd);update(this.params,vertexStart,vertexEnd);update(this.index,indexStart,indexEnd);
    geo.setDrawRange(0,k);this.vertexCount=n;this.stats.vertices=n;this.stats.triangles=k/3;
  }
}
