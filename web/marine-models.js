import * as T from './vendor/three/three.module.js';

// One shared indexed mesh per shoal and level of detail. Each animal faces
// local +Z. Bake its rest pose and joint excursions into the same buffer.
const species=['fish','crabs','turtles'];
export const isMarineResource=key=>species.includes(key);
const shapes=new Map();
const {sin,cos,PI,sqrt}=Math,turn=2*PI;
const still=[0,0,0,0];
// Stagger even the fastest out-of-phase strokes. The two back crabs face
// outwards so the tips of their legs never cross the larger crab's claws.
const members={
  fish:[[8.9,.5,1.09,1.64,.1],[-5.4,-9.5,.97,1.39,3.4],[-9,.7,.91,1.54,2.3],
    [-.9,10.6,.87,1.74,5.8],[11.3,-9.6,.72,1.65,1.7]],
  crabs:[[.5,10.5,1.04,.3,.3],[-9.7,-7.1,.83,-.44,2.4],[10.6,-9.5,.79,.9,4.9]],
  turtles:[[-10.2,-6.6,1,-.82,.12],[10.5,-2.4,.8,-.54,2.1],[.3,11.6,.62,-1.17,4.4]]
};

function model(key,near){
  const hash=key+':'+near;
  if(shapes.has(hash))return shapes.get(hash);
  const positions=[],colors=[],motion=[],poses=[],indices=[];
  const color=new T.Color();
  let x0,z0,scale,heading,phase,c,s;
  function pose(x,z,k,angle,delay){
    x0=x;z0=z;scale=k;heading=angle;phase=delay;
    c=k*cos(angle);s=k*sin(angle);
  }
  function vertex(x,y,z,rgb,weight=still,light=1){
    positions.push(x0+c*x+s*z,scale*y,z0+c*z-s*x);
    color.setHex(rgb);
    colors.push(color.r*light,color.g*light,color.b*light);
    motion.push(c*weight[0]+s*weight[2],scale*weight[1],c*weight[2]-s*weight[0],weight[3]);
    poses.push(x0,z0,heading,phase);
    return positions.length/3-1;
  }
  function join(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      indices.push(a[i],a[j],b[j],a[i],b[j],b[i]);
    }
  }
  function cap(ring,center){
    for(let i=0;i<ring.length;i++)indices.push(ring[i],ring[(i+1)%ring.length],center);
  }
  // Cross-sections perpendicular to a curved spine, with independently
  // tapered width and height for jointed legs, broad flippers and fins.
  function sweep(rows,sides=near?6:4,weight=()=>still,paint=null){
    let last;
    for(const [i,[x,y,z,w,h,rgb]]of rows.entries()){
      const prev=rows[i-1]||rows[i],next=rows[i+1]||rows[i];
      const angle=Math.atan2(next[0]-prev[0],next[2]-prev[2]),ring=[];
      for(let j=0;j<sides;j++){
        const a=j*turn/sides,u=cos(a),v=sin(a);
        const px=x+w*u*cos(angle),py=y+h*v,pz=z-w*u*sin(angle);
        ring.push(vertex(px,py,pz,paint?paint(rgb,i,v,u):rgb,weight(i,px,py,pz)));
      }
      if(last)join(last,ring);
      else cap(ring.slice().reverse(),vertex(x,y,z,rgb,weight(i,x,y,z)));
      last=ring;
    }
    const [x,y,z,,,rgb]=rows.at(-1);
    cap(last,vertex(x,y,z,rgb,weight(rows.length-1,x,y,z)));
  }
  function spot(x,y,z,w,d,rgb,height=.05){
    const ring=[];
    for(let j=0;j<5;j++){
      const a=j*turn/5;
      ring.push(vertex(x+sin(a)*w,y,z+cos(a)*d,rgb));
    }
    cap(ring,vertex(x,y+height,z,rgb));
  }
  if(key==='fish'){
    for(const [i,member]of members.fish.entries()){
      pose(...member);
      const back=[0x325766,0x40686c,0x485d6d][i%3],side=0xc9d6c8,belly=0xd6d1b0,fin=0xa8874f;
      const swim=(i,x,y,z)=>[.04+.013*Math.max(0,1.9-z)**2,0,0,z*.46];
      const spine=[
        [0,1.08,-4.93,.31,.49,fin],[0,.98,-3.9,.53,.71,side],
        [0,.94,-1.71,1.02,1.36,side],[0,.91,.6,1.22,1.65,side],
        [0,.91,2.59,1.12,1.52,side],[0,1.01,3.69,.89,1.26,side],
        [0,.94,4.8,.55,.76,belly],[0,.93,5.62,.12,.19,side]
      ];
      sweep(near?spine:[spine[0],spine[3],spine[5],spine[7]],near?10:6,swim,
        (rgb,i,v)=>v>.69?back:v>.33?0xadc1bc:v<-.2?belly:rgb);
      for(const d of [-1,1]){
        sweep([[0,1.08,-4.73,.33,.45,back],[d*.78,1.18,-5.81,.47,.59,fin],
          [d*1.82,1.21,-6.99,.03,.04,0xb49b64]],4,swim);
        if(!near)continue;
        sweep([[d*.91,1.52,2.17,.22,.13,back],[d*1.5,1.13,.87,.36,.13,fin],
          [d*1.81,.89,.24,.03,.03,0xbaa775]],4,swim);
        sweep([[d*.79,1.51,3.74,.19,.08,0x302c24],[d*.78,1.61,3.95,.24,.21,0x302c24],
          [d*.71,1.51,4.21,.08,.04,0x302c24]],5,swim);
      }
      if(near)sweep([[0,1.94,-2.7,.12,.12,back],[0,2.68,-.73,.16,.53,0x596752],
        [0,2.32,.44,.07,.1,back]],4,swim);
    }
  }else if(key==='crabs'){
    for(const [i,member]of members.crabs.entries()){
      pose(...member);
      const red=[0xa04929,0x8a4932,0x955337][i],rust=0x7d3926,coral=0xbf6b41,tip=0xe3be86;
      // A fan-shaped carapace, scalloped along its lateral spines.
      const n=near?32:12;
      let last;
      for(const [r,y,rgb]of [[.76,.52,0x603e2c],[1,1.46,rust],[.93,1.72,coral],[.72,2.23,red],[.39,2.45,red]]){
        const ring=[];
        for(let j=0;j<n;j++){
          const a=j*turn/n,v=cos(a),u=sin(a),tooth=near&&j%2&&v>-.42&&v<.89&&r===1?.39:0;
          const w=r*(3.91+.88*v)+tooth;
          ring.push(vertex(w*u,y+(j%3)*.035,2.8*r*v-.34*r*v*v,rgb,still,.84+.26*cos(3*a+.4*r)));
        }
        if(last)join(last,ring);
        last=ring;
      }
      cap(last,vertex(0,2.52,0,red));
      for(const d of [-1,1]){
        // Four splayed walking legs on each side. Alternate stance phases.
        for(let j=0;j<4;j++){
          const x=8.35-.32*(j-2)**2,z=j*1.52-3.1;
          const step=(k)=>[d*.21*k,.1*k,0,j*PI+.61*d];
          const leg=[
            [d*2.52,1.05,z*.66,.55,.4,rust],[d*(x-1.97),1.25,z*1.34,.41,.33,red],
            [d*(x-.65),1.53,z*1.66,.31,.29,coral],[d*x,.94,z*1.77+.13,.21,.23,rust],
            [d*(x+.36),.03,z*1.96+.54,.047,.056,tip]
          ];
          sweep(near?leg:[leg[0],leg[2],leg[4]],near?5:3,step);
        }
        const pinch=k=>[d*-.053*k,k*.085,k*.044,d*1.23];
        sweep([[2.64*d,.9,1,.51,.41,rust],[5.49*d,1.27,2.52,.66,.54,red],
          [5.37*d,1.85,3.79,.77,.73,coral],[4.43*d,2.09,4.62,1.06,.94,red],
          [3.71*d,2.16,4.92,.59,.64,coral],[2.44*d,2.4,5.28,.09,.13,tip]],near?7:4,pinch);
        if(near){
          sweep([[4.08*d,2.42,4.27,.39,.41,coral],[3.46*d,2.63,4.04,.31,.27,red],
            [2.69*d,2.68,4.59,.09,.12,tip]],5,k=>pinch(k+3));
          spot(1.81*d,1.81,1.92,.23,.23,0x3d2a1e,.36);
          for(let j=0;j<5;j++){
            const x=.7+j*.43,z=.8*sin(j*3.7+i);
            spot(d*x,2.56-.068*x*x,z,.19,.16,j%2?0x6e3624:0xd0965f,.055);
          }
        }
      }
    }
  }else{
    for(const [i,member]of members.turtles.entries()){
      pose(...member);
      const skin=0x776e48,pale=0xb8a672,edge=0x9e8b55,scaleColor=0x595839;
      const shell=[0x626237,0x6e5736,0x626347][i],seam=0x47432b;
      // Streamlined neck with a short beak, narrow rear paddles and
      // sickle-shaped foreflippers. The outer tips lag behind the shoulder.
      sweep([[0,1.23,3.98,1.43,1.01,skin],[0,1.32,5.76,.91,.79,pale],
        [0,1.44,6.99,1.14,1.03,skin],[0,1.36,7.86,.86,.82,skin],
        [0,1.13,8.52,.39,.32,pale]],near?8:5);
      for(const d of [-1,1]){
        const paddle=k=>[d*.096*k,.145*k,-.27*k,-.14*k];
        const fin=[
          [d*2.43,1,2.09,.71,.59,skin],[d*4.23,1.28,3.39,1.08,.51,pale],
          [d*5.87,1.27,3.22,1.24,.47,skin],[d*7.28,1.04,1.6,.91,.33,scaleColor],
          [d*8.39,.91,-.62,.49,.22,skin],[d*8.61,.77,-2.52,.06,.08,pale]
        ];
        sweep(near?fin:[fin[0],fin[2],fin[3],fin[5]],near?6:4,paddle);
        sweep([[d*2.1,.72,-2.48,.93,.58,scaleColor],[d*3.45,.85,-4.31,.96,.32,skin],
          [d*4.64,.88,-5.6,.62,.24,skin],[d*4.83,.72,-6.33,.13,.06,pale]],
          near?5:4,k=>[d*k*.12,.069*k,.11*k,d]);
        if(near){
          spot(.84*d,1.96,7.64,.18,.21,0x282b22,.12);
          spot(.51*d,2.34,7.07,.31,.36,scaleColor);
          spot(.48*d,2.12,6.41,.22,.21,pale);
        }
      }
      const shellPoint=(u,v,h=0)=>[u*4.56*(1+v*.14),1.19+2.14*Math.max(0,1-u*u-v*v)**.71+h,v*5.86];
      const sides=near?24:10;
      let last;
      for(const [r,h,rgb]of [[.86,-1.26,pale],[1,0,edge],[.94,.06,edge],[.83,0,near?seam:shell],[.48,0,near?seam:shell]]){
        const ring=[];
        for(let j=0;j<sides;j++){
          const a=j*turn/sides;
          ring.push(vertex(...shellPoint(sin(a)*r,cos(a)*r,h),rgb,still,r===1&&j%2?.74:1));
        }
        if(last)join(last,ring);
        last=ring;
      }
      cap(last,vertex(...shellPoint(0,0),near?seam:shell));
      if(!near)continue;
      // Five vertebral scutes and four paired costal scutes over the dome.
      function scute(cx,cz,points,light){
        const ring=points.map(([x,z])=>vertex(...shellPoint(.9*x+.1*cx,.9*z+.1*cz,.047),shell,still,light));
        cap(ring,vertex(...shellPoint(cx,cz,.12),0x978357,still,light));
      }
      for(let j=-2;j<=2;j++){
        const z=j*.337;
        scute(0,z,[[0,z+.207],[.3,z+.13],[.33,z-.11],[0,z-.207],[-.33,z-.11],[-.3,z+.13]],1+.12*cos(j*4));
      }
      for(const d of [-1,1])for(let j=0;j<4;j++){
        const z=(j-1.5)*.38,outer=v=>d*sqrt(.81-v*v);
        const points=[[.29*d,z+.19],[outer(z+.19),z+.19],[outer(z),z],
          [outer(z-.19),z-.19],[.29*d,z-.19]];
        scute(.56*d,z,d>0?points:points.reverse(),.92+.13*sin(j*5.3));
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,values,n]of [['position',positions,3],['color',colors,3],['stroke',motion,4],['pose',poses,4]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,n));
  }
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  g.boundingSphere.radius+=3.8;
  shapes.set(hash,g);return g;
}

// Use the same local motion on the animal and its soft water contact.
// The surface remains visible through the falloff, even on a foamy coast.
const swimVertex=`
  float seed=dot(instanceMatrix[3].xz,vec2(.177,.38));
  vec2 forward=vec2(sin(pose.z),cos(pose.z));
  vec2 side=vec2(forward.y,-forward.x);
  float cycle=seed+pose.w+tide*(.94+.09*sin(pose.w));
  float gait,turn;
  vec2 drift;
  if(creature<.5){
    gait=cycle*5.1;
    turn=.145*sin(cycle*.73);
    drift=forward*(.98*sin(tide*.6+seed)+.69*cos(cycle*.62))+side*.84*sin(cycle*.7);
  }else if(creature<1.5){
    gait=cycle*4.;
    turn=.07*sin(cycle*.85);
    drift=side*.76*sin(cycle*.72);
  }else{
    gait=cycle*1.83;
    turn=.095*sin(cycle*.47);
    drift=forward*1.48*sin(cycle*.44)+side*.47*sin(cycle*.82);
  }
  transformed+=stroke.xyz*sin(gait+stroke.w);
  transformed.y+=.084*sin(cycle*1.46);
  float ct=cos(turn),st=sin(turn);
  transformed.xz=mat2(ct,-st,st,ct)*(transformed.xz-pose.xy)+pose.xy+drift;
`;

function contactGeometry(key){
  const positions=[],poses=[],uv=[],indices=[];
  const [width,length]=key==='fish'?[3.7,7.3]:key==='crabs'?[8,6.8]:[7.7,9.5];
  for(const [x,z,k,angle,delay]of members[key]){
    const base=positions.length/3;
    for(const [u,v]of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      positions.push(x+k*(u*width*cos(angle)+v*length*sin(angle)),0,z+k*(v*length*cos(angle)-u*width*sin(angle)));
      poses.push(x,z,angle,delay);uv.push(u,v);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('pose',new T.Float32BufferAttribute(poses,4));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeBoundingSphere();g.boundingSphere.radius+=3.8;
  return g;
}

function contactMaterial(clock,kind){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tide:clock,creature:{value:kind}},
    vertexShader:`
      uniform float tide,creature;
      varying vec2 local;
      attribute vec4 pose;
      void main(){
        vec3 transformed=position;
        vec4 stroke=vec4(0.);
        ${swimVertex}
        transformed.y=-.08;
        local=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(transformed,1.);
      }
    `,
    fragmentShader:`
      varying vec2 local;
      void main(){
        float shade=1.-smoothstep(.01,.99,dot(local,local));
        gl_FragColor=vec4(.007,.055,.051,shade*.46);
        #include <colorspace_fragment>
      }
    `
  });
}

export function marineBatches(renderer,sites){
  const clock=renderer.marineClock??={value:0},transform=new T.Matrix4(),tint=new T.Color();
  for(const [key,tiles] of sites){
    const kind=species.indexOf(key);
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.uniforms.tide=clock;shader.uniforms.creature={value:kind};
      shader.vertexShader='uniform float tide,creature;attribute vec4 stroke,pose;varying vec3 wet;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        ${swimVertex}
        wet=transformed.xyz;
        wet.xz+=vec2(seed+tide*.62,tide*.46);
      `);
      // Just the submerged edge takes on the colour of the shallows.
      shader.fragmentShader='varying vec3 wet;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=1.-smoothstep(.03,1.35,wet.y);
        float glint=smoothstep(1.45,2.,sin(2.53*wet.x+wet.z)+sin(1.86*wet.z));
        outgoingLight=mix(outgoingLight,vec3(.092,.243,.22),.028+.34*rim);
        outgoingLight+=vec3(.042,.065,.058)*glint*(.41+rim);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey=()=> 'marine-shoals-2';
    for(const lod of ['near','far','contact']){
      const shadow=lod==='contact';
      const geometry=shadow?contactGeometry(key):model(key,lod==='near').clone();
      const mesh=new T.InstancedMesh(geometry,shadow?contactMaterial(clock,kind):material,tiles.length);
      mesh.name=(shadow?'water-contact-':'marine-')+key;
      if(lod==='far')mesh.userData.maxZoom=1.42;
      else mesh.userData.minZoom=1.42;
      for(const [i,tile] of tiles.entries()){
        const {x,y}=renderer.position(tile),yaw=Math.sin(tile.id*3.721)*(kind===0?.42:kind===1?.37:1.08);
        const heading=kind===0&&tile.id%2?Math.PI+yaw:yaw;
        transform.makeRotationY(heading).setPosition(x,.13,y);
        mesh.setMatrixAt(i,transform);
        mesh.setColorAt(i,tint.setScalar(.98+.1*Math.sin(tile.id*1.77)));
      }
      // Reuse the map's visible prefix and preserve full bounds on wrapped copies.
      mesh.userData.trimScenery=true;
      mesh.computeBoundingSphere();
      renderer.resourceGroup.add(mesh);
    }
  }
}
