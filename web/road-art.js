import * as THREE from './vendor/three/three.module.js';
import {DIRECTIONS,civilizationEra,isWater} from '/rules.mjs';
import {cityOwnerView} from './city-owner-view.js';
import {roadRiverCrossing} from './river-contact.js';
import {addSpatialMeshes} from './spatial-meshes.js';

// Generate a single ground decal mesh per existing spatial batch. Rails, ties,
// dirt and bridge decking share a material and never cast another shadow.
const STEP=2.55,LIFT=.48,JUNCTION=6.4;
const WIDTH={dirt:2.55,rail:2.75,legacy:1.45,avenue:3.31,paved:3.05};
const PAINT={dirt:0,rail:1,legacy:4,avenue:5,paved:6};
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const offset=(p,dir,r)=>({x:p.x+dir.x*r,z:p.z+dir.z*r});
const direction=(a,b)=>{const n=Math.hypot(b.x-a.x,b.z-a.z)||1;return {x:(b.x-a.x)/n,z:(b.z-a.z)/n};};
const center=(renderer,tile)=>{const p=renderer.position(tile);return {x:p.x,z:p.y};};
const routed=t=>t&&!t.hidden&&!t.roadPillaged&&t.road&&!isWater(t);
// Stop each approach on the slope, not at the summit. The road and the
// portal use the same offset even when their neighbour is a wrapped copy.
const MOUTH_RADIUS=23.6;
export function tunnelMouths(r,t){
  const p=center(r,t);
  const mouths=[];
  if(routed(t))for(const [i,[dq,dr]] of DIRECTIONS.entries()){
    const n=r.index.get(`${t.q+dq},${t.r+dr}`);
    if(!routed(n)||n===t)continue;
    const angle=i*Math.PI/3,dir={x:Math.cos(angle),z:-Math.sin(angle)};
    mouths.push({...offset(p,dir,MOUTH_RADIUS),yaw:angle+Math.PI/2});
  }
  return mouths.length?mouths:[{...offset(p,{x:0,z:1},MOUTH_RADIUS),yaw:0}];
}
const cubic=(a,b,c,d,t)=>{
  const s=1-t,A=s*s*s,B=3*s*s*t,C=3*s*t*t,D=t*t*t;
  return {x:a.x*A+b.x*B+c.x*C+d.x*D,z:a.z*A+b.z*B+c.z*C+d.z*D};
};

function roadMaterial(){
  const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 roadPaint; varying vec3 vRoadPaint; varying vec2 vRoadXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadPaint=roadPaint; vRoadXZ=position.xz;');
    shader.fragmentShader='varying vec3 vRoadPaint; varying vec2 vRoadXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=vRoadPaint.x, edge=abs(u), along=vRoadPaint.y, kind=vRoadPaint.z;
      vec2 footprint=max(.5*fwidth(vRoadPaint.xy),vec2(.0001));
      // Static fine grain is world-space: it does not swim when panning.
      vec2 grainCell=floor(vRoadXZ*1.7);
      vec3 h=fract(vec3(grainCell.xyx)*.1031);
      h+=dot(h,h.yzx+33.33);
      float grain=fract((h.x+h.y)*h.z);
      vec3 earth=vec3(.32,.235,.125), shoulder=vec3(.19,.135,.060);
      float tracks=1.0-smoothstep(.09,.25,abs(edge-.39));
      vec3 paint=mix(earth*mix(.86,1.03,tracks),shoulder,smoothstep(.70,1.0,edge));
      if(kind<.5){
        float rut=abs(edge-.39+.038*sin(along*1.1));
        paint*=1.-.18*(1.-smoothstep(.03,.15+footprint.x,rut));
        paint=mix(paint,vec3(.48,.39,.24),smoothstep(.72,.9,edge)*smoothstep(.72,.97,grain));
      }
      if(kind>.5 && kind<1.5){
        float tie=1.0-smoothstep(.12,.25,abs(fract(along*.44)-.5));
        float rail=1.0-smoothstep(.060,.155,abs(edge-.44));
        float rim=1.0-smoothstep(.019,.085,abs(edge-.39));
        paint=mix(vec3(.136,.119,.103),vec3(.22,.154,.086),tie*(1.0-smoothstep(.70,.87,edge)));
        paint=mix(paint,vec3(.37,.405,.412),rail);
        float ballast=smoothstep(.51,.92,grain)*smoothstep(.5,.97,edge);
        paint+=ballast*vec3(.083,.078,.071);
        float clipTie=smoothstep(.65,.95,tie)*(1.-smoothstep(.026,.094,abs(edge-.579)));
        paint=mix(paint,vec3(.086,.081,.077),clipTie);
        paint=mix(paint,vec3(.73,.707,.636),rim*.82);
      }else if(kind>1.5 && kind<2.5){
        float bond=fract(along*.45+.5*floor((u+1.)*2.));
        float joint=smoothstep(.02,.12,bond)*smoothstep(.015,.08,fract((u+1.)*2.));
        paint=mix(vec3(.22,.193,.16),vec3(.58,.502,.36),joint);
        paint=mix(paint,vec3(.81,.707,.51),smoothstep(.69,.79,edge));
        paint*=1.-.47*smoothstep(.88,.97,edge);
      }else if(kind>2.5 && kind<3.5){
        paint=mix(earth,shoulder,smoothstep(.12,.94,edge));
      }else if(kind>6.5){
        paint=mix(vec3(.142,.149,.147),vec3(.203,.189,.157),smoothstep(.47,.92,edge));
      }else if(kind>4.5){
        // A foreshortened lane marking can be narrower than a pixel. Use
        // the projected footprint rather than a binary stripe test.
        float du=footprint.x,dv=footprint.y;
        float curb=smoothstep(.745-max(.065,du),.745+max(.065,du),edge);
        float line=clamp((.06+du-edge)/(2.*du),0.,min(1.,.06/du));
        line*=1.-smoothstep(1.2-dv,1.2+dv,abs(mod(along-.8,4.)-2.));
        float walk=1.-smoothstep(1.2-dv,1.2+dv,abs(along-21.2));
        walk*=1.-smoothstep(.28-du*4.1,.28+du*4.1,abs(fract(u*4.1-.22)-.5));
        walk*=1.-smoothstep(.7-du,.7+du,edge);
        walk*=1.-smoothstep(.13,.27,du);
        float apron=step(5.5,kind);
        vec3 asphalt=vec3(.122,.138,.15)+vec3(.046,.036,.017)*apron;
        asphalt*=1.-.17*tracks+.082*sin(along*.67+grain);
        vec3 shoulderMix=mix(vec3(.52,.456,.347),vec3(.331,.288,.209),apron);
        paint=mix(asphalt,shoulderMix,curb);
        float stripe=clamp((.035+du-abs(edge-.686))/(2.*du),0.,min(1.,.035/du));
        paint=mix(paint,vec3(.91,.807,.633),max(stripe*.55,max(line*.79,walk*.78*(1.-apron))));
      }
      diffuseColor.rgb*=paint*mix(.86,1.12,kind>4.5?.5+(grain-.5)*.24:grain);
    `);
  };
  material.customProgramCacheKey=()=> 'terrain-road-painted-v6';
  return material;
}

export function createRoadArt(renderer,clearance,period,left){
  const positions=[],paint=[],stats={districtSegments:0,roadSegments:0,links:0,curves:0,junctions:0,riverCrossings:0,railLinks:0,wrapLinks:0};
  const canonical=x=>period?x-Math.floor((x-left)/period)*period:x;
  const read=(p,n,side,width,style,d,lift)=>{
    const x=p.x+n.x*width*side,z=p.z+n.z*width*side;
    return [x,renderer.surfaceHeight(canonical(x),z)+LIFT+lift,z,side,d,style];
  };
  const emit=(vertices,shift=0)=>{
    for(const [x,y,z,u,v,k]of vertices){positions.push(x-shift,y,z);paint.push(u,v,k);}
  };
  const visible=(x,z)=>!renderer.tileAtWorld?.(canonical(x),z)?.hidden&&clearance.roadAllowed(canonical(x),z);
  function strip(points,kind,options={}){
    const width=options.width??WIDTH[kind],last=points.length-1,style=PAINT[kind];
    const bridgeCenter=options.river??(options.bridgeEnd?points[last]:options.bridgeStart?points[0]:null);
    const halfDeck=options.river?.halfDeck??6.6;
    let prev=null,travel=0;
    for(let i=0;i<=last;i++){
      const p=points[i],p0=points[Math.max(0,i-1)],p1=points[Math.min(last,i+1)],iDir=i===0?options.start:i===last?options.end:null;
      const d=iDir??direction(p0,p1),normal={x:-d.z,z:d.x};
      if(i)travel+=Math.hypot(p.x-p0.x,p.z-p0.z);
      const toBridge=bridgeCenter?Math.hypot(p.x-bridgeCenter.x,p.z-bridgeCenter.z):Infinity;
      const lift=(options.raise??0)+1.0*(1-smooth(halfDeck*.73,halfDeck+3.4,toBridge));
      const section=[read(p,normal,1,width,style,travel,lift),read(p,normal,-1,width,style,travel,lift)];
      if(prev){
        const mx=(p.x+p0.x)*.5,mz=(p.z+p0.z)*.5;
        if(visible(mx,mz)){
          const bridge=Math.min(toBridge,prev.bridge)<halfDeck;
          // Match opposite halves' paint at the shared river edge. A rail
          // bridge still shows its two silver rails and wooden sleepers.
          const near=bridgeCenter;
          const tagged=(q,b)=>[q[0],q[1],q[2],q[3],near&&bridge?b:q[4],bridge&&kind!=='rail'?2:style];
          const a=prev.section,b=section,shift=mx-canonical(mx);
          emit([tagged(a[0],prev.bridge),tagged(a[1],prev.bridge),tagged(b[0],toBridge),
            tagged(b[0],toBridge),tagged(a[1],prev.bridge),tagged(b[1],toBridge)],shift);
          if(kind==='rail'){
            const head=(section,side,u)=>{
              const p=section[side],q=section[1-side];
              return [lerp(p[0],q[0],u),lerp(p[1],q[1],u)+(u===.28?.21:.065),
                lerp(p[2],q[2],u),.42,p[4],1];
            };
            for(const side of [0,1])for(const [l,h] of [[.24,.28],[.28,.32]]){
              const A=head(a,side,l),B=head(a,side,h),C=head(b,side,l),D=head(b,side,h);
              emit([A,B,C,C,B,D],shift);
            }
          }
          stats[kind==='legacy'?'districtSegments':'roadSegments']++;
        }
      }
      prev={section,bridge:toBridge};
    }
  }
  function straight(a,b,kind,options={}){
    const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/STEP)),points=Array.from({length:n+1},(_,i)=>({x:lerp(a.x,b.x,i/n),z:lerp(a.z,b.z,i/n)}));
    strip(points,kind,options);
  }
  function junction(p,links){
    if(!visible(p.x,p.z))return;
    const ring=[];
    for(const {dir,kind}of links){
      const end=offset(p,dir,JUNCTION),normal={x:-dir.z,z:dir.x};
      for(const side of [-1,1]){
        const q=offset(end,normal,side*WIDTH[kind]);ring.push(q);
      }
    }
    ring.sort((a,b)=>Math.atan2(a.z-p.z,a.x-p.x)-Math.atan2(b.z-p.z,b.x-p.x));
    const style=links.some(l=>l.kind==='avenue'||l.kind==='paved')?7:3;
    const origin=read(p,{x:0,z:0},0,0,style,0,0),vertex=q=>{
      const v=read(q,{x:0,z:0},0,0,style,0,0);v[3]=.80;return v;
    };
    for(let j=0;j<ring.length;j++){
      const a=vertex(ring[j]),b=vertex(ring[(j+1)%ring.length]),mx=(p.x+a[0]+b[0])/3;
      emit([origin,a,b],mx-canonical(mx));
    }
    const rail=links.filter(link=>link.kind==='rail');
    if(rail.length>2){
      // Opposite tracks share a spine. Branches bend into the nearest through line.
      const remaining=new Set(rail);
      for(const a of rail){
        if(!remaining.has(a))continue;
        const b=rail.find(b=>b!==a&&a.dir.x*b.dir.x+a.dir.z*b.dir.z<-.99);
        if(!b)continue;
        straight(offset(p,a.dir,JUNCTION),offset(p,b.dir,JUNCTION),'rail',{raise:.115});
        remaining.delete(a);remaining.delete(b);
      }
      for(const branch of remaining){
        const v=branch.dir;
        const exit=rail.filter(t=>t!==branch).sort((a,b)=>(a.dir.x-b.dir.x)*v.x+(a.dir.z-b.dir.z)*v.z)[0].dir;
        strip(Array.from({length:8},(_,i)=>cubic(offset(p,v,JUNCTION),offset(p,v,1.8),
          offset(p,exit,2.9),offset(p,exit,JUNCTION),i/7)),'rail',
          {start:{x:-v.x,z:-v.z},end:exit,raise:.16});
      }
    }else if(rail.length===2){
      // Keep the main track continuous through a road/rail junction. The
      // painted rail strip sits just above the shared ballast apron.
      const [a,b]=rail,A=offset(p,a.dir,JUNCTION),B=offset(p,b.dir,JUNCTION);
      const start={x:-a.dir.x,z:-a.dir.z},end=b.dir;
      const n=Math.max(3,Math.ceil(Math.hypot(A.x-B.x,A.z-B.z)/STEP));
      strip(Array.from({length:n+1},(_,i)=>cubic(A,offset(p,a.dir,2),offset(p,b.dir,2),B,i/n)),'rail',{start,end,raise:.10});
    }
    stats.junctions++;
  }
  function network(tiles){
    const cityStreet=t=>{
      if(!t||t.hidden||t.visible===false||t.pillaged||t.construction)return false;
      if(t.cityId==null&&!t.district)return false;
      const city=renderer.citiesById?.get(t.cityId??t.district?.city);
      return city&&!city.remembered&&(city.visualEra??civilizationEra(cityOwnerView(renderer.game,city.owner)))>=5;
    };
    // Surface existing approach roads one block beyond the last avenue.
    // Never extend a route or infer paving from a remembered city.
    const urban=new Map();
    const grade=t=>{
      if(urban.has(t.id))return urban.get(t.id);
      const level=cityStreet(t)?2:t.owner!=null&&t.visible!==false&&!t.construction&&!t.pillaged&&
        !t.tunnel&&DIRECTIONS.some(([q,r])=>{
          const n=renderer.index.get(`${q+t.q},${r+t.r}`);
          return n?.owner===t.owner&&cityStreet(n);
        })?1:0;
      urban.set(t.id,level);
      return level;
    };
    for(const t of tiles){
      if(!routed(t))continue;
      const p=center(renderer,t),links=[];
      for(const [d,[dq,dr]] of DIRECTIONS.entries()){
        const n=renderer.index.get(`${t.q+dq},${t.r+dr}`);
        if(!routed(n)||t.id===n.id||links.some(link=>link.id===n.id))continue;
        const q=center(renderer,n),raw=q.x;
        if(period)q.x+=Math.round((p.x-q.x)/period)*period;
        const urbanGrade=t.owner===n.owner?Math.min(grade(t),grade(n)):0;
        const kind=t.railroad&&n.railroad?'rail':urbanGrade===2?'avenue':urbanGrade===1?'paved':'dirt';
        const dir=direction(p,q),mid={x:(p.x+q.x)*.5,z:(p.z+q.z)*.5};
        const bridge=t.riverEdges?.includes(d)||n.riverEdges?.includes((d+3)%6)||false;
        links.push({id:n.id,dir,mid,kind,bridge,river:bridge?roadRiverCrossing(renderer.riverContact,mid,dir):null});
        if(t.id<n.id){stats.links++;stats.railLinks+=+(kind==='rail');stats.riverCrossings+=+bridge;stats.wrapLinks+=+(raw!==q.x);}
      }
      if(t.tunnel&&t.terrain==='mountain'){
        for(const link of links)straight(offset(p,link.dir,MOUTH_RADIUS),link.mid,link.kind,{bridgeEnd:link.bridge,river:link.river});
        continue;
      }
      if(links.length===2&&links[0].kind===links[1].kind){
        const [a,b]=links,against={x:-a.dir.x,z:-a.dir.z};
        const bend=a.dir.x*b.dir.x+a.dir.z*b.dir.z;
        if(bend<.55&&bend>-.99&&visible(p.x,p.z)&&!a.bridge&&!b.bridge){
          const controlA=offset(a.mid,against,22),controlB=offset(b.mid,b.dir,-22);
          const length=Math.hypot(a.mid.x-p.x,a.mid.z-p.z)+Math.hypot(b.mid.x-p.x,b.mid.z-p.z),n=Math.max(2,Math.ceil(length/STEP));
          strip(Array.from({length:n+1},(_,i)=>cubic(a.mid,controlA,controlB,b.mid,i/n)),a.kind,{start:against,end:b.dir});stats.curves++;continue;
        }
      }
      const join=links.length>2||links.length===2&&links[0].kind!==links[1].kind||links.length===2&&links[0].dir.x*links[1].dir.x+links[0].dir.z*links[1].dir.z>-.99;
      if(join)junction(p,links);
      for(const link of links)straight(join?offset(p,link.dir,JUNCTION):p,link.mid,link.kind,{bridgeEnd:link.bridge,river:link.river});
    }
  }
  function finish(group){
    renderer.roadSegments=stats.roadSegments+stats.districtSegments;
    renderer.roadArtStats=stats;
    if(!positions.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('roadPaint',new THREE.Float32BufferAttribute(paint,3));
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,roadMaterial());mesh.name='terrain-roads';mesh.receiveShadow=true;addSpatialMeshes(group,mesh);
  }
  return {network,legacy:(a,b,width)=>straight(a,b,'legacy',{width:width*.57}),finish};
}
