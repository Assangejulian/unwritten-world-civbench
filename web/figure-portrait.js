import * as T from './vendor/three/three.module.js';

const {cos,sin,exp,abs,max,min,sqrt,PI}=Math,tau=2*PI;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const unit=x=>max(0,min(1,x)),square=x=>x*x;
const range=n=>Array.from({length:n+1},(_,i)=>i/n);
const shade=(p,r,g=r,b=g)=>{p.tone=[r,g,b];return p;};
const smooth=(a,b,t)=>T.MathUtils.lerp(a,b,t*t*(3-2*t));

// The sculpt follows the head joint used by the original field parties.
// The three numbers after the hair colours are jaw, eye spacing and bridge.
const faces={
  warrior:   [0xb57345,0x33241d,0x624025,1.046,.202,.119,0],
  swordsman: [0xc3865b,0x504039,0x95867b,1.019,.195,.119,.083],
  spearman:  [0xc58450,0x291a16,0x533623,.982,.204,.126,.188],
  horseman:  [0xb97a4c,0x281c15,0x664328,.983,.201,.124,.166],
  scout:     [0xca8654,0x291a16,0x603422,.978,.199,.102,.067],
  missionary:[0xb97b55,0x443b35,0x78695e,.994,.204,.119,.142],
  settler:   [0xc58150,0x62351c,0x99512e,1.017,.193,.118,.073],
  builder:   [0xc28a59,0x382118,0x67432a,1.01,.199,.113,.079],
  trader:    [0xb07349,0x261916,0x674839,.976,.202,.114,.182]
};

// Inner brow rise, outer brow rise, eye opening, cheek fullness,
// corner of the mouth and the resting angle of the upper lid.
const expressions={
  builder:    [-.005, .006,.033,.046,-.003, .008],
  settler:    [ .006, .001,.034,.054, .014, .003],
  scout:      [-.004, .009,.032,.045, .002, .008],
  missionary: [ .012,-.005,.031,.048, .005,-.003],
  trader:     [ .004, .012,.034,.053, .008, .006],
  warrior:    [-.011, .006,.031,.057,-.007, .011],
  spearman:   [-.004, .005,.033,.046,-.006, .006],
  swordsman:  [-.008,-.002,.031,.052,-.008, .006],
  horseman:   [-.009, .009,.032,.051,-.004, .007]
};

export function portrait({part,form,oval,panel,strand,field},key,role){
  const elder=key==='missionary',rider=key==='horseman',scout=key==='scout';
  const helmet=rider||key==='warrior'||key==='spearman'||key==='swordsman';
  const hat=helmet||key==='trader'||(key==='builder'?role===1:role===2);
  const [skin,pigment,tips,jaw0,separation,bridge,beard]=faces[key];
  const jaw=jaw0+(role===1?-.056:role===2?.017:0),gap=separation-.008*role;
  const length=role===1?0:beard*(role?.673:1);
  const hair=role===2?0x443229:role===1?0x34231a:pigment;
  const age=elder||role===2,stern=helmet||scout||key==='builder';
  const seed=Object.keys(faces).indexOf(key)*8.367+role*3.917;
  const broad=key==='warrior'||key==='builder';
  const [inner,outer,opening,cheek,corner,tilt]=expressions[key];
  const eye=.502,aperture=opening+(role===1?.002:role===2?-.002:0);
  const enlisted=key==='warrior',veteran=key==='swordsman';
  const weathered=elder||veteran||key==='builder'||key==='trader';
  const rows=[
    [-.234,.092,.148,.211],[-.202,.182,.233,.206],[-.146,.268*jaw,.353,.137],
    [-.035,.364*jaw,.424,.09],[.067,.401*jaw,.449,.072],[.178,.436*(.472+.528*jaw),.462,.052],
    [.29,.455*(.784+.216*jaw),.471,.042],[.399,.475,.489,.019],[.506,.478,.483,.007],
    [.582,.478,.494,-.011],[.698,.491,.526,-.031],[.813,.481,.542,-.063],
    [.93,.445,.491,-.066],[1.048,.359,.406,-.069],[1.126,.236,.281,-.065],
    [1.167,.122,.144,-.06],[1.182,.038,.049,-.066]
  ];
  // Continuous profiles retain the same tangent on both sides of the cheek.
  const samples=new Map();
  function section(y){
    if(samples.has(y))return samples.get(y);
    let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++;
    const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
    const h=c[0]-b[0],t=unit((y-b[0])/h);
    const result=[1,2,3].map(n=>smooth(b[n],c[n],t)+h*t*(1-t)*
      ((1-t)*(c[n]-a[n])/(c[0]-a[0])-t*(d[n]-b[n])/(d[0]-b[0])));
    samples.set(y,result);return result;
  }
  function relief(x,y,f){
    const u=abs(x),crease=.138-.543*(y-.231);
    const g=(a,b,w,h)=>exp(-square((u-a)/w)-square((y-b)/h));
    return f*((.118+.039*g(.251,.481,.243,.209))*(1-f*f)
      +cheek*g(.277,.381,.166,.14)-.042*g(gap,.512,.164,.083)
      +.41*corner*g(.176,.191,.079,.081)-.008*g(.18,.118+corner,.047,.019)
      +.009*g(.031,.569,.058,.089)*(stern?1:.41)
      +.013*g(gap,.438,.144,.041)+(stern?.043:.032)*g(.238,.584+.114*u,.217,.064)
      +(weathered?.008:.004)*g(.261,.397-.068*u,.152,.036)
      -(weathered?.008:.004)*g(.276,.377-.078*u,.107,.031)
      -.018*g(.383,.563,.074,.093)+(veteran?.087:.068)*g(.006,.435,.078,.183)
      +bridge*g(.004,enlisted?.291:.314,enlisted?.103:.087,.088)+.052*g(.092,.286,.051,.047)
      -.017*g(.132,.283,.021,.038)+.023*g(.013,.266,.034,.057)-.024*g(.069,.258,.031,.021)
      +.031*g(.032,.207,.126,.082)+.011*g(.031,.204,.018,.047)
      +.025*g(.066,.124,.114,.059)-.013*g(.188,.104,.028,.038)
      -.016*g(.033,.037,.113,.036)+(enlisted?.057:.031)*g(.019,-.062,.16,.084)
      -(enlisted?.022:broad?.012:.017)*g(.3,.161,.113,.121)+.016*g(.352,.074,.086,.076)
      -(age?.018:.008)*g(crease,.197,.021,.107)+.006*g(crease+.039,.211,.047,.123));
  }
  function front(x,y){
    const [w,d,z]=section(y),f=sqrt(max(0,1-square(x/w)));
    return z+d*f+relief(x,y,f);
  }
  function point(a,y){
    const [w,d,z]=section(y),f=cos(a),x=w*sin(a);
    const ear=.116*square(1-max(0,f))*exp(-square((y+.192)/.223));
    const skull=.14*max(0,-f)**1.39*exp(-square((y+.031)/.327));
    return vec(x,y+ear+skull,z+d*f+(f>0?relief(x,y,f):-.089*f*f*exp(-square((y-.648)/.391))));
  }
  // Lash line, iris, lower lid and glint compress together in the blink.
  // The crease stays on the face so there is no open socket at closure.
  part('lids',eye);
  const width=broad?.106:scout?.104:.102;
  const lidFor=sign=>(u,k)=>{
      const t=2*u-1,x=gap+t*width,h=max(0,1-t*t)**.731;
      const y=eye+tilt*t-.004*t*t;
      const level=y+k*h*aperture*(1+sign*.043*cos(seed)-.104*t);
      const z=front(x,y)+.011+h*(.041-.008*k*k);
      return vec(x*sign,level-eye,T.MathUtils.lerp(z,front(x,level)+.002,unit((abs(k)-.82)/1.32)));
  };
  for(const sign of [-1,1]){
    const lid=lidFor(sign);
    for(const [a,b,c] of [[2.24,1.663,0x82452f],[1.663,1.137,skin],[1.137,.816,0x321e19],
                           [.816,.41,0x98806c],[.41,-.708,0xc9b8a1],[-.708,-.924,0x985b43],
                           [-.924,-1.3,skin],[-1.3,-1.9,0xad6841]]){
      if(field&&(a>1.7||b< -1.4))continue;
      panel([b,a],field?14:25,c,(u,k)=>lid(sign>0?u:1-u,k));
    }
  }
  for(const sign of [-1,1]){
    // Each close-up iris tracks the gaze across the sloping cornea. Field
    // parties keep the iris in the eyelid mesh to avoid adding party bones.
    if(!field)part(sign<0?'irisL':'irisR',eye);
    const lid=lidFor(sign);
    const pupil=(x,y)=>{
      const h=x/width,u=(1+h)/2;
      const q=lid(u,max(-.702,min(.812,y/(aperture*max(.2,1-h*h)**.731))));
      q.z+=.005;return q;
    };
    const iris=rider?0x412e20:age?0x665746:key==='settler'?0x74664b:scout?0x665735:0x64391e;
    for(const [r,d,c] of [[.049,0,0x241c18],[.042,.001,iris],[.026,.002,0x171317]]){
      if(field&&r===.042)continue;
      panel(range(field?2:5),field?16:20,c,(t,v)=>{
        const x=r*(2*t-1)*sign;
        // Distribute the rows inside the lid to keep the iris crease-free.
        const extent=aperture*max(.2,1-square((x-.002)/width))**.731;
        const chord=sqrt(max(.000001,r*r-x*x));
        const y=T.MathUtils.lerp(max(-.691*extent,.003-chord),min(.804*extent,.003+chord),v);
        const p=pupil(x-.002,y);
        p.z+=d;return shade(p,1.318-.615*v);
      });
    }
    if(!field){
      const spot=pupil(-sign*.016,.011);
      oval(spot.x,spot.y,spot.z+.005,.0074,.007,.004,0xffefd2,7);
    }
  }
  part('head');
  const levels=field?rows.map(x=>x[0]):[-.234,-.216,-.194,-.161,-.123,-.071,-.023,.009,.032,.055,
    ...range(44).map(t=>.079+t*.562),.68,.724,.771,.826,.873,.939,.985,1.038,1.078,1.117,1.152,1.171,1.182];
  form(levels.map(y=>[y,1,1]),skin,field?53:82,0,null,null,(v,a)=>{
    const angle=a-.479*sin(a);
    const p=point(angle,v.y),x=abs(p.x),y=p.y,z=cos(angle);
    const g=(u,w,b,d)=>exp(-square((x-u)/b)-square((y-w)/d));
    const flush=g(.289,.357,.117,.112)+.5*g(.04,.331,.061,.097);
    const shadeLine=.146-.503*(y-.217);
    let tint=1-.301*g(gap,.528,.161,.071)+.126*g(.322,.422,.104,.053)
      +(weathered?.068:.042)*g(.244,.381,.156,.031)-.084*g(.282,.317,.122,.032)
      +.089*g(.011,.431,.06,.155)-.123*g(.117,.391,.051,.121)
      -.228*g(.049,.252,.066,.022)-(age?.207:.117)*g(shadeLine,.214,.024,.079)
      -.154*g(.027,.038,.121,.031)-.144*g(.35,.176,.08,.119)
      -.081*g(gap,.4,.133,.015)+.13*g(.023,-.042,.138,.064);
    if(weathered||enlisted){
      const crow=.462+.148*(x-.303);
      tint-=.138*g(.358,crow,.059,.007)+.091*g(.364,crow-.024,.072,.009);
      tint-=.168*g(.205,.418-.118*x,.069,.012)+.134*g(.09,.15,.061,.009);
    }
    if(age)for(let i=0;i<3;i++)tint-=.145*g(.133,.674+.045*i+.026*sin(8*x),.187,.011);
    const stubble=unit(5.1*(.149+.248*square(x/.451)-y))*(1-.72*g(.017,.104,.164,.044));
    const whisker=.942+.06*cos(147*x+sin(y*82))+.055*sin(227*y+cos(217*x));
    const root=length?1-.591*stubble:1-(enlisted?.594:.227)*stubble*whisker;
    if(hat){
      const press=unit((y-.441)/.31);
      p.x*=1-.079*press;
      p.z*=1-.197*press*unit((.211-p.z)/.111);
    }
    v.copy(p);
    shade(v,1+.051*flush,1-.133*flush,1-.096*flush+.171*stubble);
    v.tint=z>0?tint*root:.876;
  });

  const trace=(curve,c,r=.712,count=7)=>strand(curve.map(([x,y,d,w])=>[x,y,front(x,y)+d,w]),c,count,r);
  for(const f of [-1,1]){
    const brow=t=>{
      const x=f*(.082+t*.289);
      const arch=(elder?.029:scout?.023:.026)*sin(3.724*t);
      const y=.583+(stern?.021:.013)*t+arch+(stern?0:.008)
        +inner*(1-t)+outer*t+.004*f*cos(seed+t*2);
      return [x,y,.011,(.004+.018*sin(PI*(.086+.879*t)))*(stern?1.077:.996)];
    };
    trace(range(field?5:14).map(brow),hair);
    if(!field){
      for(let i=0;i<12;i++){
        const [x,y]=brow(i/14),h=.029-.003*i;
        trace([[x,y-.013,.016,.003],[x+.026*f,y+h*.46,.023,.004],
          [x+.043*f,y+h,.006,.001]],i%6?hair:tips,.618,5);
      }
      trace([[f*.027,.269,.004,.003],[f*.052,.275,.006,.009],
        [f*.076,.273,.006,.009],[f*.099,.269,.004,.003]],0x692f22);
      trace([[f*.12,.423,.004,.001],[f*.196,.414,.002,.005],[f*.26,.422,.004,.003],
        [f*.31,.451,.004,.001]],0xb87954);
      if(veteran)trace([[f*.044,.573,.002,.002],[f*.062,.621,.003,.006],
        [f*.078,.665,.001,.001]],0x915337,.58,5);
      if(age)for(let i=0;i<2;i++)trace([[f*.286,.464-.023*i,.002,.002],
        [f*.369,.459-.029*i,.003,.005],[f*.418,.503-.041*i,.002,.001]],0x855334);
    }
    form([[.247,.038,.033,0,.452*f],[.284,.053,.054,.003,.479*f],[.331,.05,.066,-.007,.483*f],
          [.391,.066,.084,-.031,.493*f],[.466,.052,.086,-.045,.488*f],[.499,.021,.047,-.047,.477*f]],skin,20);
    if(!field){
      oval(.527*f,.359,-.011,.012,.053,.047,0x884732,13);
      strand([[.487*f,.258,.032,.007],[.527*f,.313,.02,.015],[.54*f,.389,-.085,.017],
        [.521*f,.468,-.111,.016],[.507*f,.49,-.066,.011],[.505*f,.481,-.013,.009],
        [.508*f,.449,.024,.004]],skin,9);
      strand([[.528*f,.341,.02,.009],[.543*f,.369,-.046,.012],[.529*f,.435,-.074,.008],
        [.511*f,.462,-.033,.003]],skin,7);
    }
  }
  if(!field){
    const curve=(t,k)=>{
      const x=(2*t-1)*(.18+.006*sin(seed)),q=abs(2*t-1);
      const y=.122+.007*sin(q*4.147)+corner*q*q+.004*sin(seed)*x/.169+
        k*((stern?.034:.042)-.011*exp(-square(q/.224)))*(1-q*q)**.736;
      const lift=.004+(.01+.012*sin(PI*abs(k)))*(1-q);
      return vec(x,y,front(x,y)+lift);
    };
    for(const [top,base,c] of [[1,.752,0xb46d57],[.752,.152,0x95503d],[.152,-.107,0x5e291e],
                               [-.107,-.652,0xb76e5b],[-.652,-1,0x995441]]){
      panel([base,top],31,c,curve);
    }
  }else trace([[-.137,.117,.009,.004],[0,.126,.016,.018],[.141,.119,.008,.005]],0x8a4439);
  if(length){
    const work=key==='builder',red=key==='settler';
    const close=scout||red||work||key==='swordsman';
    const wide=key==='spearman'||key==='trader';
    // Sample by angle on the actual cheek. The low end of the strip turns
    // behind the point of the chin, keeping the underside closed in profile.
    const beardPoint=(t,v)=>{
      const a=(2*t-1)*1.693,u=abs(sin(a)),c=max(0,cos(a));
      const top=.076+(.273+.029*cos(seed))*u**(scout?2.117:work?2.398:2)-.053*exp(-square((u-.324)/.23))
        +.017*sin(43*t+seed)+.009*cos(t*88)-.038*red-.024*scout-.028*work-.023*veteran;
      const y=smooth(top,-.187+.081*u*u,v);
      const p=point(a,y);
      const k=unit(v*8.726);
      const grain=.011*sin(27*a+2*v)+.007*cos(41*a+v);
      const weight=(close?.011:.029)*sin(v*PI)**.814;
      const r=(.009+weight+grain)*k-.015*(1-k);
      p.x+=sin(a)*r-.063*sin(a)*v**5;
      p.y-=length*(.346+.757*c**(elder?3.03:veteran?2.469:1.243))*v**1.914;
      p.z+=c*(r+.073*v*v-.081*v**9);
      return p;
    };
    panel(range(field?6:21).reverse(),field?36:91,hair,(t,v)=>{
      const p=beardPoint(t,v);
      p.tint=.931+.179*sin(88*t+2*v+seed)+.074*cos(51*t-3*v);
      return p;
    });
    const count=field?13:55;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,variation=sin(6.713*i+seed),outer=abs(2*t-1);
      const path=range(field?4:11).map(u=>{
        const w=sin(PI*u)**.701;
        const p=beardPoint(t+(.004+.003*variation)*sin(i+u*6)*w,u);
        p.z+=(close?.006:.012)*w;
        p.y+=u*(age?.051:.022)*variation;
        p.x+=.018*variation*w;
        return [...p,.002+((close?.012:.017)+.004*variation)*w,.976+.173*variation];
      });
      strand(path,age&&variation>.124||red&&variation>.81?tips:hair,6,.601,[2*t-1,.069,1-outer]);
    }
    for(const f of [-1,1]){
      const n=field?2:veteran?9:7;
      for(let i=0;i<n;i++){
        const k=i/n;
        const path=range(11).map(u=>{
          const x=f*(.007+(wide?.232:veteran?.226:scout?.203:.212)*u+.015*k);
          const y=.204-.037*k-.047*u+(-.024+corner)*u*u+.012*sin(PI*u)+
            (work?-.006:wide?-.018:red?.018:scout?-.008:veteran?-.027:.009)*u**3;
          return [x,y,.008+.022*sin(PI*u)+.016*k,.004+(wide?.024:scout?.016:veteran?.019:.018)*sin(u*PI)**.652];
        });
        trace(path,(age||veteran)&&i%3===0?tips:hair,.815);
      }
      for(let j=0;j<4;j++){
        const a=f*(1.209+.102*j);
        const path=range(8).map(t=>{
          const y=.702-.493*t+.017*cos(7*t+2*j);
          const p=point(a+.027*sin(t*4+j),y);
          p.x+=.019*f;
          return [...p,.014+.046*sin(PI*t)**.691];
        });
        strand(path,hair,7,.471,[f,.05,.236]);
      }
    }
  }

  // Project the parting onto the cranium and taper the strands below the
  // hairline. The cap can be pulled in independently under a helmet.
  const tied=key==='builder',red=key==='settler';
  const turn=red||scout?1:-1;
  const bulk=hat?.042:tied?.059:scout?.079:elder?.068:.113;
  const startAngle=elder?.227:red?.384:scout?.653:tied?.587:.243;
  function root(a,t){
    const s=sin(a),c=cos(a),temple=unit(c*4);
    const part=exp(-square((s*turn-startAngle)/.184))*temple;
    const curve=.546+.256*max(0,c)+.724*min(c,0)+(tied?.005:.014)*sin(9*a+seed)+.014*sin(16*a-seed);
    const line=age?.204:tied?.088:scout?-.029:red?.054:0;
    const start=curve-.083*exp(-square((abs(s)-.83)/.187))*temple+
      (line+(tied?.019:.076)*part)*max(0,c)+(red?.051:scout?-.179:tied?.015:.042)*s*max(0,c)*turn;
    const plume=red?.537:scout?.899:elder?.349:tied?.237:.197;
    const q=a+turn*plume*sin(t*2.119)+(tied?.012:.039)*sin(4*a+t*5)*sin(PI*t);
    const elevation=Math.asin(max(-.962,min(.965,(start-.443)/.739)));
    const f=elevation+(PI/2-elevation)*t;
    const p=point(q,.443+.739*sin(f));
    const r=unit(t*10.31);
    const ripple=.013*sin(17*a+2*t)+.011*cos(39*a+5*t)+.014*cos(7*a-4*t);
    const wax=r*(bulk*(1-.664*part)+ripple)-.034*(1-r);
    const k=hat?.817-.181*unit((p.y-.527)/.41):1;
    p.x=(p.x+wax*sin(q)*cos(f)+.046*turn*t*t)*k;
    p.y+=wax*sin(f)*(hat?.517:.762);
    p.z=(p.z+wax*cos(q)*cos(f)-.092*t*t)*k;
    if(hat)p.y-=.164*unit((p.y-.714)/.474);
    return p;
  }
  const div=field?10:27;
  form(range(div).map(t=>[t,1,1]),hair,field?62:94,0,null,null,(p,a,j)=>{
    const t=j/div;
    p.copy(root(a,t));
    p.tint=.779+.117*cos(26*a-2*t)+.084*sin(11*a+4*t);
  });
  if(hat){
    if(key==='swordsman')return;
    if(key==='spearman'){
      // Longer strands break over the back of the collar, tucked behind the ears.
      const nape=(u,t)=>{
        const a=1.538+3.207*u+.072*sin(2*t+u*6);
        const back=1-sin(a)**2;
        const q=a+.047*t*sin(9*a+3*t);
        const curl=.029*sin(a*19+4*t)+.016*sin(29*a-5*t);
        const r=.507+.043*sin(4*t)-.033*t+.079*t**4+curl;
        const p=new T.Vector3(sin(q)*r,.708-(.837+.186*back+.039*cos(11*q))*t,
          cos(q)*r*1.18-.052-.149*t-.238*t**3);
        p.tint=.737+.189*cos(24*a-2*t)+.116*sin(56*a+t);
        return p;
      };
      panel(range(field?6:19),77,hair,nape);
      const count=field?10:44;
      for(let i=0;i<count;i++){
        const u=(i+.562)/count;
        const path=range(field?5:13).map(t=>{
          const p=nape(u+.012*sin(5*t+i),t);
          p.y-=.054*t**3*sin(i*2.63);
          return [...p,.011+(.022+.019*cos(i*1.173)**2)*sin(PI*t)**.514];
        });
        strand(path,i%5===1?tips:hair,6,.62,[sin(1.55+u*PI),0,cos(1.55+u*PI)]);
      }
      return;
    }
    for(let i=0,n=field?6:19;i<n;i++){
      const a=1.69+2.946*(i+.51)/n;
      const h=(rider?.32:.445)+(helmet?.097:.201)*sin(1.578*i)**2;
      const path=range(field?5:11).map(t=>{
        const r=.451+.058*sin(PI*t)-.037*t*t;
        const q=a+.053*sin(t*4.721+1.472*i);
        return [sin(q)*r,.572-h*t,.984*r*cos(q)-.082-.098*t,.006+.065*sin(PI*t)**.496];
      });
      strand(path,hair,6,.806,[sin(a),0,cos(a)]);
    }
    return;
  }
  const count=field?10:tied?42:47;
  for(let i=0;i<count;i++){
    const a=tau*i/count,side=sin(a),back=cos(a),n=sin(i*4.979+seed);
    const path=range(field?4:16).map(t=>{
      const p=root(a+.023*sin(5*t+i),.91-.889*t);
      const w=sin(PI*t)**.62;
      p.y+=.021*w*(1+n);
      p.x+=.023*w*side;
      p.z+=.023*w*back;
      return [...p,.004+((tied?.022:.032)+.011*n)*w];
    });
    strand(path,!tied&&n>.956||age&&n>.714?tips:hair,field?5:8,.581,[side,.529,back]);
  }
  if(tied){
    const cloth=role===2?0x67432a:0x5b3320;
    const band=(t,y)=>{
      const q=t*tau;
      const h=.622+.141*y+.17*cos(q)+.071*sin(q-.54);
      const w=.579+.021*sin(y*PI)+.009*cos(q*17+.342*y);
      return vec(w*sin(q),h,(w+.047)*cos(q)-.046);
    };
    panel(range(7),48,cloth,band);
    for(const v of [.046,.29,.917])
      strand(range(35).map(u=>[...band(u,v),v>.2?.016:.026]),v>.9?0x966044:0x382118,6);
    // Gather the temple locks into a knot above the neck.
    for(const side of [-1,1])for(let j=0;j<(field?6:18);j++){
      const v=j/(field?6:18);
      const path=range(field?9:19).map(t=>{
        const a=side*(.021+1.474*v+(.318+.492*v)*t);
        const p=root(a,.077+.802*t);
        const w=sin(PI*t);
        p.x+=.03*side*w;
        p.z-=.13*t*t;
        p.y+=.022*w;
        return [...p,.003+(.028+.007*cos(39.4*v))*w**.577];
      });
      strand(path,j%8===4?tips:hair,7,.572,[.23*side,.911,.238]);
    }
    for(let i=0;i<9;i++){
      const a=tau*i/9;
      strand(range(10).map(t=>{
        const q=a+2.845*t,w=sin(PI*t);
        return [-.057+.215*w*sin(q),.487-.189*t+.211*w*cos(q),-.457-.461*t,.04+.053*w];
      }),i===4?tips:hair,7,.804);
    }
    for(const f of [-1,1])strand([[-.213,.537,-.454,.063],[-.253+f*.081,.349,-.742,.089],
      [-.298+f*.116,.167,-.713,.057],[-.372+f*.086,.054,-.637,.027]],cloth,8,.46);
  }
  if(tied)return;
  const n=field?7:27;
  for(let i=0;i<n;i++){
    const a=-1.412+2.823*(i+.414)/n;
    const d=sin(i*5.141+seed);
    const path=range(field?5:13).map(u=>{
      const w=sin(u*PI)**.794;
      const p=root(a-(elder?.173:red?.243:.329)*turn*w+.04*sin(6*u+seed),.008+.743*u);
      p.x+=.027*turn*w;
      p.z+=(elder?.011:.031)*w;
      p.y+=w*(elder?.021+.034*d:.024+.059*abs(d));
      return [...p,.003+((elder?.036:.041)+.015*d)*w];
    });
    strand(path,d>.931||age&&d>.626?tips:hair,7,.592,[sin(a),.47,cos(a)]);
  }
  // A fringe with one loose curl beside the brow, and longer strands that
  // clear the ears and end against the collar as the head turns.
  for(const f of [-1,1]){
    for(let i=0;i<(field?2:5);i++){
      const k=i/4;
      const path=range(14).map(t=>{
        const q=f*(.248+.824*k+1.121*t+.053*cos(11*t+i));
        const curl=sin(t*PI);
        const p=point(q,(elder?1.059:red?1.063:.989)-(.382+.374*k+.051*f)*t);
        const r=.033+(.066+.022*cos(5.4*i))*curl+.029*sin(7.517*t);
        p.x+=sin(q)*r;p.z+=cos(q)*r;
        p.y+=.037*sin(7.27*t+i*2);
        return [...p,.004+.057*sin(t*PI)**.724];
      });
      if(!elder||i>=2)strand(path,i===3?tips:hair,7,.68,[.763*f,.267,.551]);
    }
  }
  for(let i=0,n=field?10:red?29:23;i<n;i++){
    const a=1.432+(tau-2.864)*i/(n-1),s=sin(a),c=cos(a);
    const back=max(0,-c);
    const length=(elder?.831:scout?1.021:.721)+(red?.197:.286)*back+.104*cos(15*a);
    const path=range(field?7:17).map(t=>{
      const w=sin(PI*t),q=a+(elder?.057:red?.092:.12)*cos(9*t+.768*i);
      const r=.508+.089*w+.043*cos(14.336*t+1.833*i);
      return [r*sin(q)+.036*w*turn,.873-length*t+.031*sin(q*9+t*5),
              -.153+r*cos(q)-.227*t*t,(.009+.081*w**.596)*(.925+.181*cos(13*a))];
    });
    strand(path,i%9===0||elder&&i%4===1?tips:hair,7,.823,[s,.237,c]);
  }
  if(red||elder){
    for(let i=0,n=field?10:47;i<n;i++){
      const a=tau*i/n;
      const k=sin(5.023*i);
      const origin=root(a,.061+.282*k*k);
      const path=range(field?7:12).map(t=>{
        const q=3.313*t+4.7*i,r=(red?.072:.051)+.019*k;
        const w=sin(t*PI),x=.011+.065*w-.021*cos(2*q);
        const p=origin.clone().add(vec(r*cos(q)*cos(a)+x*sin(a),r*sin(q)-.119*t,
                                        -r*cos(q)*sin(a)+x*cos(a)));
        return [...p,.008+.045*w**.74];
      });
      if(cos(a)<(red?.762:.252))strand(path,k>.821?tips:hair,7,.744,[sin(a),.213,cos(a)]);
    }
  }
}
