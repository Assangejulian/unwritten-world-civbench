import {MAP_SUN} from './map-surface-light.js';
import * as THREE from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {projectStructureShadow} from './structure-shadow.js';
import {worldBounds} from './world-camera.js';

// One shared sun direction keeps cached ground shadows aligned with live geometry.
export const WORLD_LIGHTING=Object.freeze({sun:MAP_SUN,sky:'#d7e0ef',bounce:'#46533c',skyIntensity:1.2,sunColor:'#ffe6ba',sunIntensity:2.5,exposure:1.02});

// Ground triangles keep separate fog/material attributes but share lighting
// normals at coincident vertices, avoiding dark triangulation across gentle hills.
export function smoothGroundNormals(geometry,wrapWidth=0,joins=[]){
  const positions=geometry.getAttribute('position'),sums=new Map(),keys=[];
  const faces=geometry.index?.array;
  // Accumulate one unit vector per incident face, as on the old expanded
  // geometry. Area-weighting would pull narrow cliff faces into the plateau.
  if(faces){
    const data=new Float32Array(positions.count*3);
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(let k=0;k<faces.length;k+=3){
      a.fromBufferAttribute(positions,faces[k]);
      b.fromBufferAttribute(positions,faces[k+1]);
      c.fromBufferAttribute(positions,faces[k+2]);
      c.sub(b).cross(a.sub(b)).normalize();
      for(let j=k;j<k+3;j++){
        const i=faces[j]*3;
        data[i]+=c.x;data[i+1]+=c.y;data[i+2]+=c.z;
      }
    }
    geometry.setAttribute('normal',new THREE.BufferAttribute(data,3));
  }
  const normals=geometry.getAttribute('normal');
  // 48 half-steps per column represent all 1/2/3/4/6/8/12-way subdivisions.
  // Snap before wrapping, so Float32 roundoff cannot split a seam normal.
  const pitch=35*Math.sqrt(3),period=wrapWidth*48,water=geometry.getAttribute('waterData');
  for(let i=0;i<positions.count;i++){
    if(water?.getX(i)>.5){normals.setXYZ(i,0,1,0);continue;}
    const x=positions.getX(i),col=Math.round((x-75)*48/pitch);
    const key=(period?(col+period)%period:Math.round(x*100))+':'+Math.round(positions.getY(i)*100)+':'+Math.round(positions.getZ(i)*100);
    keys[i]=key;
    const sum=sums.get(key)||[0,0,0];sum[0]+=normals.getX(i);sum[1]+=normals.getY(i);sum[2]+=normals.getZ(i);sums.set(key,sum);
  }
  for(let i=0;i<positions.count;i++){
    if(!keys[i])continue;
    const n=sums.get(keys[i]),length=Math.hypot(...n)||1;
    normals.setXYZ(i,n[0]/length,n[1]/length,n[2]/length);
  }
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  for(const [offset,stencil] of joins)for(const [i,lo,hi,t] of stencil){
    a.fromBufferAttribute(normals,faces?.[offset+lo]??offset+lo)
      .lerp(b.fromBufferAttribute(normals,faces?.[offset+hi]??offset+hi),t).normalize();
    normals.setXYZ(faces?.[offset+i]??offset+i,a.x,a.y,a.z);
  }
}

export function lightingViewport(renderer,previous){
  const {game,cam,zoom,width,height}=renderer,map=game.map,full=worldBounds(map);
  const period=map.wrapX?full.period:0,extent=renderer.extents;
  const halfX=extent?Math.max(cam.x-extent.left,extent.right-cam.x):width/(2*zoom);
  const halfY=(extent?Math.max(cam.y-extent.top,extent.bottom-cam.y):height/(2*zoom*.6))+110;
  const worldWidth=full.right-full.left,worldHeight=full.bottom-full.top,margin=340;
  if(halfX*2+margin*2>=worldWidth*.88&&halfY*2+margin*2>=worldHeight*.88)return null;
  if(previous?.world===game.id){
    const center=(previous.left+previous.right)/2;
    const x=period?cam.x+Math.round((center-cam.x)/period)*period:cam.x;
    const left=period?x-halfX:Math.max(full.left,x-halfX),right=period?x+halfX:Math.min(full.right,x+halfX);
    const widthCovered=!previous.period&&previous.left===full.left&&previous.right===full.right;
    if((widthCovered||left>=previous.left+(period||previous.left>full.left?30:0)&&right<=previous.right-(period||previous.right<full.right?30:0))&&
       Math.max(full.top,cam.y-halfY)>=previous.top+(previous.top>full.top?30:0)&&
       Math.min(full.bottom,cam.y+halfY)<=previous.bottom-(previous.bottom<full.bottom?30:0))return previous;
  }
  const step=160,x=Math.round(cam.x/step)*step,y=Math.round(cam.y/step)*step;
  const spanX=Math.ceil((halfX+margin)/step)*step,spanY=Math.ceil((halfY+margin)/step)*step;
  const coversWidth=spanX*2>=worldWidth;
  return {world:game.id,left:coversWidth?full.left:period?x-spanX:Math.max(full.left,x-spanX),
    right:coversWidth?full.right:period?x+spanX:Math.min(full.right,x+spanX),
    top:Math.max(full.top,y-spanY),bottom:Math.min(full.bottom,y+spanY),period:coversWidth?0:period};
}
export function lightingPointInRegion(region,x,z,padding=0){
  if(z<region.top-padding||z>region.bottom+padding)return false;
  const center=(region.left+region.right)/2;
  const localX=region.period?x+Math.round((center-x)/region.period)*region.period:x;
  return localX>=region.left-padding&&localX<=region.right+padding;
}

// Keep one window per renderer. The blue and alpha channels depend on the
// sampling grid and terrain, independently of the current shadow casters.
const groundChannels=new WeakMap();

// The synchronous path is used on first load. Once the world is visible,
// zoom changes can advance the same calculation in bounded slices.
function complete(steps){
  for(;;){
    const part=steps.next();
    if(part.done)return part.value;
  }
}

function* bakeMacro(game,region,left,top,worldLeft,worldTop,worldWidth,scale,w,h){
  const macro=new Float32Array(w*h),TAU=Math.PI*2;let seed=(game.seed?String(game.seed).split('').reduce((s,c)=>s*31+c.charCodeAt(0)|0,7):7);const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+1013904223|0)>>>0)/4294967296;
  const waves=Array.from({length:14},(_,i)=>{const k=Math.max(1,Math.round(game.map.width/(3+i*0.9)*(0.7+rnd()*.6)/4)),ang=rnd()*TAU;return {fx:k*TAU/worldWidth,fz:k*TAU/worldWidth*Math.tan((rnd()-.5)*1.2),ph:rnd()*TAU,ph2:rnd()*TAU,amp:1/(1+i*.45)};});
  let lo=Infinity,hi=-Infinity;const S=8,gw=Math.ceil(w/S)+1,gh=Math.ceil(h/S)+1,grid=new Float32Array(gw*gh);
  for(let gy=0;gy<gh;gy++){if(!(gy%8))yield;const z=top-worldTop+gy*S/scale;for(let gx=0;gx<gw;gx++){const X=left-worldLeft+gx*S/scale;let v=0;for(const q of waves)v+=q.amp*Math.sin(X*q.fx+z*q.fz+q.ph)*Math.cos(z*q.fx*.83+q.ph2);grid[gy*gw+gx]=v;if(v<lo)lo=v;if(v>hi)hi=v;}}
  for(let y=0;y<h;y++){if(!(y%32))yield;const fy=y/S,y0=fy|0,ty=fy-y0;for(let x=0;x<w;x++){const fx=x/S,x0=fx|0,tx=fx-x0,i=y0*gw+x0;macro[y*w+x]=(grid[i]*(1-tx)+grid[i+1]*tx)*(1-ty)+(grid[i+gw]*(1-tx)+grid[i+gw+1]*tx)*ty;}}
  if(region){
    // Window normalization would change the brightness whenever the camera pans.
    hi=waves.reduce((sum,wave)=>sum+wave.amp,0)*.44;lo=-hi;
  }
  const values=new Uint8Array(w*h);
  for(let j=0;j<values.length;j++){
    if(!(j%65536))yield;
    values[j]=Math.max(0,Math.min(255,Math.round(255*(macro[j]-lo)/(hi-lo||1))));
  }
  return values;
}

export function bakeWorldLighting(renderer,region=null){
  return complete(worldLightingSteps(renderer,region));
}

export function* worldLightingSteps(renderer,region=null){
  const started=performance.now(),{game}=renderer,tiles=game.map.tiles,R=35,period=Math.sqrt(3)*R*game.map.width;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const tile of tiles){const p=renderer.position(tile);left=Math.min(left,p.x-R);right=Math.max(right,p.x+R);top=Math.min(top,p.y-R);bottom=Math.max(bottom,p.y+R);}
  if(game.map.wrapX){left=75-period/game.map.width/2;right=left+period;}
  const worldLeft=left,worldTop=top,worldWidth=right-left,worldHeight=bottom-top;
  if(region)({left,right,top,bottom}=region);
  const width=right-left,height=bottom-top,scale=Math.min(.55,2048/worldWidth,2048/worldHeight);
  const w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale));
  const nearby=(x,z)=>!region||lightingPointInRegion(region,x,z,165);
  const affected=region?tiles.filter(t=>{const p=renderer.position(t);return nearby(p.x,p.y);}):tiles;
  // Accumulate the two opacity masks straight into the packed light map.
  // This avoids allocating thousands of canvas gradients and reading both
  // canvases back on the main thread when the battlefield changes.
  const data=new Uint8Array(w*h*4);
  const stats={trees:0,mountains:0,structures:0,resources:0,stamps:0,width:w,height:h,scope:region?'viewport':'world',tiles:affected.length};
  function stamp(channel,x,z,rx,rz,angle,strength){
    const sx=Math.max(.5,rx*scale),sz=Math.max(.5,rz*scale);
    const cs=Math.cos(angle),sn=Math.sin(angle),apron=Math.max(sx,sz);
    const pz=(z-top)*scale;
    const y0=Math.max(0,Math.floor(pz-apron)),y1=Math.min(h,Math.ceil(pz+apron));
    if(y1<=y0)return;
    for(let i=game.map.wrapX?-1:0;i<=(game.map.wrapX?1:0);i++){
      const px=(x+i*period-left)*scale;
      const x0=Math.max(0,Math.floor(px-apron)),x1=Math.min(w,Math.ceil(px+apron));
      if(x1<=x0)continue;
      for(let row=y0;row<y1;row++){
        const dz=row+.5-pz;
        let k=(row*w+x0)*4+channel;
        for(let col=x0;col<x1;col++,k+=4){
          const dx=col+.5-px,u=(dx*cs+dz*sn)/sx,v=(dz*cs-dx*sn)/sz,d2=u*u+v*v;
          if(d2>=1)continue;
          const d=Math.sqrt(d2),alpha=strength*(d<.35?1-.8*d:.72*(1-d)/.65);
          data[k]+=Math.round((255-data[k])*alpha);
        }
      }
      stats.stamps++;
    }
  }
  function caster(x,z,radius,height,ambient=.25,shadow=.26){
    stamp(0,x,z,radius,radius*.85,0,ambient);
    const dx=-WORLD_LIGHTING.sun[0]/WORLD_LIGHTING.sun[1]*height,dz=-WORLD_LIGHTING.sun[2]/WORLD_LIGHTING.sun[1]*height;
    stamp(1,x+dx*.55,z+dz*.55,Math.hypot(dx,dz)*.55+radius*.6,radius*.55,Math.atan2(dz,dx),shadow);
  }
  const shadowTrial=renderer.structureShadowTrial===true,sun=WORLD_LIGHTING.sun,ray={x:-sun[0]/sun[1],z:-sun[2]/sun[1]},wrapPeriod=game.map.wrapX?period:0;
  const shadowStats={enabled:shadowTrial,counts:{mine:0,wall:0,colosseum:0},direction:ray,samples:{}};
  stats.projectedStructures=0;stats.shadowTrial=shadowStats;
  let projectedContext=null;
  function castProjected(tile,city,p,core){
    if(!shadowTrial)return false;
    const item=projectStructureShadow(renderer,tile,city,sun);
    if(!item?.patches.length)return false;
    if(!projectedContext){
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      projectedContext=canvas.getContext('2d',{willReadFrequently:true});
    }
    const length=Math.hypot(item.ray.x,item.ray.z),ctx=projectedContext;
    const {reach,rays,clipped}=item.samples;
    shadowStats.counts[item.kind]++;stats.projectedStructures++;
    shadowStats.samples[item.kind]??={tile:tile.id,x:p.x,z:p.y,dx:item.ray.x*reach/length,dz:item.ray.z*reach/length,rays,clipped,patches:item.patches.length};
    const [rx,rz]=item.contact;
    stamp(0,p.x,p.y,rx,rz,0,core?.32:.24);
    if(core)stamp(0,p.x,p.y,rx*.63,rz*.62,0,.15*core);
    // Keep the three trial casters separate from ordinary trees and scenery.
    // This opt-in mask on the same world grid can also attenuate indirect light.
    for(const patch of item.patches){
      const exit=Math.max(1,patch.reach),dx=item.ray.x*exit/length,dz=item.ray.z*exit/length;
      for(const offset of wrapPeriod?[-wrapPeriod,0,wrapPeriod]:[0]){
        const points=patch.polygon.map(v=>[(v.x+offset-left)*scale,(v.z-top)*scale]);
        if(points.every(v=>v[0]<-3)||points.every(v=>v[0]>w+3)||points.every(v=>v[1]<-3)||points.every(v=>v[1]>h+3))continue;
        const ox=(patch.x+offset-left)*scale,oz=(patch.z-top)*scale;
        ctx.save();ctx.shadowBlur=Math.max(1.0,scale*2.5);ctx.shadowColor='rgba(255,255,255,.48)';
        const g=ctx.createLinearGradient(ox,oz,ox+dx*scale,oz+dz*scale);
        const opacity=Math.min(.72,patch.opacity*1.85);
        g.addColorStop(0,`rgba(255,255,255,${opacity})`);g.addColorStop(.58,`rgba(255,255,255,${opacity*.93})`);g.addColorStop(1,`rgba(255,255,255,${opacity*.57})`);
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(...points[0]);
        for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
        ctx.closePath();ctx.fill();ctx.restore();stats.stamps++;
      }
    }
    return true;
  }
  // Geometry entries already passed the renderer's fog and scenery-clearance tests.
  // Map FX grounding: 0 = previous bake; 1/2 add a tight contact core under every caster so nothing floats on the ground.
  const contact=renderer.mapFx?.contact??0,core=contact?(contact>1?1:.8):0;
  let batch=0;
  for(const entries of renderer.lightingCasters?.trees.values()||[])for(const entry of entries){
    if(!(++batch%256))yield;
    if(!nearby(entry.x,entry.z))continue;caster(entry.x,entry.z,entry.radius,entry.height,.27,.26);if(core)stamp(0,entry.x,entry.z,entry.radius*.5,entry.radius*.42,0,.22*core);stats.trees++;}
  for(const city of renderer.structureCities||[]){
    if(!(++batch%8))yield;
    const tile=tiles[city.tile];if(!tile||tile.hidden)continue;const p=renderer.position(tile);if(!nearby(p.x,p.y))continue;if(castProjected(tile,city,p,core)){stats.structures++;continue;}caster(p.x,p.y,34,25,.38,.23);if(core){stamp(0,p.x,p.y,24,20,0,.30*core);for(let k=0;k<6;k++){const a=k*Math.PI/3+.4;stamp(0,p.x+Math.cos(a)*15,p.y+Math.sin(a)*13,9,7,a,.20*core);}}stats.structures++;}
  for(const tile of affected){
    if(!(++batch%64))yield;
    if(tile.hidden||isWater(tile)||tile.cityId!=null)continue;const p=renderer.position(tile);
    if(tile.terrain==='mountain'&&!tile.naturalWonder)stats.mountains++;
    if(castProjected(tile,null,p,core)){stats.structures++;continue;}
    if(tile.district||tile.fort||tile.improvement&& !['farm','pasture','plantation','fishery'].includes(tile.improvement)){caster(p.x,p.y,tile.district?23:12,tile.district?19:11,.26,.20);if(core)stamp(0,p.x,p.y,tile.district?13:7,tile.district?11:6,0,.28*core);stats.structures++;}
    else if(tile.resource&&!tile.improvement&&!['wheat','rice','maize','cattle','horses','sheep','deer','furs'].includes(tile.resource)){caster(p.x,p.y,12,9,.18,.13);if(core)stamp(0,p.x,p.y,7,5,0,.24*core);stats.resources++;}
  }
  const key=JSON.stringify([game.id,game.seed,game.map.width,game.map.height,game.map.wrapX,
    !!region,left,top,width,height,worldLeft,worldTop,worldWidth,worldHeight,scale,w,h]);
  let channels=groundChannels.get(renderer);
  stats.macroCacheHit=channels?.key===key;
  if(!stats.macroCacheHit){
    channels={key,macro:yield* bakeMacro(game,region,left,top,worldLeft,worldTop,worldWidth,scale,w,h)};
    groundChannels.set(renderer,channels);
  }
  const relief=yield* reliefSteps(renderer,affected,left,top,width,height,w,h,period,channels);
  stats.reliefMs=relief.ms;stats.reliefCacheHit=relief.cached;
  for(let i=0,j=0;i<data.length;i+=4,j++){
    if(!(j%131072))yield;
    data[i+2]=channels.macro[j];data[i+3]=relief.values[j];
  }
  const texture=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);texture.name='cached-world-ground-lighting';texture.flipY=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  let projectedTexture=null,projectedBytes=0;
  if(projectedContext){
    yield;
    const rgba=projectedContext.getImageData(0,0,w,h).data,projected=new Uint8Array(w*h);
    for(let i=0;i<projected.length;i++)projected[i]=rgba[i*4+3];
    projectedTexture=new THREE.DataTexture(projected,w,h,THREE.RedFormat);projectedTexture.name='projected-structure-shadows';
    projectedTexture.flipY=false;projectedTexture.minFilter=projectedTexture.magFilter=THREE.LinearFilter;
    if(game.map.wrapX)projectedTexture.wrapS=THREE.RepeatWrapping;
    projectedTexture.needsUpdate=true;projectedBytes=projected.byteLength;
  }
  return {texture,projectedTexture,period:region?.period??0,bounds:new THREE.Vector4(left,top,width,height),
    stats:{...stats,milliseconds:performance.now()-started,bytes:data.byteLength,projectedBytes,totalLightingBytes:data.byteLength+projectedBytes},
    dispose:()=>{texture.dispose();projectedTexture?.dispose();}};

}

export function bindWorldLighting(material,bake,nearShadows=true){
  const uniforms=material.userData.bakedLighting;
  if(uniforms){
    uniforms.map.value=bake.texture;uniforms.bounds.value.copy(bake.bounds);uniforms.shadow.value=nearShadows?.36:.68;uniforms.period.value=bake.period??0;
    uniforms.projectedMap.value=bake.projectedTexture;uniforms.projectedEnabled.value=Number(!!bake.projectedTexture);
  }else material.userData.bakedLighting={map:{value:bake.texture},bounds:{value:bake.bounds.clone()},shadow:{value:nearShadows?.36:.68},period:{value:bake.period??0},
    projectedMap:{value:bake.projectedTexture},projectedEnabled:{value:Number(!!bake.projectedTexture)}};
}

// Splat Gaussian elevation per tile onto a coarse grid (no hex-shaped steps), blur, then derive
// sun-facing hillshade and large-scale concavity. Runs once per bake; zero per-frame cost.
export function bakeRelief(...args){
  return complete(reliefSteps(...args));
}

function* reliefSteps(renderer,tiles,left,top,width,height,w,h,period,channels=null){
  const t0=performance.now(),CELL=6,gw=Math.ceil(width/CELL)+1,gh=Math.ceil(height/CELL)+1,R=35,wrap=renderer.game.map.wrapX;
  // Compare the exact inputs to the height filter. A change in visibility,
  // measured elevation, mountain footprint or tile order must invalidate it.
  const samples=new Float64Array(tiles.length*4);
  let n=0;
  for(const t of tiles){
    if(t.hidden)continue;
    const p=renderer.position(t);let e=isWater(t)?-6:renderer.heightAt(t);if(!renderer.reliefProfiles){if(t.terrain==='mountain')e+=34;else if(t.hill)e+=7;}
    samples[n++]=p.x;samples[n++]=p.y;samples[n++]=e;samples[n++]=t.terrain==='mountain'?R*.62:R*.78;
  }
  const inputs=samples.subarray(0,n),last=channels?.relief;
  if(last&&last.inputs.length===n&&inputs.every((v,i)=>v===last.inputs[i]))
    return {values:last.values,ms:performance.now()-t0,cached:true};
  const sum=new Float32Array(gw*gh),wt=new Float32Array(gw*gh);
  for(let j=0;j<n;j+=4){
    if(!(j%256))yield;
    const x=samples[j],z=samples[j+1],e=samples[j+2],sig=samples[j+3],rad=Math.ceil(sig*2.2/CELL);
    for(const off of wrap?[-period,0,period]:[0]){const cx=(x+off-left)/CELL,cz=(z-top)/CELL;if(cx+rad<0||cx-rad>gw||cz+rad<0||cz-rad>gh)continue;
      for(let gy=Math.max(0,Math.floor(cz-rad));gy<=Math.min(gh-1,Math.ceil(cz+rad));gy++)for(let gx=Math.max(0,Math.floor(cx-rad));gx<=Math.min(gw-1,Math.ceil(cx+rad));gx++){
        const d2=((gx-cx)**2+(gy-cz)**2)*CELL*CELL,k=Math.exp(-d2/(2*sig*sig));const i=gy*gw+gx;sum[i]+=e*k;wt[i]+=k;}}
  }
  let hf=new Float32Array(gw*gh);for(let i=0;i<hf.length;i++){hf[i]=wt[i]>1e-4?sum[i]/wt[i]:0;}
  function* blur(src,r){const tmp=new Float32Array(src.length),out=new Float32Array(src.length);
    for(let y=0;y<gh;y++){if(!(y%64))yield;let acc=0;for(let x=-r;x<=r;x++)acc+=src[y*gw+Math.min(gw-1,Math.max(0,x))];for(let x=0;x<gw;x++){tmp[y*gw+x]=acc/(2*r+1);acc+=src[y*gw+Math.min(gw-1,x+r+1)]-src[y*gw+Math.max(0,x-r)];}}
    for(let x=0;x<gw;x++){if(!(x%64))yield;let acc=0;for(let y=-r;y<=r;y++)acc+=tmp[Math.min(gh-1,Math.max(0,y))*gw+x];for(let y=0;y<gh;y++){out[y*gw+x]=acc/(2*r+1);acc+=tmp[Math.min(gh-1,y+r+1)*gw+x]-tmp[Math.max(0,y-r)*gw+x];}}return out;}
  hf=yield* blur(hf,1);
  hf=yield* blur(hf,1);
  const coarse=yield* blur(hf,6),broad=yield* blur(coarse,6);
  const L=WORLD_LIGHTING.sun,ll=Math.hypot(...L),lx=L[0]/ll,ly=L[1]/ll,lz=L[2]/ll,EX=2.2,grid=new Float32Array(gw*gh);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){if(!x&&!(y%32))yield;
    const i=y*gw+x,dx=(hf[y*gw+Math.min(gw-1,x+1)]-hf[y*gw+Math.max(0,x-1)])/(2*CELL)*EX,dz=(hf[Math.min(gh-1,y+1)*gw+x]-hf[Math.max(0,y-1)*gw+x])/(2*CELL)*EX;
    const nl=Math.hypot(dx,1,dz),shade=(-dx*lx+ly-dz*lz)/nl-ly,cav=Math.max(-.6,Math.min(1,(broad[i]-hf[i])/9));
    grid[i]=Math.max(-1,Math.min(1,shade*1.25-Math.max(0,cav)*.55+Math.max(0,-cav)*.12));}
  const values=new Uint8Array(w*h),sx=gw/(width),sz=gh/(height);
  for(let y=0;y<h;y++){if(!(y%32))yield;const fy=Math.min(gh-1.001,y/h*height/CELL),y0=fy|0,ty=fy-y0;for(let x=0;x<w;x++){const fx=Math.min(gw-1.001,x/w*width/CELL),x0=fx|0,tx=fx-x0,i=y0*gw+x0;
    const v=(grid[i]*(1-tx)+grid[i+1]*tx)*(1-ty)+(grid[i+gw]*(1-tx)+grid[i+gw+1]*tx)*ty;values[y*w+x]=Math.max(0,Math.min(255,Math.round(128+v*127)));}}
  if(channels)channels.relief={inputs,values};
  return {values,ms:performance.now()-t0,cached:false};
}
