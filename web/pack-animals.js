import * as T from './vendor/three/three.module.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const hide=0x552b1c,hoof=0x241b1c,red=0x982332,gold=0xf1b74d;
const coffee=0x41231c,flax=0xf2dbab,brass=0xb6762b;
const {sin,cos,PI,exp}=Math;
const arc=(n,at)=>Array.from({length:n+1},(_,i)=>at(i/n,i));

function forelock({strand,field},mane){
  const layers=field?7:21;
  for(let j=0;j<layers;j++){
    const t=j/layers-.5,x=t*.796,h=cos(t*4);
    strand([[x,.378,-.565,.047],[x,.54,-.335,.111],
      [x+.078*sin(j),.616,.079,.133],[x+.144,.468+.067*h,.492,.108],
      [x+.017,.276+.067*sin(2*t),.721,.091],[x-.123,.062-.307*h,.971+.166*h,.006]],
      j%5?mane:0x533623,7,.651);
  }
}

function horseHead(kit,coat,mane){
  const {form,oval,strand,panel,field}=kit;
  // The profile breaks at the cheekbone, then narrows along the nasal
  // bridge and spreads out into a dark, softer muzzle.
  const rows=[[-2.087,.184,.278,1.613],[-2.026,.329,.465,1.627],
    [-1.943,.411,.585,1.634],[-1.866,.468,.626,1.628],[-1.777,.489,.641,1.613],
    [-1.609,.507,.676,1.545],[-1.479,.503,.68,1.434],[-1.338,.472,.626,1.339,0,coat],
    [-1.196,.449,.641,1.202,0,coat],[-1.042,.458,.729,.979,0,coat],[-.861,.528,.855,.803,0,coat],
    [-.692,.624,1,.606,0,coat],[-.548,.731,1.103,.426,0,coat],[-.381,.746,1.121,.31,0,coat],
    [-.163,.716,1.059,.234,0,coat],[.011,.672,.933,.207,0,coat],[.197,.624,.807,.119,0,coat],
    [.361,.546,.679,.062,0,coat],[.499,.419,.517,.029,0,coat],[.555,.223,.267,.02,0,coat]];
  function skull(p,a){
    const brow=exp(-((p.y+.208)**2/.061)-((cos(a)-.531)**2/.112));
    const crest=exp(-((p.y+.718)**2/.072)-((cos(a)-.538)**2/.119));
    p.x*=1-.066*brow+.093*crest;
    p.tint=.886+.226*cos(a)+.126*sin(2*a+2.2*p.y)+.143*crest-.619*brow;
  }
  form(rows,0x482b26,33,.003,null,null,skull);
  const bridge=(u,[j,w])=>{
    const [y,width,d,z]=rows[j],a=(u*2-1)*w;
    const p=v((width+.026)*sin(a),y,z+(d+.018)*cos(a));
    p.tint=.951+.147*sin(a*3)+.139*cos(y*14);return p;
  };
  panel([[6,.126],[7,.11],[8,.124],[9,.088],[10,.097],[11,.103],[12,.156],[13,.167],
         [14,.198],[15,.117],[16,.046]],9,0xd7b579,bridge);
  for(const f of [-1,1]){
    const line=(path,c,r=1,n=9)=>strand(path.map(([x,...rest])=>[x*f,...rest]),c,n,r,[f,0,0]);
    // Ears with a pinched tip, inner fur and a shaded concha.
    form([[.209,.142,.177,-.144,f*.326],[.488,.162,.217,-.088,f*.369],
      [.708,.168,.204,-.052,f*.424],[.939,.119,.143,-.032,f*.49],
      [1.126,.036,.062,.035,f*.537],[1.157,.011,.023,.064,f*.541]],
      coat,18,0,null,null,(p,a)=>{p.tint=.543+.396*cos(3*a)-.077*cos(a);});
    line([[.39,.486,.101,.042],[.448,.739,.134,.096],[.534,1.083,.08,.022]],coffee,.89);
    line([[.521,.58,.061,.031],[.566,.783,.038,.043],[.555,.956,.068,.007]],0xb47b46,.88);
    // Recessed eyelid, almond-shaped iris and a single catchlight.
    oval(f*.602,-.304,.78,.105,.125,.212,0x241a1a,17);
    oval(f*.685,-.293,.835,.057,.086,.112,0x160f11,16);
    oval(f*.738,-.256,.883,.022,.025,.029,flax,8);
    line([[.689,-.38,.518,.016],[.707,-.213,.683,.062],[.648,-.172,.867,.055],
          [.568,-.272,.988,.022]],coffee,.862);
    line([[.718,-.378,.604,.026],[.708,-.424,.759,.047],[.628,-.434,.927,.04],
          [.546,-.389,1.034,.012]],coat,.835);
    line([[.704,-.594,.144,.047],[.762,-.468,.397,.047],[.727,-.551,.668,.081],
          [.591,-.699,1.008,.064],[.502,-1.021,1.207,.012]],coat,.763);
    oval(f*.437,-1.673,1.912,.064,.098,.143,0x201513,13);
    line([[.376,-1.748,1.982,.023],[.391,-1.652,2.036,.061],[.457,-1.56,1.933,.062],
          [.488,-1.577,1.809,.047],[.493,-1.683,1.768,.013]],0x5e3929,.82);
    line([[.474,-1.696,1.417,.026],[.477,-1.818,1.541,.03],[.416,-1.897,1.867,.026],
          [.296,-1.914,2.091,.025],[0,-1.872,2.261,.019]],0x191213,.78);
    line([[.457,.286,-.417,.078],[.687,-.026,-.093,.093],[.751,-.329,.284,.106],
          [.738,-.571,.544,.095],[.623,-.814,.961,.078],[.524,-1.16,1.221,.081],
          [.522,-1.447,1.421,.087]],hide,.849,11);
    if(!field)line([[.689,-.043,-.192,.016],[.765,-.311,.152,.017],[.806,-.421,.426,.017],
          [.76,-.64,.654,.018],[.603,-.964,1.022,.018],[.569,-1.309,1.312,.015]],0x956843,.91,6);
    for(const [x,y,z,c,r] of [[.772,-.323,.227,brass,.186],[.846,-.331,.238,0xe6ad53,.094],
        [.542,-1.44,1.405,brass,.124],[.617,-1.44,1.405,coffee,.066]]){
      oval(f*x,y,z,.063,r,r,c,15);
    }
    // A second disc marks the junction of cheekpiece and browband.
    oval(f*.71,.031,.211,.084,.161,.168,brass,12);
    oval(f*.769,.031,.211,.062,.104,.108,gold,10);
    if(!field)for(let j=0;j<4;j++)oval(f*(.774-.061*j),-.553-.219*j,.551+.249*j,.039,.041,.04,brass,7);
  }
  const band=(y,w,d,z,drop)=>{
    const at=(u,t,r=0)=>{
      const a=2*PI*u;
      return v((w+r)*sin(a),y+drop*cos(a)+t,(d+r)*cos(a)+z-.591*t);
    };
    panel([-.089,0,.089],36,0x552b1c,(u,t)=>at(u,t));
    for(const e of [-.086,.059])panel([e,e+.021],36,0xaf753d,(u,t)=>at(u,t,.019));
    if(!field)for(let j=-5;j<=5;j++)oval(...at(j/17,0,.028),.029,.029,.029,brass,7);
  };
  band(-1.368,.521,.713,1.389,-.083);
  band(.092,.712,.935,.201,-.052);
  forelock(kit,mane);
}

function horseNeck(kit,coat,mane){
  const {form,oval,strand,panel,field}=kit;
  const rings=[[-1.265,.697,.912,.221],[-.998,.971,1.374,.209],
    [-.384,1.228,1.637,.132],[.136,1.302,1.704,.089],[.759,1.237,1.701,.044],
    [1.294,1.169,1.619,.081],[1.816,1.051,1.566,.237],[2.247,.93,1.374,.428],
    [2.568,.864,1.292,.679],[2.951,.738,1.117,.864],[3.311,.687,.97,1.079],
    [3.691,.652,.868,1.291],[3.968,.572,.747,1.526],[4.229,.403,.508,1.746]];
  // Flatten the back of the withers where the rider sits. The mane roots
  // follow these same sections so a forward lean cannot expose their ends.
  const trim=y=>.571*(1-T.MathUtils.smoothstep(y,1.23,3.554));
  form(rings,coat,34,.004,null,null,(p,a)=>{
    const fold=cos(6*a-1.43*p.y)+.434*sin(7*a-.914*p.y);
    const ridge=exp(-((cos(a)-.618+.056*p.y)**2/.016)-((p.y-1.112)**2/1.519));
    p.x*=1+.031*fold+.089*ridge;
    p.z+=trim(p.y)*Math.max(0,-cos(a))**2;
    p.tint=.937+.146*fold+.199*ridge+.149*cos(3*a+.736*p.y)+.119*cos(p.y*2-.5);
  });
  for(const s of [-1,1]){
    const brow=(u,t)=>{
      const a=PI*u;
      return v(1.31*sin(a)*s,.442+1.306*u+t,1.903*cos(a)+.067);
    };
    panel([-.173,-.094,.102,.157],29,hide,brow);
    for(const edge of [-.164,.119]){
      panel([edge,edge+.038],29,brass,(u,t)=>brow(u,t).add(v(.026*s,0,.026)));
    }
    for(let j=0;j<8;j++)oval(...brow(.033+.048*j,0),.063,.063,.061,j%2?brass:gold,8);
  }
  oval(0,.407,1.989,.379,.384,.109,coffee,17);
  oval(0,.439,2.061,.331,.348,.097,brass,17);
  oval(0,.439,2.133,.172,.187,.049,gold,13);
  if(!field)for(let i=0;i<9;i++){
    const a=i*2*PI/9;
    oval(.251*sin(a),.439+.269*cos(a),2.121,.039,.044,.041,gold,7);
  }
  // Swept crest follows the neck; each lock has a separate tapered tip.
  const spine=t=>{
    const y=T.MathUtils.lerp(1.197,4.229,t);
    const i=rings.findIndex(r=>r[0]>=y);
    const [a,,d,z]=rings[i-1],[b,,h,k]=rings[i];
    return [y,T.MathUtils.lerp(z-d,k-h,(y-a)/(b-a))+trim(y)+.059];
  };
  strand(arc(18,t=>[0,...spine(t),.259+.277*sin(t*PI)]),mane,17,1.174);
  const count=field?16:45;
  for(const side of [-1,1])for(let j=0;j<count;j++){
    const t=(j+.077)/count,[y,z]=spine(t),q=sin(j*3.56+side);
    const w=.703-.247*t+.151*sin(t*PI),l=.826+.153*q-.122*t*t;
    const thick=(field?.246:.167)*(1+.171*q);
    const color=[mane,0x41231c,0x291a16,0x533623,0x382118][(j+(side>0?2:0))%5];
    strand([[.059*side,y-.141,z+.197,thick*.496],[.123*side,y+.17,z-.197,thick],
      [.294*side,y+.109,z-.25,thick*1.157],[.424*side,y-.118,z-.316,thick],
      [w*side*.767,y-l*.527,z-.427,thick*1.3],[w*side,y-l*.823,z-.352-.156*q,thick*.747],
      [(w+.149*q)*side,y-l,z-.481-.104*cos(j),.011]],color,field?6:9,.674,[0,0,1]);
  }
}

function tailBrush({strand,field},camel,mane){
  if(camel){
    // A narrow dock and a dark brush hang just ahead of the wagon rail.
    strand([[0,0,0,.194],[0,-.31,-.313,.144],[0,-.769,-.472,.106],
      [0,-1.216,-.455,.113],[0,-1.493,-.421,.086]],mane,10);
    const locks=field?5:12;
    for(let j=0;j<locks;j++){
      const a=2*PI*j/locks,x=.117*sin(a),z=.086*cos(a);
      strand([[x*.39,-1.088,-.469+z*.4,.047],[x,-1.471,-.428+z,.085],
        [x*1.23,-1.784,-.41+z,.072],[x,-2.078+.109*sin(a*4),-.438+z,.008]],
        j%3?coffee:mane,6);
    }
    return;
  }
  const count=field?9:38;
  const curve=(t,a,d,w)=>{
    const wave=sin(7*t+a),s=t*t;
    const depth=.437+.317*sin(PI*t);
    return [w*d*sin(a+.918*t)+.086*wave,-4.342*t-.497*s*cos(a),
      -2.576*t-.289*sin(6.224*t)+.122*wave+d*depth*cos(a+.981*t)];
  };
  strand(arc(14,t=>[...curve(t,0,0,1),.477+.276*sin(PI*t)-.396*t**6]),mane,18,.879);
  for(let j=0;j<count;j++){
    const a=2*PI*j/count,q=cos(j*4.114);
    strand(arc(field?6:13,t=>{
      const u=t*(.927+.096*q);
      const r=(field?.214:.126)*(1.143+.271*q+.342*sin(t*PI))*(1-t**7)+.009;
      return [...curve(u,a,.791+ .207*q,.394+.286*sin(PI*t)),r,.773+.341*cos(a+t*8.134)];
    }),[mane,mane,0x533623,0x291a16,0x382118][j%5],field?6:8,.917);
  }
}

export function tassel({form,field,rod,oval},[x,y,z],len,hue=0xd69735){
  const r=len*.205;
  rod([x,y,z],[x,y-.341*len,z],r*.233,hue,r*.337,6);
  if(!field)oval(x,y-.318*len,z,.721*r,.715*r,.721*r,coffee,10);
  form([[y-len,1.033*r,1.041*r,z,x],[y-.959*len,r,r,z,x,0xf1b74d],
    [y-.647*len,.764*r,.741*r,z,x],[y-.416*len,.428*r,.461*r,z,x],
    [y-.379*len,.513*r,.579*r,z,x,0xf1b74d]],hue,field?9:14,.056);
}

function camelNeck(kit,coat,mane){
  const {form,oval,panel,strand,field}=kit;
  const sections=[[-1.021,.493,.668,.911],[-.86,.827,.957,.939],
    [-.578,.976,1.162,.876],[-.117,.994,1.248,.892],[.341,.911,1.224,1.283],
    [.786,.819,1.041,1.684],[1.061,.716,.891,1.924],[1.422,.669,.833,2.047],
    [1.961,.582,.674,2.193],[2.365,.548,.671,2.206],[2.687,.522,.651,2.154],
    [3.017,.528,.643,2.121],[3.531,.484,.591,2.134],[3.819,.329,.362,2.217]];
  form(sections,coat,29,.028,null,null,(p,a,j)=>{
    p.tint=.866+.161*cos(a*3+.973*j)+.104*sin(7*a+1.148*j)+.137*cos(11*a-2.8*j);
  });
  const fur=(x,y,z,l,j)=>{
    strand([[x*.794,y+.264,z-.186,.074],[x,y+.204,z-.024,.14],[x*1.094,y-.136,z+.102,.12],
      [x+.081*sin(j),y-l*.719,z+.169,.071],[x+.06*cos(j),y-l,z+.137,.009]],
      j%4?coat:mane,7,.784);
  };
  if(!field)for(const side of [-1,1]){
    for(let j=0;j<38;j++){
      const u=j/38,y=-.565+u*2.833;
      const x=(.231+.398*sin(j*6.913)**2)*side;
      fur(x,y,2.031+u*1.824-.781*u*u-.264*x*x,.697+.244*sin(j*3.76),j);
    }
  }
  for(const f of [-1,1]){
    const band=(u,t)=>{
      const a=PI*u;
      return v(.801*f*sin(a),1.3+t+.611*(1-cos(a)),1.992+.901*cos(a));
    };
    panel([-.118,.036,.137],17,red,band);
    for(let j=0;j<4;j++){
      const p=band(.047+j*.112,.023);
      oval(...p,.081,.092,.092,gold,9);
      if(j%2===0)tassel(kit,p,.813+.068*j);
    }
  }
}

function camelHead(kit,coat,mane){
  const {form,oval,strand,field}=kit;
  form([[-.817,.14,.324],[-.647,.428,.572,-.042],[-.361,.549,.681],
    [-.067,.638,.73],[.168,.657,.717],[.479,.584,.563,.033],
    [.661,.438,.418,.069],[.893,.426,.384,.038],[1.193,.526,.443,-.042],
    [1.424,.469,.374,.034],[1.572,.304,.243,.098],[1.614,.122,.128,.117]],
    coat,27,.017,null,null,(p,a)=>{
      const z=p.y;p.y=-p.z;p.z=z;
      p.tint=.907-.158*cos(a)+.114*sin(3*p.z+a)-.247*Math.max(0,z-.934);
    });
  for(const f of [-1,1]){
    const cord=(points,c,d=.814,n=8)=>strand(points.map(([x,...rest])=>[x*f,...rest]),c,n,d,[f,0,0]);
    oval(f*.489,.554,-.326,.243,.252,.266,mane,17);
    oval(f*.622,.582,-.246,.129,.162,.137,coffee,13);
    oval(f*.609,.105,.314,.123,.134,.194,coffee,14);
    oval(f*.693,.114,.361,.064,.098,.126,0x171012,12);
    oval(f*.749,.133,.398,.026,.026,.023,flax,7);
    cord([[.541,.135,.062,.019],[.688,.259,.259,.077],[.638,.218,.429,.053],
          [.493,.093,.544,.022]],mane);
    cord([[.432,.063,1.296,.023],[.474,.064,1.387,.041],[.414,.01,1.465,.022]],coffee);
    cord([[.436,-.176,1.183,.016],[.506,-.167,1.311,.032],
          [.343,-.236,1.542,.029],[0,-.191,1.637,.018]],coffee);
    cord([[0,.446,.664,.061],[.418,.331,.622,.08],[.532,-.101,.731,.102],
          [.482,-.421,.736,.071],[.381,-.531,.609,.079],[0,-.667,.487,.052]],red);
    cord([[.163,.681,-.037,.068],[.569,.421,-.193,.083],[.719,.069,-.165,.076],
      [.692,-.249,.139,.069],[.562,-.336,.637,.071]],red);
    oval(.57*f,-.324,.66,.112,.146,.144,brass,11);
    tassel(kit,[f*.571,-.39,.66],.771);
    if(!field){
      tassel(kit,[f*.696,-.268,.119],.598,0xb02e23);
      for(let j=0;j<7;j++)oval(f*(.729-.017*j),.108-.071*j,-.201+.115*j,.051,.056,.062,gold,8);
      for(let j=0;j<18;j++){
        const q=j/18,x=.317+.166*sin(PI*q),l=.357+.179*sin(j*4.33);
        cord([[x,.634-.196*q,-.338+q*.496,.061],[x+.134,.682-.201*q,-.238+q*.611,.097],
          [x+.153,.536-.143*q,-.118+q*.574,.054],[x+.184,.433-.25*l,-.164+q*.676,.007]],j%3?coat:mane);
        cord([[x,-.421,-.386+q*.811,.054],[x,-.669,-.376+q*.826,.081],
          [x*.854,-.648-l,-.268+q*.784,.006]],j%4?coat:mane);
      }
    }
  }
  oval(0,.539,.011,.534,.317,.528,coat,16);
  if(!field)for(let i=-8;i<=8;i++){
    const x=i*.058;
    strand([[x,.624,-.351,.083],[x,.833-.386*x*x,-.163,.139],
      [x+.059,.814-.391*x*x,.179,.108],[x+.064,.641+.066*sin(i*2),.434,.058],
      [x-.027,.426-.076*cos(i*3),.593,.008]],i%4?coat:mane,8);
  }
}

export function animal(kit,camel,role){
  const {part,form,oval,strand,field}=kit;
  const coat=camel?role===-1?0xa76636:0xb97b45:role?0xcdab80:0x934425;
  const nose=camel?0x82502b:role?0x725645:0x4c2924,mane=camel?0x754021:0x351e1b;
  part('barrel');
  // Cross-sections from croup, flank and rib cage through to the breast.
  form([[-3.91,.445,.682,.083],[-3.66,1.014,1.144],[-3.178,1.346,1.579],
    [-2.44,1.482,1.687],[-1.747,1.401,1.58],[-1.049,1.395,1.507,-.009],
    [.042,1.47,1.6,-.077],[1.249,1.548,1.778,-.046],[2.241,1.448,1.898,.016],
    [2.949,1.241,1.526,-.11],[3.481,.854,1.128,-.27],[3.739,.268,.422,-.34]],
    coat,33,.008,null,null,(p,a)=>{
      p.set(p.x,-p.z,p.y);
      const rib=Math.cos(p.z*4.38+Math.sin(a)*1.269);
      if(!camel){
        p.z*=1.115;p.y*=1.062;
        const waist=exp(-((p.z-.186)**2/1.512));
        p.x*=1-.092*waist;
        p.y-=.137*waist*T.MathUtils.smoothstep(p.y,.318,1.603);
      }
      const shoulder=exp(-((p.z-2.477+.31*p.y)**2/.397)-((p.y-.276)**2/1.721));
      const haunch=exp(-((p.z+2.764-.23*p.y)**2/.58)-((p.y-.374)**2/1.415));
      p.x*=1+.053*shoulder+.056*haunch;
      p.tint=.847-.207*Math.cos(a)+.044*rib-.086*Math.cos(p.z*1.51)+.263*shoulder+.227*haunch;
    });
  if(camel){
    for(const [z,w,h] of [[-1.789,1.127,3.712],[1.044,.949,3.333]]){
      const cup=[[.084,.739],[.318,1.143],[.572,1.175],[.719,.98],
        [.812,.759],[.913,.624],[.977,.357],[1,.172]];
      form(cup.map(([t,r])=>[t*h,w*r,w*r*1.058,z-.14*t]),coat,33,.026,null,null,(p,a)=>{
        p.tint=.866+.162*sin(11*a+7.51*p.y)+.113*cos(3*a-3*p.y);
      });
      const count=field?25:173;
      for(let i=0;i<count;i++){
        const a=i*2.39996,r=Math.sqrt((i+.5)/count),q=sin(i*4.232);
        const path=arc(field?3:5,t=>{
          const k=Math.min(1.294,.921*r+.224*t+.094*t*t+.07*q*t);
          const angle=a+.438*t*(.693+.522*q);
          const y=h*(1.016-.308*k*k)+.047*q+.077*sin(PI*t)-.401*t**4;
          const radius=(field?.129:.061)*(.714+.328*sin(PI*t))*(1-t**4)+.003;
          return [w*k*sin(angle),y,z-.147+w*k*cos(angle),radius,.841+.249*q-.323*t];
        });
        strand(path,i%9?coat:mane,field?5:6,.489,[sin(a)*.573,1,cos(a)*.573]);
      }
    }
  }else for(const s of [-1,1]){
    strand([[s*1.299,-.952,-2.126,.058],[s*1.424,-.624,-2.243,.259],
      [s*1.488,.043,-2.56,.346],[s*1.326,.736,-2.627,.417],
      [s*1.039,1.327,-2.616,.233],[s*.687,1.642,-2.417,.036]],coat,14,.459,[s,0,0]);
  }
  part('neck');
  if(camel)camelNeck(kit,coat,mane);else horseNeck(kit,coat,mane);
  part('muzzle');
  if(camel)camelHead(kit,coat,mane);else horseHead(kit,coat,mane);
  part('tail');
  tailBrush(kit,camel,mane);
  for(const a of [-1,1])for(const s of [-1,1]){
    const key=`${a}:${s}`;
    const pastern=part('cannon'+key,-1);
    part('haunch'+key);
    kit.skin(pastern,[[-1.947,.154,.194,.077],[-1.879,.181,.218,.031],[-1.81,.216,.242,-.042],
      [-1.726,.197,.227,-.05],[-1.641,.161,.183,-.034],[-1.457,.151,.189,-.037],
      [-1.294,.164,.181,-.022],[-1.169,.173,.204,-.013],[-1.092,.203,.236],
      [-1.046,.221,.254],[-1,.234,.286],[-.954,.246,.278],[-.872,.233,.251],
      [-.808,.266,.302],[-.713,.322,.396],[-.617,.381,.484],
      [-.492,.434,.611],[-.361,.504,.722],[-.216,.587,.916],[-.062,.612,1.016],
      [.106,.568,.987],[.262,.539,.919],[.427,.353,.642],[.497,.192,.377]],
      coat,field?16:26,.002,(p,theta)=>{
        const thigh=exp(-((p.y+.489)**2/.086));
        const bulge=sin(theta*3.46+p.y*.997);
        const r=(camel?1.359:1.293)+(camel?.236:.561)*exp(-((p.y+1.414)**2/.264));
        p.x*=r;p.z*=r;
        if(a<0&&p.y>-.899)p.z+=.212*cos(theta)+.34*thigh-.264*exp(-(p.y**2/.036));
        p.x+=s*thigh*(.082+.061*bulge);
        p.tint=.901+.134*bulge+.081*sin(p.y*13.117)+.07*thigh;
        p.tint*=1-(camel?.316:.592)*T.MathUtils.smoothstep(-p.y,1.04,1.803);
        if(!camel)p.tint*=1+.113*sin(2*theta-1.03*p.y)+.166*exp(-((p.y+.239)**2/.047));
      });
    if(camel&&!field){
      for(let j=0;j<34;j++){
        const a=j*2.392,r=.863+.156*sin(j*7.913);
        const point=(y,w,d,radius)=>[w*r*sin(a),y,d*r*cos(a),radius];
        const l=.732+.114*sin(37*j);
        strand([point(-.198,.618,.724,.042),point(-.314,.701,.971,.127),
          point(-.484,.642,.852,.112),point(-.559,.624,.789,.078),
          point(-l,.536,.714,.008)],j%6?coat:mane,6,.709);
      }
    }
    part('foot'+key);
    if(camel){
      for(const f of [-1,1]){
        form([[0,.226,.456,.129,f*.152],[.107,.249,.497,.138,f*.167],
          [.222,.214,.461,.131,f*.154,0x895031],[.314,.189,.337,.068,f*.136,coat],
          [.451,.174,.21,.023,f*.088,coat]],nose,17,.029);
        oval(f*.197,.144,.539,.142,.133,.132,coffee,9);
      }
    }else{
      form([[0,.449,.579,.149],[.064,.476,.601,.137],[.118,.474,.592,.127],
        [.338,.416,.493,.079,0,0x422b26],[.442,.384,.439,.048,0,0x482b26],
        [.482,.363,.414,.014,0,nose],[.521,.366,.416,.016,0,0x4f271d],
        [.601,.301,.332,-.016,0,0x4f271d],[.738,.26,.263,-.066,0,0x4f271d]],
        hoof,26,.011,null,null,(p,a)=>{p.tint=.784+.211*cos(4*a)+.056*sin(a*13);});
    }
  }
}
