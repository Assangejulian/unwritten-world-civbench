import * as T from './vendor/three/three.module.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const leather=0x50291c,oak=0x95502a,umber=0x61301f,brass=0xd59839,gold=0xeab45a;
const linen=0xf2dbab,russet=0xb04124,wine=0x802638,navy=0x244558,blue=0x357d89;
const slate=0x5a5b5b,silver=0xb7c3bb,ivory=0xffe3ac,fur=0xb47b46;

const uniforms={
  warrior:{coat:0x683f27,dye:0x926330,trim:0xbe7528,accent:0xe6ad53},
  spearman:{coat:0xe0c796,dye:0xdfcaa6,trim:0x85422a,accent:0xad6a32},
  swordsman:{coat:slate,dye:0x7d2e20,trim:0xad6a32,accent:wine}
};
export const infantry=type=>Object.hasOwn(uniforms,type)?uniforms[type]:null;

const tau=2*Math.PI,{sin,cos,abs}=Math;
const range=n=>Array.from({length:n+1},(_,i)=>i/n);

function comb({panel,strand,field},dye,role,rider){
  const size=role?.43:.497;
  const sample=(u,h,s)=>{
    const w=.119+.022*h+.014*cos(31*u-2*h);
    if(rider){
      const a=u*2.548-.643,r=.702+size*h;
      const back=.362*u**3;
      // The comb is anchored at the dome, then sweeps into a tapered
      // horsehair tip behind the nape. Keep the bronze rim on the dome.
      const tip=T.MathUtils.smoothstep(u,.536,1);
      const loose=.556*tip*tip;
      const lift=.019*sin(124*u)*h+.051*sin(18*u)*tip;
      const y=.668+r*cos(a)-back-.229*tip+.378*tip*h-.029*tip+lift;
      const z=-.13-1.093*r*sin(a)-.197*h-loose*(.651+.719*h);
      return v(s*w*(1-.596*tip),y,z);
    }
    // The bronze spine follows the crown. The cut of the horsehair has
    // its own silhouette, ending in a swept point just above the nape.
    const angle=-.793+2.467*u,tip=T.MathUtils.smoothstep(u,.606,1);
    const y=.675+.712*cos(angle)-.331*tip;
    const z=-.097-.755*sin(angle)-.207*tip;
    const arc=-.559+2.237*u;
    const edge=.727+1.277*cos(arc)-.453*tip;
    const forward=-.071-1.287*sin(arc)-.253*tip*tip;
    const spread=(role?.781:1)*h;
    const tint=.017*sin(u*99)+.012*cos(u*188-1.04*h);
    return v(s*w*(.946-.427*tip),T.MathUtils.lerp(y,edge+tint,spread),
      T.MathUtils.lerp(z,forward,spread));
  };
  for(const s of [-1,1]){
    const rows=range(field?4:13);
    panel(rows,field?40:78,dye,(u,h)=>{
      const p=sample(u,h,s);
      p.tint=.679+.557*h+.214*sin(134*u+2*h)+.119*cos(233*u-6*h);return p;
    });
    panel([-.014,.051,.114,.166],37,0xb6762b,(u,h)=>sample(u,h,s*1.116));
    for(const f of [.021,.16])strand(range(33).map(u=>[...sample(u,f,s*1.138),.016]),gold,6);
  }
  panel([-1,0,1],48,dye,(u,s)=>sample(u,1,s));
  for(const u of [0,1])panel(range(5),6,dye,(k,h)=>sample(u,h,k*2-1));
  if(!field){
    for(let i=0;i<47;i++){
      const u=(i+.416)/47;
      for(const s of [-1,1]){
        strand(range(9).map(t=>{
          const p=sample(u+.012*sin(t*3.267+i),.154+.895*t,s*1.029);
          return [...p,.006+.011*sin(Math.PI*t),.786+.29*cos(i*4.811)];
        }),dye,5,.46,[s,.328,0]);
      }
    }
  }
}

export function helm(kit,type,role){
  const {form,panel,strand,oval,field}=kit;
  const steel=type==='swordsman',rider=type==='horseman',linen=type==='spearman';
  const hue=steel?0x757779:linen?0xac713b:0xb47b33;
  const dark=steel?0x373837:0x6f421d;
  const bright=steel?silver:gold;
  const lift=a=>.039*cos(a)+.019*cos(2*a)-.028*sin(4*a)**2;
  function cap(p,a,j){
    p.y+=lift(a)*(1-Math.min(1,j/7));
    p.z-=.067*Math.max(0,p.y-.972);
    p.tint=.776+.243*sin(5.374*p.y+.662*a)**2+.112*cos(4*a+.889*p.y);
  }
  const crown=linen?[[.581,.542,.616],[.717,.556,.628],[.976,.49,.531,-.014],
    [1.266,.357,.397,-.013],[1.456,.218,.247,-.02],[1.558,.112,.131,-.02],
    [1.582,.058,.075,-.03],[1.703,.019,.022,-.033]]:
    steel?[[.576,.553,.629],[.712,.582,.654],[.874,.55,.639,-.013],
      [1.046,.476,.579,-.016],[1.174,.388,.463,-.027],
      [1.315,.266,.312,-.043],[1.441,.093,.131,-.056],[1.501,.028,.035,-.061]]:
    [[.576,.553,.614],[.689,.583,.66],[.816,.593,.669,-.016],
     [.956,.554,.641,-.03],[1.098,.492,.587,-.033],[1.212,.408,.477,-.033],
     [1.309,.258,.335,-.039],[1.342,.132,.181,-.032],[1.356,.037,.056,-.026]];
  form(crown,hue,43,.004,null,null,cap);
  form([[.556,.556,.636],[.597,.587,.675],[.661,.594,.673]],dark,42,.004,null,null,cap);
  form([[.586,.582,.673],[.609,.609,.704],[.651,.594,.686],
        [.703,.607,.695,0,0,bright],[.727,.601,.681]],hue,43,.004,null,null,cap);
  if(!field){
    for(let i=-9;i<=9;i++){
      const a=.223*i;
      oval(.61*sin(a),.656+lift(a),.704*cos(a),.021,.022,.021,bright,7);
    }
    for(let k=0;k<2;k++)strand(range(42).map(t=>{
      const a=t*tau;
      return [.603*sin(a),.605+.081*k+lift(a),.703*cos(a),.011];
    }),bright,6);
  }
  if(steel){
    // The coif descends behind the jaw and flares over the collar.
    const curtain=(u,t,extra=0)=>{
      const q=1.088+(tau-2.176)*u;
      const w=.546+.092*t+.012*cos(q*19+2*t)+extra;
      const depth=.587+.127*t+.094*t*t+extra;
      const p=v(w*sin(q),.691-t*(.751-.167*cos(q))-.049*t*sin(8*q),
        depth*cos(q)-.057-.099*t);
      p.tint=.794-.191*t+.146*sin(14*q+2*t);return p;
    };
    panel(range(11),59,0x696968,(u,t)=>curtain(u,t));
    for(const t of [.948,1])strand(range(48).map(u=>[...curtain(u,t,.021),.024]),dark,6);
    for(let i=0;i<4;i++){
      const q=i*Math.PI/2;
      strand(crown.slice(1).map(([y,w,d,z=0])=>[
        (w+.023)*sin(q),y,(d+.021)*cos(q)+z,.022+.021*(y-.561)]),hue,7);
    }
    oval(0,1.471,-.064,.062,.093,.067,0x867c61,11);
  }
  if(linen)return;
  for(const side of [-1,1]){
    const edge=(u,t)=>{
      const arch=sin(Math.PI*t),q=(rider?.961:steel?.902:.864)+(.281-.267*arch)*t+
        (steel?.826:rider?.779:.893)*u+.029*cos(6*t)+.058*t*t;
      const w=(steel?.607:.544)+.038*arch-.092*t*t+.048*(1-u);
      return v(side*w*sin(q),.651-(steel?.817:rider?.642:.704)*t+.114*u+.026*cos(q*3),
        (.718-.149*t+.043*arch)*cos(q)-.021);
    };
    panel(range(field?6:16),19,hue,(u,t)=>{
      const p=edge(side<0?u:1-u,t);
      p.tint=.637+.373*sin(u*Math.PI)**.64+.049*cos(t*9);return p;
    });
    for(let j=0;j<2;j++)strand(range(17).map(t=>[...edge(.044+.895*j,t),.022]),j?dark:bright,6);
    strand(range(16).map(u=>[...edge(u,.987),.02]),dark,6);
    const b=edge(.524,.164);
    oval(b.x+.031*side,b.y,b.z,.048,.111,.109,dark,12);
    oval(b.x+.052*side,b.y,b.z,.043,.084,.089,bright,13);
    if(!field)for(let i=0;i<6;i++){
      const p=edge(.197,.133+i*.146);
      oval(p.x+.008*side,p.y,p.z+.023,.019,.019,.018,bright,7);
    }
    if(!field&&!steel){
      const line=(u,t)=>edge(.248+t*.184+.019*u,.254+t*.666);
      panel(range(9),4,dark,line);
      for(let h=0;h<3;h++){
        const p=edge(.595,.347+.06*h);
        oval(p.x+.023*side,p.y,p.z,.033,.017,.019,dark,8);
      }
    }
    strand(range(14).map(t=>{
      const a=t*1.354;
      return [.594*side*sin(a),.761+.046*sin(a*3.991)-.061*t,
              .712*cos(a)-.029,.026+.016*sin(t*Math.PI)];
    }),bright,8);
  }
  if(steel){
    strand([[0,.934,.631,.058],[0,.773,.686,.079],[0,.675,.701,.087],
            [0,.583,.717,.043],[0,.418,.732,.038],[0,.321,.749,.053],
            [0,.278,.726,.029]],hue,9,.609);
    strand([[0,.823,.711,.024],[0,.661,.752,.025],[0,.527,.747,.016],
            [0,.351,.768,.013],[0,.299,.775,.007]],bright,7);
  }
  if(rider||type==='warrior'){
    comb(kit,role===1?wine:rider?0x13646a:0x7c130e,role,rider);
  }
}

export function infantryHead(kit,type,role){
  const {rod,form,oval}=kit;
  if(type==='warrior'&&role===2){
    form([[.603,.53,.66],[.672,.569,.69],[.84,.572,.692,0,0,russet],
      [.916,.535,.654]],role?umber:russet,27,.017,null,null,(p,a)=>{p.y+=.069*Math.sin(a-.34);});
    oval(0,.764,.693,.108,.102,.055,gold);
    if(role!==1){
      oval(.021,1.279,-.282,.273,.234,.28,leather,13);
      for(let j=0;j<5;j++)rod([0,1.383,-.222],[(j-2)*.079,1.674-.149*Math.cos(j),-.647],.093,umber,.031);
      rod([0,1.334,-.266],[0,1.42,-.314],.234,russet,.239,12);
    }
    for(const s of [-1,1])for(let j=0;j<4;j++)
      oval(s*(.464+.038*Math.sin(j*2)),.543-.174*j,-.143-.059*j,.123,.166,.131,j===3?brass:leather);
    return;
  }
  helm(kit,type,role);
}

export function infantryCoat({form,rod,panel,strap,oval,part,strand,field},type,role){
  const {dye,trim,accent}=infantry(type),club=type==='warrior',iron=type==='swordsman';
  if(club&&role!==2){
    const body=(u,t,b=0)=>{
      const a=(u-.5)*tau;
      const crest=sin(2.771*Math.min(.583,t))**.858;
      const span=.954+.296*crest-.612*t**10;
      const h=.862+t*2.598+.085*cos(a*3)*t-.263*t*t*sin(a)**2;
      const front=Math.max(0,cos(a)),ridge=cos(5.582*t+1.108);
      const pec=Math.exp(-(((abs(a)-.51)/.434)**2+((t-.68)/.163)**2));
      const fold=Math.exp(-(((abs(a)-.36)/.419)**2+((t-.287)/.266)**2));
      const roll=.034*sin(t*41+2.71*cos(2*a))*fold;
      const y=h+.041*ridge*front;
      const d=.745+.115*crest+.102*pec+.021*sin(11*a+3*t)-.346*t**11;
      const p=v((span+b)*sin(a),y,(d+.067*pec+roll+b)*cos(a));
      p.tint=.762+.231*pec+.136*sin(a*7+1.117*t)**2+.121*cos(9*t-a)+.091*ridge+roll;
      return p;
    };
    const strip=(a,b,hue,offset=.021)=>panel([a,(a+b)/2,b],58,hue,(u,t)=>body(u,t,offset));
    panel(range(field?21:51),86,0x805032,(u,t)=>body(u,t));
    for(const end of [.047,.153,.231,.953]){
      strip(end-.038,end,leather,.047);
      strip(end-.013,end,0xa47534,.066);
    }
    for(const s of [-1,1]){
      const lap=(u,t)=>{
        const w=1.035-.513*t+.276*sin(Math.PI*t);
        const x=.034+.111*u+w-.077*(1-t);
        const a=Math.asin(Math.min(.93,x/1.391))*s;
        return body(.5+a/tau,.082+.824*t,.036+.034*sin(Math.PI*u)+.086*t**5);
      };
      panel(range(26),9,0x50291c,lap);
      if(!field)for(const d of [0,1])strand(range(21).map(t=>[...lap(d,t),.016]),0xb86a34,6);
      const crossing=(u,t)=>{
        const a=s*(1.064*t+.104*u),h=.313+.551*t-.018*sin(t*Math.PI)+.066*u;
        return body(.5+a/tau,h,.041+.037*sin(u*Math.PI));
      };
      panel(range(23),8,s===1?0x70442c:0x48281a,crossing);
      for(const d of [0,1])strand(range(21).map(t=>[...crossing(d,t),.013]),0xab7140,6);
      if(!field)for(let i=0;i<8;i++){
        const p=crossing(.541,(i+.53)/8);
        oval(p.x,p.y,p.z,.022,.024,.024,brass,7);
      }
      const button=crossing(.487,.711);
      oval(button.x,button.y,button.z,.097,.099,.096,0x906140,11);
      oval(button.x,button.y,button.z+.037,.088,.083,.086,0xbe7528,13);
      if(!field){
        // The inner crease of the breastplate meets the shoulder straps.
        const inset=t=>body(.5+s*(.025+.101*t),.553+.112*t-.045*sin(Math.PI*t),.014);
        strand(range(18).map(t=>[...inset(t),.015]),0x523021,6);
        for(let j=0;j<4;j++){
          const p=body(.5+s*(.051+.033*j),.196,.051);
          oval(p.x,p.y,p.z,.039,.043,.042,brass,7);
        }
      }
      const flap=(u,t)=>{
        const a=-1.384+t*2.697,w=.736+.203*cos(a)+.408*u;
        const p=v(s*w,2.771+.651*cos(a)+.043*sin(u*Math.PI),.747*sin(a)-.038);
        p.tint=.747+.227*cos(9*u-3*t);return p;
      };
      panel(range(21),9,leather,flap);
      for(const d of [0,1])strand(range(21).map(t=>[...flap(d,t),.032]),0xa57238,6);
      if(!field)for(let j=0;j<8;j++){
        const p=flap(.778,(j+.52)/8);
        oval(p.x,p.y+.027,p.z+.017,.044,.048,.041,0xbe7528,8);
      }
    }
    // The painter carries the top strap diagonally down across the waist.
    const diagonal=(u,t)=>body(.321+.347*t,.129+.314*t+.062*u,.081+.032*sin(u*Math.PI));
    panel(range(28),11,0x492e23,diagonal);
    for(const d of [0,1])strand(range(28).map(t=>[...diagonal(d,t),.017]),0x926240,6);
    for(let i=0;i<11;i++){
      const p=diagonal(.414,(i+.43)/11);
      oval(p.x,p.y,p.z,.027,.028,.026,0xb6762b,7);
    }
    form([[3.113,.851,.689],[3.167,.766,.664],[3.257,.701,.632],[3.48,.481,.49]],0x61301f,31,.019);
    form([[.814,1.067,.839],[.903,1.093,.83],[.985,1.061,.812]],0x6f421d,28,.007);
  }else if(club){
    for(const s of [-1,1])strap([[s*.827,3.227,.272],[s*.683,2.683,.731],
      [0,1.956,.779],[-s*.662,.837,.487]],.117,leather);
    // Continuous hide under two staggered rows of tufts. A few longer
    // locks at the outside carry the slope of the shoulders into the arms.
    form([[2.522,1.199,.907],[2.801,1.384,.912],[3.112,1.333,.793],
      [3.361,.841,.66],[3.528,.536,.457]],0x745039,38,.052,null,null,
      (p,a,j)=>{p.y+=(.144*Math.sin(a)-.188*Math.cos(a))*(1-j/4);});
    for(let row=field?1:0;row<2;row++)for(let i=0;i<28;i++){
      const a=(i+.5*row)*Math.PI/14,x=Math.sin(a),z=Math.cos(a);
      const y=2.627+.217*x+.11*Math.sin(7*a)+row*.329;
      const w=1.438-row*.097,d=.949-row*.044;
      const tip=y-.226-.152*Math.sin(i*17+row);
      form([[tip,.024,.025,d*z+.055*x,w*x-.103*z],[y,.184,.139,d*z,w*x],
        [y+.242,.218,.176,(d-.052)*z,(w-.152)*x],[3.493,.083,.119,.486*z,.527*x]],
      [fur,0x9a6c43,0x745039,0xc19568][(i+row)%4],7,.063);
    }
    for(let j=-3;j<=3;j++){
      const a=j*.208;
      rod([.857*Math.sin(a),2.742+.357*a,1.002*Math.cos(a)],
        [.923*Math.sin(a),2.25+.53*Math.abs(a)+.357*a,1.063*Math.cos(a)],.093,ivory,.017);
    }
  }else if(iron){
    form([[-.029,.988,.731],[.377,1.067,.826],[1.072,1.037,.818],[1.747,1.118,.883,.029],
      [2.342,1.246,.896,.009],[2.771,1.344,.891],[3.044,1.272,.789],[3.206,1.094,.679],
      [3.462,.659,.557],[3.751,.543,.475]],0x767674,48,.017,null,null,
      (p,a)=>{
        const tension=sin(a*7+p.y);
        p.y+=.072*sin(a*3+p.y*.988);
        p.tint=.964+.135*tension+.081*cos(13*a-5*p.y);
      });
    strap([[.647,3.247,.559],[.563,2.946,.87],[.234,2.431,.956],[-.12,1.764,.941],
           [-.514,1.24,.812],[-.776,.708,.628]],.136,leather);
    strap([[.604,3.228,.576],[.519,2.949,.887],[.189,2.441,.969],[-.175,1.764,.948],
           [-.569,1.24,.816],[-.836,.708,.629]],.016,0x906140);
    for(let i=-2;i<=2;i++)oval(i*.053,2.166+i*.067,.987,.046,.067,.043,brass,7);
    form([[3.221,.907,.627],[3.333,.757,.638],[3.47,.642,.557],[3.695,.561,.461]],
      0x676565,32,.014);
    const collar=(u,t,extra=0)=>{
      const a=(2*u-1)*Math.PI,z=cos(a);
      const p=v((.996-.203*t+extra)*sin(a),3.124+.342*t-.237*Math.max(0,z)**3,
        (.751-.045*t+extra)*z+.079);
      p.tint=.773+.232*cos(31*u+6*t);return p;
    };
    panel(range(7),57,0x443b35,(u,t)=>collar(u,t));
    for(const y of [.023,.839])panel([y,y+.068],57,0x7b8281,(u,t)=>collar(u,t,.014));
    if(!field)for(let i=0;i<23;i++){
      const u=.267+i*.0212;
      const rim=range(6).map(t=>[...collar(u+.019*t,.304-.193*sin(Math.PI*t),.031),.018]);
      strand(rim,0x9e9f97,6);
    }
    for(let i=0;i<2;i++)rod([-.691,.961-i*.17,.691],[-.209,.96-i*.17,.841],.079,leather,.082);
  }else{
    // Lines of stitching draw the linen into shallow diamond pockets.
    const coat=(u,t,extra=0)=>{
      const a=(2*u-1)*Math.PI;
      const x=sin(a),z=cos(a),q=a*9.54,r=t*18.45+.573*x*x;
      const front=Math.max(0,z),shoulder=sin(1.941*t),bias=cos(8*a-3*t);
      const seam=Math.min(abs(sin(q+r)),abs(sin(q-r)));
      const puff=.042*(1-Math.exp(-117*seam*seam));
      const taper=.412*t**9;
      const w=1.004+.283*shoulder**2-taper+.077*t**4;
      const d=.746+.149*shoulder-.309*t**9;
      const p=v((w+puff+extra)*x,.545+2.87*t-.221*t**8*(x*x+front**3)+.036*bias,
                (d+puff+extra)*z+.047*front);
      p.tint=(.603+.417*seam+.132*bias+.214*(puff/.042))*(.951+.118*cos(4*a+t));
      return p;
    };
    panel(range(field?17:76),field?68:157,0xdfcaa6,(u,t)=>coat(u,t));
    // The V follows the neckline into the diagonal seam. A return down
    // the inside gives the collar a visible lining when viewed from above.
    const collar=(u,t)=>{
      const a=(2*u-1)*Math.PI;
      const p=coat(u,1-.14*Math.max(0,cos(a))**4-.081*t,.049);
      p.y+=.099*(1-t);
      return p;
    };
    panel(range(5),64,0x956843,collar);
    for(const y of [0,.87])panel([y,y+.113],64,0x553224,(u,t)=>{
      const p=collar(u,t);
      p.x*=1.013;p.z*=1.021;return p;
    });
    for(const h of [.079,.902,.966])panel([h,h+.021],52,h<.95?0x9d6b37:leather,(u,t)=>coat(u,t,.021));
    const seam=(u,t)=>coat(.366+.273*t+.036*u,.134+.835*t,.057+.017*sin(u*Math.PI));
    panel(range(29),11,0x542e1c,seam);
    for(const d of [0,1])strand(range(26).map(t=>[...seam(d,t),.018]),0xb37949,6);
    for(let i=0;i<7;i++){
      const p=seam(.493,.477+i*.047);
      oval(p.x,p.y,p.z,.037,.041,.038,brass,9);
    }
  }
  // The belt sits outside the skirt pleats even at the side seam.
  const belt=(u,t,extra=0)=>{
    const a=u*tau,front=Math.max(0,cos(a)),r=.034*sin(3*a+.536);
    const width=1.157-.057*t+.009*sin(14*a);
    const depth=.946-.059*t+.046*front;
    const p=v((width+extra)*sin(a),.451+.429*t+.112*r-.087*front,
      (depth+extra)*cos(a)+.018);
    p.tint=.804+.26*sin(5.44*t)+.123*cos(a*4+.423*t);return p;
  };
  panel(range(8),58,0x48281a,(u,t)=>belt(u,t));
  for(const y of [.022,.877]){
    panel([y,y+.081],58,0x926240,(u,t)=>belt(u,t,.016));
    if(!field)for(let j=0;j<42;j++){
      const a=j/42;
      const p=belt(a,y+.032,.027),q=belt(a+.012,y+.032,.027);
      rod(p.toArray(),q.toArray(),.008,0xb37949,.008,5);
    }
  }
  for(const s of [-1,1]){
    for(let i=1;i<7;i++){
      const p=belt(s*(.029+.061*i),.463,.022);
      oval(p.x,p.y,p.z,.036,.043,.043,iron?0x867c61:0xb6762b,9);
    }
    const hue=club?0xb6762b:iron?0x867c61:0x8e6242;
    rod([-.211,.565+s*.142,1.039],[.179,.565+s*.142,1.039],.037,hue,.038,9);
    rod([s*.192-.014,.421,1.039],[s*.192-.014,.711,1.039],.036,hue,.039,9);
  }
  rod([-.216,.555,1.043],[.063,.555,1.045],.026,trim,.031,9);
  oval(.002,.554,1.052,.031,.037,.025,brass,9);
  part('cape');
  if(!role)return;
  const cloth=role===1?accent:dye;
  const fall=club?2.14:iron?3.217:1.756;
  const cut=(u,t)=>{
    const x=u*2-1,wave=Math.sin(19*u+1.8*t)+.36*Math.sin(34*u-t);
    const p=v(x*(1.117+.536*t),-fall*t+.238*x*x+.097*Math.sin(u*10+t),
      -.167-.966*t+.161*wave-.324*Math.sin(t*Math.PI)+.241*x*x);
    p.tint=.94+.146*wave;return p;
  };
  panel([0,.154,.31,.503,.663,.846,.94,1],30,cloth,cut);
  for(const t of [.866,.962])panel([t,t+.021],30,trim,(u,h)=>cut(u,h).add(v(0,0,-.019)));
}

// The relief is deliberately broad. Its shape and two pigments must
// still read when the entire party is a few dozen pixels across.
export function infantryProps({part,rod,form,oval,panel,field},type,role){
  const club=type==='warrior',pole=type==='spearman';
  part('emblem');
  if(club){
    rod([0,-.731,0],[0,.539,0],.136,umber,.114,12);
    for(let i=0;i<7;i++)rod([0,-.471+.133*i,0],[0,-.422+.133*i,0],.143,leather,.148,11);
    oval(0,-.733,0,.173,.19,.228,gold,13);
    for(const s of [-1,1]){
      rod([0,.407,0],[0,.271,s*.571],.122,brass,.086,12);
      oval(0,.267,s*.571,.112,.127,.136,gold,11);
    }
    form([[.423,.133,.244],[.696,.144,.293],[1.364,.119,.238],[2.748,.126,.312],
      [3.966,.109,.293],[4.483,.078,.235],[4.805,.012,.012]],0xe6ad53,8,0,null,null,(p,a)=>{
      p.tint=.756+.326*cos(4*a)+.186*sin(3*a+.412*p.y);
    });
    for(const s of [-1,1]){
      rod([s*.128,.626,.017],[s*.113,3.909,0],.032,0xbe7528,.018,9);
      rod([s*.113,3.909,0],[s*.019,4.758,0],.023,0xf2dbab,.014,8);
    }
  }else if(pole){
    rod([0,-5.38,0],[0,4.532,0],field?.105:.084,oak,.097,14);
    for(const y of [-5.382,-.526,.508,4.069,4.323])rod([0,y,0],[0,y+.218,0],.122,brass,.12);
    form([[4.503,.086,.109],[4.733,.221,.329],[5.117,.213,.268],
      [6.043,.014,.017]],0xad6a32,8,0,null,null,(p,a)=>{p.tint=.824+.274*sin(2*a);});
    for(const s of [-1,1])rod([s*.149,4.694,0],[s*.041,5.864,0],.036,gold,.016);
  }else{
    rod([0,-.625,0],[0,.462,0],.133,umber,.112);
    oval(0,-.617,0,.186,.161,.174,gold);
    rod([0,.378,-.757],[0,.378,.757],.122,brass,.117,10);
    form([[.473,.127,.321],[.692,.132,.374],[3.415,.117,.327],[4.057,.094,.228],
      [4.973,.016,.014]],silver,4);
    for(const s of [-1,1]){
      rod([s*.127,.526,0],[s*.109,3.79,0],.036,slate,.012);
      oval(0,.387,s*.727,.139,.146,.154,gold,8);
    }
  }
  part('crest');
  // Convex forepiece, recessed liner and a rolled return around the rim.
  // Radius and grip socket share the frame used by the moving palm.
  const iron=!club&&!pole;
  const radius=iron?1.777:club?1.839:2.041;
  const height=iron?3.071:club?2.088:2.382;
  const edge=iron?0x7b8281:0xcd9243,shade=iron?0x373837:0x6f421d;
  const point=(a,r,b=0)=>{
    const z=r*cos(a),y=r*sin(a);
    const almond=iron?1-.251*y*y-.166*y**4-.041*y:1;
    const p=v(-.374+.288*r*r-b,y*height,z*radius*almond);
    const grain=.125*cos(p.z*27+.917*cos(p.y*2.411))+.061*sin(p.z*54+p.y*.966);
    p.tint=.887+.078*sin(7*a*r+.63*r)+grain+.136*sin(22*r+cos(a*5))-.153*r*r;
    return p;
  };
  const hoop=(inner,outer,pigment,offset=0,depth=offset,n=66)=>{
    panel([0,.327,.676,1],n,pigment,(u,t)=>
      point(u*tau,inner+(outer-inner)*t,offset+(depth-offset)*t));
  };
  for(const side of [0,1]){
    const depth=side?-.107:0;
    const timber=side?0x553224:iron?0x956843:club?0x8e6242:0x52402c;
    panel(range(field?7:17),field?63:106,timber,(u,t)=>point((side?u:1-u)*tau,t,depth));
    if(!field){
      for(let j=-6;j<=6;j++){
        // Vertical stave joints run continuously over the arched face.
        const seam=(u,t)=>{
          const z=.137*j+.008*u;
          const y=(2*t-1)*Math.sqrt(.846-z*z);
          const p=point(Math.atan2(y,z),Math.hypot(y,z),depth+(side?-.009:.009));
          p.tint=.756+.13*cos(7.989*j+4.36*t);return p;
        };
        panel(range(17),4,side?0x382118:0x452d24,seam);
      }
    }
  }
  hoop(.799,.881,shade,.022);
  hoop(.815,.864,iron?0x664328:0x805134,.033);
  hoop(.879,.912,edge,.039,.063);
  hoop(.911,.967,shade,.062,.026);
  hoop(.958,.991,edge,.051,.061);
  hoop(.991,1.003,edge,.061,.018);
  hoop(1.003,1.003,shade,.018,-.127);
  hoop(1.003,.962,edge,-.127,-.154);
  hoop(.962,.921,shade,-.154,-.127);
  if(!field)for(let i=0;i<24;i++){
    const a=tau*i/24;
    for(const [r,b]of [[.93,.059],[.939,-.16]]){
      const p=point(a,r,b);
      oval(p.x,p.y,p.z,.039,.038,.038,edge,7);
    }
  }
  const size=iron?.497:.416;
  const boss=(u,t)=>{
    const q=u*tau,angle=t*1.571;
    const p=v(-.423-size*.899*cos(angle),size*sin(angle)*cos(q),size*sin(angle)*sin(q));
    p.tint=.974+.092*cos(9*q)*t+.186*sin(4.39*angle);return p;
  };
  panel(range(field?6:14),41,iron?0x7b8281:0xb6762b,boss);
  for(const [r,c]of [[size*1.237,shade],[size*1.111,edge],[size*.981,shade]])
    rod([-.216,0,0],[-.417+.052*(r/size-1),0,0],r,c,r,field?29:49);
  const socket=club?.369:pole?.426:.413;
  rod([socket,-.553,0],[socket,.553,0],.106,leather,.108,13);
  for(const sign of [-1,1]){
    rod([-.241,sign*.618,0],[socket,sign*.514,0],.119,shade,.097,12);
    rod([socket,sign*.278,0],[socket,sign*.476,0],.123,edge,.117,14);
  }
}

// Neutral poses follow the painted landmarks in the local figure frame.
// The arms and feet keep their moving constraints on the way in and out.
export const parade={
  warrior:{
    shift:.074,drop:.454,lean:.094,twist:-.212,tilt:.078,nod:.073,
    ready:[2.336,-.058,.711],turn:[-.106,-.056,.061],elbow:[.314,-.181,-1.036],
    other:[.171,.349,-.442],shield:[-.152,.922,-.198],
    stance:1.492,stride:-.958,splay:.257,step:-.19
  },
  spearman:{
    shift:.139,drop:.22,lean:.042,twist:.01,tilt:.082,nod:-.012,
    ready:[2.374,.794,.653],turn:[-.038,-.257,-.031],elbow:[.071,-.886,-.845],
    other:[.315,-.12,-.747],shield:[.024,-.069,.01],
    stance:1.029,stride:-.821,splay:.312,step:.031
  },
  swordsman:{
    shift:.155,drop:.629,lean:.192,twist:-.195,tilt:.118,nod:.088,
    ready:[2.281,.07,.613],turn:[-.038,-.199,.069],elbow:[.312,-.479,-.893],
    other:[.268,.158,-.101],shield:[-.023,1.017,-.104],
    stance:1.148,stride:-1.027,splay:.098,step:.067
  }
};

// Keep wrist, insignia and cloth on the same continuous clock. Each row
// is a silhouette key: horizontal spread, height, depth, then three angles.
const silhouettes={
  warrior:[
    [2.038,-.163,.762,1.618,-.384,-.115],[2.451,4.43,.136,-.857,.394,-.438],
    [1.62,2.744,3.05,.764,-.302,.13],[.721,1.206,2.704,1.303,-.942,.419],
    [1.372,2.247,1.784,.368,.47,-.407]],
  spearman:[
    [2.072,.31,.936,-.042,.051,.007],[1.947,1.726,-.563,.969,.059,-.177],
    [1.747,2.341,3.164,1.252,-.227,.016],[2.256,1.681,2.616,1.326,-.238,-.016],
    [1.814,1.779,1.432,.423,-.18,-.236]],
  swordsman:[
    [2.147,-.246,.689,1.908,-.321,-.143],[2.849,3.519,.342,.118,.648,-.946],
    [1.879,2.669,2.898,1.026,-.337,-.257],[.341,1.936,2.831,1.156,-1.324,.093],
    [1.703,1.878,1.171,.034,.347,-.209]]
};

export function march(b,type,beat,walk,t,breath){
  const {gather,strike,sweep,brace,buckle,recoil}=beat;
  const [rest,start,high,low,guard]=silhouettes[type],pose=parade[type];
  const pole=type==='spearman',club=type==='warrior';
  const shift=(i,offset=0)=>{
    const a=T.MathUtils.lerp(rest[i]+offset,guard[i],brace);
    const sum=gather+strike+sweep;
    return (a*Math.max(0,1-sum)+gather*start[i]+strike*high[i]+sweep*low[i])/Math.max(1,sum);
  };
  const hand=b.hand1,other=b['hand-1'],hips=b.coat;
  const swing=walk*Math.sin(t-.148),lift=walk*(.764-.164*Math.cos(2*t-.27));
  const rise=shift(1,lift+.092*breath)+.168*recoil;
  const z=shift(2,.79*swing+.341*walk);
  hand.position.set(shift(0,.116*walk),rise,z).applyQuaternion(hips.quaternion).add(hips.position);
  hand.position.lerp(hips.position.clone().add(v(1.24,2.49,3.36)),strike*.747);
  hand.position.lerp(hips.position.clone().add(v(1.324,.72,1.426)),buckle);
  const stand=(1-walk)*(1-Math.min(1,brace+gather+strike+sweep+buckle));
  const ready=v(...pose.ready);
  ready.y+=.054*breath+.199*recoil;
  hand.position.lerp(ready.add(hips.position),stand);
  if(!pole&&!club)hand.position.addScaledVector(v(.74,.119,.548),sweep);
  hand.rotation.set(shift(3,(pole?.493:club?-.284:-.456)*walk-.125*swing+.039*breath)+.12*recoil+.59*buckle-(pole?.108:club?.237:.318)*Math.sin(Math.PI*Math.min(1,sweep+strike)),
    shift(4),shift(5,-.067*swing),'YXZ');
  // Break at the wrist on the return arc. The palm and prop still share
  // a single rotation, with space between the pommel and the cuff.
  const liftGrip=pole?0:(club?.342:.39)*Math.min(1,1.411*strike+.797*sweep);
  hand.rotation.set(hand.rotation.x+pose.turn[0]*stand-liftGrip,hand.rotation.y+pose.turn[1]*stand,
    hand.rotation.z+pose.turn[2]*stand,'YXZ');
  if(pole)hand.position.y=Math.max(hand.position.y,.077+5.378*Math.cos(hand.rotation.x));
  b.emblem.position.copy(hand.position);
  b.emblem.quaternion.copy(hand.quaternion);
  const cover=Math.min(1,brace+.44*gather+.582*recoil);
  other.position.set(-1.774+.56*cover-.202*walk,.778+.431*walk+1.312*cover+.32*strike+.047*breath,
    1.661-.272*swing+.901*cover+.079*strike).applyQuaternion(hips.quaternion).add(hips.position);
  other.position.addScaledVector(v(...pose.other),stand);
  const step=Math.min(1,walk+.744*strike+1.33*sweep);
  other.position.addScaledVector(v(-.219,.071,.557),step);
  other.position.x-=.46*sweep+.317*recoil;
  other.position.z+=.117*sweep+.547*recoil;
  other.rotation.set(.088+.34*cover,-.49,.126);
  const crest=b.crest;
  const [pitch,yaw,roll]=pose.shield;
  crest.rotation.set(T.MathUtils.lerp(-.112,pitch,stand)-.069*swing+.139*recoil-.314*cover,
    T.MathUtils.lerp(1.349,yaw,stand)+.601*cover+.092*walk-.371*strike,
    T.MathUtils.lerp(pole?.023:club?.091:.039,roll,stand)+.038*breath+.077*swing+.152*buckle+.433*cover,'YXZ');
  crest.position.set(club?-.369:pole?-.426:-.413,0,0).applyQuaternion(crest.quaternion).add(other.position);
}
