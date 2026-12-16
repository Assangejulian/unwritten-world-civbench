// Local +Z faces out of the town. Curtain X is a fraction of the span
// between two road openings; gates and corner towers use world units.
const tau=2*Math.PI;
const hash=i=>{const v=Math.sin(81.38*i+5.13)*27351.32;return v-Math.floor(v);};
const stone=[0xc88b52,0xb6a48a,0xad8567,0x959c96];
const coping=[0xf3c184,0xe8d9b4,0xe6c6a1,0xc3c8bd];
const roof=[0xa45531,0x3b5367,0x488178,0x69777c];
const seam=[0x945439,0x746959,0x794c3b,0x555e62];

export function cityMasonry(key,v,face,band){
  const base=stone[v],trim=coping[v],slate=roof[v],dark=seam[v];
  const concrete=v===3,early=!v;
  if(key==='breach'){
    // Expose a ragged, continuous cross-section rather than diminishing
    // columns. The crown survives only at the two shoulders.
    let prev;
    const steps=[5.04,4.79,3.16,3.31,1.63,.86,.61,2.4,2.12,2.11,3.2,3.04,3.46];
    for(const [i,h] of steps.entries()){
      const x=i/12-.5,z=1.21+hash(i)*.39;
      const row=[[x,-3,1.95],[x,h-.34,z],[x,h,z-.49],[x,h-.06,-z+.32],[x,h-.46,-z],[x,-3,-1.95]];
      if(prev)for(let j=0;j<5;j++){
        face([prev[j],row[j],row[j+1],prev[j+1]],j===2?trim:j%2?dark:base,.42+.34*hash(i+j*8));
      }
      prev=row;
      for(const s of [-1,1]){
        const a=x+.02*hash(i+s),b=s*(1.47+1.03*hash(i-7*s));
        const top=[a,.48+1.68*hash(i+3*s),b];
        const rim=[[a-.047,-.38,b+.55],[a+.05,-.36,b+.74],[a+.043,-.26,b-.7],[a-.039,-.34,b-.61]];
        for(let j=0;j<4;j++)face([rim[j],rim[(j+1)%4],top],i%3?base:trim,.51+.43*hash(i+j));
      }
    }
    return;
  }
  if(key==='rampart'||key==='stair'){
    // Sloped plinth, wall walk, drip moulding and a thin breast-high parapet.
    const stair=key==='stair',crown=concrete?4.42:5.22;
    band(0,-3.6,0,1,5.04,4.18,dark,1,3.63);
    band(0,.53,0,1,crown-.53,3.94,base,1,2.36);
    band(0,.99,0,1,.29,3.96,trim,1,3.77);
    band(0,crown-.74,0,1,.31,2.74,dark,1,2.99);
    band(0,crown-.43,0,1,.43,2.99,trim,1,2.89);
    band(0,crown,.965,1,.91,.79,base,1,.67);
    band(0,crown+.9,.965,1,.178,.816,trim);
    band(0,.27,-2.38,1,.33,1.76,0xac946b);
    for(const x of stair?[-.234,.124,.342]:[-.32,.265]){
      band(x,.12,1.82,.092,3.84,1.17,base,.068,.42);
      band(x,3.96,1.79,.073,.26,.67,trim,.066,.44);
    }
    if(stair){
      // Steps reach the inner walk, leaving the gate and outer road clear.
      for(let j=0;j<9;j++){
        const h=.6+(crown-.6)*(j+1)/9;
        band(j*.073-.297,.48,-2.48,.074,h-.48,1.67,j%3?base:trim);
      }
      band(.344,crown-.32,-1.98,.132,.32,2.69,trim);
      if(!concrete){
        // Chipped replacement stones and a trailing patch of wall plants.
        for(let j=0;j<4;j++)band(.005-.11*(j%2),1.51+.58*j,1.76-.094*j,
          .114,.54,.13,j===2?base:trim);
        for(let j=0;j<14;j++){
          const x=-.23+(hash(16+j)-.5)*.134,y=.48+hash(j+42)*2.85,z=2.49-y*.078;
          const w=.023+.033*hash(j-8),leaf=[0x6e7938,0x51652c,0x949849][j%3];
          const crest=[x,y,z+.42];
          face([[x-w,y+.14,z],crest,[x+.01,y+.49,z]],leaf,1.12);
          face([[x-w,y+.14,z],[x+.03,y-.56,z],crest],leaf,.71);
          face([crest,[x+.03,y-.56,z],[x+w,y+.23,z]],leaf,.88);
        }
      }
    }
    if(!concrete){
      const n=stair?4:early?5:6;
      for(let j=0;j<n;j++){
        const x=(j+.5+.13*(hash(j+42)-.5))/n-.5,h=.53+.38*hash(j+v*7);
        const w=(.46+hash(j+71)*.21)/n;
        band(x,crown+1.06,.971,w,h,.665,base,w*.916,.611);
        band(x,crown+1.06+h,.971,w,.159,.751,trim,w*.91,.646);
      }
    }else for(const x of [-.31,0,.31])band(x,crown+.3,1.358,.189,.271,.043,0x354449);
    return;
  }
  function drum(rings,n){
    let prev;
    for(const [height,radius,c] of rings){
      const row=[];
      for(let i=0;i<n;i++){
        const angle=(i+.5)*tau/n;
        row.push([radius*Math.sin(angle),height,radius*Math.cos(angle)]);
      }
      if(prev)for(let j=0;j<n;j++){
        const a=(j+1)%n;
        face([prev[j],prev[a],row[a],row[j]],c,.86+.16*hash(j+1));
      }
      prev=row;
    }
    face(prev,trim,1.04);
  }
  if(key==='stump'){
    drum([[-3,2.88],[.76,2.57,dark],[1.91,2.41,base],[2.27,1.91,dark]],9);
    for(let j=0;j<9;j++){
      const a=tau*j/9,h=hash(j)*2.27;
      band(1.79*Math.cos(a),1.18,1.79*Math.sin(a),1.38,1+h,1.31,j%2?base:dark,.74,.81);
    }
    return;
  }
  if(key==='bastion'||key==='turret'){
    const n=[8,12,10,8][v],w=[2.84,2.95,3.26,3.15][v],top=concrete?6.53:7.87;
    drum([[-3,w],[.46,w,dark],[1.36,w-.17,base],[1.5,w-.03,trim],[1.76,w-.15,base],
      [top-1.15,w-.66,base],[top-.92,w-.51,dark],[top-.54,w-.17,base],
      [top-.44,w-.13,dark],[top,w-.13,trim],[top+.12,w-.33,trim]],n);
    for(let j=0;j<n;j+=2){
      const a=tau*j/n;
      const window=(x,y,z)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
      face([window(-.208,3.51,w-.318),window(.208,3.51,w-.318),
        window(.15,5.29,w-.427),window(-.15,5.29,w-.427)],0x44372e,.74);
    }
    if(early||key==='turret'){
      const ring=w-.51;
      drum([[top,ring],[top+.88,ring-.1,base],[top+1.11,ring,trim]],n);
      for(let j=0;j<9;j++){
        const a=j*tau/9,x=(ring-.33)*Math.sin(a),z=(ring-.33)*Math.cos(a);
        band(x,top+1.1,z,.83,.64+.21*hash(j),.83,base,.72,.72);
      }
    }else if(concrete){
      drum([[top,2.58],[top+.97,2.42,0x45535a],[top+1,2.79,slate],[top+1.51,2.57,trim],[top+1.7,2.17,base]],n);
    }else{
      drum([[top,2.15],[top+1.62,2.13,base],[top+1.76,2.37,dark],
        [top+1.85,3.08,slate],[top+2.16,2.91,slate],[top+2.54,2.24,slate],
        [top+(v===1?5.59:4.32),.22,slate]],n);
      for(const x of [-1.17,0,1.17]){
        const z=x?1.74:2.09;
        band(x,top+.32,z,.55,.97,.19,0x493c30,.43,.172);
        band(x,top+.37,z+.087,.265,.61,.08,0xffbd53);
      }
      const height=top+(v===1?5.47:4.19);
      band(0,height,0,.16,1.81,.16,0xc48c3d);
      face([[0,height+.47,0],[2.13,height+.84,.28],[0,height+1.78,0]],v===1?0xb53926:0xe4ad46);
    }
    return;
  }
  // The keystones span an actual opening. A dark soffit, a line of
  // voussoirs and the upper gallery stay readable at grazing angles.
  const r=3.08,spring=3.29;
  for(const s of [-1,1]){
    band(4.61*s,-3,0,3.27,10.18,5.24,base,2.85,4.28);
    band(4.61*s,.19,0,3.45,.86,5.38,dark,3.18,5.27);
    band(4.61*s,spring-.33,0,3.15,.38,5.13,trim);
    band(3.34*s,.43,2.51,.63,2.69,.48,trim);
    band(5.53*s,1.03,2.51,.73,5.93,.83,base,.53,.58);
    band(5.53*s,6.96,2.5,.83,.28,.87,trim);
    band(4.52*s,4.07,2.36,.47,1.31,.21,0x43352e);
    band(4.52*s,4.22,2.471,.23,.68,.15,0xffbd53);
    band(4.52*s,5.37,2.38,.72,.39,.64,slate,.14,.13);
  }
  const arch=(i,width,z)=>[width*Math.cos(i*Math.PI/11),spring+width*Math.sin(i*Math.PI/11),z];
  for(let j=0;j<11;j++){
    face([arch(j,r,2.27),arch(j,r,-2.27),arch(j+1,r,-2.27),arch(j+1,r,2.27)],dark,.68);
    for(const s of [-1,1]){
      const z=2.27*s,a=arch(j,r,z),b=arch(j+1,r,z);
      const p=[b,a,[a[0],7.22,z],[b[0],7.22,z]];
      face(s>0?p:p.reverse(),base);
      const outer=r+(j===5?.97:.704);
      const voussoir=[arch(j+.028,r,z*1.033),arch(j+.968,r,z*1.033),
        arch(j+.958,outer,z*1.034),arch(j+.039,outer,z*1.034)];
      face(s>0?voussoir.reverse():voussoir,trim,j%2?.93:1.14);
    }
  }
  band(0,7.18,0,12.49,.51,5.13,trim);
  band(0,7.69,0,10.85,2.53,4.12,base);
  for(let j=-2;j<=2;j++)for(const s of [-1,1]){
    band(j*1.94,7.98,s*2.1,.936,1.83,.17,0x4b3a30,.865,.17);
    band(j*1.94,7.89,s*2.14,1.17,.19,.31,trim);
    band(j*1.94,8.11,s*2.19,.119,1.64,.123,0xa1784f);
  }
  band(0,10.15,0,11.86,.33,4.92,dark);
  band(0,10.48,0,12.69,.37,5.55,slate,12.5,5.48);
  band(0,10.85,0,12.5,concrete?.42:2.46,5.48,slate,concrete?12:8.9,concrete?5.01:.32);
  if(!concrete){
    band(0,13.28,0,9.37,.28,.53,trim);
    for(const s of [-1,1])for(let j=-4;j<=4;j++){
      const x=j*1.04;
      face([[x-.054,10.86,s*2.768],[x+.054,10.86,s*2.768],
        [x+.053,13.31,s*.174],[x-.053,13.31,s*.174]],slate,1.49);
    }
  }
}

// A staggered bond on vertical courses only. Filter out mortar narrower
// than a pixel, and keep the roof, lamps and stone caps free of brickwork.
export function masonryShader(shader,stretch,concrete){
  shader.vertexShader='varying vec3 vAshlar;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vAshlar=position;
    ${stretch?'vAshlar.x*=length(instanceMatrix[0].xz);':''}`);
  shader.fragmentShader='varying vec3 vAshlar;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvWall=vec2(vAshlar.x+vAshlar.z,vAshlar.y)*${concrete?'vec2(.221,.531)':'vec2(.56,1.259)'};
    vec2 pixel=max(fwidth(uvWall),vec2(.001));
    float row=floor(uvWall.y);
    uvWall.x=uvWall.x*(.89+.18*fract(row*.382))+.48*mod(row,2.);
    vec2 joint=abs(fract(uvWall+.5)-.5);
    vec2 mortar=1.-smoothstep(vec2(.012),.049+pixel*.44,joint);
    float course=fract(sin(dot(floor(uvWall),vec2(5.314,47.263)))*22457.);
    float mask=(1.-smoothstep(6.9,7.18,vAshlar.y))*smoothstep(.19,.42,vAshlar.y);
    mask*=1.-smoothstep(.49,1.07,pixel.y);
    float patina=1.-smoothstep(.68,2.38,vAshlar.y+course*.76);
    diffuseColor.rgb*=1.+mask*(.29*(course-.5)-.39*max(mortar.x,mortar.y)-.28*patina);`);
}
