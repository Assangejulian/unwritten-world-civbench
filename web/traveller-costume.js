import * as T from './vendor/three/three.module.js';
import {helm} from './infantry.js';

const gold=0xf3bd56,wine=0x802638,oxblood=0x531f29,cream=0xffedc5,leather=0x50291c;
const teal=0x116268,forest=0x474e32;
const vec=(x,y,z)=>new T.Vector3(x,y,z);

function hood({panel,form,field}){
  // A folded tunnel around the face continues into two loose tails.
  // All three welts are sampled from the same rim to keep the face open.
  const arch=(u,t,raise=0)=>{
    const a=(u-.5)*Math.PI*1.103;
    const s=Math.sin(a),c=Math.cos(a);
    const ripple=Math.sin(13*a+4*t)*.021+.029*Math.sin(12*t-3*a)+.019*Math.cos(3*a);
    const fall=T.MathUtils.smoothstep(t,.648,1);
    const tail=T.MathUtils.smoothstep(Math.abs(a),1.274,1.719);
    const width=.588+.191*Math.sin(t*Math.PI)+.133*tail+.016*t+raise;
    const p=vec(s*(width+ripple)+.041*Math.sin(t*4),
       .296+(.954+raise)*c+.154*Math.sin(t*3.97)-.457*tail-.491*fall+ripple+.055*Math.sin(a*2+.41),
       .711-1.597*t-.374*s*s*(1-t)+.172*tail-.079*fall+.493*t*t*s*s+.022*Math.sin(4*a));
    p.tint=.856+3.216*ripple+.124*Math.sin(7*t+3*a)+.113*Math.cos(8*a-t);
    return p;
  };
  const n=field?39:57,rows=Array.from({length:field?11:18},(_,i)=>i/(field?10:17));
  panel(rows,n,0x9c2023,(u,t)=>arch(u,t));
  panel([0,.439,.831,1],n,0x641722,(u,t)=>arch(u,0,-.097*t).add(vec(0,0,.022-.034*t)));
  panel([.016,.057],n,0xe6ad53,(u,t)=>arch(u,t,.013));
  panel([.086,.104],n,0xc68c37,(u,t)=>arch(u,t,.019));
  if(!field)for(let i=0;i<17;i++){
    panel([0,.5,1],5,0xc68c37,(u,t)=>arch((i+t)/17,.14+.043*Math.sin(t*Math.PI)+.019*u,.024));
  }
  form([[-.631,.761,.553,-.277],[-.097,.707,.523,-.323],[.282,.674,.491,-.384],
    [.543,.644,.46,-.394],[.844,.568,.392,-.359],[1.054,.369,.278,-.269]],
    0x881923,31,.023);
}

function merchantCoat(kit){
  const {form,oval,panel,rod,strand,field}=kit;
  mantle(kit,0x9c2023,0xe6ad53,'trader');
  for(let j=0;j<3;j++){
    const wrap=(u,t)=>{
      const w=2*u-1,z=1-w*w;
      const f=Math.cos(7*u+3*t);
      const p=vec(w*(.715-.059*j),2.823+.186*j+.197*t+.291*w*w+.041*f+.043*w,
        .784+.231*z-.088*j+.077*Math.sin(3*t)+.024*f);
      p.tint=.774+.341*Math.sin(2.699*t)+.181*f;
      return p;
    };
    panel([0,.16,.37,.558,.712,.861,1],24,0xeed2a1,wrap);
  }
  // A leather dispatch bag with a stamped clasp lies across the hip.
  const pocket=(rows,c)=>form(rows.map(([h,w,d,x,z])=>[h,w,d,z,x]),
    c,26,.014,null,null,(p,a)=>{
      p.y+=.207*(p.x+.798)+.043*Math.sin(4*a);
      p.tint=.764+.186*Math.cos(a*4+.619)+.125*Math.sin(p.y*23+a);
    });
  pocket([[-.461,.372,.161,-.911,.789],[-.427,.514,.216,-.915,.811],
    [-.283,.611,.257,-.897,.821],[.167,.642,.326,-.871,.82],
    [.569,.604,.283,-.832,.774],[.673,.47,.19,-.799,.768]],0x492e23);
  pocket([[-.092,.276,.086,-.889,1.071],[-.049,.442,.148,-.871,1.031],
    [.033,.617,.161,-.883,1.004],[.228,.631,.214,-.842,1.016],
    [.451,.634,.199,-.874,.978],[.628,.587,.196,-.824,.918],
    [.742,.506,.221,-.817,.811]],0x785034);
  strand([[-.934,-.263,1.019,.052],[-.926,.13,1.208,.097],[-.896,.391,1.21,.09],
    [-.861,.683,1.073,.049]],0x48281a,8,.669);
  for(const s of [-1,1]){
    rod([-.904+s*.102,.027,1.267],[-.904+s*.102,.241,1.267],.023,gold);
    rod([-.992,.136+s*.092,1.267],[-.827,.158+s*.092,1.267],.022,gold);
  }
  if(!field)for(let i=-5;i<=5;i++){
    const t=i/5;
    oval(-.884+.478*t,.034+.118*t+.069*t*t,1.193-.083*t*t,.024,.017,.022,0xc19568,7);
  }
}

export function headwear(kit,type,role){
  const {form,oval,rod,field}=kit;
  if(type==='scout'&&!role){
    return;
  }else if(type==='horseman'){
    helm(kit,type,role);
  }else if(type==='trader'){
    hood(kit);
  }else if(type==='missionary'&&!role){
    return;
  }else if(!field){
    oval(0,.693,-.666,.333,.348,.32,leather);
    rod([-.24,.656,-.713],[.239,.755,-.713],.081,gold);
  }
}

function codex({part,box,rod,panel,field}){
  for(const s of [-1,1]){
    part('cover'+s);
    box(s*.492,0,0,1.001,.119,1.32,oxblood);
    box(s*.471,.097,0,.917,.122,1.19,cream);
    for(const z of [-.575,.575])box(s*.501,-.066,z,.911,.021,.044,gold);
    for(const x of [.086,.915])box(s*x,-.066,0,.036,.021,1.17,gold);
    rod([s*.5,-.054,0],[s*.5,-.11,0],.225,gold,.187,8);
    if(!field)for(let i=-4;i<=4;i++)box(s*.472,.162,i*.112,.622,.009,.022,i===4?wine:0x94552d);
  }
  part('page');
  panel([-.556,.536],9,cream,(u,z)=>vec(.91*u,.162+.102*Math.sin(Math.PI*u),z));
}

// Bias-cut mantles. A high roll at the nape breaks into progressively
// deeper folds over the two shoulders. Keep the edges clear of the neck.
export function mantle({panel,field,shawl,oval},cloth,edge,style){
  const cowl=style==='scout',silk=style==='missionary',horse=style==='horseman';
  const guide=style==='settler',velvet=style==='trader';
  const theta=(u,t,hem=0)=>{
    const a=(u-.5)*Math.PI*2,x=Math.sin(a),z=Math.cos(a);
    const face=Math.max(0,z),rear=Math.max(0,-z),side=x*x;
    const shoulder=1-(1-t)**2.213;
    const bias=guide?.231:cowl?.291:silk?-.217:.123;
    // Vary fold pitch around the shoulders. At the front the surplus
    // hangs from the pinned corner. Both ends belong to the same cloth.
    const pin=cowl?.274:guide?-.261:silk?.486:-.178;
    const tension=Math.exp(-(((x-pin)/.496)**2))*face*face;
    const sag=(1-.471*t)*face*(.421*face+.148*tension)+bias*(x+pin)*1.283*t;
    const path=(silk?3.317:guide?2.591:horse?1.976:2.78)*t
      +Math.sin(a+.266)*.411*(1-.683*t)+.091*Math.sin(5*a+3*t)-sag;
    const pleat=.5+.5*Math.cos(2*Math.PI*path);
    const roll=Math.pow(pleat,.618);
    const fine=.016*Math.sin(16*a+3.73*t)+.009*Math.sin(23*a-4*t)
      +.021*Math.sin(10*a+9*t+Math.sin(path*4));
    const width=guide?1.217:cowl?1.321:silk?1.189:horse?1.066:1.182;
    const swell=.096*face*face+.054*side+.078*rear;
    const fold=(roll-.421)*swell*(.804+.217*t)+fine+hem;
    const lower=(horse?.528:velvet?.676:guide?.716:cowl?.789:.841)*t;
    const w=.573+width*shoulder+fold+.049*Math.sin(3*a-2*t);
    const d=.541+.618*shoulder+fold+.106*face*t;
    const drop=(guide?.322:cowl?.472:silk?.493:horse?.139:.211);
    const p=vec(w*x,3.598-lower-.119*side*t+.046*Math.sin(3*a+.601)*t
      -drop*face**3*t-.391*rear*t+bias*x*t+.038*roll*(1-.451*side)
      +.067*Math.cos(2*a+1.2*t)-.038*Math.sin(9*a+2*t)*t,
      d*z-.124*t+.103*face-.152*side*t);
    if(cowl){
      p.y+=.132*rear-.146*side*shoulder-.274*face*(1-.456*t);
      p.z-=.038*face*(1-t);
      p.z+=.107*rear*t;
    }
    if(guide){p.z-=.083*face;p.y+=.014*side-.198*face*(1-.67*t);}
    if(silk){
      // Let the front edge hang below the beard, rising behind the ears.
      p.y-=(.128+.171*face*face)*(1-t)+.082*face;
      p.z+=.032*face;
    }
    if(cowl||guide||silk){
      // Fan the hanging folds away from the clasp. Preserve the neck opening.
      const gather=t*face**2*Math.cos(11*(x-pin)-3*t+.46*Math.sin(8*t));
      p.y-=.116*t*face**3+.048*gather;
      p.z+=.052*gather+.042*t*face;
      // Leave the scout's outer shoulder free during the forward swing.
      p.x+=(cowl&&x>0?-.028:.054)*t*x*side;
    }
    if(horse){p.x*=.921;p.z*=.878;p.y-=.119*side;}
    if(velvet){p.x*=.931;p.z-=.074*face;p.y+=.053+.136*side*shoulder;}
    p.support=shawl;
    p.drape=T.MathUtils.smoothstep(Math.abs(p.x),.764,1.884);
    p.tint=.719+.437*roll+.128*Math.cos(6*a+6*t)+.103*Math.sin(9*a-7*t)+1.43*fine;
    return p;
  };
  const m=field?18:43,n=field?83:119;
  const rows=Array.from({length:m+1},(_,i)=>i/m);
  panel(rows,n,cloth,(u,t)=>theta(u,t));
  panel([.957,.974,.988,1],n,edge,(u,t)=>theta(u,t,.017));
  if(guide||cowl||silk){
    // Turned piping follows the same cloth weights across the shoulders.
    panel([.937,.951,.964,.977,.994],n,silk?0xc59057:guide?0xaa884b:0x907342,
      (u,t,j)=>theta(u,t,[.004,.029,.041,.028,.006][j]));
    if(!field)for(let i=0;i<31;i++){
      const q=.248+i*.0164;
      panel([0,.5,1],4,silk?0xdfba7e:0xb9965c,(u,t)=>
        theta(q+.0087*u,.919+.007*t-.012*u,.019));
    }
  }
  if(!field){
    panel([.907,.914,.923],n,edge,(u,t)=>theta(u,t,.012));
    panel([.002,.011,.027],n,edge,(u,t)=>theta(u,t,.014));
    if(silk)for(let i=0;i<36;i++){
      const q=.236+i*.0147;
      for(const sign of [-1,1])panel([0,.5,1],4,0xc69559,(u,t)=>
        theta(q+.011*u,.896-.014*t+sign*.019*Math.sin(Math.PI*u),.026));
    }
  }
  if(guide||cowl){
    const pin=theta(.5+(guide?-.064:.058),.679,.028);
    oval(pin.x,pin.y,pin.z,.155,.143,.078,0x533623,12);
    oval(pin.x,pin.y,pin.z+.044,.124,.123,.071,0xb6762b,13);
    oval(pin.x,pin.y,pin.z+.089,.087,.086,.071,guide?0x674028:0x586242,13);
    if(!field)for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      oval(pin.x+.097*Math.cos(a),pin.y+.097*Math.sin(a),pin.z+.106,.022,.022,.017,0xe6bb6e,6);
    }
  }
  // Turn the hem back under the last fold, including the shoulder corners.
  panel([0,.167,.46,.82,1],n,cloth,(u,t)=>{
    const p=theta(u,1,.015-.137*t);
    p.y+=.159*t*t-.041*Math.sin(Math.PI*t);return p;
  });
}

export function dressTraveller(kit,type,role){
  const {form,part,rod,strap,oval,panel,field}=kit;
  const monk=type==='missionary',merchant=type==='trader',rider=type==='horseman';
  const cloth=monk?role?0x9d5937:wine:merchant?0x9c2023:rider?role?0x8f2c26:teal:role?0x7b7841:forest;
  form([[.461,1.012,.762],[.52,1.046,.783],[.798,1.037,.767],[.852,.993,.729]],
    monk?0xb68239:merchant?wine:leather,26,.012);
  oval(0,.656,.796,.245,.207,.06,gold);
  oval(0,.656,.855,.137,.105,.039,cloth);
  if(rider){
    // Overlapping scallops catch a narrow highlight under the mantle.
    const rows=field?3:5;
    for(let j=0;j<rows;j++)for(let i=-4;i<=4;i++){
      const a=(i+(j%2)*.46)*.266;
      const w=.961+.039*j,d=.696+.042*j;
      form([[0,.048,.041],[.124,.151,.067],[.292,.148,.048],[.373,.143,.038]],
        (i+j)%3===0?0xd59839:0xa25727,7,0,null,null,p=>{
          const x=p.x,z=p.z;
          p.set((w+z)*Math.sin(a)+x*Math.cos(a),p.y+.825+j*1.427/rows,
            (d+z)*Math.cos(a)-x*Math.sin(a)+.048);
        });
    }
  }
  if(!monk){
    for(const s of [-1,1]){
      const path=[[s*.804,3.111,.351],[s*.665,2.863,.542],[s*.41,2.474,.794],
        [0,1.998,.731],[-s*.44,1.457,.631],[-s*.779,.8,.506]];
      strap(path,.112,leather);
      rod(path[1],path[2],.118,rider?gold:0xaf6837);
      if(rider||merchant)continue;
      form([[-.205,.234,.195,.209,s*.96],[-.123,.314,.277,.231,s*.96],
        [.464,.313,.311,.225,s*.96],[.573,.249,.255,.224,s*.96]],0x874322,9);
      oval(s*.96,.261,.529,.052,.059,.034,gold);
    }
  }
  if(merchant){
    merchantCoat(kit);
  }else if(rider){
    mantle(kit,cloth,0x1b5251,type);
  }else{
  form([[2.342,1.266,.86],[2.406,1.319,.921],[2.478,1.334,.944],[2.61,1.322,.896],
    [2.793,1.38,.954],[2.974,1.394,.908],[3.139,1.364,.831],[3.246,1.253,.74],
    [3.359,1.017,.698],[3.48,.642,.586]],cloth,36,.03,null,null,
    (v,a,j)=>{
      v.y+=(.167*Math.sin(2*a+.71)-.161*Math.cos(a))*(1-j/10)+.053*Math.sin(a*4+.67*j);
      v.tint=j===1?1.27:.921+.097*Math.sin(3*a+1.26*j);
    });
  form([[2.973,1.104,.921],[3.105,1.161,.927],[3.22,1.104,.842],[3.342,.903,.751],
    [3.51,.63,.604]],cloth,32,.032,null,null,(v,a)=>{v.y+=.124*Math.sin(a+.762);});
  oval(-.619,2.747,.889,.225,.231,.095,gold);
  oval(-.619,2.747,.962,.142,.144,.041,monk?wine:teal);
  if(!field){
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      oval(-.619+.177*Math.sin(a),2.747+.178*Math.cos(a),.941,.022,.026,.024,cream,5);
    }
    for(let i=0;i<5;i++){
      const x=.208+.117*i;
      oval(x,.668,.786-.405*x*x,.037,.036,.038,gold,6);
    }
  }
  }
  if(monk||type==='scout'){
    for(const sign of [-1,1]){
      const strapLine=[[sign*.837,3.196,.684],[sign*.783,2.735,.874],
        [sign*.085,2.218,.985],[-sign*.441,1.474,.793],[-sign*.787,.631,.602]];
      if(!monk){
        strap(strapLine,.124,0x6b4125);
        // A raised welt on the visible side of the crossed map straps.
        strap(strapLine.map(([x,y,z])=>[x+.073*sign,y,z+.076]),.022,0xaa743e);
        if(!field)for(let j=0;j<6;j++){
          const f=j/6,a=strapLine[1],b=strapLine[2];
          oval(a[0]+(b[0]-a[0])*f,2.735-.512*f,.964+.119*f,.026,.026,.026,0x94704a,6);
        }
        form([[-.239,.254,.153,.462,sign*.893],[-.147,.328,.18,.484,sign*.903],
          [.407,.302,.168,.497,sign*.903],[.558,.28,.132,.478,sign*.881]],0x512f23,9,.017);
        oval(sign*.909,.173,.693,.054,.067,.038,gold,7);
      }
    }
    mantle(kit,cloth,monk?0x93533b:0x685e3d,type);
  }
  if(type==='scout'){
    // A folded chart and a small, laced leather map case.
    const a=[-.954,1.177,-.741],b=[.643,2.595,-.793];
    rod(a,b,.339,leather,.339,12);
    rod(b,[1.089,2.997,-.804],.246,0x936741,.241,15);
    rod([.871,2.803,-.803],[.982,2.91,-.806],.256,0xb47538);
    for(const k of [.084,.836]){
      const at=t=>a.map((x,i)=>x+(b[i]-x)*t);
      rod(at(k),at(k+.084),.358,gold,.358,13);
    }
  }
  if(monk||merchant){
    for(const s of [-1,1]){
      const stole=(u,[y,x,z])=>vec(s*(x+(u-.5)*.427),y,z+.044*Math.sin(u*Math.PI));
      const rows=[[.788,.44,.746],[1.72,.45,.657],[2.285,.456,.899],[2.773,.582,.884],[3.201,.549,.659]];
      panel(rows,7,cloth,stole);
      for(const edge of [0,.89])panel(rows,4,gold,(u,row)=>stole(edge+.083*u,row).add(vec(0,0,.012)));
      if(!field)for(let i=0;i<5;i++){
        const y=1.024+i*.261;
        // Sample the same rows as the stole. The diamonds must follow
        // the waist indentation as well as the raised chest.
        const row=h=>{
          const j=rows.findIndex(q=>q[0]>=h),a=rows[j-1],b=rows[j];
          const t=(h-a[0])/(b[0]-a[0]);
          return [h,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t+.013];
        };
        for(const sign of [-1,1]){
          panel([0,.247,.5,.769,1],4,0xc69559,(u,t)=>
            stole(.5+sign*((1-2*Math.abs(.5-t))*.221+.046*u),row(y-.11+.222*t)));
        }
      }
    }
    if(monk){
      strap([[-.392,2.825,.91],[0,1.96,.937],[.405,2.842,.93]],.036,gold);
      oval(0,1.84,.945,.188,.206,.051,gold);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,x=Math.sin(a),y=Math.cos(a);
        rod([.18*x,1.84+.18*y,.947],[.305*x,1.84+.305*y,.948],.041,gold,.012);
      }
    }
    // The bell of the robe follows two separate ankles, feathered at the centre seam.
    const left=part('fold-1'),right=part('fold1');
    part('robe');
    const end=monk?-4.264:-2.57;
    const dye=role?0xeed2a1:0xf2ddba;
    const dress=(a,t,raised=0)=>{
      const y=.638+(end-.638)*t;
      const x=Math.sin(a),z=Math.cos(a);
      const angle=a+.019*Math.sin(7*t+a);
      const pleat=Math.cos(11*angle+.677*t)+.443*Math.cos(18*angle-.476*t);
      const gusset=.07*Math.sin(5*t+Math.sin(a))+.019*Math.cos(3*a-2*t);
      const bend=.016+.033*t;
      const fold=pleat*bend+gusset*.394+.018*Math.sin(7*a+3*t);
      const w=1.029+(monk?.722:.276)*Math.pow(t,.812)+fold+raised;
      const d=.782+(monk?.586:.37)*Math.pow(t,.714)+fold+raised;
      const p=vec(w*x,y+(.049*Math.sin(5*a)+.038*Math.sin(8*a+.014*t))*t,
        (d+.037*Math.cos(7*a-1.168*t))*z+.046*t);
      p.support=p.x<0?left:right;
      p.drape=T.MathUtils.smoothstep(-y,.132,-end)*T.MathUtils.smoothstep(Math.abs(p.x),0,.777);
      if(monk){
        // Ease over the knees before the skirt starts following each ankle.
        const knee=Math.sin(Math.PI*t)**2*Math.max(0,z);
        p.z+=.349*knee;
        p.drape+=.244*knee*T.MathUtils.smoothstep(Math.abs(p.x),0,.666);
      }
      p.tint=(.854+.134*pleat+.074*Math.cos(7*a+.738*t)+.044*Math.sin(3*t))*(.867+.216*t);
      return p;
    };
    const rows=Array.from({length:field?16:28},(_,i)=>i/(field?15:27));
    const round=(u,t)=>dress((u-.5)*Math.PI*2,t);
    panel(rows,97,dye,round);
    const band=(a,b,hue,height)=>panel([a,(a+b)/2,b],108,hue,(u,t)=>dress((u-.5)*Math.PI*2,t,height));
    const dark=monk?0x74352c:0x873e23;
    const braid=monk?0x966143:0x86542d;
    band(.889,.994,braid,.024);
    band(.914,.969,dark,.035);
    for(const h of [.89,.906,.971,.987])band(h,h+.009,0xd9b478,.048);
    if(!field){
      const n=monk?29:26;
      for(let i=0;i<n;i++){
        const a=(i+.5)/n*2*Math.PI;
        for(const s of [-1,1]){
          panel([0,.5,1],4,0xd6b57a,(u,t)=>{
            const angle=a+(t-.5)*.198;
            const y=.942+.023*s*(1-2*Math.abs(t-.5))+.007*(u-.5);
            return dress(angle,y,.057);
          });
        }
        panel([.933,.944,.951],4,0xc78a42,(u,t)=>dress(a+.04*(u-.5),t,.06));
      }
    }
    if(merchant){
      // The open red outer robe parts over a pale tunic. Hem panels
      // share the leg weights of the lining through a full stride.
      for(const sign of [-1,1]){
        const weave=(u,t,up=0)=>{
          const x=.156+.473*t+.089*Math.sin(4.43*t);
          const a=sign*(x+u*(2.998-x));
          const p=dress(a,t*.926,.082+.19*t+.061*Math.cos(16*a)+up);
          p.tint*=.853+.237*Math.sin(9*a+3*t)+.083*Math.cos(27*a-4*t);
          return p;
        };
        const lapel=(u,t,h)=>weave(u*.218,t,h);
        panel(rows,61,0x881923,(u,t)=>weave(u,t));
        panel(rows,13,0x9b3923,(u,t)=>lapel(u,t,.027));
        for(const e of [.012,.743,.901]){
          panel(rows,5,0xc68c37,(u,t)=>lapel(e+.064*u,t,.036));
        }
        for(const y of [.851,.947]){
          panel([y,y+.036],53,0xd69735,(u,t)=>weave(u,t,.042));
        }
        if(!field)for(let j=0;j<8;j++){
          for(const side of [-1,1])panel([0,.5,1],5,0xe6ad53,(u,t)=>lapel(
            .427+.233*side*(1-2*Math.abs(t-.5))+.069*u,(j+.211+.739*t)/8,.048));
        }
      }
    }
    if(monk){
      const front=(u,t,up)=>{
        const a=(u-.5)*(.604-.148*t)+.041*Math.sin(4*t);
        return dress(a,t*.896,up);
      };
      panel(rows,21,0x812f25,(u,t)=>front(u,t,.041));
      for(const s of [-1,1]){
        for(const edge of [.36,.464])panel(rows,4,0xdeb377,
          (u,t)=>front(.5+s*(edge+.034*u),t,.059));
      }
      if(!field)for(let j=0;j<9;j++){
        for(const s of [-1,1]){
          panel([0,.5,1],5,0xe2bd87,(u,t)=>{
            const a=.499+s*(.166*(1-2*Math.abs(t-.5))+.038*u);
            return front(a,(j+.117+.741*t)/9,.066);
          });
        }
      }
      codex(kit);
      part('pilgrim');
      form([[0,.086,.09],[1.273,.106,.109],[3.845,.096,.118,.045],[5.309,.142,.134,.043],
        [6.841,.117,.136],[7.321,.167,.164],[7.558,.126,.126]],0x95502a,17,.044);
      for(const y of [.147,5.137,6.332,6.526,7.412])
        rod([0,y,0],[0,y+.172,0],.177,y<1?leather:0xbe7528,.164,14);
      oval(0,7.773,0,.322,.356,.282,0x906140,21);
      rod([0,7.484,0],[0,7.597,0],.248,gold,.233,18);
    }
  }
  if(merchant){
    part('staff');
    form([[0,.097,.089],[.372,.105,.097],[.426,.106,.109,0,0,0xb6762b],
      [.501,.104,.114],[1.736,.099,.111],[3.177,.119,.134,.031],
      [4.821,.113,.129],[5.438,.117,.145],[5.537,.136,.137],
      [6.239,.119,.134],[6.416,.147,.145],[6.649,.133,.141]],0x95502a,17,.021);
    for(const q of [5.343,5.459,6.316,6.498])rod([0,q,0],[0,q+.091,0],.155,0xb6762b,.171,13);
    oval(0,6.747,0,.183,.224,.181,gold,16);
  }
  part('cape');
  const length=monk?6.392:merchant?5.817:rider?3.374:6.374;
  const cut=(u,h)=>{
    const x=2*u-1,w=1.296+(monk?.904:.754)*h+.138*Math.sin(Math.PI*h);
    const ripple=Math.cos(27*u+h*2.497)+.37*Math.sin(u*43-h*4.08);
    const rag=type==='scout'?Math.sin(u*103)*.286+Math.sin(u*51)*.198:.109*Math.sin(17*u+.26);
    const p=vec(x*w+.094*ripple*h,-h*length+.322*x*x+.147*Math.sin(7*u+h*3)+rag*h**7,
      -.19-.949*h+.419*x*x+.154*ripple-.291*Math.sin(h*Math.PI));
    if(rider){
      p.z-=.218*h+.379*x*x*h+.154*x*x;
      p.y+=.089*x*x*h-.152*h;
      p.x*=.929;
    }
    if(merchant){
      p.x*=1+.281*h;
      p.y+=.339*x*h;
      p.z-=.443*h+.294*x*x*h-.13*ripple;
      p.x-=.345*h;
      p.z+=.221*Math.sin(3*Math.PI*x-1.173*h)*h;
    }
    p.tint=.924+.212*ripple;
    return p;
  };
  panel([1,.966,.901,.793,.668,.531,.421,.329,.264,.15,.09,0],65,cloth,cut);
  panel([.977,.948],28,monk||rider||merchant?gold:0x99a567,(u,h)=>cut(u,h).add(vec(0,0,-.022)));
  if(merchant){
    for(const y of [.853,.927])panel([y,y+.019],65,0xc68c37,
      (u,h)=>cut(u,h).add(vec(0,0,-.038)));
    if(!field)for(let j=0;j<24;j++)for(const s of [-1,1]){
      panel([0,.5,1],5,0xe6ad53,(u,t)=>cut((j+t)/24,
        .897+.024*s*(1-2*Math.abs(t-.5))+.011*u).add(vec(0,0,-.043)));
    }
  }
  if(!field&&rider){
    panel([.911,.923],60,0x397271,(u,h)=>cut(u,h).add(vec(0,0,-.023)));
  }
}
