import * as T from './vendor/three/three.module.js';
import {carveCrew,rowCrew} from './galley-crew.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const gold=0xe6ad53,dark=0x4f271d,oak=0x995623,red=0x923c21,flax=0xd49b54;

export function carveGalley(kit){
  const {part,form,rod,strap,oval,box,panel,field}=kit;
  part('hull');
  form([[-.862,.568,5.834],[-.161,1.678,7.697],[.134,1.824,8.332],
    [.473,2.022,8.669,0,0,oak],[.569,2.09,8.778],[.976,2.224,8.998],
    [1.133,2.286,9.112,0,0,gold],[1.284,2.309,9.137,0,0,red],
    [1.777,2.31,9.31,0,0,red],[1.862,2.367,9.327,0,0,gold],
    [2.067,2.531,9.388],[2.126,2.236,9.238,0,0,oak],
    [1.773,2.148,9.117]],dark,64,0,null,null,(p,a)=>{
      p.y+=1.526*(p.z/9.4)**6;
      p.x*=1+.092*Math.sin(a)**2;
    },true);
  // A curved deck sits below the gunwales. Closing the sheer with a fan
  // from the high bow would cut through the rowers at waist height.
  const deck=Array.from({length:27},(_,i)=>(i-13)*.699);
  const board=(u,z)=>v((u-.5)*4.624*Math.sqrt(1-(z/9.124)**2),1.834+1.551*(z/9.4)**6,z);
  panel(deck,18,0x683a25,board);
  for(let i=0;i<11;i++){
    panel(deck,4,[0xa86337,0xbd7742,0xc9854b,0xb8733f][i%4],(u,z)=>{
      const p=board((i+.028+.938*u)/11,z);
      p.y+=.031;p.tint=.944+.081*Math.sin(i*9+z*2.1+u*.7);
      return p;
    });
  }
  for(const s of [-1,1]){
    const post=Array.from({length:25},(_,i)=>{
      const u=i/24,a=Math.PI*(1.192*u-.494);
      return [0,4.536+1.286*Math.sin(a),-8.377-1.148*Math.cos(a)];
    });
    post.unshift([0,.21,-7.933],[0,1.83,-8.907]);
    if(s>0){
      // The bow ends in a long-necked ochre bird, the stern in a narrow curl.
      form([[2.006,.533,.613,8.934],[2.596,.394,.549,9.341],
        [3.639,.317,.373,9.519],[4.334,.256,.334,9.664],
        [4.989,.214,.268,9.998],[5.464,.241,.413,10.243],[5.79,.227,.351,10.353],
        [5.965,.138,.239,10.328]],0xbd7742,21,.017);
      oval(0,5.696,10.361,.273,.257,.406,0x99642e,17);
      rod([0,5.737,10.621],[0,5.327,11.156],.169,0xd69847,.057,14);
      rod([0,5.593,10.526],[0,5.292,11.125],.095,dark,.042,10);
      // A carved comb folds back toward the helmsman.
      for(let j=0;j<3;j++){
        const x=(j-1)*.107;
        strap([[x,5.861,10.369],[x,6.034,10.147],[x,5.921,9.903],
          [x,5.672,9.761],[x,5.506,9.612]],.063,0xad6a32);
      }
      for(const f of [-1,1]){
        strap([[f*.225,5.671,10.361],[f*.209,5.332,9.974],[f*.241,4.695,9.709],
               [f*.213,3.857,9.412],[f*.259,3.095,9.18]],.069,gold);
        oval(.234*f,5.711,10.402,.067,.092,.083,0xffe3ac,11);
        oval(.276*f,5.715,10.427,.055,.077,.057,0x271914,10);
        for(let i=0;i<4;i++){
          const y=3.307+i*.391;
          strap([[f*.311,y,9.368+i*.111],[f*.244,y+.133,9.686+i*.136],
            [f*.206,y+.421,9.853+i*.107]],.042,i%2?0x815037:0xc9904b);
        }
      }
    }else{
      strap(post,.269,0x69442c);
      for(const f of [-1,1]){
        strap(post.map(([x,y,z])=>[x+f*.243,y,z]),.067,0xb97b45);
        if(!field)strap(post.map(([x,y,z])=>[x+f*.171,y+.14,z+.041]),.035,0xc68c37);
      }
      oval(...post.at(-1),.267,.239,.246,oak,14);
    }
    const rail=(z,h)=>[s*2.692*Math.sqrt(1-(z/9.416)**2),h+1.526*(z/9.4)**6,z];
    const line=Array.from({length:21},(_,i)=>(i-10)*.932);
    for(const [h,r,c] of [[2.101,.106,oak],[2.494,.077,dark],[1.886,.053,gold]])
      strap(line.map(z=>rail(z,h)),r,c);
    for(const z of line.slice(1,-1)){
      rod(rail(z,2.047),rail(z,2.542),.066,dark);
      if(!field)oval(...rail(z,2.521),.081,.078,.088,gold,6);
    }
    for(const [i,h] of [1.041,1.319,1.561,1.812].entries()){
      const edge=line.map(z=>{
        const p=rail(z,h);
        p[0]*=.925+.005*i;return p;
      });
      strap(edge,i===2?.052:.033,i===2?0xe0a74a:0x4f271d);
      if(!field)for(let j=1;j<edge.length-1;j++){
        const [x,y,z]=edge[j];
        oval(x+.043*s,y,z,.038,.034,.034,0xc9904b,6);
      }
    }
    // The long eye is painted on a raised cheek, following the taper of the bow.
    // The clinker planks continue forward into the stem, below the carving.
    const layers=[-.208,-.036,.331,.6,.931,1.078,1.22,1.471,1.748,1.913,2.163];
    for(let k=1;k<layers.length;k++){
      panel([layers[k-1],layers[k]],21,k<5?(k%2?0x63432e:0x503425):k===5||k===9?0xa77238:k<9?red:dark,(u,h)=>{
        const f=(h+.229)/2.433,z=6.477+u*(4.572-1.732*f);
        const breadth=(1.871-.667*(1-f))*(1-u)**.728;
        const p=v(s*(breadth+.027),h+(1.197+.212*f)*u**2.773,z);
        p.tint=.872+.133*Math.sin(k+5.029*u);
        return p;
      });
    }
    for(const [y,z] of [[.949,10.993],[1.194,10.741],[2.696,9.559]])
      rod([s*.119,y-.227,z-.068],[s*.079,y+.513,z-.444],.086,0x553224,.129,9);
    const cheek=(z,h)=>v(s*(2.72*Math.sqrt(Math.max(0,1-(z/9.473)**2))+.021),h+1.514*(z/9.4)**6,z);
    const eye=(u,h)=>{
      const p=cheek(6.851+1.923*u,1.179+.411*h*Math.pow(Math.sin(u*Math.PI),.719)+.186*u);
      p.x+=s*(.059+.081*Math.sin(u*Math.PI));
      return p;
    };
    panel([-1,-.5,0,.5,1],18,0xffe3ac,eye);
    for(const h of [-1,1]){
      const rim=Array.from({length:22},(_,i)=>eye(i/21,h).toArray());
      strap(rim,.044,0x271914);
      if(h>0)strap(rim.map(([x,y,z])=>[x+.011*s,y+.103,z]),.038,0xb17635);
    }
    for(const [dx,r,c] of [[.031,.264,0x271914],[.089,.184,0x6e4930],[.132,.133,0x1c1513]]){
      const m=eye(.581,0).add(v(s*dx,0,.038));
      oval(...m.toArray(),r*.612,r,r,c,16);
    }
    const light=eye(.568,.146).add(v(s*.22,0,.038));
    oval(...light.toArray(),.031,.038,.043,0xffedc5,8);
    for(const h of [.853,1.79,2.136]){
      const path=Array.from({length:11},(_,i)=>cheek(6.964+.187*i,h).toArray());
      path.push([s*.492,h+1.668,9.24],[s*.306,3.668,9.354]);
      strap(path,h>2?.075:.051,h===.853?0x43271a:0xa86a34);
    }
    for(let j=0;j<21;j++){
      const z=-7.081+j*.667;
      const a=rail(z,1.961),b=rail(z,1.377);
      b[0]*=.932;
      rod(a,b,.037,0x75412a);
      if(!field)oval(a[0]+s*.012,a[1],a[2],.047,.05,.054,0xab7449,8);
    }
    strap([[0,11.372,.116],[s*.196,9.371,-1.061],[s*1.724,2.113,-5.716]],.022,0x744e31);
    strap([[0,11.372,.116],[s*.666,9.404,2.628],[s*.983,3.047,8.55]],.019,0x936745);
  }
  for(let i=0;i<4;i++)box(0,2.641,-7.269+i*.539,2.708,.168,.511,oak);
  for(const s of [-1,1])box(.854*s,2.251,-6.542,.169,.823,1.86,dark);
  for(let i=0;i<4;i++)box(0,2.595,6.008+i*.487,2.976-i*.273,.176,.461,i%2?oak:0xb8733f);
  for(const s of [-1,1])box(.81*s,2.277,6.519,.181,.678,1.224,dark);
  rod([0,1.831,.116],[0,12.32,.116],.217,0x754028,.116,14);
  for(const y of [2.35,2.57,4.49,4.62,10.496,11.21,11.723,12.156])
    rod([0,y,.116],[0,y+.077,.116],y<5?.227:.164,gold);
  oval(0,12.321,.116,.187,.196,.181,oak);
  carveCrew(kit);
  part('yard');
  rod([-5.77,0,0],[5.77,0,0],.111,dark,.111,11);
  for(const s of [-1,1]){
    strap([[0,1.052,0],[s*5.216,.049,0]],.036,dark);
    for(let j=0;j<5;j++)rod([s*(j+.19),-.175,0],[s*(j+.19),.096,0],.054,gold);
  }
  part('sail');
  const billow=(u,h)=>{
    const x=u*2-1;
    const fill=Math.sin(Math.PI*h);
    const crease=.047*Math.sin(56*u-.81*h)+.026*Math.cos(93*u-2*h);
    const belly=Math.sin(Math.PI*9*u)**2;
    const tension=Math.sin(14*x-3*h)*Math.abs(x)**6;
    const p=v(x*(5.276-1.026*h+.156*fill),-h*(5.716+.572*x*x+.171*x)-.069-.064*belly*h**5,
      fill*(2.591+.186*x*x+.084*belly)+h*(.408-.067*x*x)+crease*.641+.098*tension*fill);
    p.tint=.856+.041*Math.sin(59*u)+.136*fill-.149*Math.abs(x)**8-.16*h**3+.091*belly+.069*tension;
    return p;
  };
  const rows=Array.from({length:field?13:29},(_,i)=>i/(field?12:28));
  panel(rows,54,flax,billow);
  for(const edge of [0,1]){
    panel([0,.32,.68,1],54,0xbb763c,(u,t)=>{
      const p=billow(u,edge+(1-2*edge)*.037*t);
      p.z+=.016+.032*Math.sin(Math.PI*t);
      return p;
    });
  }
  for(let i=0;i<=9;i++){
    const seam=rows.map(h=>billow(i/9,h).toArray());
    strap(seam,i%9===0?.039:.011,i%9===0?dark:0xc38f4f);
    if(!field)for(let j=0;j<14;j++){
      const h=(j+.314)/14;
      const stitch=(u,e)=>billow(u,e).add(v(0,0,.031)).toArray();
      rod(stitch(Math.max(0,i/9-.004),h),stitch(Math.min(1,i/9+.004),h+.009),.009,0x995623,.01,5);
    }
  }
  for(const h of [0,.046,.943,1]){
    const seam=Array.from({length:34},(_,i)=>billow(i/33,h).toArray());
    strap(seam,h===1?.047:.023,h===1?dark:0xc9904b);
  }
  part('streamer');
  strap([[0,.11,0],[0,-.184,-.108],[0,-.422,-.137]],.07,0x995623);
}

export function sailGalley(b,t,walk,p,{gather,strike,recoil,fall,sink,volley,brace}){
  const turn=Math.sin(p*Math.PI)**2;
  b.hull.position.y=.107*Math.sin(t)-12.74*sink;
  b.hull.rotation.set(.029*Math.cos(t)-.061*gather+.107*strike-.137*recoil+.327*fall-.039*brace,
    .719*turn-.107*gather+.066*strike,.052*Math.sin(t)+.157*turn+.33*recoil+.893*fall+.127*brace,'YXZ');
  const attach=(bone,x,y,z)=>{
    bone.position.set(x,y,z).applyQuaternion(b.hull.quaternion).add(b.hull.position);
    bone.quaternion.copy(b.hull.quaternion);
  };
  rowCrew(b,attach,t,walk,turn,fall,recoil,volley);
  attach(b.yard,0,10.693,.169);
  b.yard.rotateY(-1.045+.114*Math.sin(t)+.538*turn+.341*gather-.178*strike);
  b.sail.position.copy(b.yard.position);
  b.sail.quaternion.copy(b.yard.quaternion);
  b.sail.scale.z=(.861+.193*Math.sin(t-.611)+.284*walk+.427*turn)*(1-.849*sink);
  attach(b.streamer,0,12.196,.134);
  b.streamer.rotateY(.41+.311*Math.sin(t+.436));
}
