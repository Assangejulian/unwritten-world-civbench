import * as THREE from './vendor/three/three.module.js';

// Centre of the Fresnel lens in the original lighthouse GLB (Y up).
const lens='vec3(-10.5,21.715,-5.84)';

// _FINISH is a face-constant channel. Keep a single instanced draw for a
// building even where a pane, a mullion and its masonry share an edge.
export function facade(shader,coated,sky){
  shader.uniforms.skyState=sky;
  shader.fragmentShader='uniform vec4 skyState;\n'+shader.fragmentShader;
  // Blender's atlas V runs bottom-up and is flipped in the GLB. Physical
  // responses for the original pigment bands also work on untagged GLBs.
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float stripY=(1.-vMapUv.y)*512.;
    float timber=step(48.,stripY)*(1.-step(88.,stripY));
    float masonry=step(174.,stripY)*(1.-step(260.,stripY));
    float marble=masonry*smoothstep(.52,.81,max(diffuseColor.g,diffuseColor.b));
    float rain=max(0.,skyState.w);
    roughnessFactor=mix(roughnessFactor,.83-.35*rain,timber);
    roughnessFactor=mix(roughnessFactor,.91-.15*rain,masonry);
    roughnessFactor=mix(roughnessFactor,.48-.24*rain,marble);
    diffuseColor.rgb*=1.-rain*(timber*.23+masonry*.14-marble*.07);`);
  shader.vertexShader='attribute float _finish;varying float finishCode;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nfinishCode=_finish;');
  shader.fragmentShader='varying float finishCode;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float glassPane=1.-step(.45,abs(finishCode-1.));
      float alloy=1.-step(.45,abs(finishCode-2.));
      float gilt=1.-step(.45,abs(finishCode-3.));
      float verdigris=1.-step(.45,abs(finishCode-4.));
      float polish=glassPane+alloy+gilt+verdigris*.32;
      roughnessFactor=mix(roughnessFactor,.17+alloy*.18+gilt*.09,polish);
      roughnessFactor=max(.12,roughnessFactor-.055*skyState.w);`)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=.42*alloy+.58*gilt+.16*verdigris;`)
    .replace('#include <opaque_fragment>',`
      vec3 mirrored=reflect(-normalize(vViewPosition),normal);
      float horizon=mirrored.y*.6+mirrored.z*.8;
      float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 sky=mix(vec3(.23,.35,.46),vec3(.76,.9,1.),smoothstep(-.35,.64,horizon));
      sky=mix(sky,vec3(1.,.46,.19),skyState.x*.81);
      sky=mix(sky,vec3(.085,.18,.39),skyState.y);
      float rim=pow(max(0.,dot(mirrored,normalize(vec3(-.54,.72,.48)))),16.);
      vec3 metal=mix(vec3(.82,.91,1.),vec3(1.,.66,.22),gilt);
      outgoingLight+=sky*metal*polish*(.06+.14*glassPane+.26*fresnel+rim*.39);
      outgoingLight+=diffuseColor.rgb*(.19*alloy+.31*gilt+.085*verdigris);
      outgoingLight+=skyState.y*(verdigris*.63*vec3(.46,1.,.8)+gilt*.88*vec3(1.,.54,.096))
        *(.35+.65*abs(normal.z));
      #include <opaque_fragment>`);
}

export function illuminate(shader,lantern){
  if(lantern){
    shader.vertexShader='varying vec3 lampOffset;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      lampOffset=position-${lens};
      #include <project_vertex>`);
    shader.fragmentShader='varying vec3 lampOffset;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float radius=length(lampOffset.xz);
      float glass=(1.-smoothstep(1.08,1.26,abs(lampOffset.y)))*(1.-smoothstep(1.52,1.63,radius));
      outgoingLight+=vec3(1.,.48,.10)*(glass*2.2+.27*exp(-dot(lampOffset,lampOffset)*.11));
      #include <opaque_fragment>`);
    return;
  }
  // Only the authored trim, windows and bulbs emit. Retain the wash on stone,
  // but attenuate dark grain on the polished cladding of these late buildings.
  shader.vertexShader='attribute float _lamp;varying float lampFlux;\n'+shader.vertexShader
    .replace('#include <project_vertex>','lampFlux=_lamp;\n#include <project_vertex>');
  shader.fragmentShader='varying float lampFlux;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93),.39+.4*min(1.,lampFlux));`)
    .replace('#include <opaque_fragment>',`
      vec3 radiant=diffuseColor.rgb/max(.08,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
      outgoingLight+=radiant*lampFlux*(1.+skyState.x*.34+skyState.y*1.34);
      #include <opaque_fragment>`);
}

// One camera-facing quad per lantern. Project the rotating optical axis into
// camera space, so rotating the stand or turning the coast also turns the beam.
export function beacon(clock,instances){
  const geometry=new THREE.PlaneGeometry(2,2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,premultipliedAlpha:true,toneMapped:false,
    uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying vec2 offset;
      varying vec2 reach;
      varying float incidence;
      void main(){
        mat4 m=modelViewMatrix;
        #ifdef USE_INSTANCING
          m=m*instanceMatrix;
        #endif
        float a=.69*clock+.28;
        vec3 axis=vec3(cos(a),-.09,sin(a));
        vec3 dir=normalize(mat3(m)*axis);
        float span=21.-6.*smoothstep(0.,1.,dot(axis.xz,normalize(${lens}.xz)));
        reach=span*dir.xy;
        incidence=smoothstep(.36,.99,dir.z);
        offset=position.xy*25.;
        vec4 p=m*vec4(${lens},1.);
        p.xyz+=vec3(offset,1.61)*length(m[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec2 reach;
      varying float incidence;
      void main(){
        float d=length(offset);
        float along=dot(offset,reach)/max(.1,dot(reach,reach));
        float t=clamp(along,0.,1.);
        float width=.72+t*3.25;
        float crossRay=length(offset-reach*t)/width;
        float beam=exp(-2.6*crossRay*crossRay)*(1.-smoothstep(.06,1.,t))*smoothstep(-.04,.04,along);
        vec2 star=abs(offset);
        float flare=exp(-star.y*5.-star.x*.38)+.6*exp(-star.x*5.-star.y*.48);
        float halo=.78*exp(-d*d*.17)+.32*exp(-d*d*.033);
        float glow=beam*.67+(halo+.42*flare)*(.67+incidence*.49);
        gl_FragColor=vec4(vec3(1.,.65,.21)*glow,min(1.,glow));
      }`
  });
  const light=instances?new THREE.InstancedMesh(geometry,material,instances):new THREE.Mesh(geometry,material);
  light.name='lantern-beam';
  light.frustumCulled=false;
  light.raycast=()=>{};
  light.renderOrder=24;
  return light;
}
