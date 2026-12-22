// All animals face local +Z. Build one indexed, vertex-coloured herd per LOD.
// Sections carry depth and width separately so joints can narrow without
// pinching the forearm, shin or the broad weight-bearing face of a paw.
const {PI,sin,cos,hypot}=Math;
const tau=PI*2;
const ink=0x211a1a,ivory=0xffedc6;
export function fieldAnimals(key,near,{pose,vertex,join,cap,litter}){
  const sides=[-1,1];
  const sparse=(rows,ids)=>near?rows:ids.map(i=>rows.at(i));
  function skin(rows,n,paint,buried=false){
    let prev;
    for(const [i,row] of rows.entries()){
      const ring=[];
      for(let j=0;j<n;j++)ring.push(paint(row,cos(tau*j/n),sin(tau*j/n),i,j));
      if(prev)join(prev,ring);
      else if(!buried)cap([...ring].reverse(),vertex(row[0],row[1],row[2],row[5],.72));
      prev=ring;
    }
    const row=rows.at(-1);
    if(!buried)cap(prev,vertex(row[0],row[1],row[2],row[5],.95));
  }

  // Parallel-transport an elliptical cross-section around a curved limb.
  function curve(rows,n=near?7:3){
    let a=1,b=0,c=0;
    const basis=rows.map((_,i)=>{
      const p=rows[i-1]||rows[i],q=rows[i+1]||rows[i];
      let dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
      const len=hypot(dx,dy,dz)||1;
      dx/=len;dy/=len;dz/=len;
      const dot=a*dx+b*dy+c*dz;
      a-=dot*dx;b-=dot*dy;c-=dot*dz;
      let norm=hypot(a,b,c);
      if(norm<.001){a=0;b=dz;c=-dy;norm=hypot(b,c)||1;}
      a/=norm;b/=norm;c/=norm;
      return [a,b,c,dy*c-dz*b,dz*a-dx*c,dx*b-dy*a];
    });
    skin(rows,n,([x,y,z,w,h,color],u,v,i)=>{
      const [a,b,c,d,e,f]=basis[i],ny=u*b+v*e;
      return vertex(x+w*u*a+h*v*d,y+w*u*b+h*v*e,z+w*u*c+h*v*f,color,.94+.18*ny);
    });
  }

  // Paired lids sit on the temples; no billboards or camera-facing features.
  function eyes(x,y,z,w,brow,shift=0){
    if(!near)return;
    for(const d of sides){
      curve([[shift+d*(x-.07),y+.37*w,z-w*1.6,.06,.4*w,brow],[shift+d*x,y+.6*w,z,.54*w,.72*w,brow],
        [shift+d*(x-.10),y+.29*w,z+w*1.4,.025,.21*w,brow]],5);
      curve([[shift+d*(x-.08),y,z-w,.03,.05,ink],[shift+d*x,y,z,w*.72,w*.91,0x1a1011],
        [shift+d*(x-.07),y,z+w,.04,.07,ink]],6);
      curve([[shift+d*(x+w*.54),y+w*.31,z+.03,.04,.05,0xd8b584],
        [shift+d*(x+w*.61),y+w*.33,z+.1,.052,.072,0xf8d597]],4);
    }
  }

  function elephant(calf){
    const hide=calf?0x98877a:0x92877e,shadow=0x655c58,light=0xaca29a,ear=0x84756a;
    const spine=[[0,7.4,-7.8,.3,.65,shadow],[0,7.22,-7.38,1.86,2.31,hide],
      [0,7.01,-6,3.11,3.5,hide],[0,7.08,-4,3.61,4.21,hide],
      [0,7.18,-1.47,3.97,4.47,hide],[0,7.21,.6,3.99,4.42,hide],
      [0,7.36,2.74,3.59,3.74,hide],[0,7.63,3.93,2.78,3.15,shadow],
      [0,8.1,4.81,2.91,3.41,hide],[0,8.37,6.24,2.87,3.39,hide],
      [0,8.29,7.46,2.34,2.81,light],[0,8.12,8.31,1.56,2.23,hide],
      [0,7.92,8.69,.95,1.22,hide]];
    skin(sparse(spine,[0,2,4,6,7,9,11,12]),near?16:7,([x,y,z,w,h,t],u,v,i,j)=>{
      const dome=z>4&&v>.8?.33*(1-Math.abs(u)*2):0;
      return vertex(x+w*u,y+h*v-dome,z,t,.91+.17*v+(near?.042*sin(i*4+j*31):0));
    });
    for(const d of sides){
      for(const front of [false,true]){
        const stride=(front?1:-1)*d;
        const hip=front?2.21:-4.72,ankle=hip+(front?.51:-.37)+stride*.94;
        const x=d*(front?2.01:2.12);
        const rows=[[x*.91,8,hip,1.51,front?1.79:2.18,hide],
          [x,5.88,hip,1.58,front?1.62:1.95,hide],
          [x,4.54,hip+(front?-.24:.36)+stride*.3,1.27,1.44,hide],
          [x,3.48,hip+(front?.03:-.26)+stride*.62,1.12,1.13,hide],
          [x,2.72,hip+(front?.29:-.56)+stride*.86,1.05,1.09,shadow],
          [x,1.28,ankle,1.02,1.1,hide],[x,.87,ankle+.11,1.16,1.31,hide],
          [x,.28,ankle+.18,1.23,1.45,shadow],[x,-.29,ankle+.18,1.15,1.32,shadow]];
        // Horizontal rings keep the sole level despite changing stride.
        skin(sparse(rows,[1,3,5,8]),near?9:4,([x,y,z,w,h,t],u,v)=>vertex(x+u*w,y,z+v*h,t,y<.6?.72:1),true);
        if(near)for(const a of [-.56,0,.56]){
          const tx=x+1.09*sin(a),tz=ankle+.12+1.45*cos(a);
          curve([[tx,.69,tz-.08,.13,.08,light],[tx,.38,tz,.27,.13,0xc3b29a],
            [tx,.1,tz+.035,.27,.09,0x927d67]],5);
        }
      }
      // Recurved ear fan with the upper rim rolled forward and a folded lobe.
      const outline=[[1.66,10.37,6.39],[2.54,11.26,6.89],[3.88,11.57,6.07],
        [5.37,11.22,5.3],[6.23,10.17,4.33],[6.26,8.97,4.08],
        [5.8,7.85,4.48],[5.38,6.53,4.44],[4.45,5.49,4.99],
        [3.68,5.78,5.9],[3.31,6.81,6.11],[2.1,7.87,6.65]];
      const edge=sparse(outline,[0,2,4,7,8,10,11]);
      const rim=edge.map(([x,y,z],i)=>vertex(x*d,y,z,ear,.89+.12*sin(i*3)));
      const center=vertex(3.68*d,8.87,5.94,ear,.94);
      if(!near)cap(rim,center);
      else{
        const fold=edge.map(([x,y,z],i)=>vertex(d*(3.68+(x-3.68)*.78),8.87+(y-8.87)*.77,1.47+z*.78+.16*cos(i*3),i<5?hide:ear));
        join(rim,fold);cap(fold,center);
        cap([...rim].reverse(),vertex(4.15*d,8.79,4.57,shadow));
      }
      if(!calf)curve(sparse([[1.42*d,7.08,7.16,.79,.89,shadow],[1.55*d,6.32,7.87,.61,.68,0xcbb588],
        [1.77*d,5.62,8.68,.48,.52,ivory],[1.98*d,5.09,9.64,.37,.4,ivory],
        [2.14*d,4.86,10.67,.26,.31,ivory],[2.19*d,5.08,11.76,.16,.2,ivory],
        [2.11*d,5.85,12.78,.024,.024,0xfffae7]],[0,2,4,6]),near?8:4);
    }
    eyes(2.23,8.61,7.56,.273,shadow);
    const trunk=[[0,8.31,7.63,1.61,1.48,hide],[0,7.54,8.37,1.39,1.19,hide],
      [0,6.01,8.87,1.06,1.04,hide],[0,4.49,9.22,.88,.87,shadow],
      [0,3.38,9.86,.81,.8,hide],[.08,2.56,10.68,.75,.77,hide],
      [.28,2.21,11.56,.68,.70,hide],[.55,2.43,12.61,.6,.62,hide],
      [.72,3.12,13.25,.52,.55,hide],[.76,3.94,13.28,.46,.5,shadow],
      [.69,4.42,12.94,.5,.54,light]];
    if(calf)for(const p of trunk){
      p[0]-=.26*(p[2]-8);p[2]-=.32*(p[2]-8);p[1]-=.68*Math.max(0,6-p[1])*.36;
    }
    if(near){
      const folded=[];
      for(const [i,row] of trunk.entries()){
        folded.push(row);
        if(i===0||i>=6)continue;
        for(let j=1;j<4;j++){
          const next=trunk[i+1],v=row.map((n,k)=>n+(next[k]-n)*j/4);
          v[3]*=j%2?1:.955;v[4]*=j%2?1:.955;v[5]=j%2?hide:0x776c65;
          folded.push(v);
        }
      }
      curve(folded,10);
      curve([[.03,8.68,-7.22,.31,.28,shadow],[.37,6.54,-7.88,.21,.23,hide],
        [1.14,3.33,-8.14,.13,.14,hide],[1.28,2.81,-8.18,.31,.34,ink],[1.42,1.73,-8.01,.045,.035,ink]],6);
    }else curve(sparse(trunk,[0,2,4,6,8,10]),5);
  }

  function smallMammal(i){
    const fox=key==='furs',boar=key==='truffles',sheep=!fox&&!boar;
    const feeding=(sheep||fox)?i===1:i===0,ram=sheep&&!i;
    const pelt=fox?[0xbe5224,0xd8762c,0xb34c20][i]:boar?(i?0x996949:0x795746):[0xebdcc0,0xefe4cc,0xf8ebd6][i];
    const dark=fox?0x502c24:boar?0x422d28:0x49352b;
    const head=fox?pelt:boar?0x78553e:i===2?0x916a48:0x533e32;
    const muzzle=fox?0xd39661:boar?0xae785f:0x765744;
    const collar=fox?0xf9e7c9:boar?0x956847:0xd8bd99;
    // The belly rises towards the loin. The shoulder and the rump are
    // separate high points, especially pronounced on the boar.
    const back=fox?
      [[-4.8,4.56,.25,.58],[-4.22,4.61,1.19,1.33],[-3.14,4.54,1.6,1.79],
        [-1.99,4.49,1.42,1.52],[-.8,4.49,1.32,1.45],[.57,4.4,1.49,1.68],
        [1.93,4.44,1.61,1.95],[2.83,4.72,1.49,1.83],[3.47,5.2,1.03,1.58],[3.9,5.21,.6,.86]]:
      boar?
      [[-5.36,4.39,.35,.71],[-4.73,4.34,1.65,1.83],[-3.51,4.26,2.15,2.36],
        [-2,4.46,2.31,2.54],[-.52,4.56,2.49,2.78],[.86,4.71,2.61,2.9],
        [2.19,4.89,2.64,2.96],[3.48,4.79,2.32,2.6],[4.49,4.72,1.83,1.91],[5.32,4.51,1.18,1.36]]:
      [[-4.93,4.37,.51,.75],[-4.45,4.47,1.76,1.83],[-3.5,4.54,2.42,2.26],
        [-2.35,4.52,2.59,2.41],[-1,4.53,2.61,2.44],[.42,4.56,2.62,2.48],
        [1.95,4.62,2.58,2.46],[2.89,4.75,2.29,2.38],[3.8,4.8,1.78,1.96],[4.46,4.7,.95,1.28]];
    const haunch=back.map(([z,y,w,h])=>[0,y,z,w,h,pelt]);
    if(near&&sheep)for(let j=haunch.length-2;j>=0;j--){
      const r=haunch[j].map((v,k)=>(v+haunch[j+1][k])/2);
      haunch.splice(j+1,0,r);
    }
    skin(sparse(haunch,[0,2,4,6,9]),near?(sheep?22:14):5,([x,y,z,w,h,t],u,v,j,k)=>{
      const tuft=near&&sheep?1+.056*cos(2.96*j+1.26*k+.13*j*k)+.048*sin(5.31*k+1.1*j*k)+.028*cos(k*3.05-j*2.24):1;
      if(fox)t=v<-.54?collar:j>6&&v<-.14?ivory:v>.78?0xb84b21:pelt;
      if(boar)t=i&&v>.15&&k%2===1?0xd5a56a:v>.74?dark:v>.17?0x82583b:pelt;
      return vertex(w*u*tuft,y+h*v*tuft,z,t,.88+.19*v+.92*(tuft-1));
    });
    for(const d of sides){
      for(const front of [false,true]){
        const stride=(front?1:-1)*d*(i?1:.78),x=d*(fox?1.01:boar?1.57:1.66);
        const socket=front?2.23:-3.12;
        const knee=socket+(front?-.18:.54)+stride*.29;
        const hock=socket+(front?.08:-.56)+stride*.81;
        const toe=hock+.39+stride*.16;
        const thigh=fox?.72:boar?1.06:.87,ankle=fox?.285:boar?.41:.32;
        const hoof=fox?0x38241d:0x272022;
        const legs=[[x*.94,5.05,socket,thigh*.97,thigh*1.53,pelt],
          [x,3.82,socket,thigh,thigh*(front?1.32:1.56),pelt],
          [x,2.89,knee,thigh*.72,thigh*.93,boar?pelt:fox?0xa74b23:dark],
          [x,2.47,knee+.05,thigh*.55,thigh*.68,dark],
          [x,1.68,hock,ankle*1.12,ankle*1.42,dark],
          [x,1.2,hock+.066,ankle*.91,ankle*1.09,dark],
          [x,.62,toe-.26,ankle*.95,ankle*1.1,dark],
          [x,.31,toe,ankle*1.43,ankle*1.84,hoof],[x,-.16,toe+.05,ankle*1.36,ankle*1.9,hoof]];
        skin(sparse(legs,[1,4,8]),near?7:3,([x,y,z,w,h,t],u,v)=>vertex(x+w*u,y,z+h*v,t,.9+.08*cos(u)),true);
      }
    }
    // A continuous neck turns into a brow, cheek, nasal bridge and muzzle.
    // Let the browsing animal reach the ground without shortening its legs.
    const neck=fox?
      [[2.1,4.89,1.49,1.84,pelt],[3.08,5.31,1.57,1.91,pelt],[3.81,5.96,1.39,1.57,pelt],
        [4.49,6.34,1.45,1.42,pelt],[5.29,6.21,1.36,1.18,pelt],[5.87,6.02,1.03,.94,pelt],
        [6.24,5.83,.77,.61,muzzle],[7.08,5.69,.48,.37,muzzle],[7.38,5.69,.35,.3,ink],[7.53,5.74,.18,.18,ink]]:
      boar?
      [[2.58,4.74,2.27,2.46,pelt],[3.45,4.64,2.23,2.51,pelt],[4.42,4.35,1.99,2.23,head],
        [5.17,4.17,1.81,1.83,head],[5.99,3.85,1.48,1.53,head],[6.59,3.43,1.18,1.24,head],
        [7.23,3.12,.96,.95,head],[8.16,2.83,.84,.69,muzzle],[8.47,2.94,.95,.75,0xb77962],[8.61,2.97,.91,.69,0x694237]]:
      [[2.24,4.97,1.81,1.66,pelt],[3.15,5.61,1.88,2.16,pelt],[3.86,6.19,1.67,2.12,pelt],
        [4.44,6.76,1.51,1.74,collar],[5.13,6.87,1.34,1.5,head],[5.79,6.59,1.24,1.34,head],
        [6.31,6.13,.99,1.12,head],[6.99,5.49,.83,.76,head],[7.17,5.29,.68,.61,muzzle],[7.41,5.19,.38,.44,ink]];
    const drop=z=>feeding?Math.max(0,z-2.5)*(fox?.79:boar?.34:.86):0;
    const bend=z=>Math.max(0,z-3.9)**2*(i===0?.047:-.049);
    const reach=z=>feeding?z-Math.max(0,z-4.01)*(fox?.22:boar?.12:.36):z;
    const face=(x,y,z,w,h,t)=>[x+bend(z),y-drop(z),reach(z),w,h,t];
    const skull=neck.map(([z,y,w,h,t])=>face(0,y,z,w,h,t));
    skin(sparse(skull,[0,3,5,9]),near?12:4,([x,y,z,w,h,t],u,v)=>{
      if(fox&&v<-.12&&z<7.1)t=collar;
      return vertex(x+w*u,y+h*v,z,t,.97+.18*v);
    });
    const eye=fox?[1.16,6.46,5.73]:boar?[1.53,4.37,5.87]:[1.23,6.94,5.82];
    eyes(eye[0],eye[1]-drop(eye[2]),reach(eye[2]),fox?.22:.225,dark,bend(eye[2]));
    for(const d of sides){
      const ear=fox?
        [[.79,6.91,4.77,.66,.48],[1.02,7.68,4.5,.57,.34],[1.35,8.81,4.29,.03,.05]]:
        boar?
        [[1.28,5.32,4.21,.85,.59],[1.89,6.21,4.13,.71,.41],[2.43,7.15,4.56,.07,.05]]:
        [[1.03,7.25,4.87,.51,.58],[1.88,7.51,4.84,.54,.61],[2.91,7.39,4.57,.056,.07]];
      const tip=ear.map(([x,y,z,w,h],m)=>face(d*x,y,z,w,h,m===2?ink:dark));
      if(near){
        curve(tip,6);
        const [a,b,c]=ear;
        curve([a,b,c].map(([x,y,z,w,h],m)=>face(d*x,y,z+h*.89,w*.53,h*.28,m===2?dark:fox?0xda8c6b:0xb47e68)),4);
      }else curve([tip[0],tip[2]],3);
      if(boar&&!i)curve(sparse([face(d*.82,2.67,6.56,.36,.32,0xbd9774),face(d*1.11,2.64,6.99,.25,.21,ivory),
        face(d*1.39,2.92,7.36,.19,.17,ivory),face(d*1.52,3.4,7.42,.12,.11,ivory),
        face(d*1.49,3.93,7.23,.016,.029,ivory)],[0,2,4]),near?6:3);
      if(near&&boar)curve([face(d*.38,3.02,8.53,.14,.19,ink),face(d*.38,3.05,8.68,.11,.18,ink)],6);
      if(ram){
        const horn=Array.from({length:near?19:6},(_,n)=>{
          const t=n/(near?18:5),a=5.86*t,r=1.66-.94*t,w=.56-.48*t;
          return face(d*(1.29+1.16*sin(2.2*t)+.18*t),6.87+r*cos(a),5.19-r*sin(a),w,w,n%2?0xcc9861:0xa87542);
        });
        curve(horn,near?7:3);
      }
    }
    if(fox){
      const brush=[[0,4.88,-3.94,.61,.65,pelt],[.43,4.53,-4.88,.79,.86,pelt],
        [1.12,3.87,-5.79,1.12,1.28,0xb0471e],[1.77,3.15,-6.96,1.28,1.38,pelt],
        [2.08,2.57,-8.14,1.23,1.29,0xbf5d31],[1.89,2.4,-9.07,1.09,1.13,ivory],
        [1.43,2.49,-9.92,.78,.87,ivory],[.58,2.86,-10.99,.052,.054,0xf5ebd9]];
      curve(sparse(brush,[0,2,4,7]),near?10:4);
    }else if(near){
      if(boar){
        curve([[0,5.47,-4.58,.31,.23,dark],[.47,4.67,-5.68,.19,.17,dark],
          [.57,3.49,-5.94,.11,.1,dark],[.18,2.77,-6.06,.19,.26,ink],[.02,2.25,-6.05,.016,.03,ink]],5);
        for(let j=0;j<13;j++){
          const z=.49*j-2.4,y=7.43+.39*sin((z-.03)*.78);
          curve([[0,y-.64,z,.43,.45,dark],[0,y+.27,z-.23,.21,.36,dark],[0,y+.83+.14*cos(j),z-.81,.026,.052,0x322522]],4);
        }
      }else curve([[0,5.12,-4.14,.71,.73,pelt],[0,4.28,-4.98,.57,.52,collar],[.13,3.43,-5.18,.16,.11,collar]],6);
    }
  }

  function trufflePatch(){
    const leaves=[0xbc7a32,0xb8a23f,0x747934,0x92502b],wood=0x694024;
    pose(0,0);
    for(let i=0;i<7;i++){
      const x=-2+1.79*sin(2.43*i),z=4.5+1.34*cos(i*2.43),r=1.14-.103*i;
      if(near)litter(x,z,1.37,leaves,6);
      if(!near&&i>3)continue;
      skin([[-.44,.84],[.31,1],[.79,.84],[1.12,.44]].map(([y,w])=>[x,y*r,z,w*r,w*r,0x35211c]),near?10:4,
        ([x,y,z,w,h,t],u,v,j,k)=>vertex(x+w*u,y+.13*cos(k*8+j),z+h*v,t,1+.52*sin(k*9-j*2.3)));
    }
    pose(8.4,-6.9,-.7);
    for(const x of [-1.4,1.7])litter(x,.63,2.61,[0x959e52,0x8d752c,0x67612b],12);
    const bark=[[0,-.53,0,1.67,1.71,wood],[.21,1.26,.24,1.11,1.13,wood],
      [.42,3.38,.47,.89,.81,wood],[-.48,5.67,1.34,.62,.54,wood],[-1.1,7.8,2.5,.26,.31,wood]];
    curve(sparse(bark,[0,2,4]),near?7:4);
    if(near)for(let j=0;j<6;j++){
      const u=sin(j*2.45),v=cos(j*2.45);
      curve([[.21,1.75,.17,.82,.82,wood],[1.43*u,.47,1.7*v,.53,.53,wood],[3.65*u,-.31,3*v,.16,.14,wood]],5);
    }
    const foliage=[0x737537,0x8e9138,0x9f8531,0xb7913c];
    for(let j=0;j<(near?7:3);j++){
      const angle=2.38*j,x=sin(angle)*2.24,z=cos(angle)*2.36,y=6.35+sin(j*1.2)*1.13;
      curve([[.31,3.46,.57,.51,.43,wood],[x*.69,5.25,z*.8,.32,.33,wood],[x,y,z,.18,.14,wood]],near?5:3);
      const crown=sparse([[-1.72,.93],[-.58,2.24],[.39,2.39],[1.77,1.45],[2.06,.64]],[0,2,4]);
      skin(crown.map(([h,w])=>[x,h+y,z,w,w,foliage[j%4]]),near?12:4,
        ([x,y,z,w,h,t],u,v,m,k)=>vertex(x+w*u*(1+.22*cos(k*8)),y+.56*sin(k*3.71+m*2.43),z+h*v,t,.55+m*.15+.25*sin(k*4+m*3.5)));
    }
  }

  const herd={
    ivory:[[-5,1,.92,1.11],[8.52,-6.2,.71,.64]],
    furs:[[-6,-4.8,.94,1.08],[4.78,6.24,1.26,.96],[7.5,-7.31,.42,.68]],
    sheep:[[-6.1,3.1,.93,1.13],[4.4,-6.76,1.36,1.08],[6.57,7.49,1.27,.74]],
    truffles:[[-7,-3.1,.54,1.18],[8,7.65,-1.86,.83]]
  }[key];
  if(key==='truffles')trufflePatch();
  for(const [i,site]of herd.entries()){
    pose(...site);
    if(key==='ivory')elephant(i>0);
    else smallMammal(i);
  }
}
