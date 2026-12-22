import * as T from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {fieldAnimals} from './field-animals.js';
import {mineralStudy} from './field-minerals.js';

const {PI,sin,cos}=Math,turn=2*PI;
const shapes=new Map();

// Small authored field studies, in map units. The same silhouette is used
// in both renderers. Bake tone variation and ground occlusion per vertex.
function build(key,near){
  const positions=[],colors=[],indices=[];
  const ink=new T.Color();
  let ax=0,az=0,c=1,s=0,k=1;
  function pose(x,z,yaw=0,scale=1){
    ax=x;az=z;k=scale;c=cos(yaw)*k;s=sin(yaw)*k;
  }
  function vertex(x,y,z,rgb,light=1){
    positions.push(ax+c*x+s*z,k*y,az+c*z-s*x);
    ink.setHex(rgb);
    colors.push(ink.r*light,ink.g*light,ink.b*light);
    return positions.length/3-1;
  }
  function join(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      indices.push(a[i],a[j],b[i],a[j],b[j],b[i]);
    }
  }
  function cap(ring,point){
    for(let i=0;i<ring.length;i++)indices.push(ring[i],ring[(i+1)%ring.length],point);
  }
  function hull(x,z,sections,sides,yaw=0,irregular=0){
    let last;
    const u=cos(yaw),v=sin(yaw);
    for(const [i,[y,w,d,rgb,dx=0,dz=0]] of sections.entries()){
      const ring=[];
      for(let j=0;j<sides;j++){
        const angle=turn*j/sides,noise=sin(j*17.61+i*3.7+z*.34);
        const r=1+irregular*noise,tx=w*sin(angle)*r,tz=d*cos(angle)*r;
        ring.push(vertex(x+dx+tx*u+tz*v,y+noise*irregular*w*.32,z+dz+tz*u-tx*v,rgb,
          (i===0?.62:i===1?.91:1.06)*(1+.10*noise)));
      }
      if(last)join(last,ring);
      else cap([...ring].reverse(),vertex(x+dx,y,z+dz,rgb,.45));
      last=ring;
    }
    const [y,w,,rgb,dx=0,dz=0]=sections.at(-1);
    cap(last,vertex(x+dx,y+w*.12,z+dz,rgb,1.13));
  }
  function twig(x,y,z,xx,yy,zz,r,tip,rgb,n=near?5:3){
    const dx=xx-x,dy=yy-y,dz=zz-z,span=Math.hypot(dx,dz),len=Math.hypot(span,dy)||1;
    const u=span?dz/span:1,v=span?dx/span:0,a=[],b=[];
    for(let j=0;j<n;j++){
      const angle=turn*j/n,cs=cos(angle),sn=sin(angle);
      const tx=u*cs-v*dy/len*sn,ty=sn*span/len,tz=-v*cs-u*dy/len*sn;
      a.push(vertex(x+r*tx,y+r*ty,z+r*tz,rgb,.74));
      b.push(vertex(xx+tip*tx,yy+tip*ty,zz+tip*tz,rgb,1.03));
    }
    join(a,b);
    for(let i=1;i<n-1;i++)indices.push(a[0],a[i+1],a[i],b[0],b[i],b[i+1]);
  }
  function blade(x,y,z,angle,length,w,rise,rgb,bend=1.5){
    const u=sin(angle),v=cos(angle),a=vertex(x,y,z,rgb,.63),tip=vertex(x+u*length,y+rise,z+v*length,rgb,1.05);
    const cx=x+u*length*.46,cz=z+v*length*.46,h=y+rise*.56+bend;
    const l=vertex(cx-v*w,h-w*.44,cz+u*w,rgb,.77),r=vertex(cx+v*w,h-w*.39,cz-u*w,rgb,.87);
    if(near){
      const mid=vertex(cx,h,cz,rgb,1.22);
      indices.push(a,mid,l,a,r,mid,l,mid,tip,mid,r,tip);
    }else indices.push(a,r,l,l,r,tip);
  }
  function spray(x,y,z,length,w,rise,palette,count=7){
    for(let j=0;j<(near?count:4);j++){
      const a=turn*j/(near?count:4)+x*.6;
      blade(x,y,z,a,length*(.85+.15*sin(a*3.2)),w,rise+sin(a*2.4),palette[j%palette.length]);
    }
  }
  // Ground leaves and pebbles hide the tiny gaps under feet on a slope.
  function litter(x,z,size,rgbs,count=5){
    if(!near)return;
    for(let j=0;j<count;j++){
      const a=j*2.4+x;
      blade(x+sin(a)*size,.16,z+cos(a)*size,a+1.9,1.7+.5*cos(j),.67,.38,rgbs[j%rgbs.length],.26);
    }
  }
  const bark=0x73502d,straw=0xd5a047,cream=0xf9df9a;
  const grass=[0x677736,0x96a340,0x456129],leaf=[0x315e32,0x779137,0x4f7832,0xa5aa47];
  const orchard=[[-7,-3,-.6,1],[6,3,1.93,.85],[-5,7,.52,.62]];
  const rows=[[-9,-6],[-3,-7],[4,-5],[9,-2],[-10,1],[-4,0],[2,2],[7,5],[-6,7],[0,8]];
  if(['jade','gypsum','amber','marble','mercury','silver','salt'].includes(key)){
    mineralStudy(key,near,{pose,vertex,indices,twig});
  }else if(['bananas','maize','rice','sugar','tobacco','tea','coffee','cotton','dyes','wine',
             'citrus','olives','cocoa','incense','honey'].includes(key)){
    // Curved lamina with a raised, pale midrib. Opposite sides twist
    // independently. Offset tears expose the sky between banana leaflets.
    function frond(x,y,z,a,len,width,rise,arch,rgb,style='broad'){
      if(!near){blade(x,y,z,a,len*1.04,width*1.61,rise,rgb,arch);return;}
      const rib=style==='palm',strap=style==='strap';
      const u=sin(a),v=cos(a),sweep=.09*len*sin(x+z+a*1.63);
      const stem=vertex(x,y,z,rgb,.5),tip=vertex(x+len*u+sweep*v,y+rise,z+len*v-sweep*u,rgb,1.03);
      let prev;
      const steps=rib?10:strap?4:3;
      for(let i=1;i<steps;i++){
        const f=i/steps,bow=sin(PI*f),bend=sweep*f*f;
        const xx=x+u*f*len+v*bend,zz=z+v*f*len-u*bend,h=y+rise*f+arch*bow;
        const radius=width*(strap?1.16-f:rib?Math.min(1,4*f,4-4*f):1-.33*f);
        const twist=.41*width*sin(a+3.6*f);
        const row=[-1,0,1].map(d=>{
          if(!d)return vertex(xx,h,zz,rgb,1.17+.3*f);
          const notch=rib&&i>1&&i<steps-1&&(i+d)%3===0;
          const span=radius*d*(notch?.35:1);
          return vertex(xx+span*v,h+twist*d-.33*radius,zz-span*u,rgb,.66+.18*f+.1*d);
        });
        for(let j=0;j<2;j++){
          if(prev)indices.push(prev[j],row[j],row[j+1],prev[j],row[j+1],prev[j+1]);
          else indices.push(stem,row[j],row[j+1]);
        }
        prev=row;
      }
      indices.push(prev[0],tip,prev[1],prev[1],tip,prev[2]);
    }
    function cluster(x,y,z,angle,span,spread,rise,palette,count){
      const n=near?count:Math.max(4,Math.round(count*.61));
      for(let j=0;j<n;j++){
        const a=angle+2.4*j,s=.81+.17*sin(3*j+z);
        frond(x,y+.14*j,z,a,span*s,spread,rise+.32*span*cos(j*1.69+angle),.22*span,palette[j%palette.length]);
      }
    }
    // Use a tapered profile for berries and stone fruit. Specular caps
    // and darker undersides survive downscaling without a fruit texture.
    function fruit(x,y,z,w,h,col,sides=5){
      if(!near){
        const rim=[];
        for(let i=0;i<5;i++)rim.push(vertex(x+w*sin(turn*i/5),y,z+w*cos(turn*i/5),col,.95));
        cap(rim,vertex(x,y+h,z,col,1.4));
        cap(rim.reverse(),vertex(x,y-h,z,col,.61));
        return;
      }
      const rings=[];
      for(const d of [-1,1]){
        const row=[];
        for(let j=0;j<sides;j++){
          const a=j*turn/sides;
          row.push(vertex(x+w*sin(a),y+d*h*.46,z+w*cos(a),col,d>0?1.14:.69));
        }
        rings.push(row);
      }
      join(...rings);
      cap(rings[0].reverse(),vertex(x,y-h,z,col,.45));
      cap(rings[1],vertex(x-.2*w,y+h,z,col,1.55));
    }
    function roots(x,z,h,rgb){
      if(!near)return;
      for(let i=0;i<5;i++){
        const a=i*2.4+x;
        twig(x,.4*h,z,x+sin(a)*h*1.25,-.3,z+cos(a)*h*1.25,h*.31,.08,rgb,4);
      }
    }
    if(key==='bananas'){
      // Sheathed trunks, pendulous hands and a purple terminal bract.
      for(const [j,[x,z,yaw,k]] of [[-6.3,-2,-.66,1.06],[6,1,.63,.88],[-3,6,.1,.52]].entries()){
        pose(x,z,yaw,k);
        const h=10+.71*j;
        twig(0,-.63,0,1,h,0,1.31,.88,0x83903e);
        if(near)for(let i=0;i<4;i++){
          const a=i*2.4;
          twig(.97*sin(a),.08,.97*cos(a),.71+.91*sin(a),h*.7,.91*cos(a),.56,.21,i%2?0xa39d45:0x616732,4);
          frond(.71,h*.62,0,a,3.2,.97,-4.9,1.6,0xc18e43);
        }
        for(let i=0;i<(near?10:7);i++){
          const a=i*2.4+1.8;
          frond(1,h+i*.18,0,a,9.98-.37*i,1.79-.03*i,-3.83+.8*i,2.94,
            [0x3c7429,0x64892b,0x286639,0x92ab38,0x528d37][i%5],'palm');
        }
        frond(1,h,0,.4,2.36,1.33,6,.7,0xc2ca45);
        if(j===2)continue;
        twig(1,h,0,2.5,h-.1,5.71,.58,.41,0x65802b);
        twig(2.5,h-.1,5.71,2.5,2.1,6.33,.46,.34,0x607722);
        for(let i=0;i<(near?3:2);i++){
          const y=h-2.1-i*1.36;
          for(let m=0;m<(near?6:4);m++){
            const a=turn*m/(near?6:4)+i*.46,u=sin(a),v=cos(a);
            twig(2.5,y-1,6,2.5+u*2.1,y-.24,6+v*2.1,.54,.78,0xffb51d,4);
            if(near)twig(2.5+u*2.1,y-.24,6+v*2.1,2.5+u*2.39,y+.9,6+v*2.39,.78,.2,0xffdf48,4);
          }
        }
        if(near)fruit(2.5,2.23,6.34,.77,1.36,0x943651);
      }
    }else if(key==='maize'){
      // Alternate leaves along a single stem. A cob emerges from a split
      // husk at the middle node, well below the branched terminal tassel.
      for(const [j,[x,z]]of rows.entries()){
        pose(x,z,j*2.38,.94+.14*cos(j*5.6));
        const h=9.9+.9*sin(j*4.7);
        twig(0,-.63,0,0,h,0,.52,.22,0xa1a63a,4);
        for(let i=0;i<(near?7:4);i++){
          const a=PI*i+.26*i,base=1.12+.99*i;
          frond(0,base,0,a,5.4-.29*i,1.02-.047*i,.3+.33*i,1.89,grass[i%3],'strap');
        }
        const ax=2.26;
        twig(0,4,0,ax,8.51,.45,1.23,.69,0xffc024,near?8:5);
        if(near){
          frond(0,3.92,0,.97,2.82,1.14,2.66,.36,0xaab53b);
          frond(0,3.92,0,2.43,2.24,1.06,2.4,.31,0x638832);
          for(let i=0;i<5;i++){
            const a=i*2.4;
            twig(0,h-.67,0,1.49*sin(a),h+1.52+.46*cos(a),1.49*cos(a),.22,.06,cream,3);
          }
          twig(ax,8.33,.45,2.61,9.54,.35,.47,.09,0xa45d1b,4);
        }
        twig(0,h-.45,0,.14,h+2.21,0,.35,.09,cream,3);
      }
    }else if(key==='rice'){
      // Weight bends the panicles in a common wind direction. Each
      // drooping panicle has alternating, pointed secondary grain spikes.
      for(const [j,[x,z]]of rows.entries()){
        pose(x,z,.19*sin(j),.83+.12*cos(j*3.41));
        const n=near?5:2;
        for(let i=0;i<n;i++){
          const a=i*2.4+j*1.2,dx=1.92*sin(a),dz=2.27*cos(a);
          const h=6.3+1.2*sin(a*3.4);
          const tipX=dx+2.6+.83*cos(a),tipZ=dz+.76*sin(a);
          frond(0,-.53,0,a,4.27,near?.71:1.04,4.81,1.3,i%2?0x95a53e:0x657d32,'strap');
          if(!near){
            blade(0,-.51,0,a+1.6,3.8,1.12,4.37,0x879638,1.81);
            blade(dx,h,dz,a-1.45,3.5,.93,-1.44,0xefbd49,.41);
          }
          twig(0,-.43,0,dx,h,dz,.24,.19,0x939e38,3);
          twig(dx,h,dz,tipX,h-.28,tipZ,near?.39:.72,near?.43:.84,straw,3);
          twig(tipX,h-.28,tipZ,tipX+.63,h-2.09,tipZ+.22,near?.46:.91,.24,cream,3);
          if(near)for(let q=0;q<3;q++){
            const f=.32+.32*q,xx=dx+(tipX-dx)*f,zz=dz+(tipZ-dz)*f;
            twig(xx,h-.18*f,zz,xx+.35,h-1.61,zz+(q%2?.61:-.61),.47,.14,q===0?0xeeb042:0xffdd72,3);
          }
        }
      }
    }else if(key==='sugar'){
      for(const [j,[x,z]]of [[-7,-7],[2,-8],[8,-1],[-6,0],[0,4],[-7,7],[7,8]].entries()){
        pose(x,z,j*2.4,.91+.12*cos(j));
        for(let i=-1;i<=1;i++){
          const h=10.1+2.07*sin(i+j),tx=i*1.41,dx=i*2.56;
          twig(tx,-.63,0,dx,h,0,.68,.45,(j+i)%2?0xbca231:0x965735,near?6:4);
          if(near)for(let m=1;m<=3;m++){
            const xx=tx+(dx-tx)*m*.25;
            twig(xx,m*h*.25,0,xx,m*h*.25+.32,0,.71,.68,m%2?0xd2be65:cream,5);
          }
          for(let q=0;q<(near?7:3);q++){
            const a=q*2.4+tx;
            frond(dx,h-.7+.14*q,0,a,5.25-.41*q,.58,-3.4+q*1.02,2.83,grass[q%3],'strap');
          }
          if(near&&i===0)frond(dx,h*.27,0,1.8,2.4,.81,-1.6,.64,0xd79b4d,'strap');
        }
      }
    }else if(key==='tobacco'){
      for(const [j,[x,z]]of rows.entries()){
        pose(x,z,j*1.7,.76+.16*sin(j*6.7));
        const h=8.3+1.22*cos(j*3.37);
        twig(0,-.52,0,0,h,0,.63,.22,0x768035);
        for(let i=0;i<(near?11:6);i++){
          const a=i*2.4;
          frond(0,.6+.52*i,0,a,6.17-.34*i,1.93-.074*i,1.47+.16*i,1.14,
            [0x80902b,0x857436,0x506923,0x94a13c][i%4]);
        }
        for(let i=0;i<(near?4:2);i++){
          const a=i*2.4,tx=1.64*sin(a),tz=1.64*cos(a),y=h+1.63+.52*cos(a);
          twig(0,h-.6,0,tx*.52,y-.94,tz*.52,.23,.16,0x819432,3);
          twig(tx*.52,y-.94,tz*.52,tx,y,tz,.21,.77,i%2?0xf18e9b:0xfac8c0,near?6:3);
        }
      }
    }else if(key==='tea'){
      // Picker's table: contour hedges with dark undersides and a flush
      // of pale paired leaves along their upper ridges.
      for(let j=-1;j<=1;j++){
        pose(0,j*7.44,.07*j);
        const n=near?22:10;
        let prev;
        for(let i=0;i<=n;i++){
          const f=i/n,x=f*23-11,z=1.72*sin(4*f+.6*j),w=2.93*(i===0||i===n?.55:1);
          const h=4.4+.36*sin(33*f+j)+.61*cos(8*f+j);
          const edge=0x304c23,side=0x487529,top=sin(41*f+j)>0?0x86a536:0x77a133;
          const row=[
            vertex(x,-.51,z-w*.69,edge,.48),vertex(x,h*.58,z-w,side,.82),
            vertex(x,h,z-w*.6,top),vertex(x,h+.4,z,top,1.25),
            vertex(x,h-.17,z+w*.6,top),vertex(x,h*.55,z+w,side,.78),vertex(x,-.51,z+w*.72,edge,.48)
          ];
          if(prev)for(let m=0;m<6;m++)indices.push(prev[m],prev[m+1],row[m],row[m],prev[m+1],row[m+1]);
          if(!i||i===n)cap(!i?[...row].reverse():row,vertex(x,h*.57,z,side));
          prev=row;
          if(near){
            const d=i%2?1:-1;
            for(let m=0;m<3;m++){
              const a=i*2.4+m*1.94;
              frond(x,h+.07,z+1.5*d,a,2.12,.73,m*.8-.65,.58,[0x779436,0x98b535,0xcdce56][m]);
            }
            blade(x,h*.65,z-2.1*d,d===1?2.73:.44,2,.92,-.3,0x65832f,.65);
          }else for(let m=0;m<3;m++){
            const a=i*2.4+m*2.1;
            blade(x,h,z,a,3.44,1.33,.89+.66*cos(a),[0x91b435,0x68922a,0xb7cd43][m],.53);
          }
        }
      }
    }else if(key==='coffee'){
      // Opposite glossy leaf pairs on horizontal branches. Cherries
      // ripen at the nodes between each pair, never on the leaf tips.
      const sites=[[-7,-4,.4,1.09],[3,-6,.58,.88],[7,4,-1.58,1.06],[-5,6,1.61,.81]];
      for(const site of sites){
        pose(...site);
        twig(0,-.63,0,0,9,0,.72,.29,bark);
        for(let i=0;i<(near?6:4);i++){
          const a=2.4*i,u=sin(a),v=cos(a),h=2.28+i*.91;
          const x=4.65*u,z=4.65*v;
          twig(0,h,0,x,h+1.66,z,.36,.18,0x655931,4);
          for(const t of near?[.52,.93]:[.74]){
            const xx=x*t,zz=z*t,y=h+t*1.66;
            for(const d of [-1,1]){
              frond(xx,y,zz,a+d*1.14,3.89,1.29,-.94,1.19,d===1?0x386d2e:0x154c2d);
              if(near||d===1)fruit(xx+.64*d*v,y+.54,zz-.64*d*u,near?.68:1,near?.81:1.21,
                (i+d)%3?0xc42714:0xf35520,4);
            }
          }
          if(near)frond(x,h+1.66,z,a,2.33,1.01,.39,1.05,0x8eaa38);
        }
        cluster(0,8.7,0,1.2,3.72,1.14,.14,leaf,6);
      }
    }else if(key==='cotton'){
      // Split bracts cup the lobes of each open boll.
      for(const [j,[x,z]]of rows.entries()){
        pose(x,z,j*2.4,.87+.21*sin(j*4.3));
        twig(0,-.65,0,.2,6.8,0,.47,.21,0x7b6029,4);
        for(let m=0;m<(near?4:2);m++){
          const a=m*2.43,y=4.96+m*.72+.48*sin(j+m),u=sin(a),v=cos(a),dx=2.59*u,dz=2.59*v;
          twig(0,1.26+.87*m,0,dx,y,dz,.32,.19,0x666226,3);
          for(const d of [-1,0,1]){
            blade(dx*.69,y-1,dz*.69,a+d*.9,2.96,1.49,-.84,leaf[m%3],.96);
            if(near)blade(dx,y-.2,dz,a+d*2.1,1.75,.65,.57,0x926026,.19);
          }
          if(near){
            for(let i=0;i<3;i++){
              const angle=a+2.09*i;
              fruit(dx+.62*sin(angle),y+.57+.25*i,dz+.62*cos(angle),.88,1.06,i===0?0xd9caad:0xfff9ed,4);
            }
          }else fruit(dx,y+.87,dz,1.81,1.6,0xfff9ed);
        }
      }
    }else if(key==='dyes'){
      // Flowering dye plants, feathered leaves beneath nodding racemes.
      for(const [j,[x,z]]of rows.entries()){
        pose(x,z,.33*j,.87+.15*cos(j*4.3));
        for(let i=0;i<(near?3:2);i++){
          const a=j+i*2.4,dx=sin(a)*2.54,dz=cos(a)*2.54,h=6.52+sin(4.26*i+j)*1.7;
          twig(0,-.63,0,dx,h,dz,.33,.17,0x6b733e,3);
          for(let m=0;m<(near?3:2);m++){
            const t=.2+.23*m;
            for(const d of [-1,1]){
              frond(dx*t,h*t,dz*t,a+1.23*d,3.61,.91,1.41,.59,[0x32513a,0x456736,0x6a933d][m]);
            }
          }
          const xx=dx*1.28,zz=dz*1.28;
          twig(dx,h,dz,xx,h+3.14,zz,.71,.27,0x6053a8,4);
          if(near)for(let m=0;m<7;m++){
            const t=.14*m;
            blade(dx+(xx-dx)*t,h+3.14*t,dz+(zz-dz)*t,2.41*m,1.52-.79*t,.68,.81,
              [0x5343ab,0x7955c1,0xb179d7,0xdca3df][m>>1],.11);
          }
        }
      }
    }else if(key==='wine'){
      for(const z of [-5.6,5.2]){
        for(const x of [-10,10])twig(x,-.65,z,x,8.6,z,.64,.53,0x95663a,4);
        twig(-11.2,6.8,z,11.2,6.8,z,.32,.32,bark,4);
        for(const d of [-1,1]){
          twig(d*5.8,-.52,z,d*4.7,3.99,z+.85,.86,.56,bark);
          twig(d*4.7,3.99,z+.85,d*6.2,6.8,z,.63,.44,0x8a7038);
        }
        for(let j=-2;j<=2;j++){
          const x=j*4.61,s=(j%2===0?1:-1)*(z>0?1:-1);
          const h=7.9+cos(4.11*j+z),zz=z+s*2.54;
          twig(x,6.74,z,x+.37,h,zz,.35,.16,0x738330,3);
          cluster(x,6.81,z,j,4.39,1.84,.38,leaf,7);
          if(near)cluster(x+.37,h,zz,.84,2.46,1.13,.58,grass,5);
          // Each bunch narrows toward a single low grape.
          twig(x+.37,h,zz,x,4.28,zz+.71*s,.25,.13,0x627129,3);
          if(near)for(let m=0;m<8;m++){
            const a=m*2.4,r=1.21-.16*m;
            fruit(x+r*sin(a),h-1.56-.44*m,zz+.41*s+r*cos(a),.86,.96,
              [0x4c2559,0x7a438f,0x613476][m%3],4);
          }else twig(x,h-4.9,zz+.57*s,x,h-1.2,zz,.42,1.93,0x754286,5);
        }
      }
    }else if(key==='honey'){
      // Wild combs hang from a projecting limb. Build the exposed face
      // from linked wax cells, tipped up slightly toward the sunlight.
      pose(-4,-1,-.28);
      roots(-1,0,3.6,bark);
      hull(-1,0,[[-.71,3.18,2.71,0x50311c],[3,2,1.92,0x754120,1],[7,1.61,1.41,0x986339,-1],
        [12,1.14,.94,bark,.38]],7,.22,.11);
      twig(-1.7,8,0,4.4,11.5,4.2,1.32,.93,bark);
      twig(4.4,11.5,4.2,14.6,12,4.4,1,.39,0x875638);
      twig(13.2,11.9,4.4,16.2,14.24,2.84,.67,.32,0x916546);
      cluster(16.2,14.24,2.84,2,4.19,1.53,-.76,leaf,10);
      for(let i=0;i<6;i++){
        const a=1.3+i*.66,x=sin(a)*7-1,z=cos(a)*5-1,y=12.9+1.5*sin(i*4.21);
        twig(-1.41,9.3,0,x,y,z,.97,.34,bark);
        for(const d of [-1,1]){
          const dx=x+2.8*sin(a+d),dz=z+2.8*cos(a+d);
          twig(x,y,z,dx,y+1.16,dz,.44,.19,bark,3);
          cluster(dx,y+1.16,dz,a,5.3,1.92,-1,leaf,10);
        }
      }
      const wax=[0xffc344,0xe28a23,0xf5af2e,0xffdb60];
      if(near){
        for(let row=0;row<=5;row++){
          for(let i=-3;i<=3;i++){
            const col=i+(row%2?.5:0);
            if(col>3||col*col+row*row*.34>10)continue;
            const x=9+col*1.53,y=10.9-row*1.33,z=4.41+row*.59;
            const rim=[],back=[];
            for(let k=0;k<6;k++){
              const a=k*PI/3,xx=x+.88*sin(a),yy=y+.88*cos(a),zz=z-.39*cos(a);
              rim.push(vertex(xx,yy,zz,0xffdf7e));
              back.push(vertex(xx,yy,zz-1.74,0xc5751a));
            }
            join(back,rim);
            cap(rim.reverse(),vertex(x,y,z-.24,wax[(i+5*row+4)%4],(i+2*row)%3===0?.55:1.26));
            cap(back,vertex(x,y,z-1.97,0xe59424));
          }
        }
      }else hull(9,4.36,[[4.1,1.2,.64,0xbe6e1d,0,2.1],[6,3.7,.83,0xed8f1e,0,1.83],
        [10.9,5.6,1.13,0xffc538]],7);
      for(const [i,[x,z]]of [[-7,5],[-2,7],[4,-5],[9,9],[14,1],[2,10]].entries()){
        spray(x,.02,z,3.62,1.1,1.41,leaf,7);
        if(near){
          twig(x,.1,z,x+.3,3,z,.22,.12,0x53712f,3);
          for(let j=0;j<6;j++)blade(x+.3,2.91,z,j*1.05,1.44,.57,.28,i%2?cream:0xffb226,.37);
        }
      }
    }else{
      const olive=key==='olives',resin=key==='incense',cacao=key==='cocoa';
      const wood=olive?0x7a674f:resin?0xa66d38:bark;
      const palette=olive?[0x687e48,0x94a56b,0x536d41,0xb7bf8b]:
        resin?[0x8b842f,0x69732c,0xb79934]:cacao?[0x1f582a,0x3e7125,0x619239]:leaf;
      for(const site of orchard.slice(0,2)){
        pose(...site);
        roots(0,0,3,wood);
        // Split, twisting trunks and a low open centre for the dry-country
        // trees. Cacao flowers and fruits on the older wood of the fork.
        const curve=olive?2.4:resin?1.87:.94;
        hull(0,0,[[-.63,2.37,2,0x59341b],[2.62,1.61,1.42,wood,curve*.47,.44],
          [5.67,1.25,1.1,wood,-curve,0],[8.54,.91,.84,wood,0,-.83]],near?7:4,0,.15);
        for(let i=0;i<(near?5:4);i++){
          const a=2.4*i+.31,u=sin(a),v=cos(a),h=7.82+1.8*cos(i*4.2);
          const span=cacao?6.21:5.23,x=span*u,z=span*v;
          twig(-curve*.75,5.51,0,x,h,z,.92,.51,wood);
          const y=h+(resin?3.75:olive?2.55:2.16);
          if(resin&&near){
            twig(x,h,z,x*1.29,h+2.11,z*1.29,.42,.16,wood,4);
            twig(x*1.29,h+2.11,z*1.29,x*1.44,h+3.34,z*1.24,.16,.07,wood,3);
          }
          for(const d of [-1,1]){
            const xx=x+d*2.34*v,zz=z-d*2.37*u,yy=y+.83*d;
            twig(x,h,z,xx,yy,zz,.54,.21,wood,near?4:3);
            if(resin){
              // Compound leaves in sparse fans on the tips of bare limbs.
              for(let k=0;k<(near?3:1);k++){
                const b=a+(k-1)*1.89;
                blade(xx,yy,zz,b,3.98,near?.35:1.6,.69,palette[k],.58);
                if(!near)blade(xx,yy,zz,b+2.23,4.17,1.75,.26,palette[1],.64);
                if(near)for(let m=0;m<6;m++){
                  const r=.92+m*.49;
                  blade(xx+r*sin(b),yy+.74,zz+r*cos(b),b+(m%2?1.08:-1.08),1.73,.65,.22,palette[m%3],.36);
                }
              }
            }else if(olive){
              cluster(xx,yy,zz,a,4.71,.69,.27,palette,10);
              if(near||d===1)fruit(xx+1.68*u,yy+.67,zz+1.68*v,.72,1.04,0x392e45,4);
            }else if(cacao){
              const tint=i===0&&d===1?[0x8c6427,0xb89b42,0x828133]:palette;
              cluster(xx,yy,zz,a,5.21,1.26,-1.68,tint,6);
            }else{
              cluster(xx,yy,zz,a,4.68,1.46,-.22,palette,8);
              if(near||d===1){
                const fx=xx+2.74*u,fz=zz+2.74*v,fy=yy+.82+.56*sin(i*3.9+d);
                twig(xx,yy,zz,fx,fy+.11,fz,.23,.11,0x64722e,3);
                fruit(fx,fy,fz,1.27,1.34,d===1?0xff8114:0xffad1e,6);
                if(near)blade(fx,fy+1.22,fz,a+d*1.41,2.23,.77,.32,0x378029,.36);
              }
            }
          }
          if(cacao||resin){
            if(cacao){
              const px=x*.67+.39*v,pz=z*.67-.39*u;
              const tone=[0xce4114,0xe98711,0xfcb12d][i%3];
              // Longitudinal fluting and a beaked tip distinguish cacao pods.
              const n=near?12:5,rims=[];
              for(const t of [0,1]){
                const ring=[];
                for(let m=0;m<n;m++){
                  const b=turn*m/n,r=(m%2===0?1.36:1.07)*(t?.92:1);
                  ring.push(vertex(px+sin(b)*r+t*.96*u,h+1.01+t*2.74,pz+cos(b)*r+t*.96*v,
                    tone,(t?.99:.75)+(m%2?.43:0)));
                }
                rims.push(ring);
              }
              join(...rims);
              cap(rims[0].reverse(),vertex(px,h-.71,pz,tone,.61));
              cap(rims[1],vertex(px+1.96*u,h+5.26,pz+1.96*v,tone,1.29));
            }else{
              // Pale cuts through the bark and resin tears on the lower bole.
              const dx=1.51*u-curve*.16,dz=1.46*v+.18,dy=2.52+i*.46;
              twig(dx,dy,dz,dx+.31*u,dy+1.48,dz+.31*v,.72,.27,cream,4);
              fruit(dx+.31*u,dy-.36,dz+.31*v,.61,1.12,0xf6921c,4);
            }
          }
        }
        if(!resin&&!cacao)cluster(0,8.4,-.81,.3,4.46,olive?.87:1.48,1.94,palette,10);
        litter(0,0,5.8,resin?[0xe2bf83,0xbd6835,cream]:palette,8);
      }
    }
  }else if(['ivory','sheep','furs','truffles'].includes(key)){
    fieldAnimals(key,near,{pose,vertex,join,cap,litter});
  }else throw Error('No natural resource geometry for '+key);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

export const FIELD_RESOURCES=new Set([
  'bananas','maize','rice','sheep','amber','citrus','cocoa','coffee','cotton','dyes','furs','gypsum',
  'honey','incense','ivory','jade','marble','mercury','olives','salt','silver','sugar','tea','tobacco',
  'truffles','wine'
]);

function shape(key,near){
  const id=key+':'+near;
  if(!shapes.has(id))shapes.set(id,build(key,near));
  // The map disposes geometries on each rebuild. Share the immutable buffers,
  // but never share the disposable geometry wrapper.
  const source=shapes.get(id),g=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
  g.setIndex(source.index);g.boundingSphere=source.boundingSphere.clone();
  return g;
}

export function fieldBatches(renderer,fields){
  if(!fields.size)return;
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const transform=new T.Matrix4(),size=new T.Vector3(),tint=new T.Color();
  for(const [key,tiles]of fields){
    const near=new T.InstancedMesh(shape(key,true),material,tiles.length);
    const far=new T.InstancedMesh(shape(key,false),material,tiles.length);
    near.userData.minZoom=far.userData.maxZoom=1.34;
    near.castShadow=true;
    for(const [i,tile]of tiles.entries()){
      const {x,y:z}=renderer.position(tile),water=isWater(tile);
      const yaw=sin(tile.id*2.3)*1.3,scale=water?.79:.93+.06*sin(tile.id*3.3);
      const y=water?.02:renderer.heightAt(tile)+.1;
      transform.makeRotationY(yaw).scale(size.set(scale,water?.64:scale,scale));
      // Sample the slope once per site for both levels of detail. Shear
      // the footprint, keeping legs and tree trunks vertical.
      if(!water&&renderer.surfaceHeight){
        const dx=(renderer.surfaceHeight(x+9,z)-renderer.surfaceHeight(x-9,z))/18;
        const dz=(renderer.surfaceHeight(x,z+9)-renderer.surfaceHeight(x,z-9))/18;
        const m=transform.elements;
        m[1]=m[0]*dx+m[2]*dz;m[9]=m[8]*dx+m[10]*dz;
      }
      transform.setPosition(x,y,z);
      tint.setScalar((tile.visible===false?.58:1)*(.93+.10*sin(tile.id*1.77)));
      near.setMatrixAt(i,transform);far.setMatrixAt(i,transform);
      near.setColorAt(i,tint);far.setColorAt(i,tint);
      renderer.tileResourceDepths.set(tile.id,y*.6+z*.8+9);
    }
    for(const mesh of [near,far]){
      mesh.name='field-'+key;
      mesh.userData.trimScenery=true;
      mesh.receiveShadow=true;
      mesh.computeBoundingSphere();
      renderer.resourceGroup.add(mesh);
    }
  }
}
