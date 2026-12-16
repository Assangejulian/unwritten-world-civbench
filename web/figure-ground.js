import * as T from './vendor/three/three.module.js';

// A patch of broken earth passing into the background at the horizon.
// Project the moving actor's actual shadow onto the same patch.
export function figureGround(){
  const material=new T.ShadowMaterial({color:0x161714,opacity:.59,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vGroundXY;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGroundXY=position.xy;');
    shader.fragmentShader=`
      varying vec2 vGroundXY;
      float earthHash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1541,.2368,.1182));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.z)*v.y);
      }
      float earth(vec2 p){
        vec2 g=floor(p),s=fract(p);s=s*s*(3.-2.*s);
        return mix(mix(earthHash(g),earthHash(g+vec2(1.,0.)),s.x),
                   mix(earthHash(g+vec2(0.,1.)),earthHash(g+vec2(1.)),s.x),s.y);
      }
    `+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
      vec2 p=vGroundXY;
      float grit=earth(p*vec2(63.,33.)),field=earth(p*6.5);
      float wash=.39*field+.41*earth(p*19.)+.2*grit;
      float radius=length(p*vec2(.664,.985));
      float alpha=1.-smoothstep(.26,1.61,radius+.35*(.57-field)+.24*(.5-grit));
      float stone=smoothstep(.62,.715,wash);
      vec3 soil=mix(vec3(.041,.039,.031),vec3(.241,.179,.113),wash);
      soil+=vec3(.072,.062,.04)*stone;
      float contact=.577*exp(-8.*dot(p,p));
      float shade=max(contact,gl_FragColor.a);
      gl_FragColor=vec4(mix(soil,vec3(.007,.006,.005),shade),alpha*(.85+shade*.22));
      #include <tonemapping_fragment>`);
  };
  const floor=new T.Mesh(new T.PlaneGeometry(6,6),material);
  floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;
  return floor;
}
