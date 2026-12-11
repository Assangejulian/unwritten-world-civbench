// Line etchings for the dark R6 folios (religion, audio, drivers). Run: node art-source/r6-etchings-20261211/build.mjs
// Single-colour stroke art with baked group opacity (child stroke-opacity values are relative), so CSS can stack it as plain layers.
import {mkdirSync,writeFileSync} from 'node:fs';

const out=new URL('../../web/assets/ui/annals/',import.meta.url);mkdirSync(out,{recursive:true});
const f=n=>Math.round(n*10)/10,rad=d=>d*Math.PI/180;
const P=(cx,cy,r,a)=>[f(cx+r*Math.cos(rad(a))),f(cy+r*Math.sin(rad(a)))];
const pt=p=>p.join(' ');
const attrs=o=>Object.entries(o).map(([k,v])=>` ${k}="${v}"`).join('');
const circle=(cx,cy,r,o={})=>`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"${attrs(o)}/>`;
const line=(x1,y1,x2,y2,o={})=>`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"${attrs(o)}/>`;
const path=(d,o={})=>`<path d="${d}"${attrs(o)}/>`;
const poly=(pts,o={})=>path('M'+pts.map(pt).join(' L'),o);
const svg=(w,h,color,opacity,body,width=1.2)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><g opacity="${opacity}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>\n`;
const save=(name,text)=>{writeFileSync(new URL(name,out),text);console.log(name,text.length+' bytes');};

// ---------------------------------------------------------------- shared geometry
function lancet(x,base,w,spring){
  const r=w,apex=spring-Math.sqrt(r*r-(w/2)**2);
  return `M${f(x-w/2)} ${f(base)} L${f(x-w/2)} ${f(spring)} A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(apex)} A${f(r)} ${f(r)} 0 0 1 ${f(x+w/2)} ${f(spring)} L${f(x+w/2)} ${f(base)}`;
}
function gear(cx,cy,r,teeth,depth,phase=0){
  const pts=[],step=360/teeth;
  for(let i=0;i<teeth;i++){const a=phase+i*step;
    pts.push(P(cx,cy,r-depth/2,a-step*.5),P(cx,cy,r-depth/2,a-step*.24),P(cx,cy,r+depth/2,a-step*.13),P(cx,cy,r+depth/2,a+step*.13),P(cx,cy,r-depth/2,a+step*.24));}
  return path('M'+pts.map(pt).join(' L')+' Z');
}
function spokes(cx,cy,hub,rim,count,half,phase=0){
  let s='';
  for(let i=0;i<count;i++){const a=phase+i*360/count;
    for(const side of [-1,1]){const d1=side*half/hub*180/Math.PI,d2=side*half/rim*180/Math.PI;s+=line(...P(cx,cy,hub,a+d1),...P(cx,cy,rim,a+d2));}}
  return s;
}

// ---------------------------------------------------------------- religion: rose window, lancets and light
function rose(cx,cy,R){
  let s=[1.13,1.06,1,.94,.64,.31,.12].map(k=>circle(cx,cy,R*k)).join('');
  for(let i=0;i<12;i++){const a=i*30;s+=line(...P(cx,cy,R*.31,a),...P(cx,cy,R*.94,a));}
  for(let i=0;i<12;i++){const a=i*30+15,r1=R*.36,r2=R*.9;
    const p1=P(cx,cy,r1,a-8),p2=P(cx,cy,r2*.8,a-10.5),apex=P(cx,cy,r2,a),p3=P(cx,cy,r2*.8,a+10.5),p4=P(cx,cy,r1,a+8);
    const c1=P(cx,cy,r2*.97,a-7),c2=P(cx,cy,r2*.97,a+7),c3=P(cx,cy,r1-R*.05,a);
    s+=path(`M${pt(p1)} L${pt(p2)} Q${pt(c1)} ${pt(apex)} Q${pt(c2)} ${pt(p3)} L${pt(p4)} Q${pt(c3)} ${pt(p1)} Z`);
    s+=circle(...P(cx,cy,R*.74,a),R*.045);
  }
  for(let i=0;i<24;i++)s+=circle(...P(cx,cy,R*1.095,i*15+7.5),R*.03);
  for(let i=0;i<6;i++)s+=circle(...P(cx,cy,R*.16,i*60),R*.14);
  return s;
}
function lancetWindow(x,base,w,spring){
  let s=path(lancet(x,base,w+18,spring))+path(lancet(x,base,w,spring));
  s+=line(x,base,x,spring+6)+path(lancet(x-w/4,base,w/2-6,spring+18))+path(lancet(x+w/4,base,w/2-6,spring+18));
  const head=spring-Math.sqrt(w*w-(w/2)**2)*.52;s+=circle(x,head,w*.17)+circle(x,head,w*.08);
  for(let y=base-34;y>spring+40;y-=34)s+=line(x-w/2,y,x+w/2,y,{'stroke-opacity':'.55'});
  return s;
}
function chapelBand(){
  const W=1200,H=360,cx=600,cy=96,R=150;let s='';
  for(let i=0;i<28;i++){const a=i*360/28+3,d=i%2?'2 7':'1 5';s+=line(...P(cx,cy,R*1.25,a),...P(cx,cy,R*(i%2?2.6:3.4),a),{'stroke-dasharray':d,'stroke-opacity':'.7'});}
  s+=rose(cx,cy,R);
  for(const [x,w,spring] of [[300,74,150],[900,74,150],[150,58,190],[1050,58,190]])s+=lancetWindow(x,H-6,w,spring);
  for(const x of [225,375,825,975])s+=line(x,H-6,x,170,{'stroke-opacity':'.6'})+circle(x,164,5);
  s+=path(`M40 ${H-6} L1160 ${H-6}`)+path(`M40 ${H-14} L1160 ${H-14}`,{'stroke-opacity':'.5'});
  for(const [x,y] of [[470,40],[730,40],[440,210],[760,210],[90,70],[1110,70]])s+=path(`M${x} ${y-7} L${x+5} ${y} L${x} ${y+7} L${x-5} ${y} Z`);
  return svg(W,H,'#f3cbb0',.17,s,1.1);
}
function chapelLattice(){
  const T=96,c=T/2;let s=poly([[0,c],[c,0],[T,c],[c,T],[0,c]]);
  for(const [dx,dy] of [[0,-5],[5,0],[0,5],[-5,0]])s+=circle(c+dx,c+dy,4.2);
  for(const [x,y] of [[0,0],[T,0],[0,T],[T,T]])s+=circle(x,y,2.4);
  return svg(T,T,'#f3cbb0',.055,s,1);
}

// ---------------------------------------------------------------- audio: staves, records, gramophone and lyre
function note(x,y,kind,color,op){
  const head=kind==='half'?`<ellipse cx="${f(x)}" cy="${f(y)}" rx="7" ry="4.8" transform="rotate(-22 ${f(x)} ${f(y)})"/>`:`<ellipse cx="${f(x)}" cy="${f(y)}" rx="7" ry="4.8" transform="rotate(-22 ${f(x)} ${f(y)})" fill="${color}"/>`;
  let s=head+line(x+6.4,y-1.5,x+6.4,y-36);
  if(kind==='eighth')s+=path(`M${f(x+6.4)} ${f(y-36)} C${f(x+9)} ${f(y-26)} ${f(x+20)} ${f(y-24)} ${f(x+15)} ${f(y-12)}`);
  return s;
}
function staves(y0,A,L,phase,gap,from,to,notes,color,op){
  const Y=(x,i=0)=>y0+A*Math.sin(2*Math.PI*x/L+phase)+i*gap;let s='';
  for(let i=0;i<5;i++){const pts=[];for(let x=from;x<=to;x+=12)pts.push([f(x),f(Y(x,i))]);s+=poly(pts,{'stroke-opacity':'.8'});}
  for(const [x,step,kind] of notes){
    if(kind==='bar'){s+=line(x,Y(x,0),x,Y(x,4));continue;}
    const y=Y(x,0)+step*gap/2;
    if(kind==='beam'){const y2=Y(x+26,0)+(step-1)*gap/2;s+=note(x,y,'q',color,op)+note(x+26,y2,'q',color,op)+line(x+6.4,y-36,x+32.4,y2-36,{'stroke-width':'3.4'});continue;}
    s+=note(x,y,kind,color,op);
  }
  return s;
}
function record(cx,cy,r){
  let s=circle(cx,cy,r)+circle(cx,cy,r*.3)+circle(cx,cy,r*.035);
  for(let k=.36;k<.97;k+=.055)s+=circle(cx,cy,r*k,{'stroke-opacity':k>.6?'.6':'.9'});
  s+=path(`M${pt(P(cx,cy,r*.82,200))} A${f(r*.82)} ${f(r*.82)} 0 0 1 ${pt(P(cx,cy,r*.82,250))}`,{'stroke-width':'2.4'});
  return s;
}
function musicBand(){
  const W=1200,H=300,c='#f2cf88',op=.16;let s='';
  s+=staves(92,16,880,.4,9,-20,1220,[[120,4,'q'],[168,2,'eighth'],[214,6,'beam'],[300,'',"bar"],[340,3,'half'],[396,5,'q'],[440,1,'beam'],[520,'',"bar"],[560,6,'eighth'],[612,3,'q'],[660,7,'half'],[740,'',"bar"],[780,2,'beam'],[862,5,'q']],c,op);
  s+=staves(212,13,760,2.2,8,-20,1220,[[60,3,'half'],[110,5,'q'],[160,'',"bar"],[220,2,'beam'],[300,6,'q'],[360,4,'eighth'],[420,'',"bar"],[470,1,'q'],[530,5,'beam'],[640,3,'half'],[700,'',"bar"],[930,4,'q'],[990,2,'eighth']],c,op);
  s+=record(1075,128,118)+line(1190,20,1120,118,{'stroke-width':'2'})+circle(1190,20,7)+circle(1120,118,4);
  for(const r of [26,46,66])s+=path(`M${pt(P(40,250,r,-70))} A${r} ${r} 0 0 1 ${pt(P(40,250,r,20))}`,{'stroke-opacity':'.7'});
  return svg(W,H,c,op,s,1.15);
}
function gramophone(){
  const W=520,H=500,c='#f2cf88',op=.18;let s='';
  const T=[338,268],B=[176,130],u=[-.771,-.636],L=[.636,-.771];
  const at=(o,a,b)=>[f(o[0]+a*L[0]+b*u[0]),f(o[1]+a*L[1]+b*u[1])];
  const rim=(k,shift)=>`<ellipse cx="${f(B[0]-shift*u[0])}" cy="${f(B[1]-shift*u[1])}" rx="${f(124*k)}" ry="${f(42*k)}" transform="rotate(-50.5 ${f(B[0]-shift*u[0])} ${f(B[1]-shift*u[1])})"/>`;
  s+=rim(1,0)+rim(.78,10)+rim(.52,22)+rim(.28,34);
  for(const side of [1,-1])s+=path(`M${pt(at(T,10*side,0))} C${pt(at(T,10*side,72))} ${pt(at(B,32*side,-48))} ${pt(at(B,124*side,0))}`);
  for(const t of [30,70,110,150,210,250,290,330]){const rp=at(B,124*Math.cos(rad(t)),42*Math.sin(rad(t)));s+=path(`M${pt(T)} Q${pt(at(B,26*Math.cos(rad(t)),-70))} ${pt(rp)}`,{'stroke-opacity':'.55'});}
  s+=path(`M${pt(T)} C368 306 404 334 426 372`,{'stroke-width':'3'});
  s+=poly([[182,402],[452,402],[486,370],[216,370],[182,402]])+poly([[182,402],[182,476],[452,476],[452,402]])+poly([[452,476],[486,444],[486,370]]);
  s+=line(196,440,438,440,{'stroke-opacity':'.6'})+circle(468,420,6);
  s+=`<ellipse cx="332" cy="386" rx="104" ry="13"/>`;for(const r of [88,72,56])s+=`<ellipse cx="332" cy="386" rx="${r}" ry="${f(r*.125)}" stroke-opacity=".6"/>`;
  s+=path('M426 374 L444 382 L404 388',{'stroke-width':'2.2'});
  for(const r of [168,196,224])s+=path(`M${pt(P(B[0],B[1],r,195))} A${r} ${r} 0 0 1 ${pt(P(B[0],B[1],r,245))}`,{'stroke-dasharray':'3 8'});
  return svg(W,H,c,op,s,1.2);
}
function lyre(){
  const W=360,H=440,c='#f2cf88',op=.17;let s='';
  const arm='M150 362 C108 334 66 286 74 206 C80 150 66 118 46 82 C36 62 48 46 62 54';
  s+=path(arm)+path(arm,{transform:'matrix(-1 0 0 1 360 0)'});
  s+=path('M150 362 C116 332 84 288 90 206',{'stroke-opacity':'.55'})+path('M150 362 C116 332 84 288 90 206',{'stroke-opacity':'.55',transform:'matrix(-1 0 0 1 360 0)'});
  s+=path('M62 102 Q180 66 298 102')+path('M66 112 Q180 76 294 112',{'stroke-opacity':'.6'});
  const yoke=x=>{const t=(x-66)/228;return 112-72*t*(1-t);};
  for(let x=132;x<=228;x+=16){s+=line(x,yoke(x),x,362);s+=circle(x,yoke(x)-14,3.6);}
  s+=line(124,362,236,362,{'stroke-width':'2.4'});
  s+=path('M112 352 L248 352 C252 404 212 424 180 424 C148 424 108 404 112 352 Z');
  s+=path('M132 368 L156 382 L180 370 L204 382 L228 368 M156 382 L160 408 M204 382 L200 408 M180 370 L180 352',{'stroke-opacity':'.55'});
  return svg(W,H,c,op,s,1.2);
}
function noteField(){
  const T=220,c='#f2cf88',op=.036;let s='';
  s+=note(40,70,'eighth',c,op)+note(150,160,'q',c,op)+note(178,152,'half',c,op);
  s+=path('M112 40 L112 72 M122 37 L122 69 M104 52 L130 46 M104 62 L130 56');
  s+=circle(70,180,2)+circle(196,48,2)+circle(20,140,1.6);
  return svg(T,T,c,op,s,1);
}

// ---------------------------------------------------------------- drivers: drafting grid, gear train and circuit board
function grid(){
  const T=120,c='#9fe0d0';let s='';
  for(let k=24;k<T;k+=24)s+=line(k,0,k,T,{'stroke-opacity':'.035'})+line(0,k,T,k,{'stroke-opacity':'.035'});
  s+=line(0,0,T,0,{'stroke-opacity':'.07'})+line(0,0,0,T,{'stroke-opacity':'.07'});
  s+=line(-4,0,4,0,{'stroke-opacity':'.12'})+line(0,-4,0,4,{'stroke-opacity':'.12'});
  return svg(T,T,c,1,s,1);
}
function gearTrain(){
  const W=560,H=560,c='#9fe0d0',op=.17;let s='';
  const g1=[360,360],r1=150,r2=86,r3=50,a2=215,a3=302;
  const g2=P(g1[0],g1[1],r1+r2,a2),g3=P(g1[0],g1[1],r1+r3,a3);
  s+=gear(g1[0],g1[1],r1,28,15,0)+circle(...g1,r1-26)+circle(...g1,r1-34,{'stroke-opacity':'.6'})+circle(...g1,42)+circle(...g1,22)+spokes(g1[0],g1[1],42,r1-34,6,9,15);
  s+=gear(g2[0],g2[1],r2,16,13,a2+180+180/16)+circle(...g2,r2-20)+circle(...g2,26)+circle(...g2,12)+spokes(g2[0],g2[1],26,r2-20,5,6,10);
  s+=gear(g3[0],g3[1],r3,10,11,a3+180+18)+circle(...g3,r3-15)+circle(...g3,10);
  for(const [g,r] of [[g1,r1],[g2,r2],[g3,r3]])s+=circle(g[0],g[1],r,{'stroke-dasharray':'4 6','stroke-opacity':'.55'})+line(g[0]-r-22,g[1],g[0]+r+22,g[1],{'stroke-dasharray':'14 4 2 4','stroke-opacity':'.45'})+line(g[0],g[1]-r-22,g[0],g[1]+r+22,{'stroke-dasharray':'14 4 2 4','stroke-opacity':'.45'});
  const off=[-Math.sin(rad(a2))*26,Math.cos(rad(a2))*26],d1=[g1[0]+off[0],g1[1]+off[1]],d2=[g2[0]+off[0],g2[1]+off[1]];
  s+=line(...d1,...d2,{'stroke-opacity':'.7'});
  for(const [p,q] of [[d1,d2],[d2,d1]]){const a=Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI;s+=poly([P(p[0],p[1],10,a+20),p,P(p[0],p[1],10,a-20)]);}
  for(const [x,y] of [[60,500],[500,60],[520,520]])s+=circle(x,y,9)+line(x-5,y-5,x+5,y+5)+line(x-5,y+5,x+5,y-5);
  return svg(W,H,c,op,s,1.2);
}
function circuit(){
  const W=660,H=430,c='#9fe0d0',op=.15;let s='';
  s+=line(20,22,640,22);for(let x=20;x<=640;x+=10)s+=line(x,22,x,22+(x%50===20?12:5));
  const chip=[340,176,120,74];s+=`<rect x="${chip[0]}" y="${chip[1]}" width="${chip[2]}" height="${chip[3]}" rx="4"/>`+circle(chip[0]+14,chip[1]+14,4);
  s+=`<rect x="${chip[0]+30}" y="${chip[1]+20}" width="60" height="34" rx="2" stroke-opacity=".5"/>`;
  for(let i=0;i<8;i++){const x=chip[0]+11+i*14;s+=line(x,chip[1],x,chip[1]-12)+line(x,chip[1]+chip[3],x,chip[1]+chip[3]+12);}
  const via=(x,y)=>circle(x,y,4.5)+circle(x,y,1.6);
  const traces=[
    [[0,70],[120,70],[160,110],[249,110],[263,124],[263,164]],
    [[0,118],[90,118],[130,158],[277,158],[277,164]],
    [[0,214],[180,214],[220,254],[319,254],[333,268],[333,262]],
    [[0,262],[140,262],[180,302],[347,302],[361,288],[361,262]],
    [[0,338],[230,338],[270,298],[375,298],[389,284],[389,262]],
    [[60,400],[300,400],[340,360],[403,360],[417,346],[417,262]],
    [[455,164],[455,120],[500,75],[660,75]],
    [[441,164],[441,104],[486,59],[600,59]],
    [[431,262],[431,300],[476,345],[660,345]]];
  for(const t of traces)s+=poly(t)+via(...t[0][0]===0?t[t.length-1]:t[0]);
  s+=poly([[90,118],[96,108],[104,128],[112,108],[120,128],[126,118]],{'stroke-width':'1.6'});
  s+=`<rect x="10" y="44" width="640" height="376" rx="18" stroke-dasharray="6 7" stroke-opacity=".5"/>`;
  for(const [x,y] of [[34,68],[34,396],[620,396]])s+=circle(x,y,7)+circle(x,y,2.5);
  return svg(W,H,c,op,s,1.2);
}

save('r6-etch-chapel-band.svg',chapelBand());
save('r6-etch-chapel-lattice.svg',chapelLattice());
save('r6-etch-music-band.svg',musicBand());
save('r6-etch-music-gramophone.svg',gramophone());
save('r6-etch-music-lyre.svg',lyre());
save('r6-etch-music-notes.svg',noteField());
save('r6-etch-foundry-grid.svg',grid());
save('r6-etch-foundry-gears.svg',gearTrain());
save('r6-etch-foundry-circuit.svg',circuit());
