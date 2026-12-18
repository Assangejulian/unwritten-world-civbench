import {reliefFacets} from './landform-relief.js';

export function showLandform(t){
 return !t.hidden&&!t.naturalWonder&&t.cityId==null&&!t.cityState&&!t.improvement&&!t.district&&
  !t.construction&&['oasis','geothermal','reef'].includes(t.feature);
}
export function landformPieces(t,piece){
  if(!showLandform(t)||t.feature!=='oasis')return;
  const turn=(t.variant||0)*2.399963;
  for(let i=0;i<2;i++){
    const x=i*8-4,z=i*3-2,a=-.38,w=9;
    piece(x,z,.11,w+2.9,w,.78,'#9ea758',a);
    piece(x,z,.43,w+1,w*.82,.68,'#ddd49b',a);
    piece(x,z,.78,w,w*.66,.5,'#43beb7',a);
    piece(x+.3,z,.98,w*.73,w*.45,.42,'#159996',a);
  }
  for(let i=0;i<11;i++){
    const a=i*2.4+turn,x=14*Math.sin(a),z=8.5*Math.cos(a);
    piece(x,z,.4,1.5,1.1,1+i%3*.45,['#68964a','#99b954','#696f38'][i%3],a);
  }
  for(const [x,z,h] of [[-10,-6,10],[-6,-8,7],[10,4,8]]){
    piece(x,z,h*.25,.83,.83,h*.39,'#845528');
    piece(x,z,h*.72,.68,.68,h*.31,'#ab7942');
    for(let i=0;i<8;i++){
      const a=i*2.4+turn;
      piece(x+Math.cos(a)*2,z+Math.sin(a)*2,h-(i%2)*.56,3,1.04,.47,
        ['#53833e','#91ac43','#668e32'][i%3],-a,i%2?-.31:.27);
    }
  }
}

export function paintLandform(ctx,t,x,y){
  if(!showLandform(t))return;
  if(t.feature!=='oasis'){
    ctx.save();
    const alpha=ctx.globalAlpha;
    reliefFacets(t,(a,b,c)=>{
      ctx.fillStyle=b[3];ctx.globalAlpha=alpha*(a[4]+b[4]+c[4])/3;
      ctx.beginPath();ctx.moveTo(x+a[0],y+a[2]*.68-a[1]);
      ctx.lineTo(x+b[0],y+b[2]*.68-b[1]);ctx.lineTo(x+c[0],y+c[2]*.68-c[1]);ctx.fill();
    });
    ctx.restore();return;
  }
  landformPieces(t,(dx,dz,h,w,d,v,color,angle)=>{
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.ellipse(x+dx,y+dz*.68-h,Math.max(w,.6),Math.max(d*.65,v*.86),-angle*.55,0,Math.PI*2);
    ctx.fill();
  });
}
