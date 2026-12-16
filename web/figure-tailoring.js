import * as T from './vendor/three/three.module.js';

// Half spans in the sculpt's own units, not multipliers on the finished mesh.
// A broader back moves the sleeve seam, not the end of the arm or the saddle.
const cuts={
  warrior:   {shoulder:1.368,chest:1.185,depth:1.186,waist:1.066,limb:1.221,stance:1.449},
  spearman:  {shoulder:1.247,chest:1.062,depth:1.144,waist:1.018,limb:1.178,stance:1.138},
  swordsman: {shoulder:1.357,chest:1.148,depth:1.149,waist:1.082,limb:1.217,stance:1.238},
  horseman:  {shoulder:1.29,chest:1.15,depth:1.20,waist:1.06,limb:1.16,stance:.78},
  scout:     {shoulder:1.186,chest:1.044,depth:1.092,waist:1.009,limb:1.117,stance:.923},
  builder:   {shoulder:1.24,chest:1.104,depth:1.148,waist:1.078,limb:1.153,stance:.901},
  settler:   {shoulder:1.26,chest:1.094,depth:1.164,waist:1.095,limb:1.17,stance:.778},
  missionary:{shoulder:1.19,chest:1.047,depth:1.111,waist:1.093,limb:1.054,stance:.622},
  trader:    {shoulder:1.27,chest:1.13,depth:1.23,waist:1.16,limb:1.12,stance:.77}
};

export function measurements(type,role){
  const cut=cuts[type];
  if(!cut||!role)return cut;
  const build=role===1?.954:1.028;
  return {...cut,shoulder:cut.shoulder*build,chest:cut.chest*build,
    depth:cut.depth*build,limb:cut.limb*build,waist:cut.waist*build};
}

const {smoothstep,lerp}=T.MathUtils;

// The handle and the open leather keeper share the same hip-local frame.
export const malletSeat=new T.Vector3(1.807,.863,.326);
export const malletTilt=new T.Quaternion().setFromEuler(new T.Euler(.078,.022,.306,'YXZ'));

// Cut the garment, embroidery, straps and fasteners on the same last.
// Doing this in bind space also gives the new surfaces correct normals.
export function fitSection(name,cut){
  if(!cut)return null;
  const {waist,chest,depth,limb}=cut;
  if(name==='coat')return p=>{
    const rib=smoothstep(p.y,.78,2.51),neck=smoothstep(p.y,2.75,3.57);
    const w=lerp(waist,chest,rib),d=lerp(waist+.044,depth,rib);
    p.x*=lerp(w,1.054,neck);
    p.z*=lerp(d,1.096,neck);
    p.z+=.054*rib*(1-neck);
  };
  if(name.startsWith('calf')||name.startsWith('thigh'))return p=>{
    const volume=.991+.671*(limb-1)+.088*Math.cos(p.y*3.9+.791)**2;
    p.x*=volume;
    p.z*=1+.589*(volume-1);
  };
  if(name.startsWith('shoe'))return p=>{p.x*=1.205;p.z*=1.162;};
  if(name==='cape')return p=>{p.x*=lerp(chest,1.095,smoothstep(-p.y,0,3));};
  if(name==='hem'||name==='robe')return p=>{p.x*=waist;p.z*=waist+.044;};
  if(name==='arm1'||name==='arm-1'||name==='wrist1'||name==='wrist-1')
    return p=>{
      const muscle=Math.exp(-((p.y+.542)**2/.094));
      const w=limb*(1-.061*smoothstep(p.y,-.93,-.38)+.056*muscle);
      p.z+=.036*muscle;
      p.x*=w;p.z*=w;
    };
  if(name==='hand1'||name==='hand-1')return p=>p.multiplyScalar(1.213);
  return null;
}

// A continuous under-tunic with an overlapping front. The two skirt bones
// swing about the hips, sharing the central pleat instead of opening a hole.
export function tunic({part,panel,field},type,cut,uniform,shirt){
  const left=part('pleat-1'),right=part('pleat1');
  part('skirt');
  const scout=type==='scout',rider=type==='horseman',worker=type==='builder',guide=type==='settler';
  const length=rider?.932:worker?1.842:scout?1.379:type==='warrior'?1.304:type==='spearman'?1.53:uniform?1.546:1.194;
  const cloth=uniform?.dye??(scout?0x384734:rider?0xf2ddba:guide?0x55473b:shirt);
  const trim=uniform?.trim??(scout?0xb29256:rider?0xcda363:0x976b43);
  const at=(a,t,extra=0)=>{
    const pleat=type==='spearman'?Math.cos(16*a+.847*t)+.45*Math.cos(8*a+.317*t):
      Math.cos(12*a+1.26*t)+.55*Math.cos(7*a-1.75*t);
    const x=Math.sin(a),z=Math.cos(a);
    const profile=1+(type==='spearman'?.053:.034)*pleat+.014*Math.cos(a*4)-.022*Math.cos(2*a+.48*t);
    const r=profile*cut.waist;
    const volume=Math.sin(Math.PI*t);
    const hem=.031*Math.sin(5*a+.44)+.022*pleat+.119*x*x;
    const p=new T.Vector3(x*((1.027+.304*t+.076*volume)*r+extra),
      .555-(length+.555-hem)*t,z*((.789+.246*t+.074*volume)*r+extra)+.073*t);
    if(rider){p.x*=1+.372*t;p.z+=.212*t;}
    if(guide){
      const split=Math.max(0,z)**17;
      p.y+=.296*split*t**1.751-.196*t*x*x;
      p.z+=.043*Math.cos(3*a)*t;
    }
    if(uniform||guide||worker||scout){
      // The front pleats break over the thigh before joining the hem.
      // Weight each side locally to clear the knee as it comes forward.
      const gather=smoothstep(t,.019,.39);
      const fold=Math.exp(-((Math.abs(x)-.483)**2/.123));
      p.z+=z*gather*(guide?.052+.167*fold:worker?.043+.137*fold:.075+.169*fold)*(1-(guide?.673:.453)*t);
      p.x*=1+.056*gather*(1-t);
    }
    p.tint=.731+.186*pleat+.21*t+.102*Math.cos(4*a-3*t);
    p.support=left;p.second=right;
    const walking=guide||worker||scout;
    p.drape=walking?smoothstep(t,.016,.29):uniform?smoothstep(t,.038,.532):smoothstep(t,.15,.92);
    if(walking){
      // Keep a gathered turn just below the belt as the knee rises.
      const ease=.097*Math.sin(Math.PI*Math.min(1,t/.54))**2;
      p.z+=z*ease;p.x+=x*ease*.51;
    }
    p.split=walking||uniform?smoothstep(x,-.27,.27):smoothstep(x,-.372,.372);
    return p;
  };
  const rows=[0,.121,.235,.39,.507,.652,.782,.876,.932,.977,1];
  const loop=(u,t)=>at((u-.5)*2*Math.PI,t);
  panel(rows,type==='spearman'?96:64,cloth,loop);
  panel([.924,.946],64,trim,(u,t)=>at((u-.5)*2*Math.PI,t,.014));
  if(!field)panel([.99,1],64,0x50291c,(u,t)=>at((u-.5)*2*Math.PI,t,.008));
  if(worker){
    // Lay both hides onto the same animated folds. A separate rigid apron
    // would disappear through the shirt every time a knee came forward.
    const bib=(u,t,raise=0)=>{
      const x=2*u-1;
      const a=(.844+.051*Math.sin(Math.PI*t))*x;
      const bottom=.724-.072*x*x+.021*Math.sin(6*x);
      const p=at(a,t*bottom,.086+raise+.018*Math.sin(7*x+3*t));
      p.tint=1.117+.107*Math.sin(6*a+1.236*t)+.043*Math.cos(22*a-t)+.11*t+
        .166*Math.cos(11*a-t*1.107)+.119*Math.sin(t*22+Math.sin(13*a));
      return p;
    };
    panel(rows,41,0x785034,(u,t)=>bib(u,t));
    panel([.964,1],41,0x533623,(u,t)=>bib(u,t,.019));
    panel([.941,.962],41,0x956843,(u,t)=>bib(u,t,.026));
    for(const a of [.022,.962]){
      panel(rows,4,0x543226,(u,t)=>bib(a+.019*u,t,.019));
      if(!field)for(let i=0;i<17;i++){
        const f=i/19+.033;
        panel([f,f+.028],3,0xba8b51,(u,t)=>bib(a+.009*u,t,.034));
      }
    }
    for(const y of [.862,.969])
      panel([y,y+.012],64,0xa57947,(u,t)=>at((u-.5)*2*Math.PI,t,.014));
    return;
  }
  if(type==='spearman'){
    panel([.779,.803,.854,.911,.956,.989],96,0x783721,(u,t)=>at((u-.5)*2*Math.PI,t,.033));
    for(const y of [.779,.813,.958])
      panel([y,y+.016],96,y===.779?0x50291c:0x9d5937,(u,t)=>at((u-.5)*2*Math.PI,t,.052));
    // Edgestitch the valleys of the linen pleats. Carry the pleating through
    // the red facing so that both fabrics fold together on a forward step.
    for(let i=0;i<16;i++){
      const a=(i+.5)*Math.PI/8;
      panel(rows,5,0x70442c,(u,t)=>{
        const p=at(a+.046*u-.052*t,t,.021+.031*smoothstep(t,.75,.79));
        p.tint*=.59+.353*Math.cos(u*6.28);return p;
      });
    }
    return;
  }
  if(guide){
    // The travelling coat separates at the front. The long ends overlap
    // the breeches but remain attached at the belt and bend with the thighs.
    for(const side of [-1,1]){
      const tail=(u,t,h=0)=>{
        const edge=.013+.111*t**2;
        const a=side*(edge+(1.901-edge-.247*t)*u);
        const w=.033*Math.sin(a*6.97+1.91*t);
        const p=at(a,t,.089+w+h);
        p.y-=t*(.422-.134*Math.min(1,u*2))+.056*t*Math.cos(7*u-.419*side);
        p.z+=.051*Math.cos(a)*t*t;
        p.tint*=.979+.208*Math.cos(9*a+1.019*t)+.119*t;
        return p;
      };
      panel(rows,34,0x9c8357,(u,t)=>tail(u,t));
      panel(rows,5,0x644328,(u,t)=>tail(.021*u,t,.018));
      panel([.928,.956,.984],34,0x805134,(u,t)=>tail(u,t,.027));
    }
    return;
  }
  if(!uniform){
    if(type==='scout'){
      const trim=0x775132;
      for(const h of [.113,.152,.863])panel([h,h+.017],56,trim,(u,t)=>at((u-.5)*2*Math.PI,t,.027));
    }
    return;
  }
  const iron=type==='swordsman',hide=type==='warrior';
  const n=iron?15:11;
  for(let j=0;j<n;j++){
    const a=(j-(n-1)*.5)*Math.PI/n;
    const tab=(u,t)=>{
      const f=(u-.5)*2;
      const end=(iron?.779:.924)+.031*Math.cos(a*3)-.023*f*f;
      const p=at(a+f*1.463/n,.075+t*(end-.075),.071+.046*t-.037*f*f);
      p.tint*=(hide?1.277:1)-.34*f*f+.08*Math.cos(4*t);return p;
    };
    panel([0,.2,.47,.75,.932,1],9,hide?(j%2?0xc58a32:0x986329):0x676565,tab);
    if(hide){
      for(const edge of [.102,.863])panel([.153,.374,.62,.874],3,0x6f421d,(u,t)=>{
        const p=tab(edge+u*.043,t);p.x*=1.009;p.z*=1.018;return p;
      });
      panel([.568,.71,.836],7,0xd59839,(u,t)=>{
        const p=tab(.5+(u-.5)*(.446-2.94*Math.abs(t-.709)),t);
        p.x*=1.007;p.z*=1.011;return p;
      });
    }
    panel([.896,.933],6,hide?0xb6762b:0x43302a,(u,t)=>{
      const p=tab(u,t);p.x*=1.019;p.z*=1.023;return p;
    });
  }
}
