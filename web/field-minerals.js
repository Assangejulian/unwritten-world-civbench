// Lithic outcrops in local map units. Split vertices at cleavage planes for
// sharp specular edges, and keep the host rock continuous between deposits.
const {sin,cos,PI}=Math;
const shard=[[-.74,.87],[.25,1],[.96,.38],[.81,-.64],[.12,-.91],[-.52,-1],[-1,-.21]];
const block=[[-.97,.9],[.76,1],[1,.73],[.96,-.88],[-.78,-1],[-1,-.55]];
const cubic=[[-1,1],[1,1],[1,-1],[-1,-1]];
const lens=[[-1,.33],[-.63,1],[.71,.8],[1,.08],[.49,-.94],[-.61,-.64]];
const matrix={
  jade:[0x463c31,0x716854,0x938469,0x4d6154],
  gypsum:[0x735443,0x9e8061,0xc19d74,0xdcbf94],
  marble:[0x616175,0x9897a2,0xc3bdbe,0x90959e],
  amber:[0x392b23,0x604331,0x94694a,0x594135],
  silver:[0x302d38,0x474757,0x737384,0x444850],
  salt:[0x966659,0xcc957d,0xeab49c,0xffd9b9],
  mercury:[0x4b3936,0x826658,0xc5aea1,0xa6907e]
};
export function mineralStudy(key,near,{pose,vertex,indices,twig}){
  const host=matrix[key];
  const noise=(x,z,t)=>sin(26.26*x+31.3*z+t*15.19)*cos(18.08*x+z*22.04-t*11.23);
  function polygon(points,color,light=1){
    const ids=points.map(p=>vertex(...p,color,light));
    for(let i=2;i<ids.length;i++)indices.push(ids[0],ids[i-1],ids[i]);
  }
  // A fractured prism with an angled top. The returned frame lets mineral
  // inclusions follow the cut without floating or z-fighting.
  function prism(x,y,z,w,h,d,yaw,colors,outline=shard,tilt=.18,taper=.77,lean=.1){
    const [base,body,edge,top]=colors,c=cos(yaw),s=sin(yaw);
    const point=(u,v,t=1,offset=0)=>[
      x+w*u*c+d*v*s+w*lean*t,y+t*(h+tilt*(u*.32-v)*d)+offset,z+d*v*c-w*u*s];
    const rough=outline===shard||outline===lens;
    const layers=near?[[0,1.07],[.56,1],[.89,taper+.11],[1,taper]]:[[0,1],[1,taper]];
    let prev;
    for(const [i,[t,r]] of layers.entries()){
      const ring=outline.map(([u,v],j)=>{
        if(!rough||t===1)return point(u*r,v*r,t);
        const q=noise(x,z,j*2+i);
        const spread=r*(1+.17*q);
        return point(u*spread,v*spread,t*(1+.14*noise(z,x,j+i*8)));
      });
      if(prev)for(let j=0;j<ring.length;j++){
        const k=(j+1)%ring.length;
        const wall=[prev[j],prev[k],ring[k],ring[j]];
        const light=.98+.16*sin(41*j+8*x+i);
        if(near&&rough&&w>2.8){
          const center=[0,1,2].map(k=>wall.reduce((v,p)=>v+p[k]*.25,0));
          center[1]+=.22*noise(z,j,i);
          for(let n=0;n<4;n++)polygon([wall[n],wall[(n+1)%4],center],
            n===2&&i===1?body:[base,body,edge][i-1],light+.17*noise(j,i,n));
        }else polygon(wall,near?[base,body,edge][i-1]:body,light);
      }
      prev=ring;
    }
    polygon(prev,top);
    return (u,v,offset=.028)=>point(u*taper,v*taper,1,offset);
  }
  function vein(frame,path,color,width,depth=.04){
    let a,b;
    for(const [i,[u,v]]of path.entries()){
      const r=width*(.57+.4*sin(i*1.51)),c=frame(u-r,v,depth),d=frame(u+r,v,depth);
      if(i)polygon([a,b,d,c],color);
      a=c;b=d;
    }
  }
  function gravel(){
    for(let i=0;i<(near?27:7);i++){
      const a=i*2.4,r=11.4+2.2*sin(i*1.77),w=.53+1.32*(1+sin(i*3.1))*.49;
      prism(sin(a)*r,-.48,cos(a)*r*.78,w,w*.84+.24,w*.74,a,host,lens,.23,.56);
    }
  }
  pose(0,0);
  gravel();
  if(near)for(let i=0;i<11;i++){
    const a=2.4*i,r=9.47+2.1*sin(i),w=1.85+.96*sin(i*4.3);
    prism(r*cos(a),-.9,r*sin(a)*.75,w,w*1.31+.8,w*.82,a,host,shard,.28,.51);
  }
  const bed=(x,z,w,h,d,a)=>prism(x,-1,z,w,h+1,d,a,host,shard,.13,.78);
  if(key==='gypsum'){
    bed(-1,-.4,11,3.2,7.1,-.2);bed(6,3.2,6.9,2.5,4,.7);
    // Selenite: parallel cleavage lines and broad, slanted twin blades.
    function crystal(x,z,yaw,rake,len,w,shade){
      const c=cos(yaw),s=sin(yaw),t=sin(rake),l=cos(rake);
      const pt=(a,b,d)=>[x+(a*l+b*t)*c+d*s,1+b*l-a*t,z+d*c-(a*l+b*t)*s];
      const outline=[[-w,0],[w,0],[w,len-w*.52],[w*.15,len+.52*w],[-w,len-w*.44]];
      const front=outline.map(([a,b])=>pt(a,b,w*.27)),back=outline.map(([a,b])=>pt(a,b,-w*.27));
      polygon(front,shade);polygon(back.slice().reverse(),0xc7cfcd);
      for(let j=0;j<5;j++){
        const k=(j+1)%5;
        polygon([front[k],front[j],back[j],back[k]],j===1?0xa1b6bd:0xfff5d9);
      }
      if(near)for(const u of [-.95,-.58,.18,.32,.86]){
        const a=u*w,b=len-w*.56,r=u===-.95?.2:.085;
        for(const d of [w*.28,-w*.28]){
          const stripe=[pt(a,1,d),pt(a+r,1,d),pt(a+r,b,d),pt(a,b,d)];
          polygon(d<0?stripe.reverse():stripe,u<0?0xfff9df:0xb5cace);
        }
      }
    }
    for(const spec of [[-4,-1,-.28,-.55,12,2.8,0xe1e6e4],[-2,-2,.2,.19,15,3.2,0xfff5db],[1,-1,.1,.72,13.7,2.7,0xe5ebe3],
      [4,-1,-.48,1.13,9.9,2.3,0xcad9e0],[-1,2.6,.76,-.85,10,2.2,0xf5ebd9],[3,3,-.65,.55,7.9,2.26,0xfff8e7],
      [-6,3,-1.1,.75,6.2,1.7,0xcadbe2],[1,5,-1.1,1.06,5.7,1.59,0xe9e5d8]])crystal(...spec);
    if(near)for(let j=0;j<14;j++){
      const a=j*2.39;
      crystal(7.4*sin(a),4.8*cos(a),a-PI*.5,.56+.5*cos(j*.89),3.8+1.56*sin(3.2*a),1.08+.38*cos(a),j%2?0xd2dad8:0xe1e8ea);
    }
  }else if(key==='jade'){
    // Dark weathering rind and an uneven window into the green core.
    bed(-8,-4,6.3,5.6,5,.4);bed(4,-5,5,4.2,4.4,.65);
    for(const [x,z,w,h,d,a] of [[-3.8,-2,8.5,10.5,7.4,-.24],[7.2,2,6,6.8,4.6,.81],[-4,7,5.5,4,3.1,-.7]]){
      const f=prism(x,-.8,z,w,h,d,a,[0x3c4039,0x79725e,0x9f926e,0x727056],shard,.47,.83,.09);
      const rim=[[-.72,.57],[-.54,.83],[.07,.78],[.18,.92],[.57,.58],[.81,.35],[.61,.02],[.69,-.38],[.25,-.61],[.11,-.87],[-.46,-.74],[-.51,-.48],[-.79,-.16],[-.55,.06]];
      const center=f(-.11,.05,.052);
      for(let i=0;i<rim.length;i++){
        const u=rim[i],v=rim[(i+1)%rim.length];
        const half=([a,b])=>f(a*.75,b*.78,.064);
        polygon([f(...u),f(...v),half(v),half(u)],[0x41816b,0x62ad82,0x9ec5a1][i%3]);
        polygon([half(u),half(v),center],[0x288364,0x168363,0x258c63,0x46a875][i%4]);
      }
      if(near){
        vein(f,[[-.43,.77],[-.31,.38],[-.18,.26],[-.12,-.01],[.15,-.28],[.23,-.62]],0xb1deb4,.046,.1);
        vein(f,[[.22,.78],[.35,.28],[.32,.13],[.42,-.04],[.41,-.45]],0x175744,.06,.12);
        vein(f,[[-.15,.21],[-.16,.02],[-.38,-.14],[-.49,-.5]],0x719e83,.025,.12);
      }
    }
  }else if(key==='amber'){
    // Fractured resin in a low bed of lignite and split driftwood.
    bed(-5,-2,9,3.4,6.5,-.3);bed(6,2,8.1,2.25,5.1,.3);
    for(const [x,z,yaw,w]of [[-5,4.6,.39,9.2],[4,-5.8,-.29,8.8]]){
      const f=prism(x,-.8,z,w,4.5,2.4,yaw,[0x32261c,0x64422e,0x754b2e,0x93613d],shard,.2,.92);
      if(near)for(let j=0;j<5;j++)twig(...f(-.89,j*.3-.84),...f(.8,j*.31-.68),.14,.05,j%2?0x483123:0xc78a58);
    }
    for(const [x,z,y,w,h,a]of [[-3.6,-1.5,1.55,6.9,7.1,.36],[5.4,1.5,1.1,4.2,4.5,-.6],[.6,6.9,.1,3.82,3.05,-.07],[-10,2.7,1,2.4,3.2,.63],[9.5,-3.3,1.8,2.3,3.1,.09]]){
      const f=prism(x,y,z,w,h,w*.69,a,[0x893207,0xe87107,0xffbd23,0xe88b0c],lens,.47,.77,-.15);
      polygon([f(-.9,.33),f(-.61,.9),f(.5,.79),f(.17,.06),f(-.56,-.29)],0xffad0a);
      polygon([f(.17,.06),f(.51,.79),f(.94,.09),f(.42,-.85)],0xc35309);
      if(near){
        polygon([f(-.9,.32,.067),f(-.64,.84,.067),f(.13,.78,.067),f(-.54,.55,.067)],0xffdc52);
        vein(f,[[-.61,.74],[-.48,.34],[-.19,.26],[.14,.08],[.23,-.41]],0xffef9a,.04,.09);
        for(let j=0;j<8;j++){
          const u=.54*sin(j*3.7),v=.53*cos(j*1.71);
          polygon([f(u,v,.07),f(u+.09,v,.07),f(u+.04,v-.08,.07)],j%2?0xfddd81:0x753c17);
        }
      }
    }
  }else if(key==='marble'){
    for(const [x,z,w,h,d] of [[-.8,-4,10.8,10.5,5.6],[-5.7,4.8,7.35,6.55,4.48],[6.2,4.4,6.7,4.9,4],[10.3,-3.5,3.64,3.6,4.6]]){
      const f=prism(x,-1,z,w,h,d,.26+.09*cos(x),[0x9795a2,0xcacbd0,0xe0dfde,0xeeeae1],block,.18+.08*cos(z),.95);
      for(let i=0;i<(near?5:2);i++){
        const line=Array.from({length:10},(_,j)=>[sin(j*.83+i*.9+x)*.1+noise(i,x,j)*.05+.32*j/9-.84+(near?i*.29:i*.65),.85-j*.19]);
        vein(f,line,i===1?0x696d7b:0xb5b5be,i===1?.055:.033,.029+i*.007);
        if(near&&i===1)vein(f,[line[4],[line[4][0]+.23,-.03],[.04,-.05],[.27,-.23]],0x94929d,.028,.071);
      }
    }
  }else if(key==='salt'){
    bed(-1,1,13.8,1.1,10,-.2);
    // Blocky halite crystals with stepped rims on a pale crust.
    for(let j=0;j<(near?25:11);j++){
      const a=j*2.4,r=2.6*Math.sqrt(j),w=j===0?4.4:j<7?2.7:1.1+.6*cos(j);
      const f=prism(r*sin(a),-.5,r*.76*cos(a),w,2*w+1,w,a, [0xc98675,0xf2b7a2,0xffeeda,j%3?0xfff6ed:0xffd8c5],cubic,.18,.96,.01);
      if(near&&j<7)for(let i=0;i<4;i++){
        const p=cubic[i],q=cubic[(i+1)%4],at=(u,k)=>f(u[0]*k,u[1]*k);
        polygon([at(p,.87),at(q,.87),at(q,.73),at(p,.73)],0xedd6c7);
      }
    }
  }else{
    // Cinnabar grows in vermilion pockets. Native silver runs in branching
    // veins across dark country rock with filiform wire on exposed surfaces.
    for(const [x,z,w,h,d,a] of [[-4,-2,9,10.4,6.8,.35],[7,-1,6.7,7.6,5.7,-.17],[-1,6,8,4.7,3.9,.1],[-10,3,4,3.8,3.1,.6]]){
      const f=prism(x,-1,z,w,h,d,a,host,shard,.45,.75);
      if(key==='mercury'){
        vein(f,[[-.61,.83],[-.2,.48],[-.28,.29],[.06,-.04],[.08,-.25],[.65,-.71]],0x972817,.18);
        vein(f,[[.48,.82],[.24,.54],[.09,.17],[-.28,.29],[-.75,-.21]],0xe26738,.09,.062);
        for(let i=0;i<(near?18:6);i++){
          const b=i*2.39,v=.76*sin(b+x),w2=w*(.15+.18*Math.abs(cos(i*1.25+x)))*(i<6?1:.42);
          const [xx,yy,zz]=f(-v*.56+.26*cos(i*2.8+z),v);
          prism(xx,yy-w2*.97,zz,w2,w2*(1.11+.26*Math.abs(cos(b))),w2*.8,b,[0x712e18,0xb23c23,0xff7244,i%3?0xd93d1d:0x952620],shard,.37,.76,-.21);
        }
      }else{
        vein(f,[[.3,.94],[.25,.72],[-.14,.33],[-.2,.06],[.03,-.29],[-.18,-.57],[-.15,-.9]],0xf3f9ff,.14);
        vein(f,[[-.14,.33],[-.45,.14],[-.55,-.18],[-.92,-.28]],0xc4cbd8,.096,.062);
        if(near)for(let i=0;i<4;i++){
          const u=i*.15-.28,v=.53*cos(i*1.2);
          let p=f(u,v);
          for(let j=1;j<=7;j++){
            const q=f(u+j*.058+.15*sin(j*1.65+i),v+.16*sin(j*1.62+x),j*(.23+.14*sin(i+x)));
            twig(...p,...q,.24,.24,j%2?0xf3f8ff:0xa3b1c5,4);p=q;
          }
        }
      }
    }
  }
}
