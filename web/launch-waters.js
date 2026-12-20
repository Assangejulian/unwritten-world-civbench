import * as T from './vendor/three/three.module.js';
import {DIRECTIONS} from '/rules.mjs';

const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const {sin,cos,PI}=Math;
const span=1728,res=1536,ppm=res/span;
const uv=x=>(x+span/2)*ppm;
const key=(x,z)=>Math.round(x*16)+','+Math.round(z*16);

// Only connected projected water counts towards open fetch. A small sheltered
// inland basin has a shallower, calmer surface even when marked as coast.
export function waterBodies(cells,stats){
  const rows=new Map(cells.map(t=>[key(t.q,t.r),t]));
  stats.lakes=stats.seas=0;
  for(const t of cells){
    if(!t.water||t.swell!==undefined)continue;
    const body=new Set([t]);
    for(const p of body)for(const [q,r]of DIRECTIONS){
      const n=rows.get(key(p.q+q,p.r+r));
      if(n?.water)body.add(n);
    }
    const open=body.size>=6||[...body].some(c=>c.terrain==='ocean');
    if(open)stats.seas++;else stats.lakes++;
    for(const p of body)p.swell=open?1:0;
  }
}

// Join projected edges by their shared corners before tapering sources or
// extending deltas. Encoding width and time along the centreline on the
// actual ground prevents floating water strips and gaps on steep slopes.
export function riverSystem(){
  const nodes=new Map(),edges=[];
  function node(p,water){
    const id=key(p.x,p.z);
    if(!nodes.has(id))nodes.set(id,{p,water,links:[]});
    const n=nodes.get(id);
    if(water)n.water=water;
    return n;
  }
  function reach(a,b,left,right){
    const u=node(a,left),v=node(b,right);
    u.links.push(v);v.links.push(u);
    edges.push([u,v]);
  }
  function draw(scene,sample,sea,field,cells,stats){
    const time={value:0},data=new Uint8Array(res*res*4);
    const river=new T.DataTexture(data,res,res,T.RGBAFormat);
    river.magFilter=river.minFilter=T.LinearFilter;river.needsUpdate=true;
    const {at}=field;
    const rocks=[],reeds=[];
    let state=713;
    const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    function shore(x,z,dry=false,scale=1){
      if(x*x+z*z<53*53)return;
      const y=sample(x,z);
      if(y<sea-.78)return;
      if(!dry&&rand()<.61){
        const h=scale*(.54+1.81*rand());
        for(let j=0;j<10;j++){
          const a=x+(rand()-.5)*2,b=z+(rand()-.5)*1.7;
          const l=h*(.65+rand()*.66);
          reeds.push([a,sample(a,b)+l*.33,b,.11+rand()*.12,l,.13,rand()<.58?0x697533:0x9f9240]);
        }
      }else{
        const r=(.42+2.34*rand()**3)*scale;
        for(let j=0;j<6;j++){
          const a=x+(rand()-.5)*5*r,b=z+(rand()-.5)*5*r;
          const w=r*(j?.18+rand()*.65:1);
          rocks.push([a,sample(a,b)-w*.12,b,w,w*(.42+rand()*.6),w*(.55+rand()*.56),rand()<.48?0x696655:0xa39476]);
        }
      }
    }
    function dab(x,z,w,phase){
      const a=uv(x),b=uv(z),radius=(w+5)*ppm;
      const left=Math.max(0,Math.floor(a-radius)),right=Math.min(res-1,a+radius);
      const top=Math.max(0,Math.floor(b-radius)),bottom=Math.min(res-1,b+radius);
      const ss=127+126*sin(phase),cc=127+126*cos(phase);
      for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
        const k=4*(j*res+i),dx=i+.5-a,dz=j+.5-b;
        const value=Math.min(255,Math.round(113+(w-Math.sqrt(dx*dx+dz*dz)/ppm)*24));
        if(value<=data[k])continue;
        data[k]=value;data[k+1]=ss;data[k+2]=cc;data[k+3]=Math.min(w*37,255);
      }
    }
    stats.sources=stats.mouths=stats.openMouths=0;
    const source=n=>n.links.length===1&&!n.water;
    for(const n of nodes.values()){
      if(n.water){
        const coast=new T.Vector3(n.water.x,0,n.water.z);
        n.p.lerp(coast,.68);
        for(let i=0;i<4&&sample(n.p.x,n.p.z)>sea-1;i++)n.p.lerp(coast,.46);
        stats.mouths++;
        if(sample(n.p.x,n.p.z)<sea-.3)stats.openMouths++;
      }else if(source(n)){
        stats.sources++;
        const {x,z}=n.p;
        for(let i=0;i<25;i++)shore(x+rand()*11-5,z+rand()*11-5,false,.84);
        // A seep enters between gravel and reeds, not across a square cap.
        const towards=n.p.clone().lerp(n.links[0].p,.085);
        dab(towards.x,towards.z,1.41,0);
        dab(towards.x-.8,towards.z+1.4,.97,1.6);
      }
    }
    const tangent=(a,b)=>{
      if(a.links.length!==2)return b.p.clone().sub(a.p);
      return b.p.clone().sub(a.links.find(n=>n!==b).p).multiplyScalar(.46);
    };
    for(let [a,b]of edges){
      if(a.water||source(b)||(!source(a)&&!b.water&&sample(a.p.x,a.p.z)<sample(b.p.x,b.p.z)))[a,b]=[b,a];
      const v=tangent(a,b),w=tangent(b,a),length=a.p.distanceTo(b.p);
      const side=new T.Vector3(b.p.z-a.p.z,0,a.p.x-b.p.x).normalize();
      const count=Math.ceil(length*2),p=new T.Vector3();
      for(let i=0;i<=count;i++){
        const t=i/count,m=t*(1-t);
        p.copy(a.p).lerp(b.p,t*t*(3-2*t)).addScaledVector(v,m*(1-t)).addScaledVector(w,m*t);
        p.addScaledVector(side,sin(PI*t)**2*(sin(t*9+a.p.z)*4.7+sin(t*18+b.p.x)*1.38));
        const width=(2.6+.69*sin(t*9+b.p.x)+.36*cos(t*17+a.p.z))*
          (source(a)?smooth(0,.22,t):1)*(source(b)?smooth(0,.22,1-t):1);
        const r=width+(b.water?3.9*smooth(.57,1,t):0)+(a.water?3.9*smooth(.57,1,1-t):0);
        dab(p.x,p.z,r,t*length*.52+.66*sin(t*14));
        if(rand()<.158){
          const d=(r+.56+rand()*2.7)*(rand()<.5?-1:1);
          shore(p.x+side.x*d,p.z+side.z*d,false,.62+rand()*.44);
        }
      }
    }
    // Small riparian groups follow the same waterline used by the shader.
    for(const cell of cells){
      if(!cell.water||cell.d>4)continue;
      for(let i=0;i<385;i++){
        const angle=rand()*2*PI,r=38+rand()*57;
        const x=cell.x+cos(angle)*r,z=cell.z+sin(angle)*r;
        const height=sample(x,z)-sea;
        if(height<-.54||height>2.1||at(x*.043,z*.043)<.31)continue;
        shore(x,z,cell.swell&&rand()<.64,1.16+rand()*.87);
      }
    }
    stats.boulders=rocks.length;stats.reeds=reeds.length;
    for(const [items,stone]of [[rocks,true],[reeds,false]]){
      if(!items.length)continue;
      const mesh=new T.InstancedMesh(stone?new T.IcosahedronGeometry(1,0):new T.ConeGeometry(1,1,4),
        new T.MeshStandardMaterial({flatShading:true,roughness:.84}),items.length);
      const obj=new T.Object3D();
      items.forEach(([x,y,z,w,h,d,c],i)=>{
        obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set((rand()-.5)*.59,rand()*6,(rand()-.5)*.74);
        obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
        mesh.setColorAt(i,new T.Color(c).multiplyScalar(.58+rand()*.65));
      });
      mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);
    }
    return {river,time,close(){river.dispose();}};
  }
  return {reach,draw};
}

// The channel map is painted in world units, independent of the camera or
// screen resolution. Its phase channels advect small highlights downstream.
export const riverLight=`
  uniform sampler2D channels;
  uniform float tide;
  uniform float sea;
  vec3 riverColor(vec3 base,vec3 point){
    vec2 p=point.xz;
    vec2 uv=p/${span.toFixed(1)};
    vec4 ch=texture2D(channels,uv+.5)*(1.-smoothstep(.475,.5,max(abs(uv.x),abs(uv.y))));
    float edge=(ch.r-.443)*10.625;
    float grit=n(p*.65),silt=fbm(p*.19);
    float h=point.y-sea;
    float shore=1.-smoothstep(.15,2.8,h+grit*.48);
    float wet=1.-smoothstep(.06,.76,h+grit*.68-.38);
    base=mix(base,vec3(.53,.407,.226)*(.58+.47*grit+.34*silt),shore*.79);
    base*=1.-wet*.44;
    float high=smoothstep(14.,54.,point.y);
    base=mix(base,vec3(.24,.193,.156)*(.47+.87*silt+.67*grit),high*(1.-smoothstep(53.,78.,point.y+10.*silt)));
    if(ch.r<.009)return base;
    float bank=edge+(grit-.5)*.76;
    vec3 gravel=mix(vec3(.37,.278,.162),vec3(.154,.169,.072),silt);
    float phase=dot(ch.gb*2.-1.,vec2(cos(tide*2.5),-sin(tide*2.5)));
    float flow=n(p*vec2(.38,.68)+phase*.14);
    vec3 stream=mix(vec3(.105,.296,.226),vec3(.026,.142,.171),smoothstep(0.,2.6,edge));
    stream+=vec3(.11,.156,.15)*smoothstep(.63,1.16,flow+.21*phase);
    base=mix(base,gravel*(.43+.96*grit),smoothstep(-4.,-.21,bank)*.94);
    return mix(base,stream,smoothstep(-.42,.52,bank)*smoothstep(0.,.18,ch.a));
  }
`;

// Water and dry ground share the exact triangulation. The signed depth at
// every vertex supplies both the shoal gradient and a moving swash line.
export function surface(scene,ground,local,fetch,field,noise){
  const {sea,waters}=local;
  if(!local.stats.lakes&&!local.stats.seas)return;
  // Encode the projected relief once. Reflection rays sample this small
  // height map, never another camera or any unprojected map geometry.
  const {position,color}=ground.attributes,n=Math.round(Math.sqrt(position.count));
  const bytes=new Uint8ClampedArray(n*n*4);
  for(let i=0;i<position.count;i++){
    bytes[i*4]=color.getX(i)*255;bytes[i*4+1]=color.getY(i)*255;
    bytes[i*4+2]=color.getZ(i)*255;bytes[i*4+3]=(position.getY(i)-sea)*1.8+46;
  }
  const relief=new T.DataTexture(new Uint8Array(bytes.buffer),n,n,T.RGBAFormat);
  relief.magFilter=relief.minFilter=T.LinearFilter;relief.needsUpdate=true;
  const geo=new T.BufferGeometry(),under=[],triangles=ground.index.array;
  // Cull dry triangles at the highest crest before sending any water to the GPU.
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
    if(Math.min(position.getY(a),position.getY(b),position.getY(c))<=sea+.31)under.push(a,b,c);
  }
  local.stats.waterFaces=under.length/3;
  geo.setIndex(under);
  geo.setAttribute('position',position);
  geo.setAttribute('swell',new T.Float32BufferAttribute(fetch,1));
  const material=new T.ShaderMaterial({
    uniforms:{grain:{value:field.tex},tide:waters.time,sea:{value:sea},relief:{value:relief},channels:{value:waters.river}},
    vertexShader:`
      attribute float swell;
      varying vec3 bed;
      varying float openSea;
      uniform float sea,tide;
      void main(){
        bed=position;
        openSea=swell;
        float wave=.5*sin(dot(position.xz,vec2(.21,.087))+tide*1.74)+.5*cos(position.x*.08-position.z*.28+tide*1.16);
        float level=sea+mix(.058,.28,swell)*wave;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,level,position.z,1.);
      }
    `,
    fragmentShader:noise+`
      varying vec3 bed;
      varying float openSea;
      uniform float sea,tide;
      uniform sampler2D relief,channels;
      vec3 terrainRay(vec2 origin,vec3 dir,vec3 sky){
        if(dir.y>.44)return sky;
        vec3 result=sky;
        for(int i=0;i<10;i++){
          float dist=520.*pow(.661,float(i));
          vec2 p=origin+dist*dir.xz;
          vec2 f=sign(p)*(sqrt(144400.+2440.*abs(p))-380.)/1220.;
          vec4 t=texture2D(relief,.5+f*.4985);
          float height=(255.*t.a-46.)/1.8;
          float edge=smoothstep(-1.,1.,height-dist*max(.022,dir.y));
          result=mix(result,t.rgb*(.49+.002*dist)+.035,edge);
        }
        return result;
      }
      float swellNoise(vec2 p,float t){
        return .56*n(p*vec2(.24,.59)+vec2(t*.59,-t*.22))+
               .28*n(p*vec2(.68,.27)-vec2(t*.67,t*.45))+
               .16*n(p*vec2(.79,1.34)+vec2(t*.28,t*.7));
      }
      void main(){
        vec2 p=bed.xz;
        float salt=smoothstep(.03,.72,openSea);
        float t=tide*(.49+salt*.53);
        float depth=max(0.,sea-bed.y);
        vec3 v=normalize(cameraPosition-vec3(p.x,sea,p.y));
        float d=length(cameraPosition-vec3(p.x,sea,p.y));
        float turbulence=swellNoise(p,t);
        vec2 grad=vec2(swellNoise(p+vec2(.36,0.),t),swellNoise(p+vec2(0.,.36),t))-turbulence;
        vec2 ridge=vec2(sin(.28*p.x-.14*p.y+t),cos(.33*p.y+t*1.46));
        vec3 normal=normalize(vec3((grad.x*2.04+ridge.x*.053)*(.54+.8*salt),1.,(grad.y*2.03+ridge.y*.067)*(.54+.8*salt)));
        vec3 skyRay=reflect(-v,normal);
        float horizon=1.-max(0.,skyRay.y);
        vec3 reflection=mix(vec3(.185,.37,.55),vec3(1.,.79,.56),pow(horizon,3.));
        float haze=fbm(skyRay.xz*6.+t*.017);
        reflection=mix(reflection,vec3(.87,.88,.76),.78*smoothstep(.46,.69,haze));
        reflection=terrainRay(p,skyRay,reflection);
        float fresnel=.024+.77*pow(1.-max(0.,dot(v,normal)),3.8);
        float gleam=pow(max(0.,dot(skyRay,normalize(vec3(.80,.44,.48)))),138.);
        float shelf=n(p*.064+vec2(3.1))+n(p*.19)*.28;
        float h=max(0.,depth+.76*(shelf-.52));
        vec3 deep=mix(vec3(.007,.071,.069),vec3(.003,.042,.101),salt);
        vec3 mid=mix(vec3(.025,.181,.138),vec3(.016,.179,.237),salt);
        vec3 sand=mix(vec3(.217,.37,.194),vec3(.282,.529,.418),salt);
        vec3 c=mix(sand,mid,smoothstep(.03,3.6,h));
        c=mix(c,deep,smoothstep(2.3,10.3,h));
        c*=.67+.51*turbulence+.20*shelf;
        c=mix(c,reflection,fresnel)+vec3(1.,.82,.61)*gleam*(1.15+salt*1.9);
        float breaker=sin(depth*4.23+t*2.5+1.84*shelf);
        float shore=1.-smoothstep(.16,2.85,depth);
        // Carry the same current into the basin. There should be no white
        // beach line crossing the river or sudden colour step at its mouth.
        vec4 channel=texture2D(channels,p/${span.toFixed(1)}+.5);
        float mouth=smoothstep(.09,.75,channel.r)*(1.-smoothstep(.4,4.8,depth));
        float flow=dot(channel.gb*2.-1.,vec2(cos(2.5*tide),-sin(2.5*tide)));
        c=mix(c,vec3(.026,.142,.158)*(.72+turbulence*.67+.15*flow),mouth);
        float foam=smoothstep(.49,.79,turbulence+.22*breaker+.29*shore);
        float rush=(1.-smoothstep(.08,.92,depth+.22*breaker))*smoothstep(.12,.56,turbulence);
        c=mix(c,vec3(.88,.93,.82),min(.86,foam*.65+rush*.52)*shore*(.29+.71*salt)*(1.-mouth));
        c+=vec3(.55,.71,.66)*smoothstep(.78,.99,turbulence)*(.12+.67*salt);
        c=mix(c,vec3(.66,.71,.73),1.-exp(-d*d*.000000105));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const water=new T.Mesh(geo,material);
  material.addEventListener('dispose',()=>relief.dispose());
  water.name='coastal-water';
  scene.add(water);
}
