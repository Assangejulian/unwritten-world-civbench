import * as T from './vendor/three/three.module.js';

// One shallow, displaced patch follows the measured hull sections. Keep the
// surface level while the boat rocks. The longer stern trail fades in under way.
const surfaces=new WeakMap();
function surface(asset,{length,breadths,blades,oars}){
  if(surfaces.has(asset))return surfaces.get(asset);
  const points=[],beams=[],faces=[],last=breadths.length-1;
  const width=Math.max(...breadths)+(blades?7.52:oars?5.264:4.267);
  const n=22;
  for(let i=-7;i<=last+3;i++){
    const z=length*(2*i/last-1);
    for(let j=0;j<=n;j++){
      const k=points.length/3;
      points.push(width*(2*j/n-1),0,z);
      beams.push(breadths[Math.max(0,Math.min(last,i))]);
      if(i>-7&&j>0)faces.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('beam',new T.Float32BufferAttribute(beams,1));
  geometry.setIndex(faces);
  asset.addEventListener('dispose',()=>geometry.dispose());
  surfaces.set(asset,geometry);
  return geometry;
}

const waterVertex=`
  attribute float beam;
  varying vec3 sea;
  uniform float elapsed;
  uniform float running;
  void main(){
    sea=vec3(position.x,beam,position.z);
    vec3 point=position;
    float phase=point.z*2.38+point.x*1.91+elapsed;
    point.y=.17+(.051+.047*running)*sin(phase)*cos(point.x*2.04-elapsed);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`;
const waterFragment=`
  varying vec3 sea;
  uniform float elapsed;
  uniform float running;
  uniform float visiblePart;
  uniform float lengthAtWater;
  uniform float broad;
  uniform vec4 skyState;
  float hash(vec2 x){
    vec3 t=fract(vec3(x.xyx)*vec3(.1031,.1030,.0973));
    t+=dot(t,t.yzx+33.33);
    return fract((t.x+t.y)*t.z);
  }
  float noise(vec2 x){
    vec2 p=floor(x),v=fract(x);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(p),hash(p+vec2(1.,0.)),v.x),
               mix(hash(p+vec2(0.,1.)),hash(p+vec2(1.,1.)),v.x),v.y);
  }
  #ifdef BANK_SIZE
    uniform vec3 tips[BANK_SIZE*2];
    float stroke(int start,float ripples){
      vec2 from=tips[start].xz;
      vec2 bank=tips[start+BANK_SIZE-1].xz-from;
      float slot=dot(sea.xz-from,bank)/max(.001,dot(bank,bank));
      int i=int(clamp(slot,0.,1.)*float(BANK_SIZE-1)+.5);
      vec3 blade=tips[start+i];
      float contact=1.-smoothstep(.086,.446,blade.y);
      vec2 d=sea.xz-blade.xz;
      d.y+=.378*running;
      d.x+=sign(blade.x)*.109;
      float r=length(d*vec2(1.183,1.363-.618*running))+.663*(ripples-.5);
      float rim=1.-smoothstep(.034,.386,abs(r-.364));
      return contact*(1.-smoothstep(.289,1.029,r))*(.441+.194*running+.278*rim);
    }
  #endif
  void main(){
    float x=abs(sea.x),u=sea.z/lengthAtWater;
    float back=max(0.,-1.-u)*lengthAtWater;
    float front=max(0.,u-1.)*lengthAtWater;
    float w=mix(sea.y,max(.5,broad)*.78+back*.194,smoothstep(0.,2.,back));
    float a=sea.z*1.377+sin(sea.x*2.7)+elapsed;
    vec2 p=vec2(sea.x*3.07,sea.z*1.684);
    float eddy=noise(p+vec2(.551*cos(elapsed)+.67*sin(a),1.127*sin(a)));
    float bubbles=noise(p*4.+vec2(.69*eddy,.95*cos(elapsed+sea.z)));
    float riffle=.173*sin(a+sea.z*.54+eddy*3.31)+.08*sin(5.*sea.z+elapsed);
    float d=x-w-riffle-.18*eddy;
    float falloff=1.-smoothstep(.055,1.124+.137*running,front);
    falloff*=1.-smoothstep(.081,1.02+running*4.128,back);
    float spread=1.04+running*(.35+.42*max(0.,-u));
    float side=1.-smoothstep(.026,2.36*spread,d);
    float turbulence=smoothstep(.015,.68,back);
    float inboard=mix(smoothstep(-1.41,-.29,d),1.,turbulence);
    float foam=1.-smoothstep(.077,.713,abs(d-.211-.173*sin(a*2.)));
    float bow=smoothstep(.586,.989,u);
    foam*=.47+.273*bow+.2*running;
    foam+=.272*(1.-smoothstep(.083,.397,abs(d-(.908+running*.4))));
    foam+=turbulence*running*.239;
    float splash=0.;
    #ifdef BANK_SIZE
      splash=max(stroke(0,eddy),stroke(BANK_SIZE,bubbles));
    #endif
    float froth=(foam+.734*splash)*(.427+eddy*.813+.811*bubbles)+.514*eddy+.331*bubbles-.428;
    float white=smoothstep(.431,.961,froth);
    vec3 water=mix(vec3(.006,.061,.139),vec3(.016,.277,.468),smoothstep(-.346,.743,froth));
    water=mix(water,vec3(.756,.957,.924),white);
    water*=mix(vec3(1.),vec3(.143,.265,.457),skyState.y)*(1.-.27*skyState.z);
    float alpha=visiblePart*max(splash,falloff*inboard*side)*(.341+.206*eddy+.644*white+.137*running);
    gl_FragColor=vec4(water,clamp(alpha,0.,.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const cloud=new T.IcosahedronGeometry(1,1);
function steam(mesh,funnels,sky){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{haze:{value:0},phase:{value:0},skyState:sky},
    vertexShader:`
      uniform float phase;
      varying vec3 vFacing;
      varying float age;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        age=fract(phase+float(gl_InstanceID)*.61803399);
        vFacing=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying float age;
      varying vec3 vFacing;
      uniform float haze;
      uniform vec4 skyState;
      void main(){
        float volume=pow(max(0.,normalize(vFacing).z),1.74);
        float alpha=haze*volume*smoothstep(0.,.116,age)*(1.-smoothstep(.16,.99,age));
        vec3 soot=mix(vec3(.009,.01,.011),vec3(.146,.151,.151),age);
        gl_FragColor=vec4(soot*(1.-.62*skyState.y),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const count=8*funnels.length;
  const cast=new T.InstancedMesh(cloud,material,count);
  cast.name='Funnel smoke';
  cast.raycast=()=>{};
  cast.frustumCulled=false;
  cast.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.joints.root.add(cast);
  mesh.material.addEventListener('dispose',()=>{cast.dispose();material.dispose();});
  const shape=new T.Matrix4();
  return (phase,running,amount,still)=>{
    cast.visible=!still&&amount>.01&&!mesh.field;
    if(!cast.visible)return;
    material.uniforms.haze.value=(.358+.248*running)*amount;
    material.uniforms.phase.value=phase;
    for(let i=0;i<count;i++){
      const [x,y,z,r]=funnels[i%funnels.length];
      const u=i*.61803399+phase,t=u-Math.floor(u);
      const width=r*(.681+t*1.761),swirl=t*Math.sin(t*11+i*3.62);
      shape.makeScale(width,width*.833,width*(1.02+.27*running))
        .setPosition(x+.27*swirl,y+.028+t*3.593,z-(2.04+2.369*running)*t*t+.15*swirl);
      cast.setMatrixAt(i,shape);
    }
    cast.instanceMatrix.needsUpdate=true;
  };
}

// Use the oar as the reference frame for both hands. Solve the elbows in
// chest space, so the wrists stay put even while the rower leans into a stroke.
export function rowCrew(joints,profile){
  const [count,width,z]=profile.oars,[grip,spacing]=profile.rowHandles;
  const rowers=[];
  for(const f of [-1,1])for(let i=0;i<count;i++){
    const id=(f<0?'L':'R')+i,body=joints['row'+id],oar=joints['sweep'+id];
    const axis=new T.Vector3(f*width-oar.rest.x,.085-oar.rest.y,z);
    const arms=[-1,1].map(sign=>{
      const code=id+(sign<0?'A':'B'),upper=joints['pull'+code],fore=joints['draw'+code];
      const handle=axis.clone().multiplyScalar(-grip+sign*f*spacing);
      const end=oar.rest.clone().add(handle).sub(body.rest).sub(upper.rest).sub(fore.rest);
      return {upper,fore,sign,handle,a:fore.rest.length(),b:end.length(),
        proximal:fore.rest.clone().normalize(),distal:end.normalize()};
    });
    rowers.push({body,oar,arms,f,rate:i===count-1?1.071:.974});
  }
  const local=new T.Quaternion(),inverse=new T.Quaternion(),axis=new T.Vector3(),pole=new T.Vector3();
  const first=new T.Vector3(),second=new T.Vector3();
  return ()=>{
    for(const {body,oar,arms,f,rate} of rowers){
      body.rotation.x=-.046+rate*f*oar.rotation.y;
      inverse.copy(body.quaternion).invert();
      for(const {upper,fore,sign,handle,a,b,proximal,distal} of arms){
        axis.copy(handle).applyQuaternion(oar.quaternion).add(oar.position)
          .sub(body.position).applyQuaternion(inverse).sub(upper.position);
        const d=Math.max(.001,axis.length());
        axis.divideScalar(d);
        pole.set(1.073*sign,-.736,.117);
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        const along=(a*a+d*d-b*b)/(2*d);
        first.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
        second.copy(axis).multiplyScalar(d).sub(first);
        upper.quaternion.setFromUnitVectors(proximal,first.normalize());
        fore.quaternion.setFromUnitVectors(distal,second.normalize()).premultiply(local.copy(upper.quaternion).invert());
      }
    }
  };
}

// The blades have different pivots on the deck. Follow their actual tips,
// including the rotation of the hull, in the local frame of the sea surface.
function bladeEnds(mesh,profile){
  const ends=profile.blades?.slice()??[];
  if(profile.oars){
    const [count,width,z]=profile.oars;
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const bone=mesh.joints[(side<0?'sweepL':'sweepR')+i];
      ends.push({bone,tip:new T.Vector3(side*width,.085,z+bone.rest.z).sub(bone.rest)});
    }
  }
  if(!ends.length)return null;
  const value=ends.map(()=>new T.Vector3());
  return {value,update(inverse){
    for(let i=0;i<ends.length;i++){
      const {bone,tip}=ends[i];
      const p=value[i].copy(tip).applyQuaternion(bone.quaternion).add(bone.position);
      if(bone.parent===mesh.joints.root)p.applyQuaternion(bone.parent.quaternion).add(bone.parent.position);
      if(inverse)p.applyQuaternion(inverse);
    }
  }};
}

export function hullWash(mesh,profile,light=null){
  const sky=light??{value:new T.Vector4()};
  const uniforms={skyState:sky,elapsed:{value:0},running:{value:0},visiblePart:{value:1},
    lengthAtWater:{value:profile.length},broad:{value:Math.max(...profile.breadths)}};
  const blades=bladeEnds(mesh,profile);
  const turn=profile.hull?new T.Quaternion():null;
  if(blades)uniforms.tips={value:blades.value};
  const defines=blades?{BANK_SIZE:blades.value.length/2}:{};
  const material=new T.ShaderMaterial({uniforms,defines,transparent:true,depthWrite:false,
    vertexShader:waterVertex,fragmentShader:waterFragment});
  const patch=new T.Mesh(surface(mesh.geometry,profile),material);
  patch.raycast=()=>{};
  patch.name='Bow wash';
  mesh.add(patch);
  mesh.material.addEventListener('dispose',()=>material.dispose());
  const plume=profile.funnels?.length?steam(mesh,profile.funnels,sky):null;
  return (phase,running,fall,still=false)=>{
    const wake=profile.submerged?.074+.926*(still?0:running):1;
    const amount=mesh.material.opacity*(1-fall)*wake;
    patch.visible=amount>.014;
    if(patch.visible){
      if(turn){
        patch.rotation.y=profile.hull.rotation.y;
        turn.copy(patch.quaternion).invert();
      }
      blades?.update(turn);
    }
    uniforms.elapsed.value=still?0:phase*Math.PI*2;
    uniforms.running.value=still?0:running;
    uniforms.visiblePart.value=amount;
    plume?.(phase,running,amount,still);
  };
}
