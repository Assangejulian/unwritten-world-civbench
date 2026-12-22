// Rebuild the skinned carrier at both map detail levels. Forward = +Z, up = +Y.
// Run after a full Blender company export and before build-airfield-art.mjs.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import * as T from '../web/vendor/three/three.module.js';

const scanner=[-3.055,8.76,-.83],deck=3.528;
const chalk=0xfbf0d7,amber=0xffc451,red=0xb74836,steel=0x909fa9,trim=0xd3d8d4,
  shadow=0x242d39,glass=0x294e62,dark=0x434e5d,slate=0x637481;

function carrier(field){
  const positions=[],normals=[],colors=[],bones=[],weights=[],alloys=[],indices=[];
  let bone=0;
  function draw(g,paint,metal=.32,finish=219){
    const start=positions.length/3,c=new T.Color(paint),p=g.attributes.position;
    positions.push(...p.array);
    if(!g.attributes.normal)g.computeVertexNormals();
    normals.push(...g.attributes.normal.array);
    for(let i=0;i<p.count;i++){
      colors.push(Math.round(c.r*65535),Math.round(c.g*65535),Math.round(c.b*65535),65535);
      alloys.push(Math.round(metal*255),finish,0,255);
      bones.push(bone,0,0,0);weights.push(255,0,0,0);
    }
    if(g.index)for(const i of g.index.array)indices.push(start+i);
    else for(let i=0;i<p.count;i++)indices.push(start+i);
  }
  function face(paint,points,metal){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    const ix=[];
    for(let i=2;i<points.length;i++)ix.push(0,i-1,i);
    draw(geo.setIndex(ix),paint,metal);
  }
  function block(color,x,y,z,w,h,d,yaw=0,metal=.32){
    draw(new T.BoxGeometry(w,h,d).rotateY(yaw).translate(x,y,z),color,metal);
  }
  function post(paint,x,y,z,r,h,top=r){
    draw(new T.CylinderGeometry(top,r,h,field?6:14).translate(x,y,z),paint);
  }
  function globe(paint,x,y,z,r){
    draw(new T.SphereGeometry(r,field?7:18,field?5:12).translate(x,y,z),paint,.14);
  }
  function rail(paint,a,b,r=.028){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
    draw(new T.CylinderGeometry(r,r,v.length(),field?4:7)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
      .translate(...p.lerp(q,.5).toArray()),paint,.47);
  }

  // The water shader consumes the same 25 transverse hull sections as the keel.
  const water={length:11.72,steel:true,breadths:[1.38,1.56,1.74,1.88,1.98,2.06,2.11,2.15,2.17,2.18,2.18,2.18,
    2.18,2.18,2.18,2.17,2.13,2.06,1.96,1.81,1.6,1.31,.96,.55,.075]};
  const bands=[[.03,.983,0x802f2a],[.32,1.02,shadow],[.48,1.037,0x536573],[1.1,1.09,steel],
    [2.05,1.13,slate],[2.23,1.14,shadow],[2.67,1.14,dark],[3.18,1.18]];
  function section(side,i,[height,factor]){
    return [side*(water.breadths[i]*factor+Math.pow(i/24,9)*height*.25),height,water.length*(i/12-1)+height*i*.004];
  }
  for(let j=1;j<bands.length;j++){
    const lower=bands[j-1],upper=bands[j],paint=lower[2];
    for(const s of [-1,1]){
      for(let i=0;i<24;i++){
        const a=section(s,i,lower),b=section(s,i+1,lower),c=section(s,i+1,upper),d=section(s,i,upper);
        face(paint,s===1?[a,d,c,b]:[a,b,c,d],.44);
      }
      const end=s===1?24:0;
      face(paint,[section(-s,end,lower),section(s,end,lower),section(s,end,upper),section(-s,end,upper)]);
    }
  }
  // Overhanging angled landing strip to port, two forward catapult tracks.
  const stations=[[-12.2,-1.99,1.86],[-11.66,-2.47,2.16],[-7.7,-2.83,2.65],[-7.22,-3.32,2.71],
    [-3.48,-3.32,3.31],[-2.84,-3.95,3.41],[.98,-3.95,3.95],[1.54,-3.38,3.95],
    [4.24,-3.38,3.95],[5.52,-2.56,3.62],[7.57,-2.49,2.46],[11.74,-2.12,2.11],[12.317,-1.64,1.6]];
  function stripe(paint,x,z,x2,z2,width,level=.015){
    const a=Math.atan2(x2-x,z2-z),l=Math.cos(a)*width*.5,k=Math.sin(a)*width*.5,y=deck+level;
    face(paint,[[x-l,y,z+k],[x2-l,y,z2+k],[x2+l,y,z2-k],[x+l,y,z-k]],.08);
  }
  for(let i=1;i<stations.length;i++){
    const [a,l,r]=stations[i-1],[b,L,R]=stations[i];
    const corners=[[l,deck,a],[L,deck,b],[R,deck,b],[r,deck,a]];
    face(i%2?0x5a6674:0x5e6a78,corners,.15);
    face(dark,corners.map(([x,,z])=>[x,3.11,z]).reverse());
    for(const side of [-1,1]){
      const x=side<0?l:r,u=side<0?L:R;
      face(slate,[[x,deck,a],[u,deck,b],[u,3.11,b],[x,3.11,a]]);
      const start=i===1?a+.08:a,end=i===stations.length-1?b-.08:b;
      stripe(chalk,x-side*.11,start,u-side*.11,end,.082);
      if(!field)stripe(red,x-side*.19,start,u-side*.19,end,.044);
      const count=Math.ceil((b-a)*1.65);
      for(let j=0;!field&&j<count;j++){
        const f=(j+.5)/count,v=x+(u-x)*f,z=a+(b-a)*f;
        block(shadow,v-side*.018,3.3,z,.05,.14,.27);
        block(amber,v-side*.014,3.385,z,.047,.045,.23);
        const nearest=Math.min(23,Math.floor(12+12*z/12.32));
        const join=Math.min(Math.abs(v)*.71,water.breadths[nearest]*.84);
        rail(slate,[v,3.12,z],[side*join,2.16,z*.975],.052);
      }
    }
  }
  for(const [z,l,r] of [stations[0],stations.at(-1)]){
    face(steel,[[l,deck,z],[r,deck,z],[r,3.11,z],[l,3.11,z]]);
    stripe(chalk,l,z-Math.sign(z)*.1,r,z-Math.sign(z)*.1,.09);
  }
  const lane=z=>.12*z+1.09;
  face(0x39424d,[[-11.99,-1.28],[5.02,-1.28],[5.02,1.28],[-11.99,1.28]].map(([z,x])=>[lane(z)+x,deck+.009,z]),.12);
  for(const s of [-1,1]){
    stripe(chalk,lane(-12)+s*1.23,-12,lane(5)+s*1.23,5,.13,.021);
    for(let z=-11.9;z<5;z+=1.02)stripe(red,lane(z)+s*1.23,z,lane(z+.35)+s*1.23,z+.35,.14,.028);
    for(let i=0;i<4;i++){
      const x=lane(-11.35)+s*(.34+i*.21);
      stripe(chalk,x,-11.54,x+.113,-10.6,.113,.022);
    }
    const x=s*.96;
    stripe(shadow,x,2.08,x,11.14,.26,.024);
    stripe(trim,x,2.11,x,11.1,.08,.029);
    for(let z=2;z<11;z+=.68)stripe(amber,x+.26*s,z,x+.26*s,z+.38,.066,.032);
    if(s>0)for(let z=1.7;z>-9.7;z-=1.06)stripe(amber,lane(z),z,lane(z-.61),z-.61,.113,.022);
  }
  for(let i=0;i<4;i++){
    const z=-9+i*.7;
    stripe(shadow,lane(z)-1.45,z+.18,lane(z)+1.45,z-.18,.084,.03);
  }
  // Identification numeral and touchdown stripes are paint, not raised geometry.
  for(const [x,z,u,v] of [[-.36,10.08,-.36,11.72],[.02,11.72,.62,11.72],[.62,11.72,.17,10.08]])
    stripe(chalk,x,z,u,v,.153);
  for(let z=5;z<9.3;z+=.87)stripe(chalk,0,z,0,z+.49,.104);
  // Paint the four lifts inside the changing deck outline, clear of the runway.
  for(const [x,z,w] of [[-2.61,-5.56,.89],[-2.7,2.97,.86],[2.174,-5.87,.51],[3.39,2.13,.58]]){
    stripe(dark,x,z-1.06,x,z+1.06,w,.012);
    for(const a of [-1,1]){
      stripe(amber,x+a*w*.5,z-1.06,x+a*w*.5,z+1.06,.073,.016);
      stripe(amber,x-w*.5,z+a*1.06,x+w*.5,z+a*1.06,.074,.016);
      if(!field)for(let j=-3;j<=3;j++){
        const y=z+j*.267;
        stripe(trim,x+a*w*.22,y-.057,x+a*w*.41,y+.033,.067,.024);
      }
    }
  }
  // Flush deck fittings and simulated wear along the two arresting paths.
  if(!field){
    for(const s of [-1,1]){
      for(let i=0;i<31;i++){
        const z=-10.42+i*.434;
        const x=lane(z)+s*(.342+Math.cos(i*4.35)*.064);
        stripe(i%3?0x2c3642:0x303945,x,z,x+.047,z+.37,i%4?.07:.043,.013);
      }
      for(let i=0;i<10;i++){
        const z=3.18+i*.762;
        stripe(slate,.96*s-.12,z,.96*s+.12,z,.043,.033);
      }
      const x=-1.13+s*.72;
      stripe(0xa8acaa,x,-3.93,x,.38,.047,.017);
      for(let i=0;i<9;i++){
        const z=-3.63+i*.46;
        stripe(steel,x,z,x-s*.133,z+.14,.037,.019);
      }
      for(let j=0;j<11;j++){
        const z=5.64+j*.48;
        stripe(trim,s*1.776,z,s*1.833,z,.046,.014);
      }
    }
    for(let i=0;i<5;i++){
      const z=.46+.22*i;
      stripe(amber,-1.69,z,-.72,z,.085,.019);
    }
    for(let i=0;i<11;i++){
      const z=-10.03+i*.423;
      stripe(steel,-1.98,z,-1.92,z,.061,.012);
    }
  }

  // Recessed hangar openings and side galleries. The safety nets stop below
  // the flight surface so large wing tips can extend over either side.
  for(const s of [-1,1]){
    for(const [z,beam] of [[-5.66,2.51],[2.9,2.5]]){
      block(shadow,s*beam,2.03,z,.14,1.64,2.78);
      block(steel,s*(beam+.235),1.36,z,.76,.19,2.87);
      for(const sign of [-1,1]){
        block(steel,s*(beam+.131),2.22,z+sign*1.46,.252,1.81,.22);
        rail(steel,[s*(beam+.06),.95,z+sign*1.32],[s*(beam+.53),1.34,z+sign*1.32],.1);
      }
      if(!field){
        for(let i=0;i<6;i++){
          block(i===5?red:slate,s*(beam+.084),2.89-i*.13,z,.112,.109,2.67);
          block(amber,s*(beam+.627),1.33,z-1.11+i*.45,.051,.128,.18);
        }
        for(let i=-3;i<=3;i++)block(i%2?trim:dark,s*(beam+.093),1.61,z+i*.33,.09,.266,.306);
      }
    }
    for(const [z,beam] of [[-9.3,1.99],[-1.16,2.57],[6.42,2.19]]){
      block(slate,s*beam,1.97,z,.77,.22,2.73);
      for(const d of [-.77,0,.77]){
        const x=s*(beam+.25);
        draw(new T.CylinderGeometry(.22,.22,.65,field?6:12).rotateX(Math.PI/2).translate(x,2.31,z+d),0xc76832,.14);
        if(!field){
          for(const v of [-1,1])draw(new T.CylinderGeometry(.24,.24,.082,8).rotateX(Math.PI/2)
            .translate(x,2.31,z+d+v*.195),trim,.13);
        }
      }
      if(field)continue;
      for(let j=0;j<=7;j++)rail(steel,[s*(beam+.34),2,z-1.26+.36*j],[s*(beam+.34),2.39,z-1.26+.36*j],.017);
      rail(trim,[s*(beam+.34),2.39,z-1.26],[s*(beam+.34),2.39,z+1.26],.018);
    }
    for(const z of [-10.9,9.57]){
      const x=s*(z<0?2.14:1.86);
      block(steel,x,2.26,z,.84,.31,1.34);
      post(slate,x,2.54,z,.342,.32,.27);
      post(trim,x,2.86,z,.19,.352);
      globe(trim,x,3.02,z,.19);
      if(!field)rail(shadow,[x,2.68,z],[x+s*.41,2.74,z+Math.sign(z)*.51],.063);
    }
    if(!field){
      for(const i of [2,3,4,7,8,9,10,11,12,13,14,17,18,19,20,21,22]){
        const [x,,z]=section(s,i,bands[4]);
        for(const u of [-.28,.24])block(shadow,x*.988,1.78,z+u,.18,.189,.23);
      }
    }
  }
  // A cut-corner bridge with two glazed galleries, sponsons and a tapered mast.
  const [cx,,cz]=scanner;
  function tier(y0,y1,w,d,color,taper=1,metal=.35){
    const ring=[[-.74,-1],[-1,-.8],[-1,.8],[-.74,1],[.74,1],[1,.8],[1,-.8],[.74,-1]];
    const ringAt=(y,t)=>ring.map(([x,z])=>[cx+x*t*w/2,y,cz+z*t*d/2]);
    const low=ringAt(y0,1),high=ringAt(y1,taper);
    face(color,high,metal);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      face(color,[low[i],low[j],high[j],high[i]],metal);
    }
  }
  tier(deck,3.72,1.49,3.56,shadow);
  tier(3.72,5.46,1.4,3.38,steel,.82);
  tier(4.21,4.38,1.32,3.23,slate);
  for(const y of [5.43,6.17]){
    const d=y<6?3.45:2.56;
    tier(y-.16,y,1.51,d,trim);
    tier(y,y+.43,1.34,d-.31,glass,1.082,.53);
    tier(y+.43,y+.57,1.57,d,trim);
    tier(y+.57,y+.64,1.36,d-.17,dark);
    if(!field)for(const s of [-1,1]){
      for(let i=-3;i<=3;i++)rail(steel,[cx+s*.683,y,cz+i*d*.104],[cx+s*.73,y+.428,cz+i*d*.112],.026);
      for(let i=-2;i<=2;i++)rail(steel,[cx+.224*i,y,cz+s*(d-.31)*.5],[cx+.23*i,y+.429,cz+s*(d-.31)*.542],.024);
      for(const v of [-1,1]){
        const a=[cx+.64*v,y+.58,cz+s*d*.379],b=[a[0],y+.73,a[2]];
        rail(steel,a,b,.021);
        rail(steel,b,[cx,y+.73,b[2]],.021);
      }
    }
  }
  for(const s of [-1,1]){
    for(const z of [-1.46,-.23]){
      block(dark,cx+s*.645,4.82,z,.108,.67,.79);
      if(!field)for(let i=0;i<5;i++)block(steel,cx+s*.707,4.57+i*.12,z,.066,.057,.73);
    }
    post(slate,cx+s*.412,6.96,cz+s*.776,.18,.4);
    globe(trim,cx+s*.412,7.23,cz+s*.776,.289);
    if(!field){
      for(const d of [-1,1]){
        const x=cx+.583*s,z=cz+1.034*d;
        post(shadow,x,7.516,z,.028,1.55,.012);
        globe(d>0?red:chalk,x,8.298,z,.056);
      }
      block(red,cx+s*.67,4.52,-2.24,.092,.37,.24);
      for(const y of [4.24,4.37,4.5,4.63,4.76,4.89,5.02])
        block(slate,cx+s*.676,y,-2.08,.033,.036,.39);
      for(let i=0;i<9;i++)block(steel,cx+s*(.648+.009*i),5.1-i*.159,.154,.089,.057,.267);
    }
  }
  tier(6.8,7.7,.845,1.044,slate,.53);
  post(shadow,cx,8.102,cz,.193,1.037,.087);
  post(trim,cx,7.775,cz,.403,.092);
  post(steel,cx,8.534,cz,.252,.12);
  for(const s of [-1,1])for(const v of [-1,1]){
    const x=cx+.47*s,z=cz+.51*v;
    rail(dark,[x,6.84,z],[cx+.09*s,8.51,cz+.11*v],.064);
    if(!field)rail(trim,[x,6.84,z],[cx-.168*s,7.78,cz+.18*v],.031);
  }
  bone=1;
  const [,cy]=scanner;
  block(slate,cx,cy,cz,1.378,.577,.153);
  block(shadow,cx,cy,cz-.082,1.236,.446,.021);
  block(shadow,cx,cy,cz+.082,1.236,.446,.021);
  if(!field){
    for(let i=-5;i<=5;i++)block(steel,cx+.108*i,cy,cz,.02,.478,.202);
    for(const y of [-.2,0,.2])block(steel,cx,cy+y,cz,1.27,.025,.209);
  }
  post(steel,cx,9.12,cz,.06,.56,.036);
  globe(red,cx,9.42,cz,.081);

  return {water,positions,normals,colors,bones,weights,alloys,indices};
}

const verify=process.argv.includes('--check');
async function save(field){
  const {water,positions,normals,colors,bones,weights,alloys,indices}=carrier(field);
  const chunks=[],bufferViews=[],accessors=[];
  let offset=0;
  function append(array,size,type,componentType,normalized=false){
    const bytes=Buffer.from(array.buffer),pad=Buffer.alloc((-bytes.length)&3);
    chunks.push(bytes,pad);
    bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length});
    offset+=bytes.length+pad.length;
    const item={bufferView:accessors.length,componentType,count:array.length/size,type};
    if(normalized)item.normalized=true;
    accessors.push(item);
    return accessors.length-1;
  }
  const points=new Float32Array(positions),box=new T.Box3().setFromArray(points);
  const attributes={
    POSITION:append(points,3,'VEC3',5126),
    NORMAL:append(new Float32Array(normals),3,'VEC3',5126),
    COLOR_0:append(new Uint16Array(colors),4,'VEC4',5123,true),
    JOINTS_0:append(new Uint8Array(bones),4,'VEC4',5121),
    WEIGHTS_0:append(new Uint8Array(weights),4,'VEC4',5121,true),
    _ALLOY:append(new Uint8Array(alloys),4,'VEC4',5121,true)
  };
  accessors[0].min=box.min.toArray();accessors[0].max=box.max.toArray();
  const narrow=positions.length/3<65536;
  const index=append(narrow?new Uint16Array(indices):new Uint32Array(indices),1,'SCALAR',narrow?5123:5125);
  const m=new T.Matrix4();
  const inverseBindMatrices=append(new Float32Array([...m.toArray(),...m.makeTranslation(...scanner).invert().toArray()]),16,'MAT4',5126);
  const name='aircraftcarrier';
  const json={asset:{version:'2.0',generator:'CivBench'},scene:0,scenes:[{nodes:[0,1]}],
    nodes:[{name,mesh:0,skin:0,extras:{water}},{name:'root',children:[2]},{name:'scanner',translation:scanner}],
    skins:[{joints:[1,2],skeleton:1,inverseBindMatrices}],
    meshes:[{primitives:[{attributes,indices:index,material:0}]}],
    materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.72}}],
    accessors,bufferViews,buffers:[{byteLength:offset}]};
  const bytes=Buffer.from(JSON.stringify(json)),meta=Buffer.concat([bytes,Buffer.alloc((-bytes.length)&3,32)]);
  const ints=(...values)=>Buffer.from(new Uint32Array(values).buffer);
  const glb=Buffer.concat([ints(0x46546c67,2,28+meta.length+offset,meta.length,0x4e4f534a),meta,ints(offset,0x004e4942),...chunks]);
  const dim=box.getSize(new T.Vector3());
  assert(Math.abs(dim.z-24.517)<.001&&dim.z/dim.x>=3);
  assert(indices.length/3<(field?14368:104216));
  for(let i=0;i<positions.length;i+=3){
    const [x,y,z]=positions.slice(i,i+3);
    assert(Math.hypot(x,z)*57/dim.z<35*Math.sqrt(3)/2,'Turning clearance');
    if(y>deck+.04)assert(x< -2.25&&z>=-2.7&&z<=1,'Aircraft clearance');
  }
  const file=(field?'field/':'')+name+'.glb';
  console.log(file,dim.toArray(),indices.length/3,'triangles',glb.length,'bytes');
  const url=new URL('../web/assets/companies/'+file,import.meta.url);
  if(verify)assert(glb.equals(await readFile(url)),file+' is out of date');
  else await writeFile(url,glb);
  return {triangles:indices.length/3,height:+dim.y.toFixed(3),width:+dim.z.toFixed(3)};
}
const low=await save(true),high=await save(false);
for(const file of ['art-source/map-3d/companies/roster.json','web/company-catalog.js']){
  const url=new URL('../'+file,import.meta.url),source=await readFile(url,'utf8');
  const entry=source.match(/"aircraftcarrier": (\{[^{}]*\})/);
  assert(entry,'Missing carrier in '+file);
  const original=JSON.parse(entry[1]),current={...original,field:low.triangles,...high};
  if(verify)assert.deepEqual(original,current,file);
  else if(JSON.stringify(original)!==JSON.stringify(current)){
    const replacement=JSON.stringify(current,null,2).replaceAll('\n',source.includes('\r\n')?'\r\n  ':'\n  ');
    await writeFile(url,source.replace(entry[1],replacement));
  }
}
