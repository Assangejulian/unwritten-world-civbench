import * as T from './vendor/three/three.module.js';
import {DIRECTIONS,isWater} from '/rules.mjs';

// The public climate snapshot has already removed protected terrain. A
// remembered tile must not reveal the current state of another city's levee.
export function floodedSites(game){
  const wet=new Set();
  if(game.climate?.enabled)for(const id of game.climate.inundated||[]){
    const t=game.map.tiles[id];
    if(t&&!t.hidden&&t.visible!==false&&!isWater(t))wet.add(id);
  }
  return wet;
}

// Share a waterline between adjacent farms. Fall towards the actual ocean
// edge, recede before dry parcels, and let the depth test expose high ground.
export function floodSurface(r,sites,radius){
  const positions=[],levels=[],indices=[],corners=[],steps=6;
  for(let j=0;j<6;j++){
    const a=(j-.5)*Math.PI/3;
    corners.push([radius*Math.cos(a),radius*Math.sin(a)]);
  }
  const cell=(tile,i)=>{
    const [q,s]=DIRECTIONS[(6-i)%6];
    return r.index.get(`${tile.q+q},${tile.r+s}`);
  };
  const sea=t=>t&&!t.hidden&&t.visible!==false&&isWater(t);
  const covered=new Set(sites),fans=[];
  for(const id of sites)for(let i=0;i<6;i++){
    const t=cell(r.game.map.tiles[id],i);
    if(sea(t))covered.add(t.id);
  }
  const reach2=(1.66*radius)**2;
  for(const id of covered){
    const tile=r.game.map.tiles[id],p=r.position(tile);
    // Compact kernels end before the second ring. Shared vertices therefore
    // see the same weights across parcel boundaries and wrapped map copies.
    const neighbors=corners.map(([x,z],i)=>{
      const [dx,dz]=corners[(i+1)%6],t=cell(tile,i);
      return {x:x+dx,z:z+dz,kind:sites.has(t?.id)?1:sea(t)?2:0};
    });
    neighbors.push({x:0,z:0,kind:sites.has(id)?1:2});
    function vertex(dx,dz){
      let wet=0,dry=0,ocean=0;
      for(const v of neighbors){
        const w=Math.max(0,1-((dx-v.x)**2+(dz-v.z)**2)/reach2)**3;
        if(v.kind===1)wet+=w;else if(v.kind===2)ocean+=w;else dry+=w;
      }
      const x=p.x+dx,z=p.y+dz;
      const mix=ocean/(ocean+wet+dry);
      const y=4.85-4.46*T.MathUtils.smoothstep(mix,0,.55);
      positions.push(x,y,z);
      levels.push(y-(sea(tile)?0:r.surfaceHeightOn(tile,x,z,fans)),wet/(wet+dry+.0001),mix);
    }
    const center=positions.length/3;
    vertex(0,0);
    // Each ring adds one sample per edge. Share the six radial seams.
    for(let j=1;j<=steps;j++){
      const d=j/steps,count=6*j,start=positions.length/3,prev=6*(j-1);
      for(let k=0;k<count;k++){
        const i=Math.floor(k/j),next=(i+1)%6,f=(k%j)/j;
        vertex(d*T.MathUtils.lerp(corners[i][0],corners[next][0],f),
          d*T.MathUtils.lerp(corners[i][1],corners[next][1],f));
        const u=start+k,v=start+(k+1)%count;
        if(j===1)indices.push(center,v,u);
        else{
          const a=start-prev+(k-i)%prev;
          indices.push(a,v,u);
          if(k%j<j-1)indices.push(a,start-prev+(k-i+1)%prev,v);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('flood',new T.Float32BufferAttribute(levels,3));
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},sky:r.sky?.state??{value:new T.Vector4()},ripples:{value:r.waterTexture}},
    vertexShader:`
      attribute vec3 flood;
      varying vec3 vLevel;
      varying vec2 vMap;
      void main(){
        vLevel=flood;
        vMap=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec4 sky;
      uniform sampler2D ripples;
      varying vec3 vLevel;
      varying vec2 vMap;
      // Stationary silt bars. Only the last few centimetres of the
      // waterline should move with the waves.
      float bed(vec2 p){
        vec2 f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 q=floor(p).xyxy+vec4(0.,0.,1.,1.);
        vec4 h=fract(q.xxzz*.1031+q.ywyw*.11369);
        h*=h+33.33;
        h=fract(h*(h+17.3));
        return mix(mix(h.x,h.z,f.x),mix(h.y,h.w,f.x),f.y);
      }
      void main(){
        vec2 flow=vec2(.012,-.008)*clock;
        vec2 wave=texture2D(ripples,vMap*vec2(.018,.031)+flow).rg-.5;
        vec2 crossWave=texture2D(ripples,vMap.yx*vec2(.057,.026)-flow*.71).rg-.5;
        float swash=wave.x+.62*crossWave.y;
        float mud=sin(dot(vMap,vec2(.29,-.16))+.72*sin(vMap.y*.44));
        vec2 p=vMap*vec2(.074,.096);
        float silt=bed(p)*.58+bed(p.yx*2.13)*.29+bed(p*5.2)*.13;
        float bank=(silt-.43)*1.37+.04*mud;
        float depth=min(vLevel.x*.76,(vLevel.y-.735)*1.76);
        float edge=depth-bank*(1.-smoothstep(.02,.38,vLevel.z))+.09*swash;
        float wet=smoothstep(.0,.19,edge)*(1.-smoothstep(.56,.94,vLevel.z));
        float foam=(1.-smoothstep(.04,.16,edge))*smoothstep(-.10,.18,wave.y+crossWave.x);
        float shine=smoothstep(.085,.31,swash+.053*mud);
        vec3 water=mix(vec3(.136,.181,.107),vec3(.032,.148,.174),smoothstep(.015,.48,edge));
        water=mix(water,vec3(.057,.308,.306),smoothstep(.03,.72,vLevel.z));
        water+=vec3(.055,.089,.082)*swash+vec3(.39,.47,.41)*foam+vec3(.17,.25,.24)*shine;
        water*=mix(vec3(1.),vec3(1.,.78,.59),sky.x)*mix(vec3(1.),vec3(.21,.34,.59),sky.y)*(1.-.19*sky.z);
        gl_FragColor=vec4(water,wet*(.52+.27*smoothstep(.08,.45,edge)+.14*shine+.07*foam));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='coastal-inundation';
  mesh.userData.inundation=true;
  mesh.renderOrder=3;
  return mesh;
}
