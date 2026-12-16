import * as T from './vendor/three/three.module.js';
import {strideMachine} from './company-titan.js';
import {attackTiming} from './unit-combat.js';

const {release,flight,impact}=attackTiming('giantdeathrobot','shell');
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);

// The effect is one depth-tested strip in view space. Its two anchors are
// world positions, so both the pivot and the terminus survive camera changes.
const vertexShader=`
  uniform vec3 fromWorld,toWorld;
  uniform float radius;
  varying vec2 point;
  varying float span;
  void main(){
    vec3 a=(viewMatrix*vec4(fromWorld,1.)).xyz;
    vec3 b=(viewMatrix*vec4(toWorld,1.)).xyz;
    vec2 ray=b.xy-a.xy;
    float len=length(ray);
    vec2 axis=len>.00001?normalize(ray):vec2(1.,0.);
    float margin=radius*3.7;
    point=vec2(mix(-margin,len+margin,uv.x),position.y*margin*2.);
    span=len/radius;
    float t=clamp(point.x/max(.0001,len),0.,1.);
    vec3 p=vec3(a.xy+axis*point.x+vec2(-axis.y,axis.x)*point.y,mix(a.z,b.z,t)+radius*.13);
    gl_Position=projectionMatrix*vec4(p,1.);
    point/=radius;
  }`;
const fragmentShader=`
  varying vec2 point;
  varying float span;
  uniform float phase,charge,progress,heat,echo;
  float spot(float d,float n){return exp2(-n*d*d);}
  float flare(vec2 uv,float size){
    vec2 d=uv/max(size,.01);
    float r=length(d);
    return .47*spot(r,1.83)+1.8*spot(r,11.)+.67*spot(d.x,130.)*spot(d.y,1.86);
  }
  void main(){
    float x=point.x,y=point.y;
    float head=progress*span;
    float dx=x-head;
    float along=smoothstep(-.09,.066,x)*(1.-smoothstep(-.082,.114,dx));
    float distance=length(point);
    float tail=length(vec2(dx,y));
    float ripple=sin(x*3.64-36.*phase);
    float spiral=sin(x*1.6-42.*phase);
    float corona=spot(y,.958*3.8)*.34+spot(y,36.)*.613;
    float filament=spot(y-.218*spiral,305.)+spot(y+.218*spiral,317.);
    float stream=(1.+.081*ripple)*along*heat;
    vec3 cold=vec3(.014,.467,1.);
    vec3 sky=vec3(.066,.952,1.);
    vec3 white=vec3(.84,1.,1.);
    vec3 color=stream*(cold*corona+sky*.143*filament+white*1.67*spot(y,206.));
    float ring=spot(distance-.279-.414*charge,245.);
    float pulse=.92+.08*cos(phase*73.);
    color+=charge*sky*flare(point,.57+charge*.77)*pulse;
    color+=charge*(white*spot(distance,18.)+sky*ring*.677);
    color+=heat*(white*spot(tail,17.)+sky*flare(vec2(dx,y),.784));
    vec2 p=vec2(x-span,y);
    float r=length(p);
    float angle=atan(p.y,p.x+.00001);
    float streak=pow(max(0.,sin(angle*11.+phase*3.)*cos(angle*19.+1.38)),4.);
    float wake=spot(r-.342-echo*2.084,62.)+.41*streak*spot(r-echo*2.,2.);
    float flash=(echo>0.?1.:0.)*pow(1.-echo,2.);
    color+=flash*(sky*(wake+.96*flare(p,1.86))+white*spot(r,8.));
    if(dot(color,vec3(.3,.45,.25))<.002)discard;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    gl_FragColor.a=min(1.,max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b));
  }`;

function install(actor){
  const uniforms={
    fromWorld:{value:new T.Vector3()},toWorld:{value:new T.Vector3()},
    radius:{value:1},phase:{value:0},charge:{value:0},progress:{value:0},heat:{value:0},echo:{value:0}
  };
  const strip=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
    depthTest:true,depthWrite:false,toneMapped:false
  }));
  strip.name='Radiance';strip.frustumCulled=false;strip.renderOrder=4;
  strip.raycast=()=>{};
  actor.add(strip);
  function dispose(){
    actor.removeEventListener('removed',dispose);
    strip.removeFromParent();strip.geometry.dispose();strip.material.dispose();
    actor.beam=null;
  }
  actor.addEventListener('removed',dispose);
  actor.beam=strip;
  return strip;
}

export function radiance(actor,phase,target){
  const j=actor.joints;
  if(!j.radiance||phase<=0||phase>=1){
    if(actor.beam)actor.beam.visible=false;
    return;
  }
  const strip=actor.beam||install(actor);
  const u=strip.material.uniforms;
  const hinge=j.hinge1;
  if(!target)target=actor.localToWorld(new T.Vector3(5.6,9.37,22));
  // Interpolate the forearm in its parent's coordinates. Never accumulate
  // transforms across frames or move the mesh relative to its tile.
  const aim=hinge.parent.worldToLocal(target.clone()).sub(hinge.position).normalize();
  const forward=j.clutch1.rest.clone().add(j.radiance.rest).normalize().applyQuaternion(hinge.quaternion);
  const aligned=hinge.quaternion.clone().premultiply(new T.Quaternion().setFromUnitVectors(forward,aim));
  hinge.quaternion.slerp(aligned,ease(.065,release,phase)*(1-ease(impact+.076,.989,phase)));
  j.radiance.getWorldPosition(u.fromWorld.value);
  u.toWorld.value.copy(target);
  u.radius.value=actor.getWorldScale(new T.Vector3()).y;
  u.phase.value=phase;
  u.charge.value=ease(.109,release,phase)*(1-ease(.51,impact+.097,phase));
  u.heat.value=ease(release-.004,release+.039,phase)*(1-ease(impact,impact+.092,phase));
  u.progress.value=T.MathUtils.clamp((phase-release)/flight,0,1);
  u.echo.value=T.MathUtils.clamp((phase-impact)/(1-impact),0,1);
  strip.visible=phase>.109;
}

export function projectRadiance(r,actor,event,phase){
  const tile=event?.target&&r.game.map.tiles[event.target.tile];
  if(!tile||tile.hidden||tile.visible===false||r.reduced||event.actor.ranged===false){
    radiance(actor,0);
    return;
  }
  const ref={x:(actor.position.x-r.cam.x)*r.zoom+r.width/2};
  const point=r.screenNear(tile,ref),land=r.position(tile);
  const x=(point.x-r.width/2)/r.zoom+r.cam.x;
  const elevation=r.surfaceHeight(land.x,land.y)+7;
  radiance(actor,phase,new T.Vector3(x,elevation,land.y));
}
// Sample the same joints as the visible rig. Each puff keeps its launch
// point as the chassis falls away, including when scrubbing backwards.
function exhaust(actor){
  const count=40,birth=[],locations=[],shape=new T.PlaneGeometry();
  const rig={};
  for(const [name,bone] of Object.entries(actor.joints)){
    const part=rig[name]=new T.Object3D();
    part.rest=bone.rest;
  }
  for(let i=0;i<count;i++){
    const phase=.04+.956*i/(count-1);
    for(const b of Object.values(rig)){
      b.position.copy(b.rest);
      b.rotation.set(0,0,0);
    }
    strideMachine(rig,phase*2*Math.PI,0,'death',phase,0);
    const pos=phase<.19?new T.Vector3(1.592,4.36,2.797):new T.Vector3(1.325,5.331,-1.272);
    pos.applyQuaternion(rig.body.quaternion).add(rig.body.position).add(rig.root.position);
    locations.push(pos.x,pos.y,pos.z);birth.push(phase);
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(shape.index);
  geo.setAttribute('position',shape.attributes.position);
  geo.setAttribute('vent',new T.InstancedBufferAttribute(new Float32Array(locations),3));
  geo.setAttribute('birth',new T.InstancedBufferAttribute(new Float32Array(birth),1));
  geo.instanceCount=count;
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,
    uniforms:{phase:{value:0},fade:{value:1}},
    vertexShader:`
      attribute float birth;
      attribute vec3 vent;
      uniform float phase;
      varying float life,seed,flash;
      varying vec2 disc;
      void main(){
        seed=fract(71.43*birth+2.45);
        flash=1.-step(.19,birth);
        life=(phase-birth)/mix(.344,.138,flash);
        disc=position.xy*2.;
        if(life<0.||life>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 rise=vent+vec3(.441+seed,3.501+.742*seed,.426-seed)*life*(1.-.535*flash);
        rise.x+=.294*sin(4.16*life+seed*6.283);
        vec4 p=modelViewMatrix*vec4(rise,1.);
        float size=1.181+life*2.511+.277*seed+1.704*flash;
        p.xy+=position.xy*size*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 disc;
      varying float life,seed,flash;
      uniform float fade;
      void main(){
        float a=atan(disc.y,disc.x+.0001)+seed*6.283;
        float w=.088*sin(6.*a-7.*life)+.064*sin(3.*a+life*4.);
        float r=length(disc)*(1.+w);
        float ignite=1.-smoothstep(.02,.29+.383*flash,life);
        float skirt=exp2(-7.*r*r);
        float ember=pow(max(0.,1.-r),7.)*ignite;
        float ray=flash*pow(max(0.,cos(a*9.)),12.)*pow(max(0.,1.-r),2.);
        float alpha=(.41*skirt+2.142*ember+1.795*ray)*(1.-life)*smoothstep(0.,.066,life);
        vec3 ash=mix(vec3(.076,.062,.053),vec3(.376,.324,.284),.55*life+.362*seed);
        vec3 fire=mix(vec3(1.,.156,.012),vec3(1.,.85,.41),.87*ember);
        gl_FragColor=vec4(mix(ash,fire,ignite),min(1.,alpha)*fade);
        #include <colorspace_fragment>
      }`
  });
  const plume=new T.Mesh(geo,material);
  plume.name='Vapour';plume.frustumCulled=false;plume.renderOrder=3;
  plume.raycast=()=>{};
  actor.add(plume);
  const dispose=()=>{
    actor.removeEventListener('removed',dispose);
    plume.removeFromParent();geo.dispose();material.dispose();
    actor.vapour=null;
  };
  actor.addEventListener('removed',dispose);
  return plume;
}

export function reactor(actor,action,t){
  const broken=action==='death',pulse=action==='work'||action==='attack';
  const arc=broken?ease(.019,.069,t)*(1-ease(.089,.24,t)):0;
  const warm=pulse?ease(.076,release,t)*(1-ease(impact,.954,t)):0;
  const alive=broken?1-ease(.463,.855,t):1;
  actor.power.value.set(alive*(.966+.034*Math.cos(t*4*Math.PI)),warm,arc);
  if(broken&&t>.04){
    const plume=actor.vapour??=exhaust(actor);
    plume.material.uniforms.phase.value=t;
    plume.material.uniforms.fade.value=actor.material.opacity;
    plume.visible=actor.material.opacity>.01;
  }else if(actor.vapour)actor.vapour.visible=false;
}
