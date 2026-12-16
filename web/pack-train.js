import * as T from './vendor/three/three.module.js';

import {animal,tassel} from './pack-animals.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const local=(b,x,y,z)=>v(x,y,z).multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
const gold=0xf1b74d,hide=0x552b1c,hoof=0x241b1c,wood=0x95502a,ivory=0xf6daa0;
const red=0x982332,rope=0xd19c58;
const wheelRadius=1.726,cartRadius=3.165;
export const guideX=1.084,guideZ=12.068;
// Four of the fourteen spokes pass the axle per step cycle.
export const trainStride=2*Math.PI*cartRadius*4/14;
export function plantedStep(t){
  const r=Math.atan2(Math.sin(t),Math.cos(t))*2/Math.PI;
  return trainStride*.25*(Math.abs(r)>1?Math.sign(r)*2-r:r*(2-r*r));
}

const silk=0x881923,claret=0x641722,ochre=0xc68c37,cream=0xead3a1,glaze=0x586242;
const {sin,cos,PI}=Math;
const turn=2*PI;
const steps=n=>Array.from({length:n+1},(_,i)=>i/n);

// Each stitch is evaluated on the same curved panel as its backing.
function blossom({field,panel},at,small=false){
  const petals=field?6:small?8:12;
  for(let i=0;i<petals;i++){
    const a=i*turn/petals;
    const petal=(u,t)=>{
      const l=.162+.591*t,m=(u-.5)*.315*sin(PI*t);
      return at(l*cos(a)-m*sin(a),l*sin(a)+m*cos(a),.046);
    };
    panel(field?[0,.6,1]:[0,.21,.41,.63,.81,1],4,i%2?ochre:gold,petal);
    if(!field){
      const leaf=(u,t)=>{
        const b=a+PI/petals+(u-.5)*.21*sin(t*PI);
        const h=.587+.404*t;
        return at(h*cos(b),h*sin(b),.052);
      };
      panel([0,.49,1],4,0xe6ad53,leaf);
      panel([0,.55,1],4,0xf6daa0,(u,t)=>at((.837+.136*t)*cos(a+.063*(u-.5)),
        (.837+.136*t)*sin(a+.063*(u-.5)),.066));
    }
  }
  panel([0,1],18,gold,(u,t)=>at(.171*t*sin(turn*u),.171*t*cos(turn*u),.059));
}

function carpet({rod,strand,panel,field},x,y,z,hue,r,len){
  const a=[x,y,z-len],b=[x,y,z+len];
  rod(a,b,r,hue,r,field?12:21);
  const surface=(u,t)=>{
    const q=turn*u;
    return v(x+(r+.017)*cos(q),y+(r+.017)*sin(q),z+len*t);
  };
  for(const sign of [-1,1]){
    const f=sign*.597;
    panel([f-.067,f+.067],20,hide,surface);
    panel([f-.029,f+.027],20,ochre,(u,t)=>{
      const p=surface(u,t);p.x+=.013*cos(turn*u);p.y+=.013*sin(turn*u);return p;
    });
    if(!field){
      const curl=steps(41).map(t=>[x+t*r*cos(t*16.7),y+t*r*sin(t*16.7),z+(len+.014)*sign,.019]);
      strand(curl,hue===silk?0xe6ad53:hide,6);
    }
  }
  if(field)return;
  for(let i=0;i<6;i++){
    const a=i/6+.014;
    panel([0,.25,.5,.75,1],7,0xb6762b,(u,t)=>{
      const b=a+.056*sin(t*turn)+.024*u;return surface(b,(t-.5)*1.087);
    });
  }
}

// Stitched canvas bales, bulging between their two bindings.
function bale({form,strand,field},x,y,z,w,h,d,cloth){
  function point(u,t,up=0){
    const a=turn*u;
    const soft=q=>Math.sign(q)*Math.abs(q)**.576;
    const k=(1+.066*cos(4*PI*t)-.34*Math.abs(2*t-1)**9);
    const p=v(x+(w*k+up)*soft(sin(a)),y+(h*k+up)*soft(-cos(a)),z+d*(2*t-1));
    p.tint=.815+.176*sin(2*PI*t+2*a)+.104*cos(7*a+5*t);
    return p;
  }
  form(steps(18).map(t=>[t,1,1]),cloth,24,.011,null,null,(p,a,i)=>{
    const q=point(a/turn,i/18);p.copy(q);p.tint=q.tint;
  });
  const tie=(u,t)=>{
    const p=point(u,t,.022);
    return [...p,.041];
  };
  for(const t of [.251,.749])strand(steps(25).map(u=>tie(u,t)),hide,7);
  for(const u of [.25,.5,.75])strand(steps(18).map(t=>tie(u,t)),hide,7);
  if(!field)for(const s of [-1,1]){
    strand([[x,y+h,z+s*(d-.046),.033],[x,y+.467*h,z+s*(d+.037),.03],
      [x,y-.469*h,z+s*(d+.037),.03],[x,y-h,z+s*(d-.046),.033]],hide,6);
    for(let i=-2;i<=2;i++){
      const u=x+i*w*.224;
      strand([[u-.025,y-.062,z+s*(d+.014),.013],[u+.035,y+.039,z+s*(d+.014),.012]],rope,5);
    }
  }
}

function provisions({form,oval,strand,field},x,y,z,saffron){
  const c=saffron?0xd97a16:0x9d1c12;
  const shell=(p,a)=>{
    const fold=sin(9*a+.664*p.y)+.633*sin(6*a-3*p.y);
    p.y+=.038*fold;p.tint=.896+.141*fold+.081*cos(a*14);
  };
  form([[0,.366],[.138,.471],[.507,.532],[.837,.504],[.967,.472],
     [1.166,.42],[1.209,.476],[1.284,.484],[1.324,.453],[1.287,.411],[1.229,.413]]
    .map(([t,r])=>[t+y,r,r,z,x]),saffron?0xc19568:0xd9ad72,24,.031,null,null,shell,true);
  form([[y+1.182,.426,.427,z,x],[y+1.257,.411,.411,z,x],
    [y+1.396,.297,.269,z,x+.027],[y+1.472,.143,.145,z-.043,x+.029],
    [y+1.537,.047,.061,z-.039,x+.017]],c,21,.031);
  if(!field)for(let k=0;k<36;k++){
    const a=k*2.398,d=.396*Math.sqrt(k/36);
    const f=x+cos(a)*d,g=z+sin(a)*d,t=y+1.503-.62*d;
    oval(f,t,g,.047,.038,.056,k%4?c:saffron?0xe6ad53:0x641722,6);
  }
  for(const f of [-1,1]){
    strand([[x+f*.147,y+1.164,z+.428,.035],[x+f*.16,y+.894,z+.571,.032],
      [x+f*.053,y+.912,z+.563,.026],[x,y+.803,z+.537,.019]],0xb47b46,7);
  }
}

function amphora({form,strand,panel},x,y,z){
  form([[0,.253],[.104,.277],[.229,.382],[.553,.571],[.912,.581],
    [1.088,.46],[1.217,.236],[1.363,.214],[1.412,.284],[1.49,.289],
    [1.508,.224],[1.417,.196],[1.273,.19]].map(([t,r])=>[t+y,r,r,z,x]),
    glaze,26,.007,null,null,(p,a,j)=>{p.tint=.866+.117*sin(4*a+p.y)+.077*cos(38*p.y)-.053*j*(j>9);},true);
  for(const [t,r] of [[.559,.575],[.637,.584],[1.403,.278],[1.478,.289]]){
    panel([t,t+.031],22,ochre,(u,h)=>v(x+(r+.017)*sin(turn*u),y+h,z+(r+.017)*cos(turn*u)));
  }
  for(const s of [-1,1])strand([[x+s*.192,y+1.361,z,.048],[x+s*.448,y+1.369,z,.074],
    [x+s*.561,y+1.292,z,.07],[x+s*.594,y+1.137,z,.069],
    [x+s*.519,y+.961,z,.052]],glaze,9);
}

function cover(kit){
  const {field,rod,strand,oval,panel}=kit;
  const roof=(u,t,lift=0)=>{
    const x=2*u-1,z=t*2-1;
    const trough=(1-x*x)*(1-z*z);
    const ripple=sin(9*x+.723*z)+.63*cos(19*z+.8*x)+.367*cos(13*x-17*z);
    const p=v(2.197*x,4.704-.756*x*x+.156*z*z-.17*trough+.048*ripple+lift,2.196*z);
    p.tint=1.127-.085*trough+.204*ripple+.107*cos(21*x+6*z);
    return p;
  };
  const rows=steps(field?12:26),n=field?29:53;
  panel(rows,n,0xa02224,(u,t)=>roof(u,t));
  // An ochre length of silk overlaps the wine-coloured cloth at the rear.
  const strip=(u,t,up=0)=>roof(u,.027+.315*t+.012*cos(11*u),.041+up);
  panel(steps(10),n,0xe29a2b,(u,t)=>strip(u,t));
  for(const f of [0,.101,.85,.956]){
    panel([f,f+.042],n,0x912730,(u,t)=>strip(u,t,.034));
  }
  for(const t of [.019,.339,.365,.963]){
    panel([t,t+.017],n,gold,(u,z)=>roof(u,z,.079));
  }
  if(!field)for(let j=0;j<13;j++){
    const u=.036+j*.078;
    panel([0,.5,1],5,0xffe3ac,(q,t)=>strip(u+.014*(2*q-1)*sin(t*PI),.284+.43*t,.05));
  }
  blossom(kit,(x,z,h)=>roof(.479+.267*x,.666+.237*z,h));
  for(const s of [-1,1]){
    const edge=s<0?0:1;
    if(!field)for(let i=0;i<3;i++){
      blossom(kit,(x,z,h)=>roof(edge-s*(.088+.071*x),.474+.184*i+.091*z,h+.021),true);
    }
    for(const f of [.021,.156])panel(rows,5,gold,(u,t)=>roof(edge-s*(f+.01*u),t,.052));
    const drape=(u,t,raise=0)=>{
      const w=sin(45*u+3*t)+.223*sin(77*u-t*3.8);
      const p=roof(edge,u,.032);
      const depth=.577-.256*cos(PI*u*2)+.114*sin(7*PI*u)**2;
      p.x+=s*(.046*w*t+.109*sin(t*2.41)+raise);
      p.y-=t*depth+.03*w;p.z+=.133*sin(2*PI*u)*t;
      p.tint=1.047+.272*w-.163*t;
      return p;
    };
    panel(steps(9),52,0x9c2023,(u,t)=>drape(u,t));
    for(const e of [.08,.702,.914])panel([e,e+.066],52,ochre,(u,t)=>drape(u,t,.019));
    if(!field)for(let j=0;j<10;j++){
      for(const k of [-1,1]){
        panel([0,.5,1],4,gold,(u,t)=>drape((j+t)/10,.406+.214*k*(1-2*Math.abs(t-.5))+.061*u,.027));
      }
    }
    const count=field?7:19;
    for(let i=0;i<count;i++)tassel(kit,drape((i+.5)/count,.965,.042),.294+.076*sin(i*2.314));
    // Curved valance across each open end. It lifts under a central knot.
    const swag=(u,t,lift=0)=>{
      const p=roof(u,edge,.024);
      const loop=sin(PI*2*u)**2;
      const pleat=cos(11.481*t+u*4);
      p.y-=t*(.178+.699*loop)+.097*sin(t*6.103+2*u);
      p.z+=s*(.039+lift+.121*sin(t*PI)+.041*pleat);
      p.tint=.789+.253*pleat+.088*cos(u*39);
      return p;
    };
    panel(steps(12),41,silk,(u,t)=>swag(u,t));
    for(const e of [.553,.934])panel([e,e+.051],41,ochre,(u,t)=>swag(u,t,.025));
    for(const t of [.021,.239,.5,.761,.979])tassel(kit,swag(t,1,.033),.379);
    for(const f of [-1,1]){
      const x=s*1.843,z=2.018*f;
      rod([x,.368,z],[x,4.287,z],.081,wood,.068,13);
      for(const y of [1.319,2.836,4.183])rod([x,y,z],[x,y+.136,z],.129,ochre,.121,14);
      oval(x,4.428,z,.139,.172,.139,0xb6762b,16);
      rod([x,4.491,z],[x,4.727,z],.082,gold,.011,12);
      const curtain=(u,t,rise=0)=>{
        const tie=Math.sin(PI*t);
        const fold=cos(4.1*PI*u+4.67*t)*.074+.048*sin(8*PI*u-2*t);
        const width=.282+.741*(1-tie)**.776;
        const p=v(s*(1.816+.403*t+.137*width*sin(PI*u)+rise+fold),
          1.059+2.809*t+.077*cos(4*u)*t,
          f*(2.176-u*width-.309*tie+.066*fold));
        p.tint=.807+2.309*fold+.074*cos(17*u+4.545*t);
        return p;
      };
      panel(steps(16),24,silk,(u,t)=>curtain(u,t));
      for(const e of [.016,.94])panel(steps(16),4,ochre,(u,t)=>curtain(e+.035*u,t,.029));
      panel([.461,.49,.534],21,gold,(u,t)=>curtain(u,t,.047));
      strand([[1.788*s,2.567,1.238*f,.061],[1.915*s,2.429,1.743*f,.061],
        [2.073*s,2.447,1.974*f,.057]],ochre,8);
      tassel(kit,v(2.126*s,2.505,1.856*f),.697);
    }
  }
}

function cartwheel({part,panel:surfaces,rod,field}){
  part('wheels');
  for(const s of [-1,1]){
    const x=2.031*s;
    const at=(a,r)=>[x,r*sin(a),r*cos(a)];
    const rim=(r,w,d,c)=>{
      const a=field?23:47;
      const ring=[[-d,r-w],[-d,r+w-.033],[-d+.031,r+w],[d-.031,r+w],[d,r+w-.033],
        [d,r-w+.025],[d-.025,r-w],[-d+.024,r-w],[-d,r-w]];
      // Open ring section, wound continuously around the axle.
      return [a,ring,c];
    };
    for(const [n,ring,c] of [rim(wheelRadius-.149,.137,.106,0x75412a),rim(wheelRadius-.038,.038,.121,0x646568)]){
      surfaces(ring,n,c,(u,[offset,r])=>{
        const a=u*turn,p=v(x+offset,r*sin(a),r*cos(a));
        p.tint=.821+.129*cos(a*7)+.081*cos(a*19);
        return p;
      });
    }
    for(let i=0;i<14;i++){
      const t=i*PI/7;
      rod(at(t,.161),at(t,1.504),.077,i%2?wood:0x75412a,.052,7);
      if(!field)rod([x+s*.107,...at(t,1.538).slice(1)],[x+s*.137,...at(t,1.538).slice(1)],.029,0xb6762b);
    }
    for(const [dx,width,radius,c] of [[-.186,.495,.277,wood],[.134,.133,.346,0x75412a],
        [.223,.106,.342,0x867047],[.29,.091,.242,0x646568],[.376,.059,.15,0xb6762b]]){
      rod([x+dx*s,0,0],[x+(dx+width)*s,0,0],radius,c,radius,16);
    }
  }
}

function wagon(kit){
  const {part,box,rod,field,oval,form}=kit;
  part('cart');
  box(0,.268,0,3.668,.364,4.188,hide);
  rod([-2.384,0,0],[2.384,0,0],.182,hoof);
  for(const f of [-1,1]){
    const x=1.67*f;
    for(let i=0;i<3;i++){
      box(x,.597+i*.326,0,.171,.304,4.056,i%2?wood:0x995623);
      box(0,.597+i*.326,2.025*f,3.548,.304,.143,i%2?0x995623:0x75412a);
    }
    for(const y of [.436,1.446]){
      box(0,y,2.099*f,3.614,.092,.123,0x70442c);
      box(x,y,0,.21,.096,4.116,0x70442c);
    }
    for(const j of [-1,0,1]){
      const a=j*1.476;
      box(x*1.066,.951,a,.114,1.247,.122,hide);
      box(a,.949,2.121*f,.115,1.231,.134,hide);
      if(!field)for(let t=0;t<3;t++){
        oval(x*1.109,.571+t*.348,a,.037,.042,.04,0xb6762b,6);
        oval(a,.571+t*.348,2.213*f,.042,.041,.035,0xb6762b,6);
      }
    }
    bale(kit,1.021*f,1.53,-.711,.59,.909,.918,f===-1?0xc19568:cream);
    bale(kit,1.18*f,1.581,.216,.383,.451,.519,0xb47b46);
  }
  box(0,.861,.443,2.994,.883,2.944,0x553224);
  provisions(kit,-.95,1.223,1.628,false);
  provisions(kit,.134,1.253,1.653,true);
  amphora(kit,-.533,1.429,.364);
  carpet(kit,1.067,1.784,1.042,0xd9ad72,.461,.969);
  carpet(kit,.983,2.707,1.018,silk,.424,.896);
  cover(kit);
  for(const f of [-1,1]){
    part('trace'+f);
    // Sweep each shaft outside the hind leg. Its moving axis still runs
    // between the drawbar pins and the central line of the saddle.
    const shaft=[[0,.142,0],[.052,.162,.23],[.147,.195,.847],[.245,.193,1.413],
      [.341,.163,1.821],[.476,.114,2.046],[.701,.107,2.269],[.883,.108,2.282],
      [.948,.104,2.226],[1,.11,2.127]];
    form(shaft.map(([u,r,x])=>[u,r,.109,0,f*x]),wood,12);
    for(const [u,x,dx] of [[.522,2.092,.036],[.903,2.265,-.031],[.958,2.206,-.069]])
      rod([x*f,u,0],[(x+dx)*f,u+.036,0],.136,u>.93?gold:hide,.136,10);
    oval(f*2.127,1,0,.169,.044,.155,gold,10);
  }
  cartwheel(kit);
}

function horseTack({form,rod,strap,panel,oval,field},role){
  const cloth=role?red:0x1b5251;
  const blanket=(u,[a,w])=>{
    const z=(u-.5)*3.875-.031;
    const ripple=cos(24*u+a*.682);
    const p=v((w+.063*ripple)*sin(a),1.932*cos(a)+.121*z*z-.285*cos(z),z);
    const fold=T.MathUtils.smoothstep(Math.abs(a),1.193,2.267);
    p.y-=fold*(.746+.134*z*z-.271*cos(z));
    // Compress the blanket under the boot and let the corners flare out.
    const boot=1-T.MathUtils.smoothstep(Math.abs(z-.309),.798,1.347);
    p.x*=1+.161*fold-.337*boot*T.MathUtils.smoothstep(Math.abs(a),.748,1.658);
    p.y+=.388*boot*fold;
    p.y-=.151*boot*(1-fold);
    p.tint=.868+.156*ripple+.067*sin(17*u);
    return p;
  };
  const edge=2.003;
  const sections=Array.from({length:25},(_,i)=>[(i/12-1)*edge,1.711]);
  panel(sections,21,cloth,blanket);
  for(const s of [-1,1]){
    for(const a of [1.861,1.955]){
      const h=a<1.9?.026:.057;
      panel([[s*a,1.746],[s*(a+h),1.746]],28,0xe6ad53,blanket);
    }
    strap([[s*.998,1.583,-1.533],[s*1.741,.117,-1.434],[s*1.214,-1.371,-1.43],
      [0,-1.815,-1.4]],.116,hide);
    // Square, ochre braid and turned hide flaps on the two saddlebags.
    const border=(u,t)=>blanket(t,[s*(1.113+u*.886),1.754]);
    for(const edge of [.018,.939])panel([edge,edge+.042],24,0xe6ad53,border);
    // A stepped border at the corners leaves the rider's leg unadorned.
    for(const end of [.038,.956]){
      const point=(u,t)=>blanket(end+(u-.5)*.021,[s*(1.15+.794*t),1.765]);
      panel(steps(11),2,ochre,point);
      const dot=point(.5,.784);
      oval(...dot,.073,.106,.107,gold,9);
    }
    const purse=(p,a)=>{
      p.y+=.037*Math.sin(a-.216);
      p.tint=.88+.137*Math.cos(4*a+p.y)+.073*Math.sin(31*a);
    };
    const bag=(rows,c)=>form(rows.map(([y,w,d,z,x])=>[y+.237,w,d,z-1.469,x*s]),
      c,28,.009,null,null,purse);
    bag([[-.149,.14,.367,0,1.792],[-.077,.249,.534,0,1.794],[.027,.317,.621,.028,1.814],
      [.279,.324,.671,.034,1.813],[.658,.316,.643,.071,1.778],[.813,.23,.573,.092,1.689],
      [.902,.141,.404,.113,1.593]],0x492e23);
    bag([[.228,.124,.282,.126,2.041],[.263,.166,.401,.091,2.01],
      [.381,.233,.577,.071,1.962],[.618,.266,.669,.055,1.918],
      [.783,.296,.603,.074,1.806],[.918,.267,.516,.093,1.626],
      [1.047,.126,.384,.169,1.456]],0x70442c);
    strap([[s*1.54,1.235,-1.235],[s*2.076,1.025,-1.269],
      [s*2.221,.682,-1.337],[s*2.134,.275,-1.44]],.089,hide);
    oval(s*2.229,.637,-1.334,.046,.097,.114,0x867047);
    if(!field)for(let j=0;j<15;j++){
      const a=-1.35+.195*j;
      oval(s*(2.061+.131*Math.cos(a)),.501+.246*(1-Math.cos(a)),
        -1.359+.491*Math.sin(a),.014,.022,.019,0xa96f3d,6);
    }
  }
}

function packs(kit,role){
  const {field,panel,strand,form,rod,oval}=kit;
  // A Bactrian camel carries its packs low between two humps.
  const n=field?16:32;
  for(const s of [-1,1]){
    const textile=(u,t,raise=0)=>{
      const sinuous=sin(27*u+.671*t)+.482*sin(48*u-.273*t);
      const a=t*1.619+.37;
      const z=4.357*(u-.5);
      const flap=.356*z*z;
      const d=1.792+.323*t+.041*sinuous+raise;
      const x=d*sin(a)+.036*cos(17*u-2*t);
      const y=2.47*cos(a)+.114*(z*z-.615)-.377*t+.038*sinuous;
      const p=v(s*x,y,z+.02*flap);
      p.tint=.899+.161*sinuous+.111*cos(13*u-3*t);
      return p;
    };
    panel(steps(18),n,red,(u,t)=>textile(u,t));
    for(const f of [.898,.963])panel([f,f+.029],n,ochre,(u,t)=>textile(u,t,.029));
    for(const f of [.026,.948])panel(steps(18),5,gold,(u,t)=>textile(f+.025*u,t,.022));
    const rug=(u,t,up=0)=>{
      const a=1.235*t;
      const z=(u-.5)*3.084-.178;
      const fold=sin(34*u+3.673*t)+.418*cos(14*u-2.782*t);
      const x=1.784+.546*sin(a*2.107)+.093*t+fold*.034;
      const y=2.068-2.917*t+.199*z*z+.083*fold;
      const p=v((x+up)*s,y,z);p.tint=.854+.19*fold+.086*cos(11*u+2*t);
      return p;
    };
    panel(steps(16),n,role?0x9c2023:0xa41c27,(u,t)=>rug(u,t));
    for(const f of [.873,.931])panel([f,f+.039],n,0xe6ad53,(u,t)=>rug(u,t,.041));
    for(const f of [.018,.094,.883,.944]){
      panel(steps(17),5,ochre,(u,t)=>rug(f+.037*u,t,.039));
    }
    blossom(kit,(x,y,r)=>rug(.5+x*.369,.618-y*.242,r+.026),true);
    const count=field?9:18;
    for(let i=0;i<count;i++){
      const u=(i+.5)/count;
      tassel(kit,rug(u,.97,.054),.392+.126*sin(i*2.494));
      if(i<4||i>count-5)tassel(kit,textile(u,1,.034),.484+.097*sin(i));
    }
    if(!field){
      // Turned binding around the front and back edges, visible in profile.
      for(const edge of [-1,1]){
        const arched=(u,t)=>{
          const a=u*1.736;
          const w=1.849+.381*u+.031*sin(16*u);
          const p=v(s*w*sin(a),2.616*cos(a)+.128+.143*sin(3.24*a),edge*(2.126+.196*t));
          p.tint=.944+.188*cos(23*u+3*t);return p;
        };
        panel([0,.279,.689,1],31,claret,arched);
        panel([.766,1],31,gold,arched);
        for(let j=1;j<9;j++)tassel(kit,arched(j/9,.9),.42+.076*cos(j*4));
      }
    }
    const tie=[[s*1.459,1.177,1.756,.115],[s*1.831,.631,2.177,.123],
      [s*1.919,.08,2.743,.105],[s*1.722,-.352,3.384,.121],
      [s*1.238,-.478,3.854,.104],[s*.612,-.349,4.172,.113],[0,-.243,4.236,.129]];
    strand(tie,silk,9,.742);
    if(!field)strand(tie.map(([x,y,z])=>[x*1.019,y+.068,z+.034,.036]),ochre,6);
    for(const j of [1,3,5]){
      const [x,y,z]=tie[j];
      oval(x,y,z,.142,.163,.142,gold,10);
      tassel(kit,[x,y-.098,z+.077],.683);
    }
    if((s<0)!==Boolean(role)){
      bale(kit,s*1.771,2.105,-.111,.681,.566,1.334,cream);
    }else{
      carpet(kit,s*1.973,1.931,-.29,silk,.461,1.297);
      carpet(kit,s*1.698,2.721,-.396,red,.429,1.271);
    }
    const x=s*.938;
    form([[1.448,.549,.627,-.318,x],[1.922,.611,.724,-.253,x],
      [2.472,.47,.477,-.309,x],[2.629,.181,.221,-.342,x]],0xc19568,14,.061);
    rod([s*.897,2.141,-1.573],[s*1.827,1.444,-1.613],.063,hide);
    if(s===(role===-1?1:-1)){
      // The bronze keeper slides along this leather loop as the team turns.
      strand([[s*1.917,.531,-1.948,.115],[s*2.143,-.406,-1.956,.106],
        [s*2.154,-1.054,-1.962,.114],[s*2.123,-1.137,-1.684,.138],
        [s*2.152,-1.046,-1.332,.126],[s*2.263,-.413,-1.279,.103],
        [s*2.307,.074,-1.262,.091]],hide,10);
      oval(s*2.128,-1.098,-1.674,.171,.202,.316,0xb47e34,12);
    }
  }
}

function tack(kit,camel,role){
  const {part,form,rod}=kit;
  part('saddle');
  if(camel)packs(kit,role);
  else horseTack(kit,role);
  for(const s of [-1,1]){
    const count=!camel&&s<0?4:2;
    for(let i=0;i<count;i++){
      part('line'+s+':'+i);
      rod([0,0,0],[0,1,0],camel?.035:.048,camel?rope:hide,camel?.036:.053,6);
      if(!kit.field&&i===0){
        rod([0,.044,0],[0,.121,0],.074,hide,.073,8);
        for(const t of [.064,.104])rod([0,t,0],[0,t+.012,0],.078,0xe6ad53,.078,8);
      }
    }
  }
  part('seat');
  form([[-.741,1.229,1.924],[-.288,1.371,1.818],[.079,1.111,1.522],
    [.227,.856,1.321]],hide,20,.013,null,null,(p,a)=>{p.y+=.511*Math.cos(a)**4;});
}

export function carveMount(kit,camel,role){
  const {part}=kit;
  animal(kit,camel,role);
  tack(kit,camel,role);
  if(camel&&role!==-1){
    wagon(kit);
    carveMount({...kit,part:(name,y)=>part('mate_'+name,y)},true,-1);
  }
}

// Normalized leg segments share their bend axis so the skin stays continuous.
function limb(b,a,end){
  const d=end.clone().sub(a);
  b.position.copy(a);
  b.scale.y=d.length();
  b.rotation.x=Math.atan2(-d.z,-d.y);
}

// A lifted foreleg folds under the chest; a hind leg reaches forward
// before the next push. The four contacts straddle a short suspension.
function gallop(t,front,side){
  const beat=t/(2*Math.PI)-(front?.398:0)-(side>0?.104:0);
  const f=beat-Math.floor(beat);
  const stance=front?.294:.271;
  const air=Math.max(0,(f-stance)/(1-stance)),lift=Math.sin(Math.PI*air);
  const extension=f<stance?1-2*f/stance:
    -Math.cos(Math.PI*air)-(front?.56:.286)*Math.sin(2*Math.PI*air);
  return {z:(front?2.22:2.283)*extension,
    y:lift*(front?1.95+.464*Math.sin(2*Math.PI*air):1.657),
    fold:lift*(front?1.182+.651*Math.cos(air*Math.PI):1.021),
    pitch:lift*(front?.941+.648*Math.cos(air*Math.PI):.542+.416*Math.cos(air*Math.PI))};
}

export function moveMount(b,camel,t,walk,breath,signal,ground,{recoil,buckle,strike,gather}){
  if(camel&&b.cart){
    const mate=b.barrel.mate??=Object.fromEntries(
      Object.entries(b).filter(([key])=>key.startsWith('mate_')).map(([key,value])=>[key.slice(5),value]));
    moveMount(mate,true,t+1.97,walk,-.811*breath,signal,ground,{recoil,buckle,strike,gather});
  }
  const size=camel?1.054:1,lane=camel?(b.cart?-2.752:2.752):0,lead=camel?(b.cart?1.451:1.114):0;
  for(const k of ['barrel','neck','muzzle','tail','seat','saddle'])b[k].scale.setScalar(size);
  const slope=Math.atan2(ground(lane,-2.422)-ground(lane,2.422),4.844);
  const bob=walk*Math.cos(t*2),sway=walk*Math.sin(t),nod=camel?signal:-signal*.34;
  const spring=camel?0:walk*(.403*Math.cos(t+.92)-.224*Math.cos(2*t-1.13));
  const rock=camel?.043*sway:-.113*walk*Math.sin(t+.102);
  const body=b.barrel;
  body.position.set(lane,(camel?5.308:5.167)+(camel?.157*bob:spring)+.046*breath-
    (camel?1.369:2.421)*buckle+ground(lane,lead)-ground(0,0),lead+.216*strike);
  body.rotation.set(slope+rock-.112*gather+.123*strike+.18*buckle-.091*recoil,0,.032*sway);
  if(!camel)b.neck.scale.set(1.037,1.147,1.059);
  b.neck.position.copy(local(body,0,0,camel?2.314:2.574));
  b.neck.rotation.x=body.rotation.x+(camel?.033:.193*(1-walk))+.046*breath+walk*(camel?.081*Math.sin(2*t-.81):.274+.118*Math.cos(t-.41))+
    .345*nod+.47*buckle+.291*strike-.228*recoil;
  if(!camel)b.neck.rotation.x+=.079*walk+.188*signal+.068*recoil;
  b.muzzle.position.copy(local(b.neck,0,camel?3.603:3.969,camel?2.184:1.733));
  b.muzzle.scale.setScalar(camel?size*1.182:1.161);
  b.muzzle.rotation.set(b.neck.rotation.x+(camel?-.126:-.031)+.138*nod,(camel?b.cart?.529:.341:0)-.427*signal+.065*breath,0);
  b.tail.position.copy(local(body,0,.766,camel?-3.642:-3.994));
  if(camel){
    b.tail.scale.y*=.948;
    b.tail.rotation.set(-.078+.033*breath+.041*sway,0,(b.cart?1:-1)*.245+.047*breath+.043*sway);
  }else{
    b.tail.rotation.set(.055+(.774+.166*Math.sin(t-.783))*walk+.094*breath,0,.233*breath+.272*sway);
    b.tail.scale.y-=.056+.162*buckle;
  }
  b.saddle.position.copy(body.position);
  b.saddle.rotation.set(body.rotation.x,-.024*sway,.079*walk*Math.sin(t-.398));
  if(!camel)b.saddle.scale.x-=.179*buckle;
  b.seat.position.copy(local(b.saddle,0,camel?1.749:1.621,0));
  b.seat.rotation.copy(b.saddle.rotation);
  for(const a of [-1,1])for(const s of [-1,1]){
    const cycle=t+(s<0?Math.PI:0)+(a<0?.316:0);
    const pace=Math.max(0,Math.cos(cycle));
    const step=camel?{z:plantedStep(cycle)/size,y:.748*pace,fold:pace*(a<0?.564:1.163),
      pitch:pace*(.386-.536*Math.sin(cycle))}:gallop(t,a>0,s);
    const rest=1-Math.min(1,walk+buckle+strike+gather);
    const planted=camel?.224*s+.1*a:a<0?s<0?-.942:.347:s<0?-.342:.419;
    const z=lead+size*(a*(camel?2.342:2.586)+walk*step.z-a*buckle*(1.29+.21*s)+rest*planted);
    const key=`${a}:${s}`,foot=b['foot'+key],x=lane+size*.917*s;
    foot.scale.setScalar(size);
    foot.position.set(x,.031+ground(x,z)+walk*step.y+.381*buckle,z);
    foot.rotation.x=walk*step.pitch+.733*buckle;
    const hip=local(body,.917*s,-.073,a*(camel?2.33:2.544)),ankle=local(foot,0,.392,0);
    const joint=hip.clone().lerp(ankle,.563);
    joint.z+=a*((a<0?.583:.131)+walk*step.fold+buckle*1.552);
    limb(b['haunch'+key],hip,joint);
    limb(b['cannon'+key],joint,ankle);
    for(const bone of [b['haunch'+key],b['cannon'+key]])bone.scale.x=bone.scale.z=size;
  }
  if(camel&&b.cart){
    const trail=-6.728,radius=cartRadius,bottom=ground(0,trail);
    b.wheels.position.set(0,radius+bottom,trail);
    b.wheels.rotation.x=walk?t*trainStride/(2*PI*radius):0;
    b.cart.position.copy(b.wheels.position);
    b.cart.scale.set(1.702,1.929,1.465);
    b.wheels.scale.set(b.cart.scale.x,radius/wheelRadius,radius/wheelRadius);
    b.cart.rotation.set(.128*bottom+.017*bob,0,.039*walk*Math.sin(t-.64));
  }
  return local(b.seat,0,camel?.433:.741,camel?-.026:-.401);
}

export function tieReins(b,camel){
  if(camel&&b.cart){
    // The pack leads run down the guide's left side. Bias the loose
    // mantle towards the opposite shoulder as he turns back to the team.
    b.cape.rotation.z+=.167;
    b.cape.scale.x*=.923;
    const mate=b.barrel.mate;
    mate['hand-1']=b['hand-1'];
    tieReins(mate,true);
    for(const [f,mount] of [[-1,b],[1,mate]]){
      const trace=b['trace'+f],a=local(b.cart,f*1.572,.316,1.913);
      const d=local(mount.saddle,.079*f,-1.113,-1.659).sub(a);
      trace.position.copy(a);
      trace.scale.y=d.length();
      trace.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());
    }
  }

  // The rider holds both reins in the same hand. Lead the far rein
  // around the withers before crossing to the grip.
  const hand=b[camel?'hand-1':'hand1'];
  const end=camel?local(hand.parent,...hand.position):hand.position;
  for(const s of [-1,1]){
    const start=camel?local(b.muzzle,s*.57,-.324,.66):local(b.muzzle,s*.526,-1.44,1.405);
    const via=camel?start.clone().lerp(end,.505).add(v(s*.127-(b.cart?.21:.908),-.521,-.148)):
      local(b.neck,1.377*s,2.244,.651);
    const segments=[[0,start,via]];
    if(!camel&&s<0){
      const back=local(b.neck,-.994,2.559,-.981),over=local(b.neck,.221,2.811,-1.259);
      segments.push([2,via,back],[3,back,over],[1,over,end]);
    }else segments.push([1,via,end]);
    for(const [i,a,z] of segments){
      const bone=b['line'+s+':'+i],d=z.clone().sub(a);
      bone.position.copy(a);
      bone.scale.y=d.length();
      bone.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());
    }
  }
}
