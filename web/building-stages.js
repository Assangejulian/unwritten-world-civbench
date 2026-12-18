import * as T from './vendor/three/three.module.js';
import {PRODUCTION} from '/rules.mjs';
import {miniatureScaleLimit} from './structure-layout.js';
import {siteTools} from './site-tools.js';

const mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
const stone=[0x9c8870,0xc2ac89,0xddc9a0,0xaf9372];
const rubble=[0x635043,0x96826e,0x50463d,0x7d6a58,0xb8a088,0x563d2d,0x342e27];

// Clip the local mesh, not the camera image. Keep the original UVs, normals
// and pigment on surviving walls. The shadow and depth passes see the same
// missing courses as the colour pass; no extra clipping shader is needed.
export function buildStage(source,key,stage,sky){
  const g=source.geometry,{position:p,color,uv,normal}=g.attributes;
  const {min,max}=g.boundingBox;
  const surveying=stage==='started',working=surveying||stage==='building',wreck=stage==='ruin';
  const waterworks=key==='dam',spec=PRODUCTION[key];
  const tools=siteTools(key),modern=tools==='tower';
  let seed=731;
  for(const ch of key)seed=(Math.imul(31,seed)+ch.charCodeAt(0))>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const sign=rand()<.5?-1:1,phase=rand()*6.28;
  const h=max.y,w=Math.min(17,(max.x-min.x)*.42),d=Math.min(16,(max.z-min.z)*.42);
  const floor=surveying?Math.min(2.35,h*.15):h*(.49+.13*rand());
  const positions=[],normals=[],colors=[],coords=[],indices=[],rim=[],paint=new Map();
  const cut=new Float32Array(p.count),remap=new Int32Array(p.count).fill(-1);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    if(working){cut[i]=y-floor;continue;}
    // One lost wing in an inhabited building. In ruins leave an offset
    // spine, with lower, broken courses towards the collapsed courtyard.
    const wing=clamp(.47+sign*x/(w*1.37)+z/(d*3.3));
    const noise=Math.sin(phase+x*.64+z*.33)*.076+Math.cos(phase+z*.95-x*.27)*.049;
    const breach=wreck?.59-.42*wing:1.13-.82*wing;
    cut[i]=y-Math.max(.89,h*(breach+noise));
  }
  function vertex(i,j=i,t=0){
    if(i===j&&remap[i]>=0)return remap[i];
    const n=positions.length/3;
    const read=(a,k)=>mix(a.array[i*a.itemSize+k],a.array[j*a.itemSize+k],t);
    for(let k=0;k<3;k++){positions.push(read(p,k));normals.push(read(normal,k));}
    if(uv)coords.push(read(uv,0),read(uv,1));else coords.push(-100,0);
    const soot=working?0:clamp(1+mix(cut[i],cut[j],t)/Math.max(2,h*.27));
    const fade=working?.94:(wreck?.83:.96)*(1-.55*soot);
    const cr=mix(color.getX(i),color.getX(j),t),cg=mix(color.getY(i),color.getY(j),t),cb=mix(color.getZ(i),color.getZ(j),t);
    const grey=(cr*.26+cg*.61+cb*.13),dust=working?.13:wreck?.76:.26;
    colors.push(mix(cr,grey*1.08,dust)*fade,mix(cg,grey*.9,dust)*fade,mix(cb,grey*.73,dust)*fade);
    if(i===j)remap[i]=n;
    else rim.push([positions[n*3],positions[n*3+1],positions[n*3+2]]);
    return n;
  }
  const ids=g.index?.array??Uint32Array.from({length:p.count},(_,i)=>i);
  for(let k=0;k<ids.length;k+=3){
    const a=ids[k],b=ids[k+1],c=ids[k+2];
    if(cut[a]<=0&&cut[b]<=0&&cut[c]<=0){indices.push(vertex(a),vertex(b),vertex(c));continue;}
    if(cut[a]>0&&cut[b]>0&&cut[c]>0)continue;
    const face=[];
    let i=c;
    for(const j of [a,b,c]){
      if((cut[i]>0)!==(cut[j]>0))face.push(vertex(i,j,cut[i]/(cut[i]-cut[j])));
      if(cut[j]<=0)face.push(vertex(j));
      i=j;
    }
    for(let j=2;j<face.length;j++)indices.push(face[0],face[j-1],face[j]);
  }

  // Scaffolding and debris use untextured pigments in the same draw. A
  // sentinel U outside the source atlas distinguishes the added components.
  const normalOf=new T.Vector3(),side=new T.Vector3();
  function face(points,tint){
    if(!paint.has(tint))paint.set(tint,new T.Color(tint));
    const col=paint.get(tint),start=positions.length/3;
    normalOf.subVectors(points[1],points[0]).cross(side.subVectors(points[2],points[0])).normalize();
    for(const v of points){
      positions.push(v.x,v.y,v.z);normals.push(normalOf.x,normalOf.y,normalOf.z);
      colors.push(col.r,col.g,col.b);coords.push(-100,0);
    }
    for(let j=2;j<points.length;j++)indices.push(start,start+j-1,start+j);
  }
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  function beam(a,b,width,tint,depth=width){
    const from=vec(...a),to=vec(...b),dir=to.clone().sub(from).normalize();
    const u=vec(0,0,0).crossVectors(dir,Math.abs(dir.y)>.97?vec(0,0,1):vec(0,1,0)).normalize();
    const v=vec(0,0,0).crossVectors(dir,u).multiplyScalar(depth*.5);
    u.multiplyScalar(width*.5);
    const loop=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>p.clone().addScaledVector(u,s).addScaledVector(v,t));
    const low=loop(from),high=loop(to);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([low[i],low[j],high[j],high[i]],tint);
    }
    face(high,tint);face(low.reverse(),tint);
  }
  const block=(x,y,z,width,height,depth,c)=>beam([x,y,z],[x,y+height,z],width,c,depth);
  const fires=[];
  if(working){
    const wood=modern?0x687579:tools==='platform'?0x564436:0x795034;
    const rail=modern?0xc99745:tools==='platform'?0xb08b5e:0xd0a46b,rope=0x473524;
    // Each clipped triangle contributes a pair of rim points. Span only
    // solid intervals with decking, keeping courtyards and arches open.
    const boards=modern?[0xbcb19a,0x978e7d,0xaaa598]:[0xc79d64,0xb68958,0xd4af79];
    const pitch=surveying?1.41:1.07;
    for(let z=min.z+pitch*.5,row=0;z<max.z;z+=pitch,row++){
      const xs=[];
      for(let i=0;i<rim.length;i+=2){
        const [x0,,z0]=rim[i],[x1,,z1]=rim[i+1];
        if((z0>z)!==(z1>z))xs.push(mix(x0,x1,(z-z0)/(z1-z0)));
      }
      xs.sort((a,b)=>a-b);
      for(let i=1;i<xs.length;i+=2){
        const a=xs[i-1],b=xs[i];
        if(b-a<1.21)continue;
        const f=z-pitch*.46,t=z+pitch*.46,y=floor+.015;
        face([vec(a,y,f),vec(a,y,t),vec(b,y,t),vec(b,y,f)],boards[(row+i)%3]);
      }
    }
    const firstProp=positions.length;
    const top=surveying?3.6:Math.max(5.8,floor+2.3);
    const decks=surveying?0:Math.ceil(top/5.3);
    const curved=['colosseum','temple_of_heaven','pantheon_rome','theater','stadium','borobudur'].includes(key);
    let scaffoldX,scaffoldDepth;
    // Follow the exposed cross section instead of enclosing every building
    // in the same box. Leave one side clear for the main entrance.
    for(const s of [-1,1]){
      const wing=rim.filter(([x])=>x*s>0);
      const reach=wing.reduce((m,[x])=>Math.max(m,s*x),0);
      const radius=surveying?w:Math.min(w+1,Math.max(w*.39,reach+1.2));
      const extent=Math.min(d,Math.max(d*.57,wing.reduce((m,[,,z])=>Math.max(m,Math.abs(z)),0)+.6));
      const bays=Math.max(2,Math.round(2*extent/6.8)),step=extent*2/bays;
      const high=top*(s===sign||surveying?1:.64);
      const xAt=z=>s*(radius-(curved?radius*.44*(z/extent)**2:0));
      if(s===sign){scaffoldX=xAt(0);scaffoldDepth=extent;}
      for(let j=0;j<=bays;j++){
        const z=j*step-extent,x=xAt(z),next=xAt(z+step);
        beam([x,-1.7,z],[x,high+.55,z],surveying?.46:.39,wood);
        if(!j||j===bays)block(x,-.55,z,1.43,1.37,1.38,pick(stone));
        if(j===bays)break;
        if(surveying){beam([x,high,z],[next,high,z+step],.14,rail);continue;}
        for(let l=0;l<decks;l++){
          const y=high*l/decks,y1=high*(l+1)/decks;
          beam([x,y1,z],[next,y1,z+step],.34,rail);
          beam([x,y+.15,z],[next,y1,z+step],.28,wood);
          if(l===decks-1||!(l%2))beam([x,y1-.3,z],[next,y1-.3,z+step],1.27,j%2?0x896241:0x976f46,.23);
        }
      }
      if(!surveying){
        const corner=xAt(extent),inward=corner*.19;
        const pier=(i,y)=>[mix(corner,inward,i/3),y,extent+Math.sin(i*.81)*(curved?3.2:1.36)];
        for(let i=1;i<=3;i++){
          const limit=high*(i===3?.8:1);
          beam(pier(i,-1.5),pier(i,limit+.92),.46,wood);
          for(let j=0;j<decks;j++){
            const y=limit*j/decks,up=limit*(j+1)/decks;
            beam(pier(i-1,y),pier(i,up),.31,rail);
            if((i+j)%2)beam(pier(i,y),pier(i-1,up),.27,wood);
            beam(pier(i-1,up),pier(i,up),.37,wood,1.51);
            beam(pier(i-1,up+.84),pier(i,up+.84),.17,rail);
          }
        }
      }
      // A mason's yard with cut blocks and a stack of unlaid timbers.
      for(let k=0;k<9;k++){
        const woodpile=s<0;
        block(w*.47*s+(k%3-1)*(woodpile?.92:1.73),-.16+Math.floor(k/3)*.72,d*.89,
          woodpile?.84:1.67,.72,woodpile?5.46:2.7,woodpile?(k%2?wood:rail):pick(stone));
      }
    }
    const x=sign*w*.82,z=-d*.58;
    if(surveying){
      for(const s of [-1,1]){
        for(let j=-3;j<=3;j++)block(j*w*.22,.02,s*d*.59,w*.21,1.24,1.54,pick(stone));
        beam([-w,3.6,d*s],[w,3.6,d*s],.16,rail);
      }
      // A survey pennant should not rise above the later scaffold on low sites.
      const flag=Math.min(9,3.84+h*.18);
      beam([x,-1,z],[x,flag,z],.51,wood);
      face([vec(x,flag,z),vec(x+sign*4.73,flag-1,z+.95),vec(x,flag-2.17,z)],0xc23b20);
    }else if(tools==='ramp'){
      // Sledge track: filled earth under closely spaced log rollers.
      const track=(u,v,lift=0)=>[sign*(w*.91-2.73*u)+v,.38+u*floor+lift,d*(.86-1.53*u)];
      for(let j=0;j<16;j++){
        const f=j/16,[a,b,c]=track(f,0);
        block(a,-.71,c,5.4,b+.61,d*.103,0xb19060);
        beam(track(f,-2.56),track(f,2.56),.48,j%2?wood:rail);
      }
      for(const s of [-1,1]){
        beam(track(0,s*2.61),track(1,s*2.61),.49,wood);
        beam(track(.27,s*1.48,.55),track(.53,s*1.48,.55),.57,rail);
        beam(track(.52,s*1.48,.55),track(1,s*.68,.69),.17,rope);
      }
      const [a,b,c]=track(.4,0,1.08);
      block(a,b,c,3.63,1.47,3.47,0xe2cd9f);
    }else if(tools==='platform'){
      // A deck against the scaffold, with a ladder and iron-bound planks.
      const cx=scaffoldX+sign*1.71,span=Math.min(scaffoldDepth,5.4);
      for(const s of [-1,1]){
        const x=cx+s*1.71;
        for(const z of [-span,span])beam([x,-1,z],[x,top+1.36,z],.39,wood);
        for(let j=1;j<=decks;j++){
          const y=top*j/decks;
          beam([x,-.14+y,-span],[x,-.14+y,span],.48,0x484642);
          beam([x,y-top/decks,s*span],[x,y,-s*span],.25,rail);
          block(cx,y-.19,s*span,4.11,.37,.58,wood);
        }
        beam([x,top+1.27,-span],[x,top+1.27,span],.23,rail);
        beam([cx+s*.71,0,span+2.34],[cx+s*.71,top+.76,span],.216,wood);
      }
      for(let j=0;j<5;j++)block(cx+(j-2)*.79,top,0,.766,.21,2*span+1,j%2?0xcaac80:0xb49769);
      for(let y=.81;y<=top;y+=1.11)block(cx,y,span+2.34*(1-y/(top+.76)),1.62,.17,.24,rail);
    }else if(tools==='trestle'||tools==='wheel'){
      const wheel=tools==='wheel',cx=scaffoldX+sign*2.07,cz=d*.06,tip=top+(wheel?2.28:.74),span=3.33;
      for(const s of [-1,1]){
        for(const a of [-1,1]){
          const base=[cx+s*2.44,-1,cz+a*span],head=[cx+s*.26,tip,cz+a*span];
          beam(base,head,.62,wood);
          beam(base,[head[0],tip*.69,cz-a*span],.28,rail);
        }
        beam([cx-2.55,tip,cz+s*span],[cx+2.55,tip,cz+s*span],.55,rail);
      }
      beam([cx,tip,cz-span-.58],[cx,tip,cz+span+.58],.66,wood);
      for(const s of [-1,1])beam([cx,top*.53,cz+s*span],[cx-sign*4.5,top*.53,cz+s*span],.49,rail);
      block(cx-sign*2.27,top*.53,cz,4.7,.26,span*2+.24,0xc79d64);
      if(wheel){
        beam([cx,tip,cz],[cx,top*.53,cz],.18,rope);
        const hub=[cx,top*.61,cz+span+.72];
        const rim=(i,r)=>[cx+Math.cos(i*Math.PI/8)*r,hub[1]+Math.sin(i*Math.PI/8)*r,hub[2]];
        for(let i=0;i<16;i++){
          beam(rim(i,2.62),rim(i+1,2.62),.46,rail,.82);
          if(!(i%2))beam(hub,rim(i,2.62),.24,wood);
        }
        beam([cx,hub[1],cz],hub,.7,wood);
        beam(rim(0,2.62),[cx,tip,cz+span],.168,rope);
      }
    }else{
      const cap=top+7+rand()*5,end=-sign*w*(.38+.41*rand()),endZ=z+d*(.34+.65*rand());
      const ochre=0xf1b039;
      for(const s of [-1,1])beam([x+s*.81,-1,z],[x+s*.81,cap,z],.57,ochre);
      for(let j=0;j<cap-2;j+=2.4)
        beam([x-.81,j,z],[x+.81,j+2.4,z],.23,wood);
      beam([sign*w,cap,z],[x,cap,z],.86,ochre);
      beam([x,cap,z],[end,cap,endZ],.86,ochre);
      beam([x,cap,z],[x,cap+3.8,z],.56,wood);
      beam([end,cap,endZ],[x,cap+3.8,z],.23,rope);
      beam([x,cap+3.8,z],[sign*w,cap,z],.19,rope);
      block(sign*w,cap-1.8,z,2.5,1.8,2.16,wood);
      block(x,cap-2.6,z,3.2,2.6,2.9,ochre);
      block(x,cap-1.88,z+1.49,2.54,1.32,.16,0x31566a);
      const girder=(i,dy)=>[mix(x,end,i/8),cap+dy,mix(z,endZ,i/8)];
      for(let j=0;j<8;j++){
        beam(girder(j,1.35),girder(j+1,1.35),.26,ochre);
        beam(girder(j,0),girder(j+1,1.35),.24,ochre);
      }
      const load=top+1.3;
      beam([end,cap,endZ],[end,load+1.4,endZ],.24,rope);
      for(const s of [-1,1])beam([end,load+1.4,endZ],[end+s*1.5,load,endZ],.18,rope);
      block(end,load-1.21,endZ,3.56,1.23,1.79,0xd6c6a5);
    }
    // The corners of a rectangular scaffold can sit beyond a round plinth.
    // Fit just the temporary works to the inner shelf, never the monument.
    const limit=(spec?.kind==='wonder'?26.8:22.2)/miniatureScaleLimit(key);
    let radius=0;
    for(let i=firstProp;i<positions.length;i+=3)radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));
    if(radius>limit)for(let i=firstProp;i<positions.length;i+=3){
      positions[i]*=limit/radius;positions[i+2]*=limit/radius;
    }
  }else{
    // Lay snapped rafters and chipped lintels on actual fracture vertices,
    // not at a guessed roof height. Only the actively burning state smokes.
    for(let j=0;j<(wreck?53:26)&&rim.length;j++){
      const [x,y,z]=pick(rim),len=.41+rand()*1.57;
      beam([x,y-.31,z],[x+len*Math.cos(j),y+rand()*len,z+len*Math.sin(j)],.42+rand()*.68,pick(rubble));
      if(j%3===0){
        const tip=[x*.45+rand()*2.4,Math.max(.64,y*.28),z*.48];
        beam([x,y,z],tip,.5,pick([0x62371e,0x80583c,0x422e1d]));
        beam([tip[0],.11,tip[2]],tip,1.6,pick(rubble),2.11);
      }
    }
    if(!wreck&&rim.length){
      const hottest=rim.filter(([x,,z])=>sign*x>0&&z>0);
      fires.push(pick(hottest.length?hottest:rim));
    }
    for(let j=0;j<(wreck?6:3);j++){
      const a=sign*(.35+rand()*1.91)+(j>3?Math.PI:0);
      const x=w*.84*Math.sin(a),z=d*.79*Math.cos(a);
      for(let k=0;k<21;k++){
        const u=x+(rand()-.5)*w*.57,v=z+(rand()-.5)*d*.54;
        const size=.36+rand()*1.39,run=rand()*1.8;
        beam([u,-.85,v],[u+run-.86,.41+size*rand(),v+rand()-.45],size,pick(rubble),.4+rand());
      }
      beam([x-3,.62,z],[x+2,1.4,z+2.39],.62,0x3e3025);
      if(!waterworks)beam([x,-.81,z],[x-2,2.23+rand()*2.1,z-.89],.68,0x422f21);
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [name,values,n] of [['position',positions,3],['color',colors,3],['uv',coords,2],['normal',normals,3]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(values,n));
  geometry.setIndex(indices);geometry.computeBoundingBox();
  geometry.userData.fires=fires;
  const material=new T.MeshStandardMaterial({map:source.material.map,vertexColors:true,roughness:.91,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.skyState=sky;
    shader.fragmentShader='uniform vec4 skyState;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        if(vMapUv.x> -90.){
          #include <map_fragment>
        }
      #endif
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*mix(vec3(1.,.92,.82),vec3(.14,.23,.51),skyState.y)
        *(.18+.34*max(0.,dot(normal,vec3(-.55,.28,.77))))*(1.-skyState.z*.29);
      #include <opaque_fragment>`);
  };
  return {geometry,material};
}
