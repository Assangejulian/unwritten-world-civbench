import * as T from './vendor/three/three.module.js';
import {dressTraveller,headwear,mantle} from './traveller-costume.js';
import {portrait as sculptHead} from './figure-portrait.js';
import {carveMount} from './pack-train.js';
import {carveGalley} from './galley.js';
import {carveRegalia} from './field-regalia.js';
import {infantry,infantryCoat,infantryHead,infantryProps} from './infantry.js';
import {legs} from './figure-footwear.js';
import {fitSection,measurements,tunic,malletSeat,malletTilt} from './figure-tailoring.js';

// +Z is forward. The tabletop figures and their lighter field counterparts
// use the same section drawings. The whole party shares one indexed skin.
const tau=Math.PI*2;
const linen=0xf2dbab,shade=0xb59269,hide=0x713c23,edge=0xb86a34,boot=0x45281e,sole=0x241a1a;
const brass=0xeab45a,skin=0xc58150,light=0xf0ac71,warm=0xad5534,ink=0x311e1b;
const pine=0x424830,leaf=0x626339,rust=0x893a23,rope=0xdeb979;
const surface=new Map();
function finish(roughness,metalness,grain,swatches){
  for(const swatch of swatches)surface.set(swatch,[roughness,metalness,grain]);
}
finish(.297,.72,0,[brass,0xf3bd56,0xf1b74d,0xe6ad53,0xe0a74a,0xbe7528,0xd59839,0xa25727]);
finish(.231,.66,0,[0x88a5b3,0xe0f3eb,0x43576c,0xb7c3bb,0x576369,0x646568]);
finish(.504,0,.48,[boot,hide,edge,sole,0x50291c,0x552b1c,0x61301f,0x874322,0x85422a,0x531f29,0x8f4725]);
finish(.696,0,-1,[0x4f271d,0xbf7236,0x95502a,0xbb6c37,0x8c4526,0xa86337,0xbd7742,0xc9854b,0xb8733f,0x995623]);
finish(.91,0,1,[0xe2ad69,0xd49b54,0xbb763c,0xc2ac88,0xc59057,0xaa884b,0x907342,0xdfba7e,0xb9965c,0x74352c,0x812f25,0xefd4a7,0x4c512c,linen,pine,leaf,rust,0x474e32,0x545838,0x9b3923,0xffedc5,0x802638,0x116268,0x304f37,0xc04328,0xfaf1d6,
  0x527048,0xf7d690,0x982332,0x196369,0x255b67,0xb64328,0x9d5937,0x8f2c26,0x7b7841,
  0x1b5251,0x397271,0xf2ddba,0xe0c796,0xeed2a1,0xdfb784,0xffe3ac,0x9d3727]);
finish(.573,0,-.46,[0x914123,0xcdab80,0xcb8a45,0x351e1b,0x8d582c,0x482b26,0x41231c,0x934425,0xb97b45,0x754021,0xa76636]);
finish(.892,0,-.604,[0xb97b45,0xa76636,0x754021]);
finish(.634,0,.16,[skin,light,warm,0xc77b49,0xd38b54,0xc07446,0xc28052]);
finish(.87,0,1,[0x244558,0x357d89]);
finish(.416,.434,0,[0x536678,0xad6a32,0x5a5b5b,0x747572]);
finish(.493,.593,.76,[0x696968]);
finish(.478,.583,.82,[0x676565,0x767674,0x9e9f97]);
finish(.908,0,1,[0x78291c]);
finish(.867,0,1,[0xdfcaa6,0x981d15]);
finish(.91,0,1,[0x9c8357,0x55473b,0x493d35,0x514137,0x786043,0x544f45,0x504336]);
finish(.84,0,-.46,[0xb47b46,0x9a6c43,0x745039,0xc19568]);

finish(.512,0,.48,[0x845d3e,0x61412b,0x533723,0x805032,0x523021,0x6b4125,0xaa743e,0x644328,0x986329,0xc58a32,0xad875b,0x553224,0x3c241d,0x966044,0x281c18,0x75412a,0x492e23,0x3e2b25,0x4b3025,
  0x815037,0x90562e,0xa96f3d,0x69442c,0x80492c,0x785034,0x543226,0x805134,0x866033,0x8e6242,0x754429,0x48281a,0x926240,0x513222,0x70442c,0x83503a,0x68412b,0x956843,0x9a704a,0x6a3e2a,0x433029,0x452d24,0x9a5830,0x624233,0x785744]);
finish(.389,.77,0,[0xb47b33,0x757779,0xac713b,0xcd9243,0x867047,0x7b8281,0xaf753d,0xb5722b,0x6f421d,0xb6762b,0x867c61]);
finish(.278,.186,.16,[0x586242]);
finish(.862,.01,1,[0xa41c27,0x881923,0x641722,0xe29a2b,0x9c2023,0x912730,0xc68c37,0xead3a1,0xd9ad72]);
finish(.863,.01,1,[0x7c130e,0x9d1c12,0x13646a,0x9c3027]);
finish(.781,0,.16,[0xb57345,0xc3865b,0xbc7544,0xc78b5e,0xc58450,0xb97a4c,0xca8654,0xb97b55,0xcc8251,0xc28a59,0xb07349]);
finish(.688,0,-.46,[0x62351c,0x99512e,0x33241d,0x624025,0x443b35,0x78695e,0x552b19,0x824325,0x281913,0x573320,0x352018,0x785240,0x271914,0x533623,0x281c15,0x664328,
  0x291a16,0x603422,0x504039,0x95867b,0x502a1b,0x984920,0x382118,0x795437,0x261916,0x674839,0x443229,0x34231a]);

function carving(field,portrait){
  const points=[],colors=[],skinIndex=[],skinWeight=[],triangles=[],names=[],bindY=[],paints=new Map();
  const members=[],finishes=[];
  let joint,originY=0,blend=-1,cut,fit;
  function member(measures){members.push(names.length);cut=measures;}
  function part(name,y=0){
    blend=-1;originY=y;
    fit=fitSection(name,cut);
    joint=names.length;names.push(name);bindY.push(y);
    return joint;
  }
  function vertex(v,c,f){
    if(!paints.has(c))paints.set(c,new T.Color(c));
    const tint=paints.get(c);
    if(fit)fit(v);
    points.push(v.x,v.y+originY,v.z);
    if(v.tone)colors.push(tint.r*f*v.tone[0],tint.g*f*v.tone[1],tint.b*f*v.tone[2]);
    else colors.push(tint.r*f,tint.g*f,tint.b*f);
    const finish=surface.get(c);
    if(finish)finishes.push(...finish);else finishes.push(.814,0,0);
    // Adjacent bones meet at -1 in the upper segment's bind space.
    const w=v.drape??(blend<0?0:T.MathUtils.smoothstep(-v.y,.76,1.24));
    const other=w*(v.split??0);
    skinIndex.push(joint,w?(v.support??blend):0,v.second??0,0);skinWeight.push(1-w,w-other,other,0);
    return points.length/3-1;
  }
  // Horizontal sections: height, half-width, half-depth, forward offset,
  // lateral offset, optional pigment. Corrugation follows folds in the cloth.
  function form(rows,color,n=12,fold=0,rotation,origin,shape,openTop=false){
    if(field&&n>4)n=Math.max(5,Math.ceil(n*.55));
    const start=points.length/3;
    for(const [j,[y,w,d,z=0,x=0,c=color]] of rows.entries()){
      for(let i=0;i<n;i++){
        const a=tau*i/n,r=1+fold*(Math.cos(7*a+y*.75)+.55*Math.sin(4*a-y*.3));
        const v=new T.Vector3(x+w*r*Math.sin(a),y,z+d*r*Math.cos(a));
        if(shape)shape(v,a,j);
        if(rotation)v.applyQuaternion(rotation).add(origin);
        const k=vertex(v,c,(j?.98:.76)*(1+fold*3*Math.cos(7*a+y*.75))*(v.tint??1));
        const next=i+1===n?k+1-n:k+1;
        if(j)triangles.push(k-n,next-n,k,k,next-n,next);
      }
    }
    const top=points.length/3-n;
    for(let i=1;i<n-1;i++){
      triangles.push(start,start+i+1,start+i);
      if(!openTop)triangles.push(top,top+i,top+i+1);
    }
  }
  // Parallel transport prevents the ends of bent locks and fingers from
  // rolling an entire section over at a change in direction.
  function strand(path,c,n=8,depth=.81,guide=[0,0,1]){
    const chain=path.map(([x,y,z])=>new T.Vector3(x,y,z)),out=new T.Vector3(...guide).normalize();
    let across,axis;
    const frames=chain.map((p,i)=>{
      const next=chain[Math.min(i+1,path.length-1)],prev=chain[Math.max(i-1,0)];
      const tangent=next.clone().sub(prev).normalize();
      if(!across){
        across=out.clone().cross(tangent);
        if(across.lengthSq()<.001)across.crossVectors(new T.Vector3(1,0,0),tangent);
        if(across.lengthSq()<.001)across.crossVectors(new T.Vector3(0,1,0),tangent);
      }else across.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,tangent));
      across.normalize();
      axis=tangent;
      return [across.clone(),axis.clone().cross(across)];
    });
    form(path.map(()=>[0,1,1]),c,n,0,null,null,(p,a,i)=>{
      const r=path[i][3],[u,v]=frames[i];
      p.copy(chain[i]).addScaledVector(u,-r*Math.sin(a)).addScaledVector(v,r*depth*Math.cos(a));
      p.tint=(path[i][4]??1)*(.882+.102*Math.cos(a)+.034*Math.sin(3*a+.147*i));
    });
  }
  function oval(x,y,z,w,h,d,c,n=9){
    const rows=field?[[-.9,.45],[0,1],[.9,.45]]:[[-.95,.33],[-.56,.85],[0,1],[.61,.82],[.94,.34]];
    form(rows.map(([v,r])=>[y+h*v,w*r,d*r,z,x]),c,n);
  }
  function rod(a,b,r,c,end=r,n=7){
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start),length=v.length();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    form([[0,r,r],[length,end,end]],c,n,0,q,start);
  }
  function strap(path,r,c){
    for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,r,6);
  }
  function slab(x,y,z,w,h,d,c){
    form([[y-h/2,w*.65,d*.65,z,x],[y+h/2,w*.65,d*.65,z,x]],c,4);
  }
  function box(x,y,z,w,h,d,c){
    form([[-h/2,w/2,d/2],[h/2,w/2,d/2]],c,4,0,null,null,(v,a)=>{
      v.set(x+(Math.sin(a+.785)>0?w:-w)/2,y+v.y,z+(Math.cos(a+.785)>0?d:-d)/2);
    });
  }
  function skin(lower,rows,c,n,fold,shape){
    blend=lower;
    form(rows,c,n,fold,null,null,shape);
    blend=-1;
  }
  // Open fabric panels are draped across a curved grid, not closed cones.
  function panel(rows,n,c,point){
    if(field)n=Math.max(4,Math.ceil(n*.5));
    for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
      const v=point(i/n,rows[j],j);
      const k=vertex(v,rows[j].color??c,v.tint??1);
      if(j&&i)triangles.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  function sailorHead(x,skin){
    if(field||!portrait)return false;
    // The ship's bench bone carries each rower through the stroke.
    const {vertices,colors:rgba,index}=portrait,start=points.length/3;
    for(let i=0,j=0;i<vertices.length;i+=3,j+=4){
      vertex(new T.Vector3(x+vertices[i]*2.82,1.609+(vertices[i+1]-.347)*2.89,
        .425+(vertices[i+2]-.089)*2.77),skin,rgba[j]/65535);
    }
    for(const i of index)triangles.push(start+i);
    return true;
  }
  function guideHead({vertices,colors:rgba,index,finish:alloy,joints,bones}){
    // Eye meshes share the existing guide's blink and gaze channels.
    const start=points.length/3,lids=field?null:part('lids',.502);
    const left=field?null:part('irisL',.502),right=field?null:part('irisR',.502);
    const head=part('head');
    const slots=bones.map(name=>name==='pupilL'?left:name==='pupilR'?right:
      name.startsWith('lid')?lids:head);
    for(let i=0,j=0;i<vertices.length;i+=3,j+=4){
      points.push(vertices[i],vertices[i+1],vertices[i+2]);
      const surface=alloy[j+1],factor=(.72+.28*alloy[j+3]/255)/65535;
      colors.push(rgba[j]*factor,rgba[j+1]*factor,rgba[j+2]*factor);
      finishes.push(surface===38?.634:surface===95?.36:.77,0,surface===38?.16:0);
      skinIndex.push(slots[joints[j]],0,0,0);skinWeight.push(1,0,0,0);
    }
    for(const i of index)triangles.push(start+i);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setIndex(triangles);
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(finishes,3));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
    g.computeVertexNormals();
    return {geometry:g,names,bindY,members};
  }
  function flag(){
    for(const [lo,hi,c] of [[0,.09,brass],[.09,.92,rust],[.92,1,brass]]){
      for(let j=0;j<=12;j++){
        const t=j/12,x=.06+2.58*t,z=.153*Math.sin(t*7.3);
        const height=u=>.05+.119*Math.sin(t*5.57)-(1.17-1.12*t)*(1-u);
        const k=vertex(new T.Vector3(x,height(lo),z),c,.8);
        vertex(new T.Vector3(x,height(hi),z),c,1.13);
        if(j)triangles.push(k-2,k,k-1,k-1,k,k+1);
      }
    }
  }
  return {part,form,oval,rod,strap,strand,slab,box,flag,skin,panel,finish,field,member,guideHead,sailorHead};
}

function portrait(kit,builder,role,type){
  const {form,oval,field}=kit;
  sculptHead(kit,type||(builder?'builder':'settler'),role);
  if(type)return;
  const band=role===1?0xc08838:rust;
  const hat=builder?role===1:role===2;
  if(hat){
    // The woven brim bends down at the sides; leave the guide's head bare.
    form([[.678,.517,.553],[.699,.946,.957],[.731,.957,.982,0,0,rope],
      [.826,.647,.699],[.897,.63,.684,0,0,builder?rust:pine],
      [1.041,.604,.651,0,0,builder?rust:pine],[1.093,.601,.652],
      [1.329,.49,.531],[1.391,.293,.315]],0xe4b96e,24,.016,null,null,(v,a,j)=>{
      if(j<4)v.y+=.089*Math.cos(2*a)-.061*Math.cos(a+.51);
    });
  }else if(role===1){
    form([[.706,.541,.583,-.036],[.762,.572,.604,-.039],[.884,.583,.606,-.042],
      [.939,.565,.603,-.05,0,band]],band,24,.008,null,null,(p,a)=>{p.y+=.052*Math.sin(a+.66);});
    form([[.757,.58,.616,-.039],[.785,.58,.616,-.039]],brass,24,0,null,null,
      (p,a)=>{p.y+=.052*Math.sin(a+.66);});
    oval(-.418,.771,-.472,.136,.122,.152,band);
    for(const s of [-1,1])form([[.046+s*.12,.098,.027,-.736,-.639+s*.149],
      [.46,.095,.049,-.597,-.539+s*.082],[.767,.035,.036,-.48,-.412]],band,7);
  }else if(!field){
    oval(.509,.263,.034,.041,.069,.047,brass);
  }
}

function clothes(kit,builder,role,type){
  const {part,form,oval,strap,rod,slab,panel,strand,field}=kit;
  if((!type&&!builder)||type==='scout'||type==='missionary'||type==='horseman'||type==='trader')kit.shawl=part('shawl');
  part('coat');
  const shirt=infantry(type)?.coat??(type==='missionary'?0xfaf1d6:type==='scout'?0x713c23:type==='horseman'?0x85422a:
    role===1?0xdfb784:role===2?0xfaf1d6:builder?0xf2ddba:0xe0c796);
  const leather=role===2?0x91421e:hide,cloak=role===1?0x397271:role===2?0x1b5251:0x4c512c;
  // The silhouette runs from flaring shirt tails through the natural waist
  // and rib cage, then rolls back under the collar at the trapezius.
  form([[-.398,.878,.431,0,0,boot],[-.293,.946,.553,0,0,boot],
    [.094,.973,.617,0,0,boot],[.406,.952,.627,0,0,boot],[.644,.856,.604],[.828,.916,.661],
    [.96,.94,.68],[1.143,.903,.634],[1.38,.884,.603],[1.826,.958,.647],
    [2.079,1.043,.687],[2.407,1.109,.737],[2.744,1.179,.736],
    [2.961,1.246,.667],[3.113,1.212,.616],[3.236,1.034,.505],[3.334,.708,.426],
    [3.408,.455,.368]],shirt,36,.028,null,null,(p,a)=>{
      const tuck=Math.exp(-((p.y-1.313)**2)*4);
      const fold=Math.sin(a*13+p.y*3.6)*.038*tuck;
      p.x+=fold*Math.sin(a);p.z+=fold*Math.cos(a);
      p.y+=.064*Math.sin(3*a+.8)*tuck;
      if(p.y>2.3)p.z+=.072*Math.sin(2*a)**2*Math.cos(a);
      if(type||!builder){
        const under=1-.146*T.MathUtils.smoothstep(p.y,2.14,2.96);
        p.x*=under;p.z*=under;
      }
      if(builder){
        const collar=T.MathUtils.smoothstep(p.y,2.76,3.29);
        p.y-=.289*collar*Math.max(0,Math.cos(a))**3;
        p.x*=1-.051*collar;
      }
      p.tint=1+2.38*fold;
    });
  form([[3.053,.598,.441],[3.344,.455,.383,.024],[3.651,.353,.359,.058],[3.839,.321,.341,.051],
    [3.964,.341,.354,.056]],skin,16);
  if(infantry(type))return infantryCoat(kit,type,role);
  if(type)return dressTraveller(kit,type,role);
  if(builder){
    form([[2.94,.693,.549,.103],[3.094,.621,.542,.082],[3.248,.517,.469,.074],
      [3.433,.446,.405,.058],[3.647,.388,.378,.04]],skin,33,.012,null,null,(p,a)=>{
      const front=Math.max(0,Math.cos(a));
      p.z+=.032*Math.cos(5*a)*front;
      p.tint=.798+.176*Math.cos(4*a+.368*p.y);
    });
    const neck=(u,t)=>{
      const a=(u-.5)*Math.PI*2,x=Math.sin(a),z=Math.cos(a);
      const front=Math.max(0,z);
      const w=.754-.148*t+.019*Math.sin(13*a);
      const p=new T.Vector3(w*x,3.245+.103*t-.367*front**4+.026*Math.cos(7*a),
        (.662-.094*t)*z+.172*front+.014);
      p.tint=.921+.139*Math.sin(a*8+t);return p;
    };
    panel([0,.114,.48,.794,1],39,linen,neck);
    panel([.766,.894,.957],39,0xe0c796,(u,t)=>neck(u,t).add(new T.Vector3(0,.009,.012)));
    if(role===1){
      form([[2.958,.763,.851],[3.021,.817,.817],[3.159,.761,.757],[3.27,.681,.664],
        [3.452,.537,.491,0,0,0xd26430]],rust,28,.039,null,null,(p,a,j)=>{
        p.y-=.277*Math.cos(a+.268)*(1-j/5);
        p.tint=.741+.27*Math.sin(7*a+.57*j);
      });
      oval(-.398,2.934,.757,.186,.177,.164,rust);
      for(const s of [-1,1])panel([0,.34,.83,1],7,rust,(u,t)=>{
        const p=new T.Vector3(-.403+.217*s*t+(u-.5)*(.147+.045*t),2.991-t*(.424+.093*s),
          .812+.173*t+.074*Math.sin(Math.PI*u));
        p.tint=.81+.24*Math.sin(6*u+t);return p;
      });
    }
    if(role===2)form([[2.811,.608,.732],[3.146,.814,.672],[3.403,.499,.468]],rust,20,.035,
      null,null,(v,a)=>{v.y-=.284*Math.cos(2*a);});
    if(role&&!field)for(const s of [-1,1]){
      panel([[2.807,.198,.105,.719],[3.137,.331,.226,.552],[3.409,.246,.187,.383]],7,linen,
        (u,[y,x,w,z])=>new T.Vector3(s*(x+w*(2*u-1)),y+.102*u,z+.049*Math.sin(u*Math.PI)));
    }
    const apron=(u,[y,w,d,r],lift=0)=>{
      const x=u*2-1,a=1.234*x;
      const stress=Math.exp(-3.2*(y-1.25)**2);
      const crease=stress*(.026*Math.sin(15*a+2.1*y)+.037*Math.cos(8*a-3*y));
      const p=new T.Vector3((1.213*w+lift)*Math.sin(a),y+.061*Math.cos(4*a)-.113*Math.cos(a)**4+.106*Math.max(0,y-1.6),
        d-r*(1-Math.cos(a))+.022*Math.sin(9*a+y)+(.078+crease+lift)*Math.cos(a));
      const stain=.047*Math.sin(34*a+18*y)*Math.cos(27*y-13*a);
      p.tint=1.146+.143*Math.sin(9*a+y)+.131*x*x+.122*Math.sin(6*y+13*a)+.146*Math.cos(29*a-2*y)+stain+1.7*crease;
      p.tone=[1,.982,.957];
      return p;
    };
    const bib=[[.572,1.061,.829,.59],[.832,1.062,.811,.56],[1.013,1.041,.795,.555],
      [1.194,1.019,.781,.536],[1.474,1.006,.772,.487],[1.703,.972,.784,.511],
      [1.912,.956,.816,.509],[2.089,.931,.855,.503],[2.276,.891,.869,.431],
      [2.432,.868,.887,.431],[2.592,.837,.89,.411],[2.708,.797,.867,.372]];
    panel(bib,49,0x845d3e,(u,row)=>apron(u,row));
    // Sample both rolled hems and every stitch on the cut leather.
    const cutAt=y=>{
      const j=Math.max(1,bib.findIndex(row=>row[0]>=y)),a=bib[j-1],b=bib[j];
      return a.map((v,i)=>T.MathUtils.lerp(v,b[i],(y-a[0])/(b[0]-a[0])));
    };
    panel([2.628,2.648,2.685,2.708],48,0x533723,(u,y,j)=>apron(u,cutAt(y),[.009,.026,.032,.005][j]));
    for(const end of [0,1])panel(bib,5,0x61412b,(u,row)=>apron(end+(1-2*end)*.037*u,row,.012+.018*Math.sin(Math.PI*u)));
    if(!field)for(const edge of [.024,.975]){
      for(let i=0;i<23;i++){
        const y=.852+.079*i;
        const p=apron(edge,cutAt(y),.032);
        const q=apron(edge,cutAt(y+.048),.032);
        rod(p.toArray(),q.toArray(),.019,0x956843,.013,6);
      }
    }
    for(const s of [-1,1]){
      const trim=[[s*.652,2.643,.789],[s*.702,2.868,.784],[s*.725,3.102,.659],
        [s*.665,3.261,.449],[s*.593,3.313,.284]];
      strap(trim,.051,0x936741);
      oval(s*.519,2.676,.864,.043,.052,.041,0xb6762b,11);
      rod([s*.373,3.194,.652],[s*.014,2.655,.967],.032,0x553224,.026,7);
    }
    oval(0,2.624,.973,.093,.121,.047,0x867c61,11);
    if(!field){
      for(let i=0;i<7;i++){
        const y=-.127+i*.126;
        rod([-1.129,y,.367],[-1.171,y+.069,.388],.049,rope);
      }
    }
    for(const s of [-1,1]){
      strap([[s*.552,2.422,.764],[s*.662,2.796,.739],[s*.729,3.026,.563],
        [s*.716,3.218,.322],[s*.689,3.278,.031],[s*.692,3.147,-.442],
        [s*.589,2.761,-.659],[0,1.851,-.676],[-s*.743,.639,-.53]],.092,leather);
      oval(s*.556,2.498,.826,.068,.071,.061,brass,7);
    }
  }else{
    // Open linen overlap below the travelling mantle.
    const fold=(u,t)=>{
      const a=(u-.5)*3.081,r=Math.sin(13*a+t*1.473)+.371*Math.cos(a*21+8*t);
      const p=new T.Vector3((1.06+.119*t+.038*r)*Math.sin(a),.753+1.811*t+.038*r,
        (.764+.111*t+.051*r)*Math.cos(a)+.048);
      p.tint=.953+.194*r+.093*Math.cos(4*a+7*t);return p;
    };
    panel([0,.067,.24,.394,.548,.632,.77,.924,1],51,0xefd4a7,fold);
    for(const s of [-1,1]){
      panel([0,.17,.36,.538,.73,.983],6,0x815037,(u,t)=>{
        const p=fold(.5+s*(.209+.04*u+.161*t*t),t);
        p.x*=1.02;p.z+=.031;return p;
      });
    }
    mantle(kit,cloak,0xa99058,'settler');
    // Keep the diagonal harness on the same linen shell as the two lapels.
    const baldric=(u,t)=>{
      const p=fold(.257+.494*t+.071*u,.953-.882*t+.042*u);
      p.x*=1.027;p.z+=.065+.039*Math.sin(Math.PI*u);
      p.tint=.97+.153*Math.cos(4*t-2*u)+.111*Math.sin(28*t);
      return p;
    };
    const cut=Array.from({length:27},(_,i)=>i/26);
    panel(cut,8,0x754429,baldric);
    for(const side of [0,.88])panel(cut,2,0x50291c,(u,t)=>baldric(side+.12*u,t).add(new T.Vector3(0,0,.009)));
    for(const t of [.426,.512]){
      const p=u=>baldric(u,t).add(new T.Vector3(0,0,.026)).toArray();
      rod(p(-.032),p(.5),.026,brass,.028,8);
      rod(p(.5),p(1.032),.028,brass,.026,8);
    }
    if(!field){
      for(const edge of [.061,.913])for(let i=0;i<24;i++){
        const t=i*.041+.012;
        const line=(x)=>baldric(edge,x).add(new T.Vector3(0,0,.011)).toArray();
        rod(line(t),line(t+.021),.009,0x956843,.009,6);
      }
      for(let i=0;i<4;i++){
        const p=baldric(.507,.187+.061*i);
        oval(p.x,p.y,p.z,.04,.04,.037,0xb6762b,8);
      }
    }
    for(const s of [-1,1]){
      strap([[s*.611,.834,.554],[s*.822,2.112,.633],[s*.798,2.818,.722],
        [s*.674,3.371,.083],[s*.732,2.831,-.801]],.112,hide);
      rod([s*.817,2.154,.644],[s*.812,2.293,.669],.129,brass);
      panel([[-1.412,1.291,-1.111],[-1.311,1.303,-1.081],[.631,1.128,-.843],
        [1.896,1.062,-.742],[2.784,1.189,-.569]],16,cloak,(u,[y,w,z],j)=>{
        const f=.104*(1-j/4),fold=Math.sin(13*u+y*.5);
        const v=new T.Vector3(s*(u*w+f),y+.112*Math.sin(4*u+s),
          z+.093*fold+.139*u*u);
        v.tint=j===0?1.59:1+.152*fold;
        return v;
      });
    }
  }
  form([[.403,1.071,.922,.066],[.472,1.119,.966,.062],[.513,1.122,.957,.059],
    [.677,1.108,.955,.068],[.748,1.114,.934,.061],[.806,1.093,.919,.061,0,0x956843]],0x452d24,33,.014);
  for(const h of [.499,.718])form([[h,1.12,.97,.065],[h+.023,1.128,.97,.067]],leather,35);
  slab(0,.608,1.046,.399,.296,.13,0x867c61);
  slab(0,.608,1.103,.262,.213,.079,boot);
  rod([-.188,.618,1.109],[.069,.618,1.161],.023,0xb6762b);
  for(const s of [-1,1])for(let j=1;j<=3;j++){
    const a=s*(.171+.213*j);
    oval(1.129*Math.sin(a),.604,.079+.948*Math.cos(a),.037,.037,.033,0xb6762b,8);
  }
  for(const s of [-1,1]){
    const x=s*.931;
    form([[-.074,.212,.21,.237,x],[.018,.287,.333,.222,x],
      [.521,.261,.348,.213,x],[.654,.217,.302,.223,x]],hide,8);
    form([[.273,.247,.067,.553,x],[.367,.296,.082,.526,x],
      [.61,.221,.086,.458,x]],edge,8);
    oval(x,.34,.615,.048,.051,.044,brass,6);
  }
  if(builder){
    if(!field)for(let j=0;j<3;j++)rod([.97,.521,.288-j*.107],[1.182+.08*j,1.205-.161*j,.358-j*.171],.064,j?rope:edge);
    // Only the lead builder carries a mallet.
    if(role)return;
    // A loop at the hip receives the mallet before the two-handed lift.
    oval(1.211,.524,.252,.251,.154,.231,boot,16);
    rod([1.186,.526,.264],[1.612,.405,.275],.116,hide,.081,14);
    const {waist}=measurements('builder',role);
    const loop=(u,t)=>{
      const a=(u-.5)*3.732;
      const p=new T.Vector3(-.181*Math.cos(a),-.546+.137*t,.181*Math.sin(a))
        .applyQuaternion(malletTilt).add(malletSeat);
      // The coat fit scales belt fittings. Keep the aperture at handle size.
      p.x/=waist;p.z/=waist+.044;
      return p;
    };
    panel([0,.091,.468,.915,1],21,0x553224,loop);
    for(let i=0;i<=8;i++){
      const q=loop(i/8,.46);
      oval(q.x,q.y,q.z,.032,.04,.032,i%2?0x754429:0xb6762b,8);
    }
    return;
  }
  part('pack');
  const roll=role===1?0xba7644:role===2?0xe4ae6a:0xe0c796;
  // The satchel narrows at the lower back. Separate corner gussets and
  // buckled flaps carry the rolled bedding above the top seam.
  const gusset=(p,a)=>{
    p.x*=1+.151*Math.cos(a)**4;
    p.y+=.052*Math.sin(2*a+.222)+.023*Math.cos(4*a+3*p.y);
    p.tint=.816+.137*Math.cos(4*a)+.086*Math.sin(9*a+p.y*7)+.102*Math.cos(4*p.y);
  };
  form([[-2.316,.832,.391,-.034],[-2.211,1.039,.513,-.038],
    [-2.033,1.139,.565,-.047],[-1.686,1.139,.613,-.027],
    [-1.324,1.12,.599,-.061],[-.837,1.188,.664,-.058],
    [-.23,1.197,.651,-.049],[.016,1.205,.655,-.071],
    [.443,1.157,.618,-.024],[.75,1.026,.522,-.023],[.838,.799,.436]],
    0x805134,28,.016,null,null,gusset);
  form([[-.384,1.169,.68,-.11],[-.342,1.207,.69,-.11,0,0x926240],
    [.129,1.217,.691,-.081],[.482,1.184,.629,-.075],
    [.691,1.138,.591,-.028],[.832,1.067,.558,-.028]],0x70442c,29,.019,null,null,gusset);
  rod([-1.473,1.014,-.207],[1.473,1.014,-.207],.562,roll,.569,37);
  for(const s of [-1,1]){
    const x=1.496*s;
    if(!field){
      const spiral=[];
      for(let j=0;j<65;j++){
        const a=j*.344,r=.041+.023*a;
        spiral.push([x,.997+r*Math.sin(a),-.207+r*Math.cos(a),.026]);
      }
      strand(spiral,0x896047,7,.711,[1,0,0]);
      oval(s*1.502,.998,-.209,.04,.064,.059,0x543226,11);
      for(const h of [-.406,-.244,.008,.115,.371]){
        const d=.56*Math.cos(h),y=.996+.56*Math.sin(h);
        rod([-1.474,y,-.207-d],[1.474,y,-.207-d],.009,0xd6aa77,.011,5);
      }
    }
    for(const a of [.739,1.237]){
      rod([s*a,1.009,-.201],[s*(a+.153),1.009,-.201],.581,0x553224,.582,32);
      for(const edge of [0,.136])
        rod([s*(a+edge),1.009,-.201],[s*(a+edge+.021),1.009,-.201],.589,0x926240,.589,33);
    }
    const path=[[s*.812,1.177,-.752],[s*.809,.846,-.749],[s*.774,.56,-.596],
      [s*.767,.073,-.663],[s*.746,-.503,-.591],[s*.743,-1.267,-.579],
      [s*.727,-1.921,-.507],[s*.721,-2.203,-.371]];
    strand(path.map(([x,y,z])=>[x,y,z,.084]),0x492e23,8,.512);
    for(const y of [-.851,.189]){
      slab(s*.783,y,-.657,.271,.322,.143,0x867c61);
      slab(s*.782,y,-.712,.163,.214,.11,0x452d24);
    }
    // Soft side pouches repeat the bedroll straps at a smaller scale.
    for(const [y,r]of [[-1.859,.297],[-.876,.336],[.049,.288]]){
      const x=1.122*s;
      form([[y-.326,r*.642,.296,-.049,x],[y-.249,r*.952,.371,-.064,x],
        [y-.114,r,.388,-.042,x],[y+.207,r*.978,.374,-.047,x],
        [y+.321,r*.815,.33,-.067,x]],0x80492c,17,.027);
      form([[y+.014,r*1.029,.419,-.044,x],[y+.103,r*1.084,.424,-.044,x],
        [y+.297,r*.968,.394,-.028,x],[y+.366,r*.538,.246,-.061,x]],0x553224,18,.019);
      oval(x+s*r*1.066,y+.059,-.072,.049,.071,.068,0xb6762b,10);
      rod([x+s*r*.867,y-.183,-.076],[x+s*r*.932,y+.264,-.067],
        .052,0x70442c,.056,9);
    }
  }
}

function limbs(kit,s,builder,role,type){
  const {part,form,oval,rod,panel,strand,skin:bridge,field}=kit;
  const robed=type==='missionary'||type==='trader';
  const uniform=infantry(type),exposed=type==='warrior'||type==='spearman',plated=type==='swordsman';
  legs(kit,s,type||(builder?'builder':'settler'));
  const wrist=part('wrist'+s,-1);
  if(!robed&&type){
    const guard=uniform||type==='horseman'||type==='scout';
    const top=guard?plated?-.247:-.321:-.638;
    form([[-.879,.18,.188],[-.793,.197,.211],[(top-.793)*.5,.229,.248],
      [top-.039,guard?.302:.243,guard?.314:.251],[top,guard?.29:.239,guard?.305:.246,0,0,edge]],hide,15,.011);
    for(const y of [-.831,top-.073]){
      const w=y<-.8?.204:guard?.308:.252;
      form([[y-.028,w,w*1.07],[y+.03,w+.012,w*1.069]],plated?brass:0x995836,16);
    }
    if(uniform){
      const metal=plated?0x867c61:type==='warrior'?0x866033:0x674028;
      const strip=(u,t,b=0)=>{
        const r=.211+.113*t+.012*Math.sin(7*u)+b;
        const a=(u-.5)*4.877+.791*s;
        const p=new T.Vector3(r*Math.sin(a),-.837+.591*t-.082*Math.cos(a)*t,
          r*1.105*Math.cos(a));
        p.tint=.683+.172*Math.cos(31*u)+.161*Math.sin(9*u+t)+.176*t;
        return p;
      };
      panel([0,.12,.28,.46,.68,.82,1],23,plated?0x533623:metal,(u,t)=>strip(u,t));
      for(const y of [.042,.88]){
        panel([y,y+.062],21,plated?0x866033:0x9a704a,(u,t)=>strip(u,t,.022));
        if(!field)for(const u of [.054,.486,.924]){
          const p=strip(u,y+.028,.026);
          oval(p.x,p.y,p.z,.026,.017,.031,0xb6762b,7);
        }
      }
    }
    if(type==='scout'||type==='horseman'){
      // The wool lining covers the underside of the cuff. Each overlapping
      // leather section is wider than the arm through its entire taper.
      const sleeve=(u,t,raise=0)=>{
        const angle=(u-.5)*Math.PI*2;
        const r=.223+.139*t+.016*Math.sin(t*Math.PI)+raise;
        const p=new T.Vector3(r*Math.sin(angle),-.921+.674*t+.041*Math.cos(angle+.517*s)*t,
          r*1.108*Math.cos(angle)+.021);
        p.tint=.873+.098*Math.sin(8*angle+3*t)+.136*Math.cos(5*t+angle);
        return p;
      };
      panel([0,.041,.121,.258,.457,.741,.958,1],33,0x553224,(u,t)=>sleeve(u,t));
      for(const y of [.021,.819]){
        panel([y,y+.017,y+.065,y+.102],33,0x815037,(u,t)=>sleeve(u,t,.022));
        panel([y+.024,y+.05],33,0x926240,(u,t)=>sleeve(u,t,.031));
      }
      if(!field)for(const side of [-1,1]){
        const seam=.5+.209*side;
        panel([.039,.24,.531,.694,.977],5,0x845332,(u,t)=>sleeve(seam+.026*u,t,.013));
        for(const y of [.08,.324,.596,.856]){
          const p=sleeve(seam+.012,y,.028);
          oval(p.x,p.y,p.z,.026,.019,.025,0xb6762b,8);
        }
      }
    }
    if(guard&&!field)for(let i=0;i<4;i++){
      const y=-.697+.072*i,r=.231+.016*i;
      rod([s*r,y,-.061],[s*(r+.017),y+.053,.071],.015,rope,.013,5);
    }
  }
  part('arm'+s);
  if(builder||!type){
    const handTone=builder?0xbc7544:0xc58150;
    bridge(wrist,[[-2.064,.126,.136],[-2.012,.153,.148],[-1.944,.177,.169],
      [-1.866,.184,.194],[-1.738,.194,.212],[-1.57,.227,.254],
      [-1.392,.274,.288],[-1.254,.315,.316,.022],[-1.136,.301,.298,-.013],
      [-1.048,.258,.265,-.024],[-.964,.254,.257,-.012],[-.872,.307,.341,-.01],
      [-.72,.343,.374],[-.586,.394,.406],[-.421,.387,.406]],handTone,34,0,(p,a)=>{
      const near=Math.exp(-(((p.y+1.506)/.368)**2));
      const flex=Math.sin(3*a+.637*s+2.144*p.y),hand=Math.cos(5*a+.413*s+p.y);
      const ridge=Math.max(0,Math.cos(4*a-1.38*s*p.y))**9;
      const skinFold=.062*flex+.053*near*ridge;
      p.x*=1+skinFold;p.z*=1+.114*near*hand;
      p.x+=.037*s*near;p.z+=.048*near*Math.cos(a);
      p.tint=.841+.182*flex+.074*hand+.143*ridge*near+.093*near;
      if(ridge>.19)p.tone=[1,.981+.042*ridge,1+.066*ridge];
    });
  }else if(!exposed)bridge(wrist,[[-2.054,.066,.082],[-2.036,.107,.114],[-2.004,.141,.15],[-1.906,.152,.178],[-1.724,.194,.206],
    [-1.507,.226,.241],[-1.306,.281,.273],[-1.192,.279,.268],
    [-1.081,.263,.242],[-1.007,.253,.261],[-.914,.242,.246],
    [-.797,.279,.284],[-.609,.31,.339],[-.462,.335,.341]],plated?0x553224:skin,21,0,
    (p,a)=>{p.tint=.936+.128*Math.cos(2*a+s*p.y);});
  const cloth=uniform?.dye??(type==='horseman'?0xe0c796:type==='scout'?0xe0c796:
    role===1?0xdfb784:role===2?0xfaf1d6:linen);
  if(robed){
    const trader=type==='trader',trim=trader?0x785034:0x802538;
    bridge(wrist,[[-1.88,.42,.414],[-1.827,.453,.45,0,0,brass],[-1.784,.462,.46,0,0,trim],
      [-1.65,.44,.439,0,0,trim],[-1.618,.435,.44,0,0,brass],[-1.57,.433,.426],
      [-1.42,.448,.447],[-1.32,.418,.43],[-1.22,.481,.477],[-1.14,.42,.438],
      [-1,.431,.468],[-.867,.468,.481],[-.763,.425,.451],[-.44,.449,.463],
      [-.15,.46,.483],[.069,.421,.451],[.218,.319,.335],[.267,.188,.192]],cloth,26,.029,
      (p,a)=>{
        const cap=T.MathUtils.smoothstep(p.y,-.331,.031);
        p.x*=1-.334*cap;p.z*=1-.269*cap;p.y-=.224*cap;
        if(trader){
          const cuff=T.MathUtils.smoothstep(-p.y,1.15,1.546);
          p.x*=1-.346*cuff;p.z*=1-.312*cuff;
          p.y+=.023*cuff;
        }else{
          p.y+=.204*T.MathUtils.smoothstep(-p.y,1.16,1.88);
        }
        p.tint=.969+.111*Math.sin(a*5.69+p.y*2.931);
      });
    if(trader){
      for(const [y,w,c] of [[-1.884,.254,0x48281a],[-1.772,.273,0x70442c],
          [-1.671,.316,0x48281a],[-1.573,.34,0x70442c],[-1.461,.433,0xf2ddba],[-1.39,.459,0xe0c796]]){
        bridge(wrist,[[y,w,w+.01],[y+.048,w+.026,w+.047],[y+.11,w+.021,w+.033]],c,24,.021,
          (p,a)=>{p.y+=.024*Math.sin(3*a+.51);});
      }
    }
    if(type==='missionary'){
      // Wide bell sleeve with a folded lining and a narrow woven edge.
      const bell=(u,t,raised=0)=>{
        const a=u*Math.PI*2,q=Math.sin(9*a+2*t)+.438*Math.cos(5*a-.736*t);
        const r=.461+.082*t+.031*q+raised;
        const p=new T.Vector3(r*Math.sin(a),-1.171-.5*t+.042*Math.cos(a-.31*s)*t,
          r*Math.cos(a)-.046*t);
        p.tint=.884+.147*q+.106*Math.cos(3*a-.783*t);
        p.support=wrist;p.drape=1;return p;
      };
      panel([0,.21,.363,.584,.733,.866,.955,1],43,0xeed2a1,(u,t)=>bell(u,t));
      panel([.411,.602,.774],43,0x74352c,(u,t)=>bell(u,t,.031));
      for(const edge of [.394,.753,.968])
        panel([edge,edge+.034],43,0xbd9362,(u,t)=>bell(u,t,.047));
      if(!field)for(let i=0;i<16;i++)for(const sign of [-1,1]){
        panel([0,.5,1],4,0xe2bd87,(u,t)=>bell((i+t)/16,
          .58+.127*sign*(1-2*Math.abs(t-.5))+.033*u,.062));
      }
      panel([0,.352,.658,1],46,0x956843,(u,t)=>bell(u,1-.028*t,-.173*t));
    }
  }else if(exposed){
    // One ring sequence over the biceps, deltoid and inner elbow. Below
    // the bend the radius and ulna share weights with the wrist section.
    const hue=type==='warrior'?0xb57345:0xbc7544;
    bridge(wrist,[[-2.049,.165,.169],[-1.923,.171,.174],[-1.817,.186,.196],
      [-1.704,.198,.213],[-1.513,.224,.247],[-1.317,.269,.292],[-1.209,.284,.296],
      [-1.132,.287,.289],[-1.061,.274,.262],[-.992,.266,.264,-.007],[-.921,.265,.271],
      [-.855,.293,.311],[-.767,.331,.363],[-.684,.366,.389,.013],[-.572,.399,.418,.037],
      [-.471,.424,.443,.038],[-.366,.417,.441,.011],[-.263,.391,.432,-.021],
      [-.181,.428,.457,-.026],[-.095,.463,.49,-.017],[.027,.476,.482],
      [.104,.439,.443],[.156,.376,.391],[.212,.291,.307],[.261,.169,.194],[.277,.094,.123]],
      hue,34,0,(p,a)=>{
        const muscle=Math.exp(-((p.y+.536)**2/.067)),delt=Math.exp(-((p.y+.07)**2/.049));
        const elbow=Math.exp(-((p.y+.974)**2/.02)),outer=Math.max(0,Math.sin(a)*s);
        const inner=Math.max(0,Math.cos(a));
        const line=Math.sin(a-.497*s+1.784*p.y),pit=Math.exp(-((p.y+.287)**2/.011));
        const biceps=muscle*inner**3,triceps=muscle*Math.max(0,-Math.cos(a))**2;
        p.z+=.12*biceps-.071*elbow*inner**2-.044*triceps;
        p.x*=1+.026*delt+.112*muscle-.031*pit;
        p.z*=1+.043*delt+.037*muscle-.052*pit;
        const furrow=Math.exp(-((Math.sin(2*a+.493*s+p.y*.784))**2/.028));
        const separation=(.121*delt+.232*muscle)*furrow;
        p.x*=1-.207*separation;p.z*=1-.181*separation;
        p.y+=.035*line*muscle;
        p.x+=s*.057*outer*(delt+.509*muscle)-.081*s*Math.max(0,3.49*p.y);
        if(type==='spearman'){
          const tuck=T.MathUtils.smoothstep(p.y,-.327,-.08);
          p.x*=1-.283*tuck;p.z*=1-.293*tuck;p.y-=.119*tuck;
        }
        p.tint=.807+.14*Math.cos(3*a-.64)+.145*muscle+.38*biceps+.091*delt-.746*separation+
          .086*triceps-.226*elbow*inner-.19*pit-.125*line*line;
      });
    // A narrow leather armhole leaves the deltoid exposed.
    const pad=type==='spearman',end=pad?-.293:-.169;
    if(pad){
      // Layered hide under the linen shoulder flap, open around the biceps.
      const wing=(t,u,extra=0)=>{
        const a=(u-.5)*6.283185;
        const cover=.337*t-.571*t*t;
        const crown=T.MathUtils.smoothstep(t,.737,1);
        const x=(.491+.043*Math.sin(3.041*t)-.443*t**6+extra)*Math.sin(a);
        const p=new T.Vector3(x,-.311+.608*t-.033*Math.sin(2*a+s*.539),
          (.519-.461*t**6+extra+.033*Math.sin(Math.PI*t))*Math.cos(a)-.018);
        p.y+=.045*s*Math.sin(a)*(1-crown)+.157*cover+.071*crown;
        p.x-=.047*s*t**3;
        p.tint=.773+.169*Math.cos(4*a+.347*s)+.076*Math.sin(37*t-1.731*a);
        return p;
      };
      const grid=[0,.071,.178,.332,.49,.61,.742,.844,.901,.946,.978,1];
      panel(grid,41,0x956843,(u,t)=>wing(t,u));
      for(const t of [0,.417,.905])
        panel([t,t+.042,t+.063],41,t?0x815037:0x553224,(u,h)=>wing(h,u,.018));
      panel([.712,.751,.801,.842,.901,.939,.977,1],41,0xdfcaa6,(u,t)=>wing(t,u,.016));
      panel([0,.344,.737,1],41,0xdfcaa6,(u,t)=>{
        const p=wing(1,u,.016);
        p.x=p.x*(1-t)-.047*s*t;
        p.y+=.009*t;
        p.z=p.z*(1-t)-.018*t;
        return p;
      });
      if(!field)for(let i=0;i<14;i++){
        const q=wing(.118,i/14,.027);
        oval(q.x,q.y,q.z,.016,.017,.019,0x866033,7);
      }
    }
    if(!pad){
      // Reinforced edge on the open armhole. Keep the copper away from the joint.
      form([[-.176,.476,.512,-.021],[-.157,.506,.542,-.021],
        [-.103,.522,.556,-.021],[-.069,.507,.541,-.021]],0xb6762b,34,.004,null,null,
        (p,a)=>{p.y+=.037*Math.sin(a*s+.539);});
    }
    for(const [y,width,c] of [[end,.043,0x754429],[end+.042,.021,pad?0x805134:0xb6762b],[end-.008,.012,0x805134]]){
      form([[y,.496,.516,.024],[y+.009,.509,.533,.026],[y+width,.497,.518,.024]],
        c,32,.006,null,null,(p,a)=>{p.y+=.033*Math.sin(a+s*.33);});
    }
  }else if(!type||type==='scout'||type==='horseman'){
    const linen=type==='scout'?0xc2ac88:type==='horseman'?0xffedc5:builder?0xf2ddba:0xefd4a7;
    // Folded strips of fabric carry across the inside of the elbow.
    // Keep the opening below a traveller's elbow and above a mason's.
    const low=builder?-.588:type==='scout'?-1.012:type==='horseman'?-1.118:-1.169;
    const shell=(p,a)=>{
      const cap=T.MathUtils.smoothstep(p.y,-.353,.028);
      const fold=Math.sin(a*5+.923*s+p.y*4)+.316*Math.cos(9*a-5*p.y);
      p.y+=.029*fold+.061*Math.cos(2*a+.21*s)*T.MathUtils.smoothstep(-p.y,.12,.947);
      if(!builder){p.y-=(type==='horseman'?.14:.247)*cap;p.x*=1-.231*cap;p.z*=1-.218*cap;}
      else{
        p.x-=.138*s*cap;p.x*=1.068;p.z*=1.107;p.y-=.082*cap;
      }
      p.tint=.917+.143*fold+.093*Math.cos(3*a-8*p.y);
    };
    const shirt=[[low-.016,.336,.361],[low+.056,.367,.368],
      [low+.117,.407,.427],[low+.158,.374,.401],[low+.211,.398,.429],
      [-.438,.438,.463],[-.326,.449,.479],[-.254,.437,.491],[-.084,.482,.491],
      [.056,.462,.463],[.127,.419,.409],[.184,.36,.373],[.241,.251,.282],
      [.269,.173,.173]];
    if(!builder)shirt.splice(5,0,[-.792,.416,.419],[-.701,.376,.413],[-.607,.414,.438],
      [-.521,.443,.463]);
    bridge(wrist,shirt,linen,32,.028,shell);
    for(let i=0;i<(builder?1:2);i++){
      const y=low+.116*i,w=.361+.032*i;
      bridge(wrist,[[y-.037,w+.011,w+.013],[y-.014,w+.027,w+.031],
        [y+.024,w+.061,w+.073],[y+.085,w+.052,w+.051],[y+.112,w+.029,w+.028]],
        i?linen:0xe0c796,29,.021,shell);
    }
    bridge(wrist,[[low-.031,.381,.388],[low-.014,.404,.411]],0xad8559,31,.023,shell);
  }else{
  form([[-.776,.337,.353],[-.696,.382,.414],[-.629,.43,.444],[-.561,.414,.41],
    [-.48,.436,.465],[-.388,.404,.437],[-.221,.436,.47],[-.089,.451,.493],
    [.046,.419,.447],[.145,.361,.386],[.196,.259,.286],[.218,.133,.142]],
    cloth,23,.038,null,null,(p,a)=>{
      p.y+=Math.sin(a+s+p.y*3)*.043;
      p.tint=.938+.087*Math.sin(5*a+11*p.y)+.066*Math.cos(4*a-12*p.y);
      if(plated&&p.y>-.54){p.x*=.839;p.z*=.84;p.y*=.838;}
      if(type==='scout'||!type&&!builder){
        const cap=T.MathUtils.smoothstep(p.y,-.371,-.048);
        p.y-=.196*cap;p.x*=1-.219*cap;p.z*=1-.193*cap;
      }
    });
  form([[-.826,.332,.345],[-.8,.377,.391,0,0,cloth],[-.748,.419,.427,0,0,cloth],
    [-.704,.392,.414],[-.659,.434,.446,0,0,cloth],[-.59,.428,.435,0,0,cloth]],
    uniform?uniform.accent:shade,24,.021);
  if(plated){
    // Draw the red wool continuously around the elbow with the same blend
    // weights as the underlying arm. Graduated folds shorten on the inside.
    bridge(wrist,[[-1.226,.267,.289],[-1.176,.322,.347],[-1.116,.352,.365],
      [-1.066,.326,.343],[-1.041,.349,.365],[-.984,.347,.384],[-.93,.331,.353],
      [-.872,.369,.381],[-.803,.388,.42],[-.743,.396,.413],[-.682,.444,.434],
      [-.619,.406,.42],[-.522,.42,.447]],0x78291c,34,.011,(p,a)=>{
        const band=Math.sin(47*p.y+2.307*Math.sin(a+.682*s));
        p.y+=.052*Math.sin(2*a+1.131*s);
        p.z+=.021*band*Math.cos(a);
        p.x+=.028*band*Math.sin(a);
        p.tint=.793+.159*band+.154*Math.cos(3*a-7*p.y);
      });
    form([[-.642,.494,.505],[-.593,.538,.562,0,0,0x4a3731],[-.482,.521,.536],[-.311,.513,.537],
      [.033,.512,.537],[.171,.462,.482],[.243,.342,.361],[.309,.186,.221]],
      0x696968,32,.014,null,null,(p,a)=>{
        p.y+=.061*Math.sin(2*a+.69)*Math.min(1,.39-p.y);
        p.tint=.892+.118*Math.cos(5*a+4*p.y);
      });
    if(!field)for(const z of [-.277,0,.277])
      oval(s*(z?.398:.486),-.331,z,.041,.048,.049,brass,7);
  }
  }
  const active=s>0&&!role&&(type==='missionary'||builder);
  const fingers=active?Array.from({length:4},(_,j)=>[part('knuckle'+j),part('finger'+j)]):null;
  const thumb=active?part('thumb1'):null;
  part('hand'+s);
  const open=s<0&&(type==='scout'||type==='missionary'||type==='trader'||!builder&&!type&&!role);
  // The grip pivot runs through the fingers. Extend the underside of
  // the palm to the heel solved by graspArm, including at full wrist roll.
  if(!open){
    const hue=plated?0x553224:type==='warrior'?0xb57345:type==='spearman'||builder?0xbc7544:skin;
    form([[-.428,.069,.076],[-.391,.092,.108],[-.347,.115,.132],
      [-.296,.128,.153],[-.263,.129,.156],[-.219,.139,.168],
      [-.176,.154,.159],[-.13,.151,.123]],hue,22,0,null,null,(p,a)=>{
        const {x,y,z}=p;
        const arch=Math.max(0,Math.sin(s*a));
        p.set(x-.008*s,-z-.011,y+.023*arch);
        p.tint=.87+.099*Math.cos(3*a)+.097*arch;
      });
  }
  if(field&&role){
    form([[-.201,.128,.107,0],[-.119,.167,.113,-.094],[.134,.171,.111,-.094],
      [.213,.137,.108,-.036]],skin,12);
    for(let j=0;j<4;j++){
      const y=.148-.094*j;
      rod([s*.136,y,-.122],[s*.149,y,.112],.064,skin,.058,7);
      rod([s*.149,y,.112],[-s*.061,y,.172],.057,skin,.046,7);
    }
    rod([-s*.113,.143,-.114],[-s*.174,.054,.129],.088,skin,.059);
    return;
  }
  // A rotating section keeps the knuckles continuous at a flexed joint.
  function curve(path,hue,finger=null){
    const points=path.map(([x,y,z])=>new T.Vector3(s*x,y,z)),basis=[];
    const axis=new T.Vector3(0,0,1);
    for(let i=0;i<points.length;i++){
      const t=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      if(Math.abs(t.dot(axis))>.98)axis.set(1,0,0);
      axis.addScaledVector(t,-t.dot(axis)).normalize();
      basis.push([axis.clone(),new T.Vector3().crossVectors(t,axis)]);
    }
    form(path.map((k,i)=>[i,k[3],k[3]]),hue,10,0,null,null,(p,a,j)=>{
      const {x,z}=p;
      p.copy(points[j]).addScaledVector(basis[j][0],x).addScaledVector(basis[j][1],-z);
      if(finger){
        p.support=finger[0];
        p.drape=T.MathUtils.smoothstep(j,1,5);
        p.second=finger[1]??0;
        p.split=finger.length===2?T.MathUtils.smoothstep(j,7,12):0;
      }
    });
  }
  if(open){
    form([[-.205,.176,.094],[-.123,.206,.142],[.033,.197,.149],[.159,.149,.136],[.252,.129,.127]],skin,18);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.094,L=[.304,.361,.328,.261][j];
      const at=(t,w)=>[x*(1+t*.31),-.127-L*t,.008+.117*t*t,w];
      curve([at(-.32,.053),at(.064,.055),at(.321,.048),at(.463,.05),at(.648,.041),at(.786,.044),at(.945,.037),at(1,.021)],skin);
      oval(s*x*1.257,-.127-.873*L,.066,.023,.031,.012,0xe1ac85);
    }
    curve([[.119,.078,.017,.094],[.186,-.019,.046,.086],[.258,-.115,.094,.072],
      [.284,-.188,.137,.06],[.267,-.243,.157,.027]],skin);
    return;
  }
  // The heel of the palm is behind the object origin. Metacarpals converge
  // into it, leaving the four finger lengths and nail beds distinct.
  const grip=type==='missionary'?.113:!type&&!builder?.094:
    type==='spearman'||type==='scout'||type==='horseman'||builder ? .092:
    type==='swordsman'?.111:.112;
  const tan=plated?0x553224:type==='warrior'?0xb57345:type==='spearman'||builder?0xbc7544:skin;
  const back=-grip-.061;
  form([[-.192,.077,.061,back+.013,s*.057],[-.152,.123,.078,back,s*.04],
    [-.091,.164,.086,back-.006,s*.021],[-.014,.174,.101,back-.01,s*.021],
    [.078,.174,.093,back-.008,s*.017],[.135,.152,.087,back-.007,s*.017],
    [.184,.12,.064,back,s*.012],[.202,.073,.052,back,s*.018]],tan,23);
  for(const q of [-1,1])oval(q*.086,-.007,back-.043,.085,.163,.068,tan,16);
  for(let j=0;j<4;j++){
    const y=.142-j*.093-(j===3?.006:0),lift=.009*Math.sin(j*2.123);
    const ratio=[1,1.024,.953,.822][j],r=grip+.056+.011*Math.sin(j*1.473);
    const turn=[1.62,1.819,1.746,1.469][j];
    const path=[[.066,y+.013,back-.028,.073],[.119,y+.001,back+.002,.063],
      [.159,y,back+.048,.056],[r+.021,y,back+.094,.058]];
    const finger=(q,w,dy=0)=>[r*Math.cos(q),y+dy+.004*Math.sin(4*q),r*Math.sin(q)+lift,w];
    for(const p of [[-.331,.052],[.071,.05],[.482,.049],[.711,.054],
                     [.82,.056],[1.193,.044],[1.381,.048],[1.481,.049]])
      path.push(finger(...p));
    const last=turn+.883;
    path.push(finger(turn+.089,.042,.003),finger(turn+.336,.044,.006),
              finger(turn+.439,.043,.008),finger(turn+.633,.037,.011),
              finger(last-.076,.033,.013),finger(last,.019,.014));
    curve(path.map(([x,h,z,w])=>[x,h,z,w*ratio]),tan,fingers?.[j]);
    if(!field){
      const q=turn+.611;
      const at=(a,w,d)=>[s*(r+w)*Math.cos(a),y+.011+d,(r+w)*Math.sin(a)+lift];
      panel([-.021,0,.02],6,plated?0x674028:0xe6ad89,(u,d)=>{
        const a=q+.406*(u-.58);
        const p=new T.Vector3(...at(a,.035*ratio+.004*Math.sin(Math.PI*u)-.003*(d/.021)**2,d*ratio));
        if(fingers){p.support=fingers[j][1];p.drape=1;}
        return p;
      });
      strand(path.slice(0,active?3:5).map(([x,h,z,w],i)=>[s*x,h+.032,z-w*.631,.002+.004*Math.sin(i*.78)]),
             plated?0x452d24:0xad664b,6);
      curve([[.081,y+.013,back-.046,.003],[.127,y+.009,back-.045,.005],
             [.167,y-.009,back+.011,.003]],plated?0x9a704a:0xe3a67c);
    }
  }
  curve([[.078,.082,back-.027,.088],[-.066,.143,back-.038,.102],
    [-.126,.15,back+.012,.083],[-.157,.142,-.079,.069],
    [-.19,.122,-.014,.07],[-.213,.092,.043,.062],[-.211,.074,.079,.061],
    [-.196,.051,.12,.055],[-.168,.036,.147,.041],[-.148,.03,.153,.022]],tan,active?[thumb]:null);
  if(!field)panel([-.026,0,.026],8,plated?0x674028:0xe1a683,(u,d)=>{
    const q=.241+.476*u;
    const p=new T.Vector3(-s*.267*Math.cos(q),.084-.055*u+d,.031+.221*Math.sin(q));
    if(active){p.support=thumb;p.drape=1;}
    return p;
  });
}

function equipment({part,rod,form,oval,flag,strand,field},builder,role){
  if(!builder&&role)return;
  part('tool');
  if(builder){
    rod([0,-.867,0],[0,3.466,0],.091,edge,.116,10);
    for(const y of [-.768,-.543,2.804,2.956])rod([0,y,0],[0,y+.127,0],.118,hide);
    // Curved mattock head, with a broad working edge and a bright worn tip.
    const iron=0x576369;
    for(const s of [-1,1]){
      rod([0,3.246,0],[0,3.169,s*.672],.243,iron,.18,8);
      rod([0,3.169,s*.672],[0,2.965,s*1.009],.18,iron,.113);
      rod([0,2.965,s*1.009],[0,2.757,s*1.252],.12,0xb7c3bb,.039);
    }
    rod([0,3.029,0],[0,3.429,0],.256,0x424954,.266,10);
    rod([0,3.407,0],[0,3.524,0],.172,brass);
    if(!role){
      part('mallet');
      form([[-.371,.072,.082],[-.341,.098,.098],[-.307,.09,.09],[.362,.086,.09],
        [.762,.122,.117],[1.189,.133,.137]],0x70442c,17,.011);
      for(const h of [-.325,.322,.663])rod([0,h,0],[0,h+.068,0],.112,0x513222,.119,12);
      form([[-.414,.207,.219],[-.387,.232,.233],[-.346,.253,.251],
        [-.19,.268,.264],[0,.256,.257],[.19,.266,.264],[.344,.247,.255],
        [.397,.231,.232],[.424,.219,.211]],0x5a5b5b,21,.014,null,null,(p,a)=>{
          const {y,z}=p;
          p.y=1.03-z;p.z=y;
          p.tint=.801+.148*Math.cos(7*a+2*y);
        });
      for(const f of [-1,1]){
        rod([0,1.023,f*.267],[0,1.023,f*.326],.267,0x867c61,.272,15);
        rod([0,1.023,f*.414],[0,1.023,f*.427],.214,0x747572,.203,15);
      }
      rod([0,1.234,0],[0,1.344,0],.139,0x70442c,.105,11);
    }
    for(let j=0;j<6;j++){
      part('soil'+j);
      oval(0,0,0,.161,.101,.114,j%2?0x91613b:0xc99858,6);
    }
  }else{
    // A stripped walking stick, with the grip section kept straight.
    const rings=[[0,.104,0,0],[.348,.119,.018,-.009],[1.037,.113,.022,.019],
      [1.407,.137,.018,.031],[1.889,.114,-.037,.066],[3.409,.122,-.018,.054],
      [4.268,.116,.011,.013],[5.237,.105,0,0],[5.947,.104,0,0],
      [6.439,.108,0,0],[6.831,.137,.078,-.011],
      [7.231,.123,.051,-.022],[7.538,.164,.046,-.076],
      [7.679,.193,.049,-.052],[7.813,.162,.046,.011],[7.87,.111,.049,.023]];
    form(rings.map(([y,r,z,x])=>[y,r,r*1.039,z,x]),0x90562e,21,.052,null,null,(p,a)=>{
      p.y+=.029*Math.sin(5*a+.883*p.y)*Math.min(1,p.y);
      p.tint=.977+.246*Math.sin(6*a-p.y)+.146*Math.sin(8*a+2*p.y);
    });
    if(!field)for(let j=0;j<7;j++){
      const path=rings.map(([y,r,z,x])=>{
        const a=.897*j+.152*Math.sin(y+j);
        return [x+r*Math.sin(a),y,z+r*Math.cos(a),.008+.002*Math.cos(4*a)];
      });
      strand(path,j%2?0xa96f3d:0x69442c,5);
    }
    oval(-.169,7.561,.019,.074,.096,.081,0x70442c,11);
    rod([0,.009,0],[0,.116,0],.111,0x543226,.112,12);
    part('pennant');
    flag();
  }
}

export function civilianShape(type,field,guide=null){
  const kit=carving(field,guide),builder=type==='builder';
  const pioneer=builder||type==='settler',solo=type==='trader'||type==='galley';
  const costume=pioneer?null:type;
  const company=infantry(type);
  const count=!field||solo?1:pioneer||company?3:2;
  for(let role=0;role<count;role++){
    const cut=measurements(type,role);
    kit.member(cut);
    if(type==='galley'){carveGalley(kit);continue;}
    clothes(kit,builder,role,costume);
    if(type!=='trader'&&type!=='missionary')tunic(kit,type,cut,company,role?0xdfb784:builder?linen:0x786043);
    if(type==='trader'&&guide)kit.guideHead(guide);
    else portrait(kit,builder,role,costume);
    if(company)infantryHead(kit,type,role);
    else if(costume)headwear(kit,type,role);
    for(const s of [-1,1])limbs(kit,s,builder,role,costume);
    if(pioneer)equipment(kit,builder,role);
    if(company)infantryProps(kit,type,role);
    if(type==='horseman'||type==='scout')carveRegalia(kit,type==='horseman',role);
    if(type==='trader'||type==='horseman')carveMount(kit,type==='trader',role);
  }
  return kit.finish();
}
