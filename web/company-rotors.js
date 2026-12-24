import * as T from './vendor/three/three.module.js';

// Find the actual hub and blade span in each bind pose. One draw covers
// every rotor of a formation, including all eight hubs of a swarm.
const radii=new WeakMap(),plane=new T.PlaneGeometry(2,2);
const floor=new T.Matrix4().makeRotationX(-Math.PI/2);
const tail=new T.Matrix4().makeRotationY(Math.PI/2);
const mat=new T.Matrix4(),parent=new T.Matrix4();
const vertexShader=`
  varying vec2 disc;
  void main(){
    disc=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec2 disc;
  uniform float strength;
  uniform float blades;
  void main(){
    float radius=length(disc);
    if(radius>1.||radius<.072)discard;
    float p=atan(disc.y,disc.x);
    // Integrate the fan of a rotating blade over a short exposure. Its
    // tapered tip paints a lighter ring. The hub stays opaque on the mesh.
    float theta=blades*(p+.397-.113*radius);
    float wave=.5+.5*cos(theta+.822);
    float edge=1.-smoothstep(.866,1.,radius);
    float streak=smoothstep(.374,.968,wave);
    float blade=pow(max(0.,cos(theta-.31)),5.);
    float glint=pow(max(0.,cos(theta-.619)),26.);
    float ring=1.-smoothstep(.009,.066,abs(radius-.894));
    float tip=pow(ring,1.5)*(.383+.617*wave);
    float cut=smoothstep(.079,.243,radius);
    float alpha=(.074+.083*streak+.126*blade+.061*glint)*edge+.064*tip;
    float highlight=smoothstep(.437,.946,.5+.5*cos(2.*p+.846+.271*radius));
    if(blades<2.5){
      alpha=(.061+.119*streak+.108*blade+.039*glint)*edge+.034*tip;
    }
    vec3 sweep=mix(vec3(.037,.031,.026),vec3(.256,.231,.184),.51*wave+.39*highlight);
    sweep+=vec3(.506,.432,.291)*(.373*tip+.126*streak+.34*glint*highlight);
    if(blades>3.5){
      // A short exposure keeps a dark leading edge inside each blurred arc.
      // Tip stripes remain legible over bright roads and snow.
      float front=pow(max(0.,cos(theta-.24+.13*radius)),24.);
      float stripe=smoothstep(.794,.832,radius)*(1.-smoothstep(.877,.904,radius));
      float paint=front*stripe;
      sweep=mix(sweep,vec3(.017,.015,.012),.94*front+.06*blade);
      sweep=mix(sweep,vec3(.91,.54,.123),paint);
      alpha=(.047+.125*streak+.19*blade+.295*front)*edge+.078*tip;
    }
    if(blades<2.5)sweep*=.667;
    gl_FragColor=vec4(sweep,min(1.,strength*alpha*cut));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function rotorWash(mesh){
  const geometry=mesh.geometry,{bones,boneInverses}=mesh.skeleton;
  if(!radii.has(geometry)){
    const hubs=new Map(),p=new T.Vector3();
    for(const [i,bone] of bones.entries())if(/^(rotor|fan|prop)\d+$/.test(bone.name))hubs.set(i,0);
    const {position,skinIndex}=geometry.attributes;
    for(let k=0;k<position.count;k++){
      const i=skinIndex.getX(k);
      if(!hubs.has(i))continue;
      p.fromBufferAttribute(position,k).applyMatrix4(boneInverses[i]);
      hubs.set(i,Math.max(hubs.get(i),p.length()));
    }
    radii.set(geometry,Array.from(hubs));
  }
  const hubs=radii.get(geometry);
  const blades=mesh.name==='helicopter'?4:mesh.joints.prop0?3:2;
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{strength:{value:1},blades:{value:blades}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const disc=new T.InstancedMesh(plane,material,hubs.length);
  disc.name='Rotor sweep';disc.frustumCulled=false;disc.raycast=()=>{};
  disc.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.add(disc);
  mesh.material.addEventListener('dispose',()=>{disc.dispose();material.dispose();});
  return still=>{
    disc.visible=!still&&mesh.visible&&mesh.material.opacity>.012;
    mesh.shutter.value=disc.visible?1:0;
    if(!disc.visible)return;
    material.uniforms.strength.value=mesh.material.opacity*(mesh.name==='helicopter'?1.421:mesh.joints.prop0?1.686:1.75);
    for(let i=0;i<hubs.length;i++){
      const [index,r]=hubs[i],hub=bones[index];
      mat.makeScale(r,r,r);
      if(hub.name.startsWith('fan'))mat.premultiply(tail);
      else if(hub.name.startsWith('rotor'))mat.premultiply(floor);
      for(let bone=hub;bone!==mesh;bone=bone.parent){
        mat.premultiply(parent.compose(bone.position,bone.quaternion,bone.scale));
      }
      disc.setMatrixAt(i,mat);
    }
    disc.instanceMatrix.needsUpdate=true;
  };
}

// The tail glow is a tapered volume in the exhaust's local frame. Axial
// bands soften toward the tip while its brighter core stays on the socket.
const wake=new T.SphereGeometry(1,24,16);
export function flightGlow(mesh,sky){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    uniforms:{power:{value:0},time:{value:0},skyState:sky??{value:new T.Vector4()}},
    vertexShader:`
      varying vec3 facing;
      varying vec3 local;
      void main(){
        local=position.xyz;
        facing=normalMatrix*normal;
        vec3 p=position;
        float lengthwise=(1.-position.z)*.5;
        p.z=-lengthwise;
        p.xy*=1.369-.947*lengthwise;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 facing;
      varying vec3 local;
      uniform float time;
      uniform float power;
      uniform vec4 skyState;
      void main(){
        float t=(1.-local.z)*.5;
        float lift=pow(max(0.,normalize(facing).z),1.27);
        float strength=power*lift*(1.-smoothstep(.09,.897,t));
        float shimmer=.93+.07*sin(time*11.+t*19.);
        vec3 amber=mix(vec3(1.357,.619,.149),vec3(.842,.211,.074),t);
        amber=mix(amber,vec3(1.63,1.11,.616),smoothstep(.46,.961,strength));
        gl_FragColor=vec4(amber,shimmer*strength*(1.-.277*skyState.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const glow=new T.Mesh(wake,material);
  glow.name='Flight glow';
  glow.frustumCulled=false;
  glow.raycast=()=>{};
  mesh.joints.trail.add(glow);
  mesh.material.addEventListener('dispose',()=>material.dispose());
  return (t,walk,recoil,fall,still)=>{
    const power=mesh.material.opacity*(1.-fall)*(1.-.676*recoil);
    glow.visible=power>.02;
    material.uniforms.time.value=still?0:t;
    material.uniforms.power.value=power*(.667+.174*walk);
    glow.scale.set(.639,.639,1.727+1.11*walk+(still?0:.134*Math.cos(7*t)));
  };
}
