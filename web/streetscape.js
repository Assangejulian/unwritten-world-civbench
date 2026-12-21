// Peripheral housing (029). Lots are on the six wedges of the actual hex,
// not on the landmark's turntable. Local +Z faces the street.
import * as T from './vendor/three/three.module.js';
import {DIRECTIONS,WALL_TIERS,cityWallTier,civilizationEra,isWater} from '/rules.mjs';
import {cityOwnerView} from './city-owner-view.js';
import {cityBodyCondition} from './facility-condition.js';
import {adjoiningFarm,fieldCrop,FIELD_PITCH,FIELD_ROWS,FIELD_LENGTH,fieldFrequency,rowBend,headland} from './structure-layout.js';
import {uniqueCityKeys} from './unique-structures.js';
import {benchSurvey} from './terrain-relief.js';
import {cityMasonry,masonryShader} from './city-masonry.js';

const rural=new Set(['preserve','nationalpark','aqueduct','canal','dam','airport','roman_bath',
  'spaceport','missilesilo','barracks','windplant','solarplant','hydroplant']);
const rand=n=>{const f=Math.sin(n*13.377+3.43)*43758.5453;return f-Math.floor(f);};
const emptyPlot=new T.Matrix4();
const civicGardens=new Set(['greatlibrary','colosseum','parthenon','pantheon_rome','dayan_pagoda',
  'temple_of_heaven','big_ben','brandenburg_gate','louvre','empire_state','burj_khalifa','eiffel']);
const eligible=t=>t&&!t.hidden&&t.visible!==false&&!isWater(t)&&!t.pillaged&&!t.construction&&!t.naturalWonder&&
  (t.cityId!=null||t.district?.kind==='wonder'&&civicGardens.has(t.district.item)||
    t.district?.kind==='district'&&!rural.has(t.district.item)&&!rural.has(t.district.stage));

// Small, instanced landmarks on the outer apron leave the main upgrade readable.
function landmark(style,face,band){
  const ivory=0xf3e1bf,gold=0xebaf38,timber=0x69402e,slate=0x334459,brick=0xaa4631;
  const stone=0xab9682;
  function lathe(x,z,rings){
    for(let i=1;i<rings.length;i++){
      const point=(j,[y,r])=>[x+r*Math.sin(j*Math.PI/6),y,z+r*Math.cos(j*Math.PI/6)];
      for(let j=0;j<12;j++)face([point(j,rings[i-1]),point(j+1,rings[i-1]),point(j+1,rings[i]),point(j,rings[i])],rings[i][2],.86+.15*Math.sin(j*Math.PI/6));
    }
  }
  if(style==='dockyard'){
    band(0,-2,0,10,2.6,8,timber);
    for(let j=-4;j<=4;j++)band(j,.6,0,.93,.24,8,0xbc8855);
    for(const i of [-1,1])for(const j of [-1,1])band(4.5*i,-1.4,3.6*j,.7,3.2,.7,stone);
    // A stepped dry dock and a ship under rigging, distinct from the ordinary harbour beacon.
    for(const side of [-1,1]){
      band(0,.82,side*3.5,13,1.45,1.25,stone);
      for(let j=-2;j<=2;j++)band(2.75*j,2.25,side*3.5,.48,.77,.56,slate);
    }
    band(0,.88,0,9,2.7,1.1,0x42291d,13,4.3);
    band(0,3.6,0,13.3,.45,4.56,gold);
    band(-3.78,4,0,4.55,1.61,3.93,slate);
    for(let j=0;j<4;j++)band(-5.48+j*1.11,4.35,1.98,.65,.8,.16,0xffbd53);
    band(-3.78,5.58,0,4.97,.54,4.25,brick);
    for(const i of [-1,0,1]){
      const x=i*4.5,h=i===0?16:i===-1?11:12.5;
      band(x,3.98,0,.49,h,.46,timber,.22,.22);
      band(x-1,h+1,0,2.72,.34,.54,gold);
      band(x,h-.25,0,.31,.3,6.84,timber);
      if(i!==-1)for(const j of [-1,1]){
        face([[x,h-.5,0],[x,h-.5,3.1*j],[x+1.2,h-3,3.44*j],[x,h-5.3,2.68*j],[x,h-5.5,0]],ivory);
      }
    }
    face([[0,19.8,0],[3.3,19.6,.68],[6,19.9,.19],[6,17.7,.19],[3.3,17.4,.68],[0,17.6,0]],brick);
    face([[0,19.6,.2],[4.4,18.5,.9],[0,17.9,.2]],ivory);
    return;
  }
  band(-1,.01,-2,14,.26,12,0x98836a);
  for(let i=0;i<3;i++)band(0,.43*i,0,12-i,.45,7-i*.6,stone);
  if(style==='lavra'){
    for(const i of [-1,1,0]){
      const x=i*3.75,k=i?7:11,c=i?0x32828a:gold;
      band(x,1.25,0,3.65,k-1,4,ivory);
      band(x,k-3,2,.8,2.3,.2,slate);
      lathe(x,0,[[k,2.35],[k+.6,2.4,slate],[k+.8,1.45,c],[k+1.65,2.16,c],
        [k+2.65,2.24,c],[k+3.55,1.76,c],[k+5.45,.1,c]]);
      band(x,k+5,0,.22,1.95,.22,gold);band(x,k+6.2,0,1.25,.22,.22,gold);
    }
  }else if(style==='acropolis'){
    band(0,1.3,-1.2,9,6,2,0xc09775);
    for(let i=-2;i<=2;i++){
      band(i*2,1.3,2,1.3,.45,1.3,ivory);
      band(i*2,1.75,2,.95,5,.95,ivory,.71,.71);
      band(i*2,6.75,2,1.32,.6,1.32,ivory);
    }
    band(0,7.35,0,11,.8,5.8,ivory);band(0,8.15,0,11,.42,5.9,0x344e7c);
    band(0,8.57,0,11.7,3,6.3,ivory,.2,6.3);
    face([[-4,9,3.2],[4,9,3.2],[0,11,3.2]],brick);
  }else if(style==='suguba'){
    band(0,1.2,0,10,4,5,0xd08a4a);
    for(const i of [-1,0,1]){
      const x=i*3.6,h=i?7:10;
      band(x,1,0,3.25,h,4.5,0xc47235,2,3.5);
      band(x,h+1,0,2,2,2,0xe8a851,.38,.38);
      for(let j=4;j<h+1;j+=2)band(x,j,0,3.88,.32,5.6,timber);
      band(x,1.32,2.54,1.4,2.45,.1,0x552c1a);
      band(x,3.78,3,3.3,.39,2.4,i?0x2d7380:ivory);
    }
  }else{
    const korea=style==='seowon',roof=korea?0x29747b:slate;
    for(let i=0;i<(korea?1:3);i++){
      const y=1.3+i*4.2,w=10-i*1.7,h=korea?6:3.4;
      band(0,y,-.45,w,h,4,ivory);
      for(let x=-2;x<=2;x++)band(x*w*.21,y,2,.46,h,.46,korea?brick:timber);
      band(0,y,1.57,w*.72,h*.73,.07,timber);
      band(0,y+h-.5,0,w+1,.62,6,korea?0x439778:ivory);
      band(0,y+h,0,w+2,2.1,6.9,roof,w*.65,.3);
      band(0,y+h+2,0,w*.71,.41,.59,gold);
      for(const j of [-1,1])band((w/2+.66)*j,y+h,0,.64,.82,6.9,roof,.12,6.9);
    }
  }
}

function streetModel(key,clock,sky,fieldWaves){
  const [style,pattern]=key.split(':');
  key=style;
  const variation=Number(pattern)||0;
  const xyz=[],rgb=[],paints=new Map(),lanterns=[];
  function face(points,color,light=1){
    if(!paints.has(color))paints.set(color,new T.Color(color));
    const c=paints.get(color);
    for(let i=1;i<points.length-1;i++)for(const v of [points[0],points[i],points[i+1]]){
      xyz.push(...v);rgb.push(c.r*light,c.g*light,c.b*light);
      if(color===0xffbd53||color===0xfff492)lanterns.push(xyz.length/3-1);
    }
  }
  function band(x,y,z,w,h,d,c,u=w,v=d){
    const row=(a,b,k)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([s,t])=>[x+a*s/2,k,z+b*t/2]);
    const base=row(w,d,y),cap=row(u,v,y+h);
    for(let i=0;i<4;i++)face([base[i],base[(i+1)%4],cap[(i+1)%4],cap[i]],c,.84);
    face(cap,c,1.22);
  }
  const wall=['breach','rampart','stair','gate','bastion','turret','stump'].includes(key);
  if(key==='landmark'){
    landmark(pattern,face,band);
  }else if(wall){
    cityMasonry(key,variation,face,band);
  }else if(key==='gangway'){
    // Local Z runs from the rear of the wharf to the beach. Only the
    // longitudinal axis stretches and inclines with the landing.
    const timber=variation===0,pile=timber?0x674430:0x575963,edge=timber?0xcd965b:0xd8cdaf;
    band(0,-.79,0,4.84,.66,1,pile);
    const bays=timber?16:5;
    for(let i=0;i<bays;i++){
      const paint=timber?(i%3?0xb88451:0xc69765):0x9a968b;
      band(0,-.19,(i+.5)/bays-.5,4.78,.19,.958/bays,paint);
    }
    for(const s of [-1,1]){
      band(s*2.23,.04,0,.27,.29,1,edge);
      band(s*2.23,1.18,0,.2,.21,.94,edge);
      for(const z of [-.46,-.16,.16,.46]){
        band(s*2.23,-4.3,z,.48,5.76,.021,pile);
        band(s*2.23,1.45,z,.56,.17,.024,edge);
      }
    }
  }else if(key==='sluice'){
    // Stone-lined inlet with a wooden stop gate and a raised foot plank.
    band(0,-.37,0,2.32,.65,6.35,0x407e76);
    for(const s of [-1,1]){
      for(let j=-1;j<=1;j++)band(s*1.28,-.53,j*2.04,.73,1.37,1.98,0xb9ab88,.54,1.84);
      band(s*.93,-.42,-.63,.43,3.16,.54,0x6f4833);
    }
    band(0,1.98,-.65,2.85,.42,.55,0xb1844a);
    for(let j=0;j<3;j++)band(0,.88,1+j*.44,4.28,.26,.37,0xb88355);
  }else if(key==='baskets'){
    for(const [x,z,h] of [[-1.31,-.57,1.47],[1,-.64,1.22],[.49,1.24,1.03]]){
      band(x,-.38,z,1.52,h+.38,1.21,0xad7746,1.94,1.64);
      for(const y of [.33,h-.24])band(x,y,z,2.04,.22,1.72,0xe3b374);
      for(const s of [-1,1])band(x+.43*s,h,z,.73,.46,.97,variation===3?0x734577:0xf29b36,.28,.47);
    }
    for(let i=0;i<4;i++)band(-3.72+i*2.31,-.59,-2.18,.46,2.8,.38,0x755036);
    for(const y of [.56,1.49])band(-.29,y,-2.17,7.46,.31,.29,0xb99966);
  }else if(key==='ears'&&variation>=4){
    // Rounded, overlapping lobes rather than rows of identical green boxes.
    const orchard=variation===6,vine=variation===5;
    const crown=(x,y,z,r,h,d,c)=>{
      const point=(j,k)=>[x+r*Math.cos(j*1.25664+k*.51),y+k*h*.58,z+d*Math.sin(j*1.25664+k*.51)];
      for(let j=0;j<5;j++){
        const a=point(j,0),b=point(j+1,0),u=point(j,1),v=point(j+1,1);
        face([a,b,[x,y-h*.36,z]],c,.47);
        face([a,u,v,b],c,.67+.22*rand(j+12));
        face([u,[x+r*.16,y+h,z],v],c,1.07+.29*rand(j));
      }
    };
    if(orchard){
      band(0,-.58,0,.75,3.94,.076,0x70432a,.46,.053);
      crown(-1.06,2.85,.016,2.29,2.52,.254,0x649234);
      crown(1.29,2.64,.07,1.93,2.09,.195,0x76952d);
      crown(.31,4.12,-.04,2.08,2.3,.226,0x8cae38);
      for(const [x,h,z] of [[-2,3.91,.265],[.58,4.94,.198],[1.68,3.26,.283],[-.77,3.12,.29]]){
        face([[x-.36,h,z],[x,h+.54,z],[x+.46,h,z],[x,h-.41,z]],0xf99934);
      }
    }else{
      if(vine){
        for(const z of [-.37,.34])band(0,-.52,z,.32,4.12,.032,0x955d36);
        band(0,1.53,0,.29,.26,.86,0xbd8750);
      }
      for(let j=0;j<3;j++){
        const z=(j-1)*.296,h=rand(j+61)*.72;
        crown(.48*(rand(j+4)-.5),vine?1.72:.06,z,vine?1.23:1.88,1.87+h,.204,
          vine?0x617d29:j===1?0x78a532:0x608a2b);
        if(vine)face([[-1,1.85,z+.09],[-.21,1.76,z+.097],[-.64,.73,z+.124]],0x704473);
      }
    }
  }else if(key==='ears'){
    const leaf=[0xb89b42,0xc79a39,0xa4963b][variation],tip=[0xf4cf72,0xedc166,0xdfc964][variation];
    for(let j=0;j<6;j++){
      const seed=j+variation*29;
      const x=(j%2-.5)*1.21+1.46*(rand(seed+91)-.5),z=(j+.16+.62*rand(seed+17))/6-.5;
      const h=.86+rand(seed+331)*1.18,u=x+1.06*(rand(seed+2)-.26);
      const light=.85+rand(seed+74)*.25;
      if(variation===3){
        for(const s of [-1,1])face([[x-.56,-.41,z],[x+.46,-.36,z],[x+s*.69,h*.69,z+.062],[x+s*1.25,h,z+.024]],
          s<0?0x73a333:0xbcc962,light);
        continue;
      }
      face([[x-1,-.44,z-.061],[x+.93,-.44,z+.08],[u+.38,h*.81,z+.062],[u-.43,h,z-.079]],leaf,light);
      face([[u-.43,h,z-.079],[u+.38,h*.81,z+.062],[u+.45,h+.39,z+.012]],tip,light);
      if(j%3===1)face([[x-.39,.09,z+.043],[x+.07,.17,z+.021],[u+.81,h+.87,z+.083]],tip,light);
    }
  }else if(key==='cab'){
    band(0,.04,0,1.34,.76,2.37,0xe89b31,1.23,2.23);
    band(0,.8,-.13,1.21,.54,1.69,0x233b4a,1.04,1.16);
    band(0,1.34,-.13,1.13,.14,1.22,0xffe7a5);
    for(const s of [-1,1]){
      band(s*.43,.48,1.16,.29,.24,.17,0xfff492);
      for(const z of [-.74,.74])band(s*.6,-.06,z,.23,.48,.51,0x302b27);
    }
  }else if(key==='linden'){
    band(0,-.88,0,.49,4.17,.5,0x765636,.28,.28);
    for(const [x,z,h,r,c] of [[-.71,.21,3.3,1.63,0x7ca63f],[.84,-.06,3.82,1.49,0x98bc3f],[0,0,4.81,1.3,0xb2ca4c]]){
      const crown=(i,k)=>[x+Math.sin(i*1.257+k)*r,h+r*(k-.5),z+Math.cos(i*1.257+k)*r];
      for(let i=0;i<5;i++){
        const a=crown(i,0),b=crown(i+1,0),d=crown(i,1),e=crown(i+1,1);
        face([a,[x,h-r,z],b],0x315734);face([a,b,d],0x5b882d);
        face([d,b,e],c,.83);face([d,e,[x,h+r*1.05,z]],c);
      }
    }
  }else{
    const arcade=key==='arcade',flat=key==='terrace'||key==='loft'||arcade,clay=key==='villa';
    const levels=(key==='loft'?4:arcade?2:flat?3:clay?1:2)+(variation===5?1:0);
    const w=flat?7.36:5.74,d=flat?5.19:4.51,h=levels*1.9+.72;
    const cornice=0xf6e8ca,windows=flat?[0x365166,0x245365,0x48616c,0x414f60][variation%4]:0x493b39;
    band(0,-1.65,0,w+.68,2.19,d+.67,0x9a846a);
    const walls=[flat?0xeee2c9:0xe7ac6d,0xe4ad82,0x9dc2b9,0xe2d1a8,0xbf7655,0xf6e6cf,0xdabdaa];
    band(0,.47,0,w,h-.47,d,walls[variation]);
    for(let side=0;side<4;side++){
      const span=(side%2?d:w)/2,depth=(side%2?w:d)/2+.04;
      const at=(u,y)=>[[u,y,depth],[depth,y,-u],[-u,y,-depth],[-depth,y,u]][side];
      for(let j=0;j<levels;j++){
        const n=side%2?2:3;
        for(let i=0;i<n;i++){
          const x=((2*i+1)/n-1)*span,y=1.02+j*1.9,v=(flat?.59:.53)*span/n;
          const base=!j&&!side&&i===1?.42:y;
          face([at(x-v,base),at(x+v,base),at(x+v,y+1.07),at(x-v,y+1.07)],
            i===1&&j===1&&side===0?0xffbd53:windows);
          if(flat&&(!j||j===levels-1)){
            const reveal=.12,top=y+1.07;
            const lip=(u,k)=>{const p=at(u,k);p[side%2?0:2]+=side<2?reveal:-reveal;return p;};
            face([at(x-v,top),at(x+v,top),lip(x+v,top+.07),lip(x-v,top+.07)],0xaf9976);
          }
        }
      }
    }
    if(flat){
      if(variation===1||variation===4){
        for(let i=1;i<levels;i++){
          band(0,i*1.9+.39,2.92,5.96,.27,.93,cornice);
          band(0,i*1.9+.66,3.32,5.95,.51,.18,0x437d87);
        }
      }
      if(variation===2||variation===6)for(const x of [-2.74,2.74])band(x,.55,2.64,.4,h-.56,.48,0x90503e);
      for(let i=1;i<levels;i++)band(0,.57+1.9*i,0,w+.26,.19,d+.23,cornice);
      band(0,h,0,w+.33,.39,d+.31,0xfff9dc);
      if(key==='loft'){
        band(0,h+.39,0,w-.47,.11,d-.54,variation%2?0x788d5a:0x676962);
        band(-1.7,h+.5,-.16,2.52,.91,2.01,0xfff4da);
        band(1.34,h+.5,-.69,2.64,.48,1.39,0x376c87);
        band(-1.7,h+1.41,-.16,2.71,.18,2.21,0x716955);
        for(const s of [-1,1])band(1.34+s*.62,h+.98,-.69,1.05,.13,1.14,0x73939a);
      }else if(arcade){
        band(0,h+.39,0,w+.23,1.13,d+.27,0xc76446,w-.74,d-1.53);
        band(0,h+1.52,0,w-.74,.34,d-1.53,0xf6ad78);
        for(const s of [-1,1])band(2.2*s,h+1.83,0,1.6,.26,2.37,0x568a9c);
      }else{
        band(0,h+.39,0,w+.21,1.27,d+.11,0x47738b,w-1.4,.36);
        band(0,h+1.65,0,w-1,.22,.44,0x9fb7bb);
      }
      const canvas=[0xb64d3a,0x267b77,0xca8436,0x486477][variation%4];
      band(0,2.19,3.06,w*.94,.26,1.06,canvas,w*.91,.64);
      if(arcade)for(let i=-3;i<=3;i++)band(i*.97,1.97,3.56,.95,.26,.11,i%2?canvas:cornice);
      for(const s of [-1,1])band(s*(w/2-.23),.41,2.71,.34,1.88,.4,cornice);
    }else{
      band(0,h-.19,0,w+.79,.28,d+.71,0x764434);
      band(0,h+.09,0,w+1,1.97,d+.95,(clay!==!!(variation%2))?0xd56031:0x56687c,w*(.44+.077*variation),.2);
      band(0,h+2,0,w*.79,.28,.44,clay?0xe69951:0x8696a4);
      if(variation>=3)band(1.26,h+.65,1.22,1.27,1.45,1.36,0xe7e4c9,.92,.82);
      if(variation%3===2)band(0,1.87,2.41,4.23,.35,1.12,0x417b6d);
      band(-1.68,h+.69,-.39,.85,1.94,.75,0xad5a3d);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  if(key==='ears'){
    // Give the compressed strips a soft upward canopy normal. Keeping the
    // standard lighting path lets shadowed fields darken with the hillside.
    const normal=new Float32Array(xyz.length);
    for(let i=0;i<xyz.length;i+=3){
      normal[i]=.17*xyz[i];normal[i+1]=1;
      const shade=variation<4?.64+.41*Math.min(1,Math.max(0,xyz[i+1])*.78):1;
      for(let c=0;c<3;c++)rgb[i+c]*=shade;
    }
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
    material.customProgramCacheKey=()=>variation>=4?'vines':'grain';
    material.onBeforeCompile=shader=>{
      shader.uniforms.gustTime=clock;
      shader.uniforms.fieldWaves=fieldWaves;
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal*=faceDirection;');
      shader.vertexShader='uniform float gustTime;uniform vec2 fieldWaves;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 root=(instanceMatrix*vec4(position,1.)).xz;
        float gust=sin(gustTime*2.+root.x*fieldWaves.x+root.y*.12);
        transformed.x+=${variation>=4?'.018':'.098'}*max(0.,position.y)*gust;
        vColor.rgb*=.86+.079*sin(root.x*fieldWaves.y+root.y*.17)+.046*gust;`);
    };
    return {geometry,material};
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  if(key==='landmark'){
    material.emissive.set(0xffe6bc);
    material.emissiveIntensity=.038;
  }
  if(lanterns.length){
    const lit=new Float32Array(xyz.length/3);
    for(const i of lanterns)lit[i]=1;
    geometry.setAttribute('warmWindow',new T.BufferAttribute(lit,1));
    material.onBeforeCompile=shader=>{
      shader.uniforms.skyState=sky;
      shader.vertexShader='attribute float warmWindow;varying float windowLight;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nwindowLight=warmWindow;');
      shader.fragmentShader='uniform vec4 skyState;varying float windowLight;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`outgoingLight+=vec3(1.,.42,.065)*windowLight*(skyState.x+skyState.y*1.71);
          #include <opaque_fragment>`);
    };
  }
  if(wall){
    const lamps=material.onBeforeCompile;
    const span=key==='rampart'||key==='stair'||key==='breach';
    material.customProgramCacheKey=()=>`masonry-${span}-${variation===3}-${!!lanterns.length}`;
    material.onBeforeCompile=shader=>{
      lamps(shader);
      masonryShader(shader,span,variation===3);
    };
  }
  return {geometry,material};
}

// Keep the stonework anchored to the map as the static-overlay cache slides.
function paving(ctx,modern){
  const sheet=document.createElement('canvas');
  sheet.width=256;sheet.height=128;
  const c=sheet.getContext('2d');
  c.fillStyle=modern?'#776c59':'#a09b8a';c.fillRect(0,0,256,128);
  for(let j=0;j<32;j++)for(let i=-1;i<32;i++){
    const x=i*8+j%2*4,y=j*4;
    const value=rand(j*87+i);
    c.fillStyle=modern?`hsl(${32+value*8} 17% ${49+value*17}%)`:`hsl(${39+value*7} 19% ${71+value*8}%)`;
    c.fillRect(x,y,7.62,3.66);
    c.fillStyle='#efcf9445';c.fillRect(x,y,7,.74);
  }
  return ctx.createPattern(sheet,'repeat');
}

export class Streetscape{
  constructor(){
    this.models=new Map();
    this.sites=new Map();
    this.batches=new Map();
    this.ramparts=new Set();
    this.fields=new WeakMap();
    this.fieldWaves={value:new T.Vector2(.21,.11)};
  }
  add(r,key,id,x,z,yaw,w,h,depth=w){
    if(!this.models.has(key))this.models.set(key,streetModel(key,r.riverlands.clock,r.sky?.state,this.fieldWaves));
    if(!this.sites.has(key))this.sites.set(key,[]);
    const matrix=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,depth));
    matrix.setPosition(x+(r.renderOffset||0),r.surfaceHeight(x,z)+.09,z);
    this.sites.get(key).push({id,matrix});
    return matrix;
  }
  district(r,t,site){
    const id=t.district.variant,e=site.matrix.elements;
    const yaw=Math.atan2(e[8],e[0]),co=Math.cos(yaw),si=Math.sin(yaw);
    const side=id==='dockyard'?-17:13,front=id==='dockyard'?7:13;
    const x=e[12]-(r.renderOffset||0)+co*side+si*front,z=e[14]-si*side+co*front;
    const matrix=this.add(r,'landmark:'+id,t.id,x,z,yaw+(id==='dockyard'?1.2:-.42),1.13,1.13);
    if(id==='dockyard')matrix.elements[13]=e[13];
  }
  gangway(r,t,key,site){
    // Quay sockets are in harbour.py's local coordinates. Derive the
    // landward vector from the installed model, including its density scale.
    const p=r.position(t),e=site.matrix.elements,scale=e[5];
    const dx=-e[8]/scale,dz=-e[10]/scale;
    const x=p.x+dx*38,z=p.y+dz*38,bank=r.tileAtWorld(x,z);
    if(!bank||bank.hidden||bank.visible===false||isWater(bank)||bank.terrain==='mountain'||
      bank.naturalWonder||bank.construction||bank.village||bank.cityState!=null||bank.fort)return;
    const timber=key==='harbor',rear=timber?10.72:12.87,side=timber?4.8:key==='seaport'?4.4:0;
    const ax=p.x+side*e[0]-rear*e[8],az=p.y+side*e[2]-rear*e[10];
    const deck=e[13]+scale*(timber?1.57:2.12),land=r.surfaceHeight(x,z)+.08;
    const length=Math.hypot(x-ax,z-az);
    if(Math.abs(land-deck)>length*.19||r.riverContact?.(x,z,0,0,5))return;
    const ramp=this.add(r,timber?'gangway:0':'gangway:1',t.id,(ax+x)/2,(az+z)/2,
      Math.atan2(x-ax,z-az),timber?.82:1.12,1,length);
    ramp.elements[9]=land-deck;
    ramp.elements[13]=(land+deck)*.5;
  }
  // A connected town can open gates on the actual roads. Keep each gap
  // stable as the wall loses health, independently of the city core.
  walls(r,t,city,tier){
    const links=DIRECTIONS.map(([dq,dr])=>{
      const n=r.index.get(`${t.q+dq},${t.r+dr}`);
      return n&&!n.hidden&&n.visible!==false&&n.road&&!n.roadPillaged&&!isWater(n);
    });
    if(!links.some(Boolean))return;
    const p=r.position(t),radius=25.3,half=radius/Math.sqrt(3),variant=WALL_TIERS.indexOf(tier)-1;
    const scale=[.83,1,1.06,.87][variant];
    const health=city.walls/(city.wallMax||100);
    const broken=i=>health<=0||health<.7&&rand(t.id*17+i*33)>.93*health;
    for(const [i,gate] of links.entries()){
      const a=i*Math.PI/3,yaw=a+Math.PI/2;
      const point=u=>[p.x+radius*Math.cos(a)-u*Math.sin(a),p.y-radius*Math.sin(a)-u*Math.cos(a)];
      const openTop=(variant===1||variant===2)&&(i+t.id)%3===0;
      const tower=broken(i)?'stump:':openTop?'turret:':'bastion:';
      const size=.93+.12*rand(t.id*23+i);
      this.add(r,tower+variant,t.id,...point(-half),yaw,size,scale*(.93+.14*rand(t.id*11+i)),size);
      if(gate){
        if(!broken(i+6))this.add(r,'gate:'+variant,t.id,...point(0),yaw,1,scale);
        else for(const s of [-1,1])this.add(r,'stump:'+variant,t.id,...point(s*4.59),yaw,.61,scale*.83,.79);
      }
      for(const sign of [-1,1]){
        const start=gate?5.46:0,length=half-start;
        const damaged=broken(i*2+sign*.5+13),seed=t.id*49+i*13+sign*81;
        const stair=!gate&&sign===(i%2?1:-1);
        const type=damaged?'breach:':stair?'stair:':'rampart:';
        const m=this.add(r,type+variant,t.id,...point(sign*(start+length*.5)),yaw,length,
          scale*(damaged?.41+.5*rand(seed):.966+.072*rand(seed)),.95+.1*rand(seed+87));
        const rise=r.surfaceHeight(...point(sign*half))-r.surfaceHeight(...point(sign*start));
        m.elements[1]=sign*Math.max(-2,Math.min(2,rise));
      }
    }
    this.ramparts.add(city.id);
  }
  crops(r,t,kind,site){
    if(r.zoom<1.65||!r.inView(t)||t.visible===false)return;
    const p=r.position(t),m=(site?.matrix??emptyPlot).elements,scale=m[5],pitch=FIELD_PITCH;
    const crop=fieldCrop(t);
    // The X translation of an instanced strip includes the current map
    // copy. Fit a whole number of gusts and tint waves around the globe.
    const width=r.game.map.wrapX?r.game.map.width:0;
    if(this.fieldWidth!==width){
      this.fieldWidth=width;
      const wave=n=>width?Math.round(n*pitch*width/(2*Math.PI))*2*Math.PI/(pitch*width):n;
      this.fieldWaves.value.set(wave(.21),wave(.11));
    }
    const code=(r.stormPlots?.get(t.id)||0)&15,dry=code>=5&&code<=7?code-4:0;
    const signature=[r.surfaceRevision,r.fogRevision,r.renderOffset,kind,crop,scale,m[0],m[8],dry].join(':');
    const cached=this.fields.get(t);
    if(cached?.signature===signature){
      for(const [key,row] of cached.rows){
        if(!this.sites.has(key))this.sites.set(key,[]);
        this.sites.get(key).push(row);
      }
      return;
    }
    const rows=[];
    this.fields.set(t,{signature,rows});
    if(kind==='terrace'){
      const s=r.reliefProfiles.get(t.id).terrace;
      for(let i=0;i<79;i++){
        const seed=t.id*71+i*13,a=i*2.39996,rad=2.89*Math.sqrt(i);
        const x=Math.cos(a)*rad,z=Math.sin(a)*rad,[u,h,mask]=benchSurvey(s,x,z);
        if(mask> -101.67||Math.abs(u+2.4*Math.sin(h*1.82)-8)<2||h-Math.floor(h)<.34)continue;
        const cx=p.x+x,cz=p.y+z;
        if(t.road&&DIRECTIONS.some(([q,v],j)=>{
          const n=r.index.get(`${t.q+q},${t.r+v}`),angle=-j*Math.PI/3;
          return n&&!n.hidden&&n.road&&Math.abs(x*Math.sin(angle)-z*Math.cos(angle))<6;
        }))continue;
        if(r.riverContact?.(cx,cz,0,0,8))continue;
        const dx=benchSurvey(s,x+1,z)[1]-h,dz=benchSurvey(s,x,z+1)[1]-h;
        const yaw=Math.atan2(dz,-dx),len=3.3+1.8*rand(seed);
        const aX=Math.sin(yaw)*len*.5,aZ=Math.cos(yaw)*len*.5;
        const low=r.surfaceHeightOn(t,cx-aX,cz-aZ),high=r.surfaceHeightOn(t,cx+aX,cz+aZ);
        if(Math.abs(high-low)>.86)continue;
        if(dry&&rand(seed+72)<dry*.16)continue;
        const m=this.add(r,'ears:3',t.id,cx,cz,yaw,.7,(.61+.33*rand(seed+9))*(1-dry*.16),len);
        m.elements[9]=high-low;
        m.elements[13]=Math.min(m.elements[13],(low+high)*.5+.04);
        rows.push(['ears:3',this.sites.get('ears:3').at(-1)]);
      }
      return;
    }
    const sides=DIRECTIONS.map(([q,s],i)=>{
      const n=r.index.get(`${t.q+q},${t.r+s}`),a=-i*Math.PI/3;
      const open=adjoiningFarm(r.index,t,i)&&n.visible!==false;
      return {dx:Math.cos(a),dz:Math.sin(a),open,mixed:open&&crop!==fieldCrop(n),road:t.road&&n&&!n.hidden&&n.road};
    });
    // A seed belongs to a strip in world space, not a camera or tile.
    // Adjacent cells clip complementary portions of the very same strip.
    const count=FIELD_ROWS[crop],spacing=pitch/count,period=count*r.game.map.width;
    const segment=crop===4?11:9,freq=fieldFrequency(width);
    let accessory=false;
    for(let j=Math.ceil((p.y-42)/segment);j*segment<=p.y+42;j++){
      const base=j*segment,bend=rowBend(base,0);
      for(let i=Math.floor((p.x-48-bend)/spacing);i*spacing+bend<p.x+48;i++){
        const track=(i%period+period)%period,seed=track*73.41+j*317.65;
        const z=base+(rand(seed+3)-.5)*2.32,column=(i+.5)/count;
        const phase=column*freq;
        const x=column*pitch+rowBend(z,phase)+(crop===4?4.3:1.66)*(rand(seed+931)-.5);
        const slope=(rowBend(z+3,phase)-rowBend(z-3,phase))/6+.11*(rand(seed+4)-.5);
        const u=x-p.x,v=z-p.y;
        const cross=headland(column,z,phase),patch=Math.floor(track/count)*193.7+Math.floor(cross/FIELD_LENGTH)*138.5;
        const along=cross-Math.floor(cross/FIELD_LENGTH)*FIELD_LENGTH;
        const verge=crop===4?1.1:1.9;
        let lo=Math.max(-segment*.5,verge-along),hi=Math.min(segment*.5,FIELD_LENGTH-verge-along);
        for(const side of sides){
          const {dx,dz,open,road}=side,d=u*dx+v*dz;
          if(road&&d>-5&&Math.abs(u*dz-v*dx)<5.5+4.5*Math.abs(slope*dz-dx)){hi=lo;break;}
          const gap=pitch*.5-d-(side.mixed?2.3+2.4*rand(seed):open?0:5.3+4.6*rand(seed));
          const rate=dx*slope+dz;
          if(Math.abs(rate)<.0001){if(gap<0)hi=lo;continue;}
          if(rate<0)lo=Math.max(lo,gap/rate);
          else hi=Math.min(hi,gap/rate);
        }
        if(hi-lo<(crop===4?7.4:crop>=2?4.3:3.5))continue;
        const mid=(hi+lo)*.5,cx=x+slope*mid,cz=z+mid;
        const a=((cx-p.x)*m[0]-(cz-p.y)*m[8])/(scale*scale);
        const b=((cx-p.x)*m[8]+(cz-p.y)*m[0])/(scale*scale);
        if(kind==='farm'&&Math.abs(a-6)<9&&Math.abs(b+6)<10||
           kind==='furrows'&&Math.abs(a-10)<5&&Math.abs(b+8)<6||
           kind==='harvester'&&Math.abs(a)<9&&Math.abs(b)<9)continue;
        if(t.riverEdges?.length&&r.riverContact?.(cx,cz,0,0,10))continue;
        const bottom=r.surfaceHeightOn(t,x+slope*lo,z+lo),top=r.surfaceHeightOn(t,x+slope*hi,z+hi);
        const grade=(top-bottom)/(hi-lo);
        if(Math.abs(grade)>.44)continue;
        const elevation=r.surfaceHeightOn(t,cx,cz);
        if(Math.abs(elevation-(bottom+top)*.5)>.52)continue;
        // Retain a few adjacent fallow rows instead of uniformly thinning
        // the entire field. Lodged grain still has the ground-level stubble.
        const gap=rand(Math.floor(track/2)*59+Math.floor(j/2)*7.41);
        if(!accessory&&kind==='plot'&&crop&&Math.abs(grade)<.06&&Math.hypot(u,v)<18&&along<12&&rand(t.id+17)>.43){
          const prop=crop===1?'sluice':'baskets:'+crop;
          this.add(r,prop,t.id,cx,cz,Math.atan(slope),1,1);
          rows.push([prop,this.sites.get(prop).at(-1)]);
          accessory=true;
          continue;
        }
        if(crop<=1?(gap<.13||rand(seed+13)<.08+.21*rand(patch)):rand(seed+13)<.081)continue;
        if(dry&&rand(seed+82)<dry*.16)continue;
        const hue=dry?0:rand(patch+1)*.71+rand(seed+17)*.29;
        const key='ears:'+(crop?crop+2:hue<.31?2:hue>.65?1:0);
        const w=crop===4?.83+.47*rand(seed+71):.9+.38*rand(seed+71);
        const height=((crop===1?.61:.72)+.42*rand(seed+31))*(1-dry*.16);
        const strip=this.add(r,key,t.id,cx,cz,Math.atan(slope),w,height,(hi-lo)*Math.hypot(1,slope));
        strip.elements[9]=top-bottom;
        strip.elements[13]=Math.min(elevation,(bottom+top)*.5)+.05;
        rows.push([key,this.sites.get(key).at(-1)]);
      }
    }
  }
  paint(r,viewport){
    if(!r.riverlands.depths.size)return;
    const ctx=r.groundCtx;
    ctx.save();
    this.stone??=paving(ctx,false);
    this.limestone??=paving(ctx,true);
    const transform=new DOMMatrix().translate((r.renderOffset-r.cam.x)*r.zoom+r.width/2,
      -r.cam.y*.6*r.zoom+r.height/2).scale(r.zoom*.36);
    this.stone.setTransform(transform);
    this.limestone.setTransform(transform);
    for(const t of viewport){
      if(!eligible(t)||!r.inView(t)||!r.riverlands.depths.has(t.id))continue;
      const core=t.cityId!=null,city=r.citiesById.get(core?t.cityId:t.district.city);
      if(!city||city.remembered)continue;
      const era=city.visualEra??civilizationEra(cityOwnerView(r.game,city.owner));
      const pop=city.population||1;
      const tier=core&&cityWallTier(city);
      if(tier&&r.zoom>=1.75&&t.road&&!t.roadPillaged&&
        uniqueCityKeys(city).every(key=>r.riverlands.attachments.get(t.id)?.has(key))){
        this.walls(r,t,city,tier);
      }
      if(era<2&&pop<3||cityBodyCondition(city))continue;
      this.block(r,t,era,pop,core,tier);
    }
    ctx.restore();
  }
  block(r,t,era,pop,core,walled){
    const ctx=r.groundCtx,p=r.position(t),zoom=r.zoom,modern=era>=5;
    const neighbors=DIRECTIONS.map(([q,s])=>r.index.get(`${q+t.q},${s+t.r}`));
    const connected=neighbors.map((n,i)=>eligible(n)&&n.owner===t.owner&&
      !t.riverEdges?.includes(i)&&!n.riverEdges?.includes((i+3)%6));
    const count=connected.filter(Boolean).length;
    if(!core&&!count&&pop<6)return;
    const grown=pop>=9,garden=t.district?.kind==='wonder';
    const base=core?Math.min(29,21+pop*.86):Math.min(29,18+pop*.66+count);
    const seed=t.id*71,level=garden?0:core?Math.min(12,Math.floor(pop*.79)+1):Math.min(10,Math.floor(pop*.43)+count);
    const point=(a,d,side=0)=>[p.x+Math.cos(a)*d-Math.sin(a)*side,p.y+Math.sin(a)*d+Math.cos(a)*side];
    const project=([x,z])=>r.projectGround(x,z);
    function path(points,color,width=0){
      ctx.beginPath();
      for(const [i,pt] of points.entries()){
        const q=project(pt);
        if(i)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);
      }
      if(width){ctx.lineWidth=width*zoom;ctx.strokeStyle=color;ctx.stroke();}
      else{ctx.closePath();ctx.fillStyle=color;ctx.fill();}
    }
    function pad(a,d,u,w,h,c){
      path([point(a,d-h,u-w),point(a,d+h,u-w),point(a,d+h,u+w),point(a,d-h,u+w)],c);
    }
    function shade(x,z,radius,dark){
      const q=r.projectGround(x,z);
      ctx.save();ctx.translate(q.x,q.y);ctx.scale(radius*zoom,radius*zoom*.61);
      const grad=ctx.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,dark);grad.addColorStop(1,'#40381c00');
      ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    // Keep shared edges fixed through every wash. Only the exposed edges
    // recede, so the ground fades into grass and sand, not between blocks.
    const edges=neighbors.map((n,i)=>{
      const river=t.riverEdges?.includes(i)||n&&!n.hidden&&n.riverEdges?.includes((i+3)%6);
      const coast=n&&!n.hidden&&isWater(n);
      const open=connected[i],a=-i*Math.PI/3;
      const end=river?20:open?30.34:coast?25.3:base*(.88+.12*rand(seed+i));
      return {a,end,river,open,coast};
    });
    const outline=inset=>edges.flatMap(({a,end,open},i)=>[1,.57,0,-.57,-1].map(side=>{
      const join=connected[(i+(side>0?5:1))%6];
      const d=open?end:end-inset;
      return point(a,d*(open?1:1-.093*Math.abs(side)),side*d*.57735*(join&&open?1:.84));
    }));
    const walk=modern?'#caba9f94':'#b89463cf';
    ctx.lineJoin='round';ctx.lineCap='round';
    if(modern){
      ctx.globalAlpha=.19;path(outline(0),this.limestone);
      ctx.globalAlpha=.32;path(outline(2.25),this.limestone);
      ctx.globalAlpha=garden?.24:.52;path(outline(4.5),this.limestone);
    }else{
      const rim=outline(0);
      path([...rim,rim[0]],'#89704254',5.12);
      ctx.globalAlpha=.43;path(rim,this.stone);
      ctx.globalAlpha=1;
      const inner=[];
      for(const {a,end} of edges)for(const s of [.52,0,-.52])inner.push(point(a,Math.min(end*.8,core?21.6:17.7),s*Math.min(end*.8,core?21.6:17.7)));
      path([...inner,inner[0]],'#b89463d1',3.45);
      path([...inner,inner[0]],'#845a3777',1.65);
    }
    ctx.globalAlpha=1;
    shade(p.x+1,p.y+1,core?27:22,modern?'#312b21ad':'#261d10c4');
    for(const [i,{a,end,open,river,coast}] of edges.entries()){
      const n=neighbors[i],road=n&&!n.hidden&&n.visible!==false&&n.road&&t.road&&!n.roadPillaged&&!t.roadPillaged;
      const to=road&&!river?30.31:end;
      if(road||open||coast){
        const walkPath=[point(a,9),point(a,17),point(a,walled?Math.min(to,25.3):to)];
        path(walkPath,walled?this.stone:walk,road?(walled?6.13:modern?7.2:9.6):2.2);
        if(road&&open)path(walkPath,modern?'#585750bc':'#936d46a3',5.63);
      }
      if(coast&&!river&&modern&&!walled){
        const shore=u=>22.94-u*u*.011;
        const promenade=[-11,-6,0,6,11].map(u=>point(a,shore(u),u));
        path(promenade,'#65553eb0',3.82);
        path(promenade,'#e4cca2af',2.8);
        for(const u of [-9,-5,5,9])pad(a,shore(u)+.53,u,.39,.64,'#745a40ca');
      }
      if(walled||river)continue;
      for(const s of [-1,1]){
        const j=2*i+(s===1?1:0),rank=(j*5+seed)%12;
        const f=rand(seed+j*4),g=rand(seed+j*4+1);
        if(core&&r.riverlands.attachments.has(t.id)&&point(a,25,s*8)[1]>p.y+13)continue;
        const lot=rank<level&&(core||open||grown)&&!coast;
        const fringe=modern&&!core&&!open&&!coast&&!road;
        const setback=modern?base-5.65+1.95*g:end-2.51;
        const d=coast?19.3:core?26.25:garden?25.31:open?23.25+1.73*g:Math.max(21.74,setback);
        const offset=s*Math.min(8.14+f*1.53,(d-7.37)/1.74);
        const [x,z]=point(a,d,offset);
        if(r.riverContact?.(x,z,0,0,10)?.distance<8.5)continue;
        const y=r.surfaceHeight(x,z);
        if(Math.abs(y-r.heightAt(t))>3.71||Math.abs(r.surfaceHeight(x+3,z)-r.surfaceHeight(x-3,z))>2.1||
          Math.abs(r.surfaceHeight(x,z+3)-r.surfaceHeight(x,z-3))>2.1)continue;
        const size=modern?(core?.97:open?1:.94)*(.86+.16*f):(core?.94:1)*(.81+.23*g);
        if(lot){
          const historic=core&&modern&&rank===0;
          const type=historic?'manor':modern?(f<.29||fringe&&g<.44?'arcade':grown&&g>.5?'loft':'terrace'):(era>=2&&g<.52||era===1&&g<.27)?'manor':'villa';
          const height=(z>p.y+8?.74:1)*(.84+g*.17)*(core?1.12:fringe?.78:.93);
          pad(a,d,offset,3.91*size,4.15*size,modern?'#caba9f8c':'#b89463cd');
          shade(x+1.22,z+1.13,6,modern?'#30291de0':'#1b1910de');
          // +Z looks down the local street normal, not towards a random hex corner.
          const yaw=modern?-a+(s===1?Math.PI:0):-a+(g>.48?0:Math.PI/2)+(f-.5)*.13;
          // Several houses share one body type. Motifs stay on a fixed lot
          // even as population grows and extra lots open up.
          this.add(r,type+':'+Math.floor(rand(seed+j+41)*7),t.id,x,z,yaw,size,height,modern?size:size*(.94+.38*f));
        }else if(modern&&(open||g<.74)){
          shade(x,z,6.43,'#557b2deb');
          if(open&&!garden){
            pad(a,d,offset,3.22,2.74,'#c4b7928a');
            pad(a,d,offset,2.84,2.34,'#759740c9');
          }
        }else if(!modern&&!lot){
          shade(x,z,4.7,'#667938ae');
        }
        if(garden&&g>.63)continue;
        if((lot||open||g<.74)&&(!road||d>=22)){
          const u=lot&&modern?s*(fringe?3.4+f:4.84):offset+s*(lot?-3.17:1.13);
          const [tx,tz]=point(a,fringe&&lot?d+2*g:d-(lot&&modern?2.84:.8),u);
          const tree=modern?(garden?.97:.89)+.18*g:(garden?.66:.77)+.38*f;
          shade(tx+.7,tz+.79,modern?4:3.31,modern?'#293116d4':'#293116aa');
          this.add(r,'linden',t.id,tx,tz,a,tree,tree);
          if(!lot&&(modern||g<.47)){
            const [bx,bz]=point(a,d,offset-s*2.2);
            this.add(r,'linden',t.id,bx,bz,a+.4,.91,.85);
          }
          if(!modern&&!core&&!open&&g<.59&&!coast){
            const [bx,bz]=point(a,26.92,offset+s*1.33);
            shade(bx+.8,bz,4.25,'#444923db');
            this.add(r,'linden',t.id,bx,bz,a+.71,.81,1.09);
          }
        }
      }
      // Park only on a real, unbroken avenue. Nothing suggests transport on
      // a decorative footpath, a rail link or the far bank of a river.
      if(modern&&open&&road&&!river&&!garden&&!coast&&t.id<n.id&&!(n.railroad&&t.railroad)&&
          rand(seed+31+i)<.42){
        const [x,z]=point(a,27.41,1.46);
        this.add(r,'cab',t.id,x,z,Math.PI/2-a,1.12,.91);
      }
    }
  }
}
