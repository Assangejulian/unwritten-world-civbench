import * as T from './vendor/three/three.module.js';

const v=(...x)=>new T.Vector3(...x);
const leather=0x553224,ox=0x3c241d,seam=0x966044,sole=0x281c18,bronze=0xaf753d;

// Heel, arch and toe use separate widths. The inside follows the big toe,
// while the outside tapers back to the heel and curls off the ground.
function last(p,a,s){
  const x=Math.sin(a),z=Math.cos(a);
  const support=T.MathUtils.smoothstep(p.z,-.27,.652);
  p.x*=1+.127*z-.063*Math.sin(2*a)*s;
  p.x-=s*.031*support;
  p.y+=.069*T.MathUtils.smoothstep(p.z,.671,1.04)+
    .029*Math.exp(-((p.z-.04)**2/.028))*(1-.6*s*x);
  p.tint=(.831+.177*Math.cos(3*a+.27))*(.931+.169*support);
}

function shoes({part,form,rod,panel,oval,strand,field},s,type,skin){
  const sandal=type==='warrior'||type==='spearman',thin=type==='missionary'||type==='trader';
  const c=type==='settler'?0x75412a:type==='scout'?0x492e23:type==='swordsman'?0x3e2b25:leather;
  part('shoe'+s);
  const scale=sandal?.78:thin?.893:1;
  form([[.007,.339,.686,.254],[.042,.369,.726,.249],[.102,.361,.731,.25,0,0x513222],
    [.126,.371,.735,.25,0,seam],[.153,.368,.723,.25,0,0x70442c],
    [.178,.345,.714,.248,0,sole]],sole,35,0,null,null,(p,a)=>{
    p.y*=scale;
    last(p,a,s);
  });
  if(sandal){
    const upper=type==='warrior'?0x70442c:0x553224;
    form([[.115,.31,.558,.18],[.182,.337,.58,.168],[.247,.324,.535,.158],
      [.331,.294,.446,.077],[.444,.267,.358,-.024],[.581,.249,.294,-.03],
      [.768,.233,.264,-.019]],0x674028,27,0,null,null,(p,a)=>last(p,a,s));
    for(let j=0;j<5;j++){
      const x=s*[-.267,-.103,.044,.174,.293][j],z=[.784,.8,.782,.745,.695][j];
      const w=[.093,.079,.077,.073,.066][j];
      oval(x,.219,z,w,.086,.178-j*.011,skin,12);
      if(!field)oval(x,.288,z+.089-.014*j,w*.585,.015,.056,0xd49b72,8);
    }
    // An open toe, a cut-out instep and a high heel under the greave.
    const vamp=(u,t,off=0)=>{
      const a=(u-.5)*3.327,mid=Math.cos(a);
      const length=.71-.984*t+.034*s*Math.sin(a);
      const w=.383-.035*t-.119*t**7-.017*Math.cos(6.283*t);
      const arch=.199+.196*t+.171*Math.exp(-(((t-.713)/.206)**2));
      const p=v((w+off)*Math.sin(a)-.023*s,.133+(arch+off)*mid,length);
      p.tint=.877+.167*mid-.151*Math.cos(t*7.914)+.079*Math.cos(a*4+s*t);
      return p;
    };
    // The crossed leather bands have a visible rounded edge at either side.
    for(const [a,b] of [[0,.156],[.196,.337],[.408,.533],[.587,.946]]){
      panel([a,a+.017,(a+b)/2,b-.018,b],27,upper,(u,t)=>vamp(u,t,.02));
      if(!field)panel([a,a+.02],27,seam,(u,t)=>vamp(u,t,.029));
    }
    for(const k of [-1,1]){
      const line=(u,t,off=0)=>{
        const f=.5+k*(.498-.891*t);
        return vamp(f,.102+.608*t+.101*u,.039+.014*Math.sin(u*Math.PI)+off);
      };
      panel([0,.156,.29,.43,.538,.686,.804,.931,1],8,k>0?ox:leather,(u,t)=>line(u,t));
      if(!field)for(const side of [.051,.882]){
        panel([0,.262,.49,.71,.877,1],3,0x83503a,(u,t)=>line(side+.05*u,t,.013));
      }
      for(const t of [.077,.31]){
        const p=vamp(.5+.39*k,t+.042,.049);
        oval(p.x,p.y,p.z,.029,.028,.035,bronze,8);
      }
    }
    form([[.446,.298,.337,-.029],[.49,.331,.367,-.028],
      [.557,.328,.354,-.028],[.605,.317,.355,-.028,0,upper],
      [.679,.317,.329,-.023],[.707,.298,.31,-.022,0,seam]],ox,26);
    form([[.534,.332,.362,-.027],[.552,.333,.368,-.024],
      [.573,.33,.361,-.021]],type==='warrior'?bronze:seam,25);
  }else{
    form([[.133,.344,.704,.245],[.168,.359,.711,.243],[.231,.351,.692,.24],
      [.293,.348,.676,.223],[.338,.336,.644,.204],[.391,.324,.577,.148],
      [.434,.316,.514,.102],[.511,.297,.428,.019],[.602,.274,.376,-.036],
      [.644,.293,.356,-.029],[.697,.281,.331,-.029],[.816,.254,.306,-.034]],
      c,32,0,null,null,(p,a)=>{
        last(p,a,s);
        p.y+=.061*Math.cos(a)*Math.exp(-((p.y-.47)**2/.032));
        p.tint*=.975+.13*Math.sin(34*p.y+3*Math.sin(a)-.51*s)+.144*Math.cos(a);
      });
    // A scuffed toe cap, raised welt, throat and heel counter.
    const welt=(u,t)=>{
      const a=(u-.5)*3.676;
      const p=v((.369-.014*t)*Math.sin(a),.189+.122*t+.052*Math.cos(a*t),
        .229+(.753-.081*t)*Math.cos(a));
      last(p,a,s);return p;
    };
    panel([0,.7,1],29,c,welt);
    panel([.913,1],29,0x83503a,(u,t)=>welt(u,t).add(v(0,.006,.006)));
    if(!field){
      for(let j=0;j<14;j++){
        const a=j/14;
        rod(welt(a,.112).toArray(),welt(a+.041,.117).toArray(),.008,seam,.009,5);
      }
      for(const k of [-1,1]){
        strand([[k*.319,.236,.417,.022],[k*.273,.417,.326,.021],
          [k*.216,.581,.248,.025],[k*.174,.68,.229,.021]],ox,6,.761);
        for(let i=0;i<3;i++){
          const y=.461+.048*i,z=.572-.127*i;
          strand([[k*.192,y-.046,z,.016],[0,y+.027,z-.049,.019],
            [-k*.167,y+.044,z-.124,.017]],i===1?leather:seam,7);
        }
      }
    }
    form([[.584,.282,.374,-.041],[.63,.329,.394,-.05],
      [.691,.298,.356,-.033],[.763,.337,.362,-.036],[.792,.294,.328,-.043]],c,23,.026,
      null,null,(p,a)=>{p.y+=.035*Math.sin(a+s);});
  }
}

// Height is a fraction of the knee-to-ankle length, so the fluting and
// straps stay on the calf when a pose bends or stretches the lower leg.
function greaves({panel,form,oval,field},s,type){
  const raw=type==='spearman';
  const bands=raw?[[-.862,.322],[-.614,.344],[-.349,.404]]:[[-.823,.322],[-.316,.412]];
  for(const [h,r]of bands){
    form([[h-.038,r,r*1.135,-.038],[h-.016,r+.026,r*1.18,-.042],
      [h+.023,r+.013,r*1.159,-.04],[h+.031,r,r*1.132,-.039,0,seam]],leather,21,.011);
    if(!field)oval(s*(r+.022),h,.026,.032,.034,.072,bronze,8);
  }
  const shield=(u,t,extra=0)=>{
    const x=2*u-1,a=x*(raw?1.677:1.986);
    const r=(.318+.117*T.MathUtils.smoothstep(t,.012,.708)-.027*t**14)+extra;
    const y=-.904+.719*t+.034*(1-t)*x*x+(raw?.068:.121)*(1-x*x)*t*t;
    const peak=.073*Math.max(0,Math.cos(a))**13;
    const ripple=.012*Math.cos(11*a);
    const p=v(r*Math.sin(a),y,-.021+r*1.16*Math.cos(a)+peak+ripple);
    p.tint=.916+.195*Math.sin(8*a)+.291*Math.cos(4*a+1.945*t)+.221*Math.cos(a*2);
    return p;
  };
  const levels=[0,.083,.196,.354,.517,.658,.77,.858,.933,1];
  panel(levels,29,raw?0x68412b:type==='horseman'?0x91502b:0x867047,(u,t)=>shield(u,t));
  for(const [a,b]of [[0,.051],[.967,1]]){
    panel([a,b],29,raw?0x956843:0xb6762b,(u,t)=>shield(u,t,.013));
  }
  if(!field){
    panel(levels,7,raw?0x956843:0xb6762b,(u,t)=>shield(.488+.024*u,t,.011));
    for(const edge of [0,.96])panel(levels,4,bronze,(u,t)=>shield(edge+u*.04,t,.011));
    for(const t of [.093,.897])for(const u of [.052,.946]){
      const p=shield(u,t,.024);oval(p.x,p.y,p.z,.022,.019,.03,bronze,8);
    }
    for(let i=0;i<5;i++)for(let side of [-1,1]){
      const patch=(u,q)=>{
        const t=.178+i*.123+.122*u+.017*q;
        return shield(.5+side*(.024+.311*u),t,.009);
      };
      panel([0,1],10,raw?0x9a704a:0xb5722b,patch);
    }
  }
}

function bootLeg({form,rod,oval,strand,field},s,type){
  const worker=type==='builder',satchel=type==='settler',iron=type==='swordsman';
  const dye=worker?0x4b3025:satchel?0x6a3e2a:iron?0x433029:0x452d24;
  const top=worker?-.325:satchel?-.18:iron?-.092:-.244;
  const creases=worker||satchel||iron?6:4;
  for(let i=0;i<creases;i++){
    const h=-.928+i*(top+.886)/creases,w=.296+.023*i;
    const tilt=.021*Math.cos(2*i+.414*s);
    form([[h-.034,w,w*1.105,-.038],[h,w+.023,w*1.233,-.057],
      [h+.061,w+.034,w*1.216,-.036],[h+.113,w+.007,w*1.107,-.05],
      [h+.15,w,w*1.074,-.038]],dye,24,.026,null,null,(p,a)=>{
      p.y+=tilt*.943*Math.sin(2*a+1.42*i)+.036*Math.sin(a+.78*i);
      p.tint=.892+.229*Math.cos(37*(p.y-h-.063))+.103*Math.cos(5*a+i);
    });
  }
  const turn=satchel?.266:iron?.217:.103;
  form([[top-turn,satchel?.471:.418,satchel?.503:.464,-.049],
    [top-turn+.024,satchel?.498:.451,satchel?.529:.493,-.047],
    [top-.039,.439,.482,-.036],[top-.009,.454,.499,-.039],
    [top,.416,.445,-.041,0,leather]],satchel?0x9a5830:iron?0x805134:leather,29,.017,
    null,null,(p,a)=>{p.y+=.043*Math.sin(a+.34*s);});
  if(satchel){
    form([[top-.276,.495,.549,-.039],[top-.251,.511,.57,-.037],
      [top-.214,.501,.548,-.034],[top-.076,.469,.53,-.031],
      [top-.018,.482,.548,-.035],[top+.006,.457,.516,-.034,0,0x493125]],
      0x8b4828,31,.013,null,null,(p,a)=>{
        p.y+=.037*Math.sin(a+s*.78);
        p.tint=.872+.193*Math.cos(4*a+3*p.y)+.162*Math.sin(9*a+p.y);
      });
  }
  if(!field){
    for(const h of [top-.058,-.748]){
      const r=h<-.611?.369:.431;
      form([[h-.029,r+.011,r*1.18,-.041],[h+.018,r+.016,r*1.19,-.038]],
        iron?0x926240:ox,22,.014,null,null,(p,a)=>{p.y+=.03*Math.sin(a+.34*s);});
      oval(s*r,h+.023,.079,.049,.045,.064,iron?bronze:seam,8);
    }
    if(iron){
      // A folded cuff has its own thickness, with the end of the wrap
      // tucked into the outside edge rather than a straight tube.
      for(const [h,c] of [[top-.201,ox],[top-.053,0x956843],[top-.133,0xad875b]]){
        form([[h-.01,.445,.483,-.054],[h,.462,.513,-.046],
          [h+.016,.468,.527,-.047],[h+.029,.454,.498,-.052]],c,30,.006,null,null,
          (p,a)=>{p.y+=.036*Math.sin(a*s+.271)+.017*Math.sin(4*a);});
      }
      for(let i=0;i<9;i++){
        const a=(i-4)*.316;
        oval(.469*Math.sin(a),top-.128+.036*Math.sin(a*s+.271)+.017*Math.sin(4*a),
          -.047+.529*Math.cos(a),.026,.014,.029,i%2?0x553224:0xb6762b,7);
      }
    }
    if(!satchel)for(let j=0;j<(worker?5:4);j++){
      const h=-.742+j*.078,z=.337+.024*j;
      for(const k of [-1,1]){
        strand([[k*.178,h,z,.015],[0,h+.036,z+.049,.016],
          [-k*.146,h+.062,z+.012,.014]],leather,7);
        rod([k*.163,h,z],[k*.169,h,z+.014],.025,seam,.022,6);
      }
    }
  }
}

export function legs(kit,s,type){
  const {part,form,skin:bridge}=kit;
  const calf=part('calf'+s,-1);
  const robes=type==='missionary'||type==='trader';
  const bare=type==='warrior'||type==='spearman';
  const skin=type==='warrior'?0xb57345:type==='spearman'?0xbc7544:0xc28052;
  if(robes){
    form([[-1.064,.243,.282],[-.934,.271,.307],[-.761,.272,.286],
      [-.524,.318,.337],[-.474,.314,.341,0,0,seam]],ox,17);
    if(type==='trader'){
      form([[-.853,.301,.325],[-.805,.314,.34],[-.742,.448,.429],
        [-.635,.508,.496],[-.516,.48,.491],[-.342,.442,.467],
        [-.083,.418,.416],[.138,.382,.401]],0xc19568,23,.048,null,null,
        (p,a)=>{p.y+=.039*Math.sin(3*a+6*p.y);});
      for(const y of [-.766,-.832,-.896]){
        form([[y,.342,.361],[y+.022,.361,.378],[y+.047,.341,.361]],
          0x70442c,19,.011,null,null,(p,a)=>{p.y+=.048*Math.sin(a+11*y);});
      }
    }
    part('thigh'+s);
    if(type==='missionary'){
      // Narrow inner trousers connect the boots inside the bell of the robe.
      bridge(calf,[[-1.688,.233,.236],[-1.563,.264,.282],[-1.316,.277,.297],
        [-1.105,.291,.314],[-.964,.296,.318],[-.742,.308,.337],[-.481,.329,.364],
        [-.181,.364,.411],[.057,.399,.421]],0x514137,18,.027);
    }
  }else{
    form([[-1.049,.247,.276],[-.967,.268,.318,-.022],[-.849,.261,.309,-.024],
      [-.777,.279,.314,-.025],[-.599,.316,.368,-.042],[-.436,.371,.397,-.056],
      [-.324,.388,.426,-.063],[-.224,.35,.377,-.032]],bare?skin:ox,26,.009);
    if(bare||type==='horseman')greaves(kit,s,type);
    else bootLeg(kit,s,type);
    part('thigh'+s);
    if(type==='horseman'){
      // The split linen overskirt lies on the lifted thigh, following the
      // same bend as the knee. Its hanging edge curls below the seat.
      const fold=(p,a)=>{
        const wave=Math.sin(4*a+8*p.y);
        p.y+=.04*wave-.107*Math.max(0,s*Math.sin(a))*T.MathUtils.smoothstep(-p.y,.26,.63);
        p.tint=.947+.147*wave+.132*Math.cos(7*a-2*p.y);
      };
      form([[-.614,.554,.608],[-.574,.579,.612],[-.538,.554,.596],
        [-.492,.539,.581],[-.413,.578,.621],[-.311,.553,.619],
        [-.213,.571,.626],[-.13,.547,.613],[-.017,.517,.591],[.076,.451,.536]],
        0xf2ddba,32,.029,null,null,fold);
      form([[-.606,.564,.615],[-.591,.581,.626]],0xbd9362,32,.021,null,null,fold);
    }
    const leg=bare||type==='builder';
    const pants=leg?skin:type==='scout'?0x544f3e:type==='settler'?0x686039:
      type==='horseman'?0x48281a:0x514137;
    bridge(calf,[[-1.323,.312,.346,-.049],[-1.237,.344,.363,-.031],
      [-1.154,.371,.391,-.017],[-1.089,.352,.369,.012],[-1.033,.349,.401,.031],
      [-.984,.369,.417,.057],[-.933,.391,.419,.052],[-.899,.399,.412,.039],
      [-.853,.42,.451,.026],[-.781,.426,.471],[-.736,.45,.472,-.012],
      [-.616,.466,.497,-.021],[-.579,.475,.528,-.036],[-.423,.511,.554,-.037],
      [-.22,.52,.574,-.023],[-.017,.514,.536],[.098,.433,.472]],pants,29,leg?0:.029,
      (p,a)=>{
        const knee=Math.exp(-((p.y+.971)**2/.009));
        const quad=Math.exp(-((p.y+.573)**2/.062));
        const fold=Math.exp(-((p.y+.799)**2/.046));
        if(bare||type==='swordsman'||type==='settler'||type==='builder'||type==='scout'){
          const tuck=T.MathUtils.smoothstep(p.y,bare||type==='swordsman'?-.583:-.69,-.139);
          p.x*=1-.301*tuck;p.z*=1-.347*tuck;
        }
        if(leg){
          p.z+=.074*Math.max(0,Math.cos(a))**4*quad+.047*knee*Math.max(0,Math.cos(a))**6;
          p.x+=s*(.047*quad-.022*knee);
          p.tint=.897+.177*Math.cos(2.3*a+.216)+.098*knee+.156*quad;
        }else{
          p.y+=.056*Math.sin(2*a+s+p.y*5)*fold;
          p.x+=s*.048*fold;
          p.tint=.913+.119*Math.cos(a-.478)+fold*.157*Math.sin(24*p.y+2*a);
        }
      });
  }
  shoes(kit,s,type,skin);
}
