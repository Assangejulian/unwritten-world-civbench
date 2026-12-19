// Local coordinates in metres. +Y is up and +Z faces the audience.
// The major moving parts are independent; small details share indexed buffers.
// Every returned group owns its resources. No timers or global texture caches.
const tau = Math.PI * 2;
const {cos, sin, PI} = Math;
const porcelain = 0xf3eee0, cloud = 0xcbd5d6, mist = 0x98aebd;
const alloy = 0x7e8c98, steel = 0x4e5d6a, graphite = 0x26303b, ink = 0x111921;
const vermilion = 0xdc5123, amber = 0xf1b544, bronze = 0xa45b1e, gold = 0xe6a644;
const marine = 0x007d8d, deep = 0x094760, glass = 0x133f58, glint = 0x6ac8d5;
const signs = [-1, 1];

function around(count, draw, offset = 0) {
  for (let i = 0; i < count; i++) draw(i * tau / count + offset, i);
}

// One local builder per vehicle. Unit primitives die with the builder.
// A section can contain thousands of parts but costs at most three draw calls.
function workshop(T, name) {
  const root = new T.Group();
  root.name = name;
  const boxShape = new T.BoxGeometry();
  const sphereShape = new T.SphereGeometry(1, 20, 12);
  const round = new Map(), paints = new Map(), materials = new Map();
  const at = new T.Matrix4(), uv = new T.Vector3(), n = new T.Matrix3();
  const rot = new T.Matrix4(), axis = new T.Vector3(0, 1, 0);
  const v = new T.Vector3(), q = new T.Quaternion();
  let frame = new T.Matrix4(), batches = new Map();

  function add(shape, color, finish, x=0, y=0, z=0, w=1, h=1, d=1, orientation) {
    if (!batches.has(finish)) batches.set(finish, {p:[], n:[], c:[], i:[]});
    const data = batches.get(finish);
    at.makeScale(w, h, d);
    if (orientation) at.premultiply(rot.makeRotationFromQuaternion(orientation));
    at.setPosition(x, y, z).premultiply(frame);
    n.getNormalMatrix(at);
    if (!paints.has(color)) paints.set(color, new T.Color(color));
    const c = paints.get(color), offset = data.p.length / 3;
    const {position, normal} = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.fromBufferAttribute(position, i).applyMatrix4(at);
      data.p.push(uv.x, uv.y, uv.z);
      uv.fromBufferAttribute(normal, i).applyNormalMatrix(n);
      data.n.push(uv.x, uv.y, uv.z);
      data.c.push(c.r, c.g, c.b);
    }
    if (shape.index) {
      for (const id of shape.index.array) data.i.push(id + offset);
    } else {
      for (let i = 0; i < position.count; i++) data.i.push(i + offset);
    }
  }
  function flush(label, parent = root) {
    const group = new T.Group();
    group.name = label;
    parent.add(group);
    for (const [finish, data] of batches) {
      const geometry = new T.BufferGeometry();
      for (const [key, values] of [['position', data.p], ['normal', data.n], ['color', data.c]]) {
        geometry.setAttribute(key, new T.Float32BufferAttribute(values, 3));
      }
      geometry.setIndex(data.i);
      if (!materials.has(finish)) {
        const metal = finish === 'metal';
        materials.set(finish, finish === 'light'
          ? new T.MeshBasicMaterial({vertexColors:true, toneMapped:false})
          : new T.MeshStandardMaterial({vertexColors:true, roughness:metal ? .38 : .68, metalness:metal ? .43 : .07}));
      }
      const mesh = new T.Mesh(geometry, materials.get(finish));
      mesh.name = label + '-' + finish;
      mesh.castShadow = mesh.receiveShadow = finish !== 'light';
      group.add(mesh);
    }
    batches = new Map();
    return group;
  }
  function local(x, y, z, yaw, draw, pitch=0, roll=0) {
    const previous = frame;
    const transform = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'));
    frame = previous.clone().multiply(transform.setPosition(x, y, z));
    draw();
    frame = previous;
  }
  function radial(count, radius, y, draw, offset=0) {
    around(count, (a, i) => local(radius * sin(a), y, radius * cos(a), a, () => draw(i, a)), offset);
  }
  function box(c,x,y,z,w,h,d,f='paint') {
    add(boxShape,c,f,x,y,z,w,h,d);
  }
  function oval(c,x,y,z,w,h,d,f='paint') {
    add(sphereShape,c,f,x,y,z,w,h,d);
  }
  function cylinder(sides) {
    if (!round.has(sides)) round.set(sides,new T.CylinderGeometry(1, 1, 1, sides));
    return round.get(sides);
  }
  function drum(c,x,y,z,r,h,segments=32,f='paint') {
    add(cylinder(segments),c,f,x,y,z,r,h,r);
  }
  function ring(c,y,r,h,f='metal',segments=48) {
    drum(c,0,y,0,r,h,segments,f);
  }
  function strut(c,from,to,r,sides=6,f='metal',depth=r) {
    v.set(to[0]-from[0],to[1]-from[1],to[2]-from[2]);
    const length = v.length();
    q.setFromUnitVectors(axis,v.normalize());
    add(sides ? cylinder(sides) : boxShape,c,f,(from[0]+to[0])*.5,(from[1]+to[1])*.5,
      (from[2]+to[2])*.5,r,length,depth,q);
  }
  function tube(c,r,...points) {
    for (let i=1;i<points.length;i++) strut(c,points[i-1],points[i],r,8);
  }
  // Profile follows the shell from bottom to top, [height, radius].
  function hull(c,profile,segments=48,f='paint') {
    add(new T.LatheGeometry(profile.map(([y,r]) => new T.Vector2(r,y)),segments),c,f);
  }
  function plate(c,points,depth,z,f='paint') {
    const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
    add(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),c,f,0,0,z-depth/2);
  }
  function panel(c,x,y,z,w,h,d,bevel,f='paint') {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,s=bevel;
    plate(c,[[l,b+s],[l+s,b],[r-s,b],[r,b+s],[r,t-s],[r-s,t],[l+s,t],[l,t-s]],d,z,f);
  }
  // An irregular triangulated surface picks up moving highlights across the
  // gold thermal blankets. Edge seams stay flat against the rigid frame.
  function blanket(width,height,seed) {
    const patch = new T.PlaneGeometry(width,height,16,8);
    const v = patch.attributes.position;
    for(let i=0;i<v.count;i++) {
      const edge=i%17===0||i%17===16||i<17||i>=17*8;
      if(!edge) {
        const t=i*13.3+seed*31.79;
        v.setXYZ(i,v.getX(i)+sin(t*1.7)*.028,v.getY(i)+cos(t*2.41)*.034,.023+sin(t*8.319)*.021);
      }
    }
    const creases=patch.toNonIndexed();
    creases.computeVertexNormals();
    add(creases,seed%2?0xf9b944:0xe39932,'metal',0,0,.05);
  }
  // A small enamel badge. The mark is two overlapping mountain peaks and a star.
  function badge(x,y,z,size) {
    const mark=(c,p,delta) => plate(c,p.map(([a,b]) => [x+a*size,y+b*size]),size*.018,z+delta*size);
    mark(marine,[[-.46,-.39],[0,.52],[.13,.21],[-.16,-.39]],0);
    mark(deep,[[-.22,-.39],[.2,.14],[.47,-.39],[.19,-.24]],.01);
    mark(vermilion,[[.13,.38],[.27,.45],[.32,.61],[.38,.45],[.52,.38],[.38,.32],[.32,.16],[.27,.32]],0);
  }
  return {root,flush,local,radial,box,oval,drum,ring,strut,tube,hull,plate,panel,badge,blanket};
}

function bell(k,x,y,z,scale) {
  const {local,hull,ring,radial,box}=k;
  local(x,y,z,0,()=>{
    const profile=points=>points.map(([h,r])=>[h*scale,r*scale]);
    hull(ink,profile([[.58,0],[.57,.33],[.21,.74],[.025,.94],[0,1]]),24);
    hull(steel,profile([[0,1],[.12,.95],[.69,.54],[1.02,.39],[1.2,.47]]),24,'metal');
    for (const [h,r] of [[.055,1],[.48,.71],[.98,.44],[1.25,.58],[1.42,.55]]) {
      hull(h>1 ? bronze : alloy,profile([[h-.035,r-.04],[h-.025,r],[h+.025,r],[h+.04,r-.05]]),24,'metal');
    }
    ring(graphite,1.3*scale,.53*scale,.36*scale,'metal',16);
    radial(6,.52*scale,1.2*scale,()=>box(gold,0,0,0,.09*scale,.27*scale,.08*scale,'metal'));
  });
}

// Five bells, a corrugated engine skirt, exposed interstage and a rescue tower.
export function createLaunchVehicle(T) {
  const k=workshop(T,'launch-vehicle');
  const {root,flush,local,radial,box,drum,ring,hull,plate,strut,tube,badge}=k;
  const nozzles=[[0,0,0]];
  for (const x of signs) for (const z of signs) nozzles.push([1.29*x,0,1.29*z]);
  root.userData.nozzles=nozzles;
  for (const [x,y,z] of nozzles) {
    bell(k,x,y,z,.86);
    drum(bronze,x,1.7,z,.49,1,16,'metal');
    local(x,1.38,z,0,()=>radial(4,0,0,()=>{
      tube(alloy,.042,[0,-.28,.43],[0,-.08,.58],[0,.51,.58]);
      box(steel,0,.101,.559,.14,.103,.16,'metal');
    }));
  }
  ring(ink,1.98,2.98,.34);
  hull(graphite,[[1.79,3.01],[2.3,3.16],[3.7,3.12],[4.7,3.02]],48,'metal');
  hull(porcelain,[[4.6,3.02],[6.8,3],[26.9,3],[27.15,2.9],[27.28,2.4],[27.4,0]]);
  radial(48,3.12,3.15,i=>{
    box(i%3 ? steel : mist,0,0,0,.087,1.86,.105,'metal');
  });
  radial(4,2.97,0,()=>{
    box(graphite,0,6.22,0,1.04,3.26,.08);
    box(marine,0,8.02,.028,1.04,.22,.045);
    for (const x of signs) box(mist,x*.58,6.27,-.02,.07,3.32,.033,'metal');
    for (let i=0;i<6;i++) box(alloy,0,5.08+.19*i,.05,.78,.06,.032,'metal');
    local(0,0,0,-PI/2,()=>{
      plate(porcelain,[[0,2.2],[1.39,1.4],[1.37,2.3],[.31,6.2],[0,7.23]],.145,0);
      plate(vermilion,[[1.08,1.56],[1.4,1.39],[1.39,2.29],[1.08,3.38]],.153,0);
    });
  },PI/4);
  for(const y of [2,4.57,7.89,12.4,20.7,23.95,26.8]) ring(y===7.89 ? marine : mist,y,y<2.2?3.18:3.035,.085);
  ring(marine,9,3.018,1.14,'paint');
  ring(vermilion,9.79,3.02,.19,'paint');
  radial(4,3,16.4,()=>{
    badge(0,.5,.037,1.58);
    // Individual serial bars and inspection marks.
    for(let j=0;j<7;j++) box(j<3?deep:mist,(j-3)*.14,-.66,.01,.085,.3,.036);
    for(let j=0;j<4;j++) box(steel,-.4+j*.28,5.35,0,.2,.28,.05);
    for(let j=0;j<3;j++) box(steel,0,-5.4+j*.1,.036,.77,.05,.026);
  });
  radial(4,2.99,0,()=>{
    box(cloud,0,15.17,0,.34,21.1,.18);
    box(mist,0,15.17,.09,.17,20.96,.052,'metal');
    tube(alloy,.085,[-.31,6,-.1],[-.31,6.55,.08],[-.31,23.4,.08],[-.31,23.98,-.1]);
    for(let j=0;j<10;j++)box(j%3?steel:vermilion,-.117,6.84+2*j,.09,.61,.087,.12);
  },PI/4);
  ring(cloud,25.42,3.019,2.65);
  radial(96,3.025,25.4,i=>box(i%6?porcelain:alloy,0,0,0,.069,2.28,.063,'metal'));
  ring(graphite,27.27,3.035,.95);
  radial(24,3.035,27.29,i=>{
    box(i%2?cloud:graphite,0,0,0,.76,.9,.026);
    box(ink,0,.41,.035,.31,.048,.043);
  });
  ring(ink,28.42,2.66,1.53);
  radial(24,2.94,28.46,()=>{
    strut(mist,[-.39,-.76,0],[.39,.73,0],.064);
    strut(cloud,[-.39,.73,0],[.39,-.76,0],.042);
  });
  ring(steel,27.78,3.07,.17);
  ring(porcelain,29.17,3.05,.35);
  flush('first-stage');
  hull(0xc67236,[[29.25,3],[29.52,2.91],[31.2,2.87],[38.5,2.87],[39.11,2.79]]);
  for(const y of [29.6,31.36,34.78,38.4]) ring(0x874428,y,2.907,.114);
  radial(36,2.862,34.04,i=>box(i%3?0xcf7f41:0xdf914c,0,0,0,.073,9.34,.054));
  radial(4,2.88,34,()=>{
    box(cloud,0,0,.03,.32,9.6,.23);
    for(const y of [-4.4,-2.4,0,2.4,4.4])box(steel,0,y,.03,.416,.174,.27,'metal');
  },PI/4);
  hull(porcelain,[[38.41,2.92],[40.38,2.92],[43,2.37],[46.07,2.38],[46.69,2.23]]);
  ring(marine,39.25,2.94,1.07,'paint');
  ring(steel,40.22,2.94,.17);
  radial(4,2.38,44.4,()=>{
    box(deep,0,0,0,.91,1.99,.048);
    for(let i=0;i<8;i++) box(mist,0,i*.21-.76,.039,.72,.05,.06);
  },PI/4);
  for(const y of [43.12,45.7]) ring(steel,y,2.406,.09);
  ring(graphite,46.14,2.413,.59);
  radial(32,2.406,46.14,i=>box(i%4?alloy:amber,0,0,0,.12,.42,.08,'metal'));
  flush('orbital-stage');
  hull(porcelain,[[46.4,2.4],[46.75,2.36],[49.35,1.43],[50.41,.86],[50.72,.51],[50.77,0]]);
  ring(vermilion,46.63,2.438,.28,'paint');
  radial(4,1.77,48.5,()=>{
    local(0,0,0,0,()=>{
      plate(graphite,[[-.81,-.4],[.81,-.4],[.51,.33],[-.51,.33]],.16,0);
      for(const s of signs) box(glass,s*.31,0,.084,.52,.54,.033,'metal');
      box(glint,0,.18,.107,1.07,.059,.029,'metal');
    },-.342);
  });
  radial(4,.54,0,()=>{
    strut(porcelain,[0,50.3,.2],[0,54.63,-.14],.074);
    strut(alloy,[-.52,50.5,0],[.4,52.55,-.17],.042);
    strut(alloy,[.45,52.55,-.17],[-.4,54.4,-.24],.042);
  });
  ring(steel,52.52,.64,.14);
  ring(ink,54.59,.75,.36);
  hull(vermilion,[[54.59,.65],[55,.54],[57.71,.54],[58.66,.31],[59.93,.015]],20);
  ring(porcelain,56.8,.56,.57);
  ring(mist,59.58,.055,.84,'metal',10);
  flush('escape-assembly');
  return root;
}

// Rotate upper walkways clear of the stack before opening the four hold-downs.
export function createLaunchPad(T) {
  const k=workshop(T,'launch-platform');
  const {root,flush,local,radial,box,drum,ring,oval,strut,tube}=k;
  const arms=[],clamps=[];
  const girder=(p,q,c,r=.17)=>strut(c,p,q,r,0,'paint',r);

  // Raised steel launch table, an open flame trench and fenced service deck.
  for (const s of signs) {
    box(graphite,s*9,-2,0,10.24,4,23);
    box(steel,s*9,-.21,0,10.24,.42,23);
    box(steel,0,-.4,s*7.69,7.76,.8,7.62);
    box(ink,0,-.87,s*7.69,7.77,.17,7.6);
    for(const z of signs){
      box(alloy,s*4.92,-2,z*6.16,.55,3.95,9.3,'metal');
      box(cloud,s*8.98,-.47,z*11.54,10.46,.32,.13);
      for (let i=0;i<6;i++) {
        box(alloy,s*(4.12+1.9*i),-2.27,z*11.54,.27,3.25,.24,'metal');
        if(i<5)girder([s*(4.12+1.9*i),-.66,z*11.55],[s*(6.02+1.9*i),-3.94,z*11.55],steel,.18);
      }
      for (let j=0;j<4;j++) box(0xffd48a,s*(5+2.36*j),-.78,z*11.66,.55,.12,.1,'light');
    }
    for(let i=0;i<8;i++)box(mist,0,-1,s*(4.2+i),7.77,.37,.22,'metal');
    for(const x of [-3.87,3.87])box(ink,x,-2,s*.04,.17,4,23);
    box(ink,s*14.12,-.08,0,.34,.2,23);
    for(let j=0;j<8;j++){
      const z=-10.65+3.05*j;
      box(mist,s*8.97,.004,z,10.22,.012,.052);
      box(steel,s*8.97,.014,z+.066,10.22,.012,.076);
    }
    for(const y of [.52,1.05]) {
      box(amber,s*13.96,y,0,.058,.057,22.6);
      box(amber,0,y,s*11.25,27.87,.057,.058);
    }
    for(let j=-6;j<=6;j++)box(amber,s*13.96,.52,j*1.87,.082,1.06,.082);
    for(let j=-7;j<=7;j++)box(amber,j*1.97,.52,s*11.25,.082,1.06,.082);
    box(porcelain,0,.016,s*9.28,23.8,.03,.086);
    box(vermilion,s*5,.014,0,.24,.028,16.8);
    for(let j=-6;j<7;j++)box(amber,j*.76,.01,s*4.13,.42,.03,.33);
    for(let i=-4;i<=4;i++)box(amber,s*4.1,.015,i*.79,.28,.034,.43);
    // Propellant feed pipes exit on the side opposite the service tower.
    for (let i=0;i<3;i++) {
      const x=8.91+.58*i,z=s*(4.77-i*.58);
      tube(i===0?vermilion:mist,.17,[x,.28,s*10.9],[x,.28,z],[x-.56,.28,z-.57*s],[5.3,.28,z-.57*s]);
      for(let b=0;b<3;b++) box(steel,x,.25,s*(6+b*1.94),.51,.54,.17,'metal');
    }
    for(let i=0;i<3;i++) {
      const x=-11.68+2.27*i,z=7.56*s;
      box(cloud,x,1,z,2.07,2,2.49);
      box(mist,x,2,z,2.18,.16,2.59,'metal');
      box(graphite,x,1,z+1.26*s,1.64,1.43,.07);
      for(let b=0;b<6;b++)box(alloy,x,.47+b*.19,z+1.31*s,1.5,.09,.11,'metal');
    }
  }
  // A braced, open tower with a central lift, high contrast sections, cable
  // trays and walk-around landings. Its working face points towards +X.
  local(-9.1,0,0,0,()=>{
    box(graphite,-.28,27.3,0,1.71,54.6,2.09);
    for(const s of signs) {
      box(mist,-.33,27.3,s*1.08,1.48,54.6,.11,'metal');
      for(const z of signs) {
        box(vermilion,2.21*s,27.46,z*2.21,.38,54.92,.38);
        box(steel,s*2.21,1,z*2.21,.68,2,.68);
        box(cloud,s*2.21,48,z*2.21,.39,7.8,.39);
      }
      for(let j=0;j<3;j++) {
        const x=1.08+.34*j;
        drum(j===2?bronze:mist,x,26.84,s*1.58,.116,53.68,8,'metal');
        for(let h=0;h<10;h++)drum(steel,x,5+h*5,s*1.58,.165,.18,8,'metal');
      }
    }
    radial(4,2.21,0,()=>{
      for(let i=0;i<11;i++) {
        const b=4.96*i, c=i%3===1 ? cloud : vermilion;
        for(const s of signs)girder([-2.18*s,b+.09,0],[2.18*s,b+4.95,0],c,.185);
        box(c,0,b,0,4.8,.27,.3);
        box(alloy,0,b+2.49,0,4.45,.086,.12,'metal');
      }
    });
    for(const h of [5,14.84,24.78,29.74,39.66,44.62,54.54]) {
      box(steel,0,h,0,5.82,.29,5.86);
      radial(4,2.87,h+.12,()=>{
        box(amber,0,.91,0,5.74,.062,.058);
        for(const x of [-2.85,-1.41,0,1.41,2.85])box(amber,x,.44,0,.054,.92,.065);
        box(0xffdd91,0,-.43,0,1.08,.16,.14,'light');
      });
    }
    box(porcelain,-.5,56.3,0,3.2,3.34,3.91);
    box(deep,-.5,56.69,0,3.23,1.01,3.96);
    box(vermilion,-.5,57.98,0,3.48,.22,4.11);
    drum(cloud,-.87,60.65,0,.24,5.34,12,'metal');
    drum(vermilion,-.87,63.44,0,.097,2.78,10);
    oval(0xff4820,-.87,64.9,0,.14,.17,.14,'light');
    for(const s of signs)strut(mist,[-.87,62.67,0],[-.87,58,1.98*s],.052);
  });
  flush('service-tower');
  for(const [i,height] of [5,24.78,39.66,44.62].entries()) {
    const length=i===3 ? 4.12 : 3.66;
    drum(graphite,.2,.05,0,.47,2.68,12,'metal');
    box(alloy,length*.5,0,0,length,.34,1.39,'metal');
    box(cloud,length-.22,.45,0,.53,1.44,1.18);
    box(graphite,length,.48,0,.19,1.11,.85);
    for(const s of signs) {
      for(const h of [-.82,1.06])box(vermilion,length*.5,h,s*.68,length,.09,.101);
      for(let j=0;j<4;j++) {
        const x=j*length*.25;
        girder([x,-.83,s*.63],[x+length*.25,-.05,s*.63],vermilion,.087);
        box(amber,x,.54,s*.64,.05,1.08,.07);
      }
      tube(bronze,.075,[0,.48,s*.54],[length-.31,.48,s*.54],[length-.17,.28,s*.42]);
    }
    const arm=flush('umbilical-'+i);
    arm.position.set(-6.82,height,0);
    arms.push(arm);
  }
  for(let i=0;i<4;i++) {
    box(graphite,0,.34,0,1.14,.68,1.48);
    box(vermilion,0,1.05,-.22,.73,1.45,.62);
    box(amber,0,1.73,-.62,.88,.42,1.51);
    for (const s of signs)strut(mist,[.31*s,.34,.6],[.31*s,1.64,-.52],.083);
    const clamp=flush('hold-down-'+i),a=i*PI/2;
    clamp.position.set(4.41*sin(a),0,4.41*cos(a));
    clamp.rotation.order='YXZ';
    clamp.rotation.y=a;
    clamps.push(clamp);
  }
  root.userData.open=t=>{
    const fit=x=>Math.min(1,Math.max(0,x));
    arms.forEach((arm,i)=>arm.rotation.y=fit(t*1.6-i*.084)*1.42);
    for(const clamp of clamps)clamp.rotation.x=fit((t-.66)/.34)*1.28;
  };
  return root;
}

// Front-facing parabolic reflector and feed horn. Dish axis is +Z.
function reflector(k,r) {
  const {local,hull,ring,radial,strut}=k;
  local(0,0,0,0,()=>{
    hull(mist,[[0,0],[0,.13*r],[.08*r,.56*r],[.26*r,r]],24,'metal');
    hull(porcelain,[[.26*r,r],[.124*r,.56*r],[.05*r,.13*r],[.046*r,0]],24);
    ring(steel,-.065*r,.26*r,.2*r,'metal',12);
    ring(bronze,.63*r,.082*r,.16*r,'metal',8);
    radial(3,.82*r,0,()=>strut(steel,[0,.2*r,0],[0,.64*r,-.82*r],r*.024));
    radial(8,0,0,()=>strut(cloud,[0,-.05*r,0],[0,.243*r,r],r*.024));
  },PI/2);
}

export function createLander(T) {
  const k=workshop(T,'lunar-lander');
  const {root,flush,local,radial,box,oval,drum,ring,hull,plate,panel,strut,tube,badge}=k;
  root.userData.nozzles=[[0,.47,0]];
  bell(k,0,.47,0,.56);
  ring(ink,1.4,1.81,.24,'metal',8);
  ring(bronze,1.92,2.03,1.05,'metal',8);
  ring(graphite,2.54,1.97,.21,'metal',8);
  ring(gold,2.68,1.81,.147,'metal',8);
  // Separate creases and highlights in the insulated descent stage blankets.
  radial(8,1.9,1.98,i=>{
    box(i%2 ? gold:0xca8023,0,0,0,1.48,.94,.095,'metal');
    k.blanket(1.483,.94,i);
    for(const y of [-.47,.17,.46])box(0xf9c654,0,y,.087,1.51,.04,.048,'metal');
    box(bronze,0,0,.091,.039,.95,.046,'metal');
    for(const s of signs)box(steel,.753*s,0,-.026,.045,.986,.082,'metal');
  },PI/8);
  // Tripod bracing, articulated piston sleeves and scooped landing pads.
  radial(4,0,0,()=>{
    local(0,0,3.57,0,()=>{
      hull(bronze,[[0,0],[0,.24],[.095,.44],[.149,.45]],16,'metal');
      hull(gold,[[.149,.45],[.095,.24],[.072,0]],16,'metal');
      drum(graphite,0,.177,0,.12,.17,12,'metal');
      oval(alloy,0,.268,0,.132,.13,.132,'metal');
    });
    strut(cloud,[0,.28,3.57],[0,2.59,1.78],.099,12);
    strut(gold,[0,.83,3.14],[0,2.24,2.05],.137,12);
    for(const y of [.78,.86,1.72,1.86,2.22]) {
      const z=3.57-(y-.28)*.775;
      strut(steel,[0,y,z],[0,y+.068,z-.052],.15,12);
    }
    for(const s of signs) {
      strut(mist,[0,.63,3.3],[.74*s,1.45,1.64],.064,8);
      strut(bronze,[0,1.75,2.44],[1.12*s,1.61,1.42],.048);
      oval(steel,.74*s,1.45,1.64,.115,.115,.115,'metal');
    }
    tube(ink,.026,[-.12,2.52,1.85],[-.2,1.59,2.56],[-.06,.68,3.32]);
  },PI/4);
  flush('descent-stage');
  // A faceted, tapered ascent cabin with recessed panoramic glazing.
  ring(ink,2.82,1.32,.27,'metal',8);
  local(0,0,0,PI/8,()=>{
    hull(cloud,[[2.91,1.11],[3.11,1.55],[4.12,1.55],[4.86,1.13],[5.21,.84],[5.22,0]],8);
    ring(steel,3.29,1.57,.1,'metal',8);
    ring(graphite,4.07,1.56,.12,'metal',8);
  });
  ring(ink,5.23,.74,.11,'metal',16);
  ring(porcelain,5.33,.63,.12,'paint',16);
  ring(steel,5.39,.49,.04,'metal',16);
  for(const s of signs) {
    local(s*1.33,3.62,-.14,0,()=>{
      oval(mist,0,.05,0,.52,.81,.65,'metal');
      drum(porcelain,0,0,0,.63,.58,16);
      drum(marine,0,.21,0,.647,.11,16);
      drum(graphite,0,-.26,0,.64,.097,16);
      for(const z of signs)strut(steel,[0,.06,z*.55],[-.41*s,-.85,.82*z],.052);
    });
    local(.58*s,4.48,1.23,.38*s,()=>{
      plate(graphite,[[-.62,-.41],[.62,-.41],[.41,.42],[-.41,.42]],.115,.01);
      plate(glass,[[-.51,-.32],[.51,-.32],[.34,.33],[-.34,.33]],.065,.09,'metal');
      plate(glint,[[-.41,.12],[.35,.19],[.32,.31],[-.34,.31]],.022,.127,'metal');
      box(porcelain,0,.43,.12,.86,.078,.24);
    },-.46);
    strut(bronze,[.36*s,3.06,1.63],[.36*s,.29,2.89],.047);
  }
  panel(graphite,0,3.46,1.521,1.14,1.11,.26,.18);
  panel(porcelain,0,3.46,1.679,.97,.92,.081,.13);
  badge(0,3.52,1.731,.54);
  box(marine,0,3.14,1.74,.67,.076,.036);
  for(const s of signs){
    tube(mist,.031,[s*.632,3.11,1.38],[s*.61,3.16,1.72],[s*.61,3.81,1.72],[s*.63,3.88,1.36]);
    box(gold,s*.5,3.31,1.731,.068,.14,.054,'metal');
    box(gold,s*.5,3.63,1.731,.068,.14,.054,'metal');
    box(0xffdfb4,s*.54,3.977,1.584,.23,.06,.11,'light');
  }
  box(alloy,0,2.82,1.84,1.17,.105,.72,'metal');
  for(let i=0;i<10;i++) box(cloud,0,.32+i*.26,2.89-i*.118,.742,.058,.104,'metal');
  // Four attitude control clusters and two independent antennas.
  radial(4,1.67,3.44,()=>{
    box(graphite,0,0,0,.44,.32,.54);
    box(gold,0,0,.21,.45,.35,.26,'metal');
    for(const s of signs){
      local(.17*s,0,.34,0,()=>hull(ink,[[0,.043],[.114,.112],[.116,0]],8),PI/2);
      local(0,.13*s,.23,0,()=>hull(steel,[[0,.057],[.17,.102],[.18,0]],8,'metal'),s>0?0:PI);
    }
  },PI/4);
  box(steel,0,3.67,-1.39,1.38,1.33,.64);
  for(let i=0;i<8;i++)box(mist,0,3.16+i*.144,-1.74,1.27,.041,.23,'metal');
  tube(alloy,.065,[.57,4.27,-.94],[1.03,4.64,-1.06],[1.03,5.27,-1.06],[1.18,5.27,-.89]);
  local(1.23,5.38,-.78,.65,()=>reflector(k,.59),-.4);
  drum(mist,-1.14,5.12,-.59,.037,1.71,8,'metal');
  oval(0xffbf66,-1.14,5.98,-.59,.056,.054,.056,'light');
  flush('ascent-cabin');
  return root;
}

// Solar blanket is split into replaceable blue-black photovoltaic tiles.
function wing(k,w,h,n,m) {
  const {box}=k;
  box(graphite,0,0,0,w,h,.095);
  for(let x=0;x<n;x++)for(let y=0;y<m;y++) {
    const a=w*((x+.5)/n-.5),b=h*((y+.5)/m-.5);
    box([0x17426c,0x11345a,0x1e486d,0x245588][(x*5+y+Math.floor(x/3))%4],a,b,.049,w/n-.046,h/m-.045,.041,'metal');
    box(0x6587a1,a,b,.074,w/n-.047,.013,.012,'metal');
  }
  for(const s of signs){
    box(mist,0,h*s/2,0,w+.07,.062,.14,'metal');
    box(mist,w*s/2,0,0,.062,h,.14,'metal');
    box(alloy,s*w/4,0,-.083,.091,h,.085,'metal');
  }
  box(cloud,0,0,-.12,w,.174,.124,'metal');
  box(bronze,0,0,.07,.058,h,.035,'metal');
}

export function createHabitat(T) {
  const k=workshop(T,'mars-outpost');
  const {root,flush,local,radial,box,oval,drum,ring,hull,panel,strut,tube,badge}=k;
  // The pressurised hub stands on a bolted skirt with a glazed control deck.
  ring(steel,.71,4.92,1.42,'metal',16);
  ring(vermilion,1.46,4.99,.43,'paint',16);
  ring(porcelain,3,4.91,2.94,'paint',16);
  ring(steel,4.51,5.16,.32,'metal',16);
  ring(graphite,5.48,4.64,1.74,'metal',16);
  ring(porcelain,6.38,5.03,.34,'paint',16);
  ring(vermilion,6.62,4.83,.19,'paint',16);
  hull(cloud,[[6.7,4.68],[7.19,4.44],[7.89,3.58],[8.46,2.16],[8.65,.45],[8.65,0]],32);
  ring(mist,8.51,2.08,.19);
  ring(porcelain,8.69,1.61,.2);
  ring(graphite,8.83,1.24,.17);
  radial(16,0,0,i=>{
    box(alloy,0,2.38,4.91,.18,4.05,.25,'metal');
    box(porcelain,0,5.45,4.63,.206,1.82,.28);
    for(const s of signs)box(amber,0,1.31+s*.136,5.06,.31,.101,.12);
    tube(porcelain,.061,[0,6.66,4.69],[0,7.24,4.48],[0,7.96,3.59],[0,8.53,2.07]);
    box(i%2?0xffe2ad:0xffb879,0,6.12,4.9,.38,.09,.11,'light');
  });
  radial(16,0,0,i=>{
    box(glass,0,5.38,4.558,1.61,1.16,.085,'metal');
    box(i%5===0?glint:0x3f7889,0,5.71,4.609,1.58,.19,.03,'metal');
    box(steel,0,5.44,4.642,.08,1.36,.072,'metal');
    for(const s of signs)box(i%3===0?0xffc48b:0xffe9be,.435*s,4.98,4.63,.66,.234,.043,'light');
    panel(cloud,0,3.07,4.83,1.61,2.07,.074,.154);
    box(marine,0,3.44,4.881,1.41,.16,.04);
    for(let n=0;n<3;n++)box(steel,-.38,2.46+.15*n,4.89,.5,.073,.04,'metal');
  },PI/16);

  // Twin pressure vessels with ribbed insulation, portholes and foundation legs.
  for(const s of signs) {
    local(7.66*s,2.53,-.62,0,()=>{
      local(0,0,0,0,()=>{
        drum(s<0?cloud:porcelain,0,0,0,2.19,7.62,32);
        for(const j of signs) {
          oval(mist,0,j*3.6,0,2.14,.88,2.14,'metal');
          drum(vermilion,0,j*3.47,0,2.29,.42,32);
        }
        for(let j=-3;j<=3;j++)drum(steel,0,j,0,2.227,.13,32,'metal');
      },0,PI/2);
      for(let j=-3;j<3;j++) {
        const x=j+.5;
        panel(steel,x,.11,2.17,.86,1.04,.21,.202,'metal');
        panel(glass,x,.11,2.286,.67,.86,.06,.138,'metal');
        box(0xffcc88,x,.31,2.322,.55,.21,.024,'light');
      }
      for(const a of signs)for(const z of signs) {
        box(steel,2.31*a,-1.94,1.42*z,.62,1.16,.52,'metal');
        box(vermilion,2.31*a,-2.43,1.42*z,1.02,.2,.85);
      }
      box(graphite,0,1.91,0,5.72,.64,1.53);
      for(let j=-4;j<=4;j++)box(mist,.62*j,2.34,0,.49,.28,1.35,'metal');
      box(porcelain,s*4.42,.03,0,.39,1.95,1.77);
      for(let j=0;j<3;j++)box(steel,4.63*s,.48-.48*j,0,.08,.16,1.24);
    });
    local(s*9,.01,5.46,0,()=>{
      for(const x of signs) {
        box(steel,x*2.41,.65,0,.23,1.3,.29);
        box(mist,x*2.41,.1,0,.98,.19,.79);
        strut(alloy,[x*2.41,.2,0],[x*3,1.51,-.51],.09);
      }
      local(0,1.4,0,0,()=>wing(k,7.88,3.88,12,5),-1.04);
    });
    tube(s===1 ? amber : cloud,.19,[3.04*s,.47,3.9],[4.61*s,.47,3.9],[5.36*s,.47,3.15],[5.36*s,.47,.03]);
  }
  // Air lock with insulated seal, two windows, guide rails and an access ramp.
  box(steel,0,2.08,4.97,3.59,3.69,2.62);
  panel(vermilion,0,2.38,6.36,3.48,3.68,.39,.41);
  panel(porcelain,0,2.3,6.56,3.15,3.38,.19,.39);
  panel(graphite,0,2.23,6.72,2.44,3.07,.2,.35);
  for(const s of signs){
    panel(cloud,s*.54,2.18,6.82,1.03,2.78,.17,.176);
    panel(deep,s*.54,2.58,6.93,.69,.85,.11,.159);
    box(0xffdaaa,s*.54,2.68,6.995,.49,.39,.074,'light');
    box(marine,s*.54,1.53,6.94,.96,.19,.08);
    for(const z of [6.86,8.12,9.42])box(alloy,s*1.41,1.12-.22*(z-6.86),z,.087,1.06,.09);
    strut(amber,[s*1.41,1.61,6.74],[s*1.41,.93,9.52],.067);
  }
  for(let i=0;i<7;i++)box(i%2 ? alloy:mist,0,.62-i*.091,6.95+i*.377,2.81,.14,.391,'metal');
  box(0xfff3ce,0,3.91,6.73,1.73,.12,.21,'light');
  panel(porcelain,0,4.43,6.505,1.225,.849,.36,.101);
  badge(0,4.43,6.718,.67);
  drum(mist,-7.4,7.68,-.24,.13,6.33,12,'metal');
  for(const s of signs)strut(steel,[-7.4,9.71,-.24],[-7.4+s*1.54,4.62,-.24],.062);
  drum(vermilion,-7.4,10.96,-.24,.085,1.68,12);
  oval(0xff6040,-7.4,11.83,-.24,.124,.155,.124,'light');
  box(steel,0,9.39,0,1.11,1.24,1.25,'metal');
  flush('pressure-modules');
  local(0,0,.3,0,()=>reflector(k,2.045),-.41);
  const antenna=flush('tracking-antenna');
  antenna.position.set(0,10.16,0);
  antenna.rotation.y=.63;
  return root;
}

// The probe points down +Z. The two solar arrays unfold on three hinges
// each. Every panel remains rigid and shares an edge with its neighbour.
export function createProbe(T) {
  const k=workshop(T,'interstellar-probe');
  const {root,flush,local,radial,box,oval,drum,ring,hull,strut,tube,panel,badge}=k;
  root.userData.nozzles=[[0,4,-12.5]];
  const along=draw=>local(0,4,0,0,draw,PI/2);
  along(()=>{
    bell(k,0,-12.5,0,1.62);
    ring(graphite,-9.34,1.29,2,'metal',24);
    for(const z of [-10.16,-9.74,-9.3,-8.86])ring(0x51d5ff,z,1.34,.105,'light',24);
    radial(8,1.41,-9.21,()=>{
      box(steel,0,0,0,.32,2.38,.24,'metal');
      box(cloud,0,.15,.16,.21,1.91,.103);
    });
    ring(steel,-8.07,1.77,.48);
    ring(porcelain,-7.79,1.91,.31);
    ring(graphite,-5.8,1.33,4);
    radial(6,1.49,-5.71,()=>{
      oval(0xe7bc68,0,0,0,.642,1.91,.66,'metal');
      for(const x of signs)tube(alloy,.077,[.62*x,-1.76,-.48],[.69*x,-1.51,.14],[.69*x,1.55,.14],[.59*x,1.98,-.39]);
    });
    for(const z of [-7.79,-5.71,-3.86])ring(z===-5.71?bronze:alloy,z,2.16,.18);
    // The truss is open to space so the changing angle reads in silhouette.
    ring(ink,-1.74,.61,4.31,'metal',12);
    radial(8,1.51,-1.8,i=>{
      box(i%2?gold:cloud,0,0,0,.12,4.06,.12,'metal');
      for(const j of signs)strut(mist,[0,j*2,0],[1.07,0,-.441],.069);
      if(i%2===0)tube(bronze,.084,[.31,-2,.35],[.22,-1.72,0],[.22,1.7,0],[.31,2,.35]);
    });
    ring(cloud,-.02,1.91,.23);
    ring(steel,.27,2.06,.48);
    ring(porcelain,1.84,2.19,2.85,'paint',12);
    ring(marine,2.72,2.22,.58,'paint',12);
    ring(mist,3.26,2.27,.23);
    radial(12,2.13,1.49,i=>{
      box(i%3?graphite:bronze,0,0,.026,1.019,1.49,.088);
      if(i%3)for(let j=-3;j<=3;j++)box(alloy,0,j*.194,.1,.94,.067,.09,'metal');
      else {
        panel(porcelain,0,0,.12,.92,1.35,.15,.12);
        badge(0,0,.216,.71);
      }
    },PI/12);
    // White instrument pod and gold multilayer shielding.
    hull(graphite,[[3.37,2.06],[3.78,1.6],[7.56,1.6],[7.93,1.12]],24);
    for(const z of [3.78,4.21,6.67,7.46])ring(cloud,z,1.655,.116);
    radial(8,1.577,5.51,i=>{
      box(i%2?gold:0xd39136,0,0,.03,1.22,2.06,.19,'metal');
      box(bronze,0,.26,.13,1.21,.066,.06,'metal');
      for(const s of signs)box(0xffd478,.39*s,0,.16,.051,2.02,.06,'metal');
    },PI/8);
    ring(steel,7.95,.85,1.08);
    ring(porcelain,8.56,1.26,.43);
    ring(bronze,8.82,.87,.29);
  });
  for(const s of signs) {
    // Paired side-looking cameras, optical baffles and magnetometer booms.
    box(graphite,1.685*s,4,6.04,.91,1.14,2.18);
    local(1.82*s,4,7.35,0,()=>{
      ring(cloud,0,.57,1,'paint',16);
      ring(graphite,.57,.56,.28,'metal',16);
      ring(glass,.72,.39,.1,'metal',16);
      ring(0x67ddff,.785,.19,.034,'light',16);
    },PI/2);
    strut(steel,[1.26*s,4,-5.17],[4.23*s,4,-5.17],.132);
    strut(mist,[4.23*s,4,-5.17],[6.74*s,4,-6.57],.042);
    box(gold,6.74*s,4,-6.57,.39,.29,.53,'metal');
    // Radiators are black carbon strips with heat pipes on the reverse.
    local(0,4,-5.54,0,()=>{
      for(let j=0;j<2;j++)box(j?graphite:steel,0,(2.36+j*.99)*s,0,.098,.94,3.62);
      for(let j=-3;j<=3;j++)box(bronze,0,2.91*s,j*.52,.15,1.887,.045,'metal');
      box(mist,0,3.85*s,0,.165,.134,3.67,'metal');
    });
  }
  flush('probe-core');
  const sections=[];
  for(const s of signs){
    strut(steel,[0,0,0],[s*.92,0,0],.19,10);
    for(const z of signs)strut(mist,[.22*s,0,0],[.92*s,1.12*z,0],.076);
    const array=flush(s>0?'starboard-array':'port-array');
    array.position.set(s*1.64,4,1.73);
    array.rotation.x=-.82;
    let parent=array;
    for(let j=0;j<3;j++){
      for(const h of [-1.12,0,1.12])drum(bronze,0,h,0,.158,.45,10,'metal');
      strut(steel,[0,0,-.12],[s*2.91,0,-.12],.112,10);
      local(s*1.455,0,0,0,()=>wing(k,2.69,5.68,5,9));
      for(const y of signs) {
        strut(mist,[s*.15,0,-.117],[s*2.74,y*2.78,-.093],.033);
        box(steel,s*1.455,y*1.37,-.073,2.68,.092,.072,'metal');
      }
      const leaf=flush(array.name+'-'+j,parent);
      leaf.position.x=s*(j===0?.92:2.91);
      sections.push({leaf,angle:s*[1.31,-2.62,2.62][j]});
      parent=leaf;
    }
  }
  root.userData.deploy=t=>{
    const fold=1-Math.min(1,Math.max(0,t));
    for(const {leaf,angle} of sections)leaf.rotation.y=angle*fold;
  };
  local(0,4,9.23,0,()=>reflector(k,3.77));
  strut(cloud,[0,4,11.72],[0,4,12.47],.042);
  oval(0x7adcff,0,4,12.45,.062,.062,.063,'light');
  flush('interstellar-dish');
  return root;
}

// Rolling distance is measured along the ground in metres, not in frames.
export function createRover(T) {
  const k=workshop(T,'mars-rover');
  const {root,flush,local,box,drum,ring,oval,radial,strut,tube,panel,badge}=k;
  const wheels=[],radius=.34;
  box(graphite,0,.715,0,1.14,.43,2.26);
  box(gold,0,.876,0,1.33,.29,2.32,'metal');
  box(porcelain,0,1.037,0,1.46,.15,2.48);
  panel(porcelain,0,.848,1.154,1.27,.44,.12,.092);
  badge(0,.849,1.224,.325);
  for(const s of signs) {
    box(steel,s*.456,.887,1.219,.33,.203,.081,'metal');
    box(0xffe2ad,s*.456,.903,1.263,.204,.098,.024,'light');
    box(vermilion,s*.642,.877,0,.068,.14,2.28);
    // A long rocker and a shorter two-wheel bogie on each side.
    const pivot=[s*.766,.86,.122],link=[s*.79,.58,-.57];
    strut(mist,pivot,[s*.77,.65,.972],.076);
    strut(steel,[s*.77,.65,.972],[s*.77,.34,1.14],.077);
    strut(steel,pivot,link,.071);
    for(const z of [0,-1.14])strut(mist,link,[s*.765,.34,z],.067);
    for(const p of [pivot,link])oval(steel,...p,.122,.12,.12,'metal');
    strut(alloy,[s*.51,.86,.122],pivot,.11);
    for(const z of [-1.14,0,1.14])strut(steel,[s*.724,.34,z],[s*.943,.34,z],.093);
    tube(ink,.025,[s*.68,1.04,-.92],[s*.69,1.13,-.43],[s*.64,1.15,.12]);
    box(mist,s*.626,1.118,.478,.082,.033,1.258,'metal');
    for(let j=0;j<7;j++)box(steel,s*.629,1.136,j*.167,.061,.022,.034,'metal');
  }
  // Sample arm folded against the front of the chassis for traverses.
  strut(graphite,[-.438,.617,1.024],[-.438,.529,1.264],.067);
  strut(mist,[-.438,.529,1.264],[.21,.448,1.277],.072);
  strut(steel,[.21,.448,1.277],[.479,.617,1.32],.054);
  for(const p of [[-.438,.529,1.264],[.21,.448,1.277],[.479,.617,1.32]]) {
    oval(steel,...p,.089,.092,.092,'metal');
    box(amber,p[0],p[1],p[2]+.085,.087,.086,.024);
  }
  box(steel,0,1.153,.987,.661,.095,.296,'metal');
  for(let j=0;j<8;j++)box(mist,(j-3.5)*.074,1.216,.981,.028,.057,.231,'metal');
  box(porcelain,.102,1.182,.391,.236,.171,.367);
  box(vermilion,.102,1.266,.391,.178,.027,.125);
  // Heat exchanger, instrument deck, camera head and steerable downlink.
  box(mist,0,.924,-1.24,.99,.37,.31,'metal');
  for(let i=-5;i<=5;i++)box(steel,.083*i,.924,-1.373,.041,.41,.19,'metal');
  local(0,1.16,-.348,0,()=>wing(k,1.16,1.14,6,5),-PI/2);
  drum(graphite,-.31,1.23,.64,.217,.25,12);
  drum(porcelain,-.31,1.64,.64,.089,.86,16);
  drum(vermilion,-.31,1.77,.64,.1,.09,12);
  tube(ink,.024,[-.43,1.32,.63],[-.437,1.87,.629],[-.3,1.991,.63]);
  panel(porcelain,-.31,2.057,.655,.62,.316,.29,.063);
  for(const s of signs) {
    const x=-.31+s*.142;
    local(x,2.07,.827,0,()=>{
      ring(graphite,0,.099,.087,'metal',12);
      ring(glass,.056,.074,.033,'metal',12);
      ring(glint,.074,.028,.016,'light',10);
    },PI/2);
  }
  drum(mist,.41,1.298,.465,.054,.411,8);
  local(.412,1.52,.454,1.67,()=>reflector(k,.264),-.58);
  drum(steel,.584,1.497,-.912,.022,.831,6);
  oval(0xff6530,.584,1.94,-.912,.046,.062,.046,'light');
  flush('rover-body');
  for(const s of signs)for(const z of [-1.14,0,1.14]){
    local(0,0,0,0,()=>{
      ring(graphite,0,.312,.272,'paint',20);
      radial(20,.319,0,()=>box(steel,0,0,0,.052,.281,.038,'metal'));
      ring(ink,.142,.285,.019,'paint',16);
      ring(mist,.157,.227,.032,'metal',16);
      ring(graphite,.176,.167,.016,'metal',16);
      ring(amber,.194,.083,.052,'paint',10);
      radial(6,.143,.189,()=>box(cloud,0,0,0,.037,.026,.132,'metal'));
    },0,-s*PI/2);
    const wheel=flush((s>0?'right-':'left-')+['rear','middle','front'][1+Math.round(z/1.14)]);
    wheel.position.set(s*.84,radius,z);
    wheels.push(wheel);
  }
  root.userData.drive=distance=>{
    for(const wheel of wheels)wheel.rotation.x=distance/radius;
  };
  return root;
}
