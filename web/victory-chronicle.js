// Single photographs and multi-panel illustrations share the soundtrack clock.
const strip=(name,focus,minAspect)=>focus.map((x,row)=>({name,x,row,rows:focus.length,minAspect}));
const desk=(...prints)=>({name:'desk',prints});
const campaigns=[
  ['前490','马拉松','490 BCE','Marathon'],
  ['208','赤壁','208','Red Cliffs'],
  ['1415','阿金库尔','1415','Agincourt'],
  ['1815','滑铁卢','1815','Waterloo'],
  ['1916','索姆河','1916','Somme'],
  ['1944','诺曼底','1944','Normandy']
];
const stories={
  science:[
    {name:'colony/approach',minAspect:1.65},{name:'colony/shore'},
    ...strip('colony/settlement',[.45,.45],1.78)
  ],
  culture:[
    desk('gallery/sanxingdui'),desk('gallery/grimm','gallery/kafka'),
    {name:'gallery/sistine'},{name:'gallery/mona',x:.47,zoom:1.16},{name:'gallery/louvre'}
  ],
  diplomacy:[
    {name:'accord/yalta',x:.64,y:.64},desk('accord/agreement'),
    {...desk('accord/agreement'),detail:true},
    {name:'accord/flags'},{name:'accord/assembly',y:.08}
  ],
  score:strip('score',[.44,.44,.52]),
  religion:[
    {name:'pilgrimage/ganges',y:.65},{name:'pilgrimage/shwedagon',y:.7},
    {name:'pilgrimage/sultanahmet'},{name:'pilgrimage/basilica',y:.3}
  ],
  domination:[
    ...strip('battles-a',[.5,.5,.5]),...strip('battles-b',[.5,.5,.5]),
    ...strip('battles-c',[.5,.5,.5]),{name:'parade'}
  ]
};
const gallery={duration:10,shots:[0,1.78,3.5,5.24,6.98],mix:[0,.39,.45,.46,.57],titleAt:7.14};
const timelines={
  // Entries give the start of each new shot and the preceding dissolve length.
  science:{duration:10,shots:[0,1.78,3.5,6.98],mix:[0,.5,.48,.95],titleAt:7.14},
  culture:gallery,diplomacy:{...gallery,mix:[0,.48,.17,.43,.55]},
  short:{duration:10,shots:[0,3.50,6.98],mix:[0,.84,.88],titleAt:7.02},
  religion:{duration:15,shots:[0,2.5,5,7.5,10],mix:[0,.58,.58,.68,.95],titleAt:12.03},
  domination:{duration:18,shots:[0,2.62,4.62,6.1,7.17,7.99,8.64,11.25,13.55,15.55],
    mix:[0,.42,.29,.19,.12,.08,0,.52,.47,.56],titleAt:15.67}
};
export const timelineFor=kind=>timelines[kind]||timelines.short;
const clamp=x=>Math.max(0,Math.min(1,x));
function fade(x){x=clamp(x);return x*x*(3-2*x);}
function buffer(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  return c.getContext('2d');
}
function tint(ctx,w,h,color,opacity){
  if(opacity<=0)return;
  ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=color;ctx.fillRect(0,0,w,h);ctx.restore();
}
function glow(ctx,x,y,r,opacity,center='255,206,126'){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [pos,level] of [[0,opacity],[.25,.52*opacity],[.58,.15*opacity],[1,0]])
    g.addColorStop(pos,'rgba('+center+','+level+')');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}

// Keep the paper edges in frame, even in portrait. The pages and covers are
// separate originals, lit by the same window as the tabletop.
function onDesk(ctx,images,prints,w,h,detail){
  const books=prints.length===2,photo=prints[0]==='gallery/sanxingdui';
  const items=prints.map(key=>images.get(key));
  const aspects=items.map(image=>image.naturalWidth/image.naturalHeight);
  const gap=books?.085:0,total=aspects.reduce((a,b)=>a+b,gap);
  const size=detail?Math.min(h*2.2,w*1.21):Math.min(h*(photo?.74:books?.71:.85),w*.87/total);
  const shade=ctx.createRadialGradient(w*.34,h*.21,0,w*.43,h*.39,Math.max(w,h)*.76);
  shade.addColorStop(0,'#ffda972b');shade.addColorStop(.59,'#1a0e084f');shade.addColorStop(1,'#060914be');
  // The close-up frames the original date and all three signatures.
  let x=w/2-total*size*(detail?.739:.5);
  for(const [i,image] of items.entries()){
    const width=size*aspects[i],border=photo?size*.027:0;
    ctx.save();
    const offset=detail?-Math.min(size*.35,Math.max(0,size*.85-h*.45)):books?(i?1:-1)*size*.022:0;
    ctx.translate(x+width/2,h*.49+offset);
    ctx.rotate(books?(i?.034:-.052):photo?-.038:-.016);
    ctx.translate(-width/2,-size/2);
    ctx.shadowOffsetX=size*.012;ctx.shadowOffsetY=size*(books?.026:.012);
    ctx.shadowColor='#0b0402c9';ctx.shadowBlur=size*.033;
    ctx.fillStyle='#f3e9d2';ctx.fillRect(-border,-border,width+2*border,size+2*border);
    ctx.shadowColor='transparent';
    if(books){
      ctx.fillStyle='#ac8d63';ctx.fillRect(0,0,width,size*1.012);
      ctx.fillStyle='#d7bf97';ctx.fillRect(0,size,width,size*.008);
    }
    ctx.drawImage(image,0,0,width,size);
    if(prints[0]==='accord/agreement'){
      // A slight fold down the gutter of the two-page facsimile.
      const gutter=ctx.createLinearGradient(0,0,width,0);
      for(const [p,c] of [[0,'#99521b17'],[.46,'#99521b09'],[.5,'#4c270a66'],[.52,'#99521b09'],[1,'#99521b17']])
        gutter.addColorStop(p,c);
      ctx.fillStyle=gutter;ctx.fillRect(0,0,width,size);
    }
    ctx.restore();
    x+=width+gap*size;
  }
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
}

// Scale each composition once on arrival. Keep wide scenes legible on phones.
function prepare(images,{name,row=0,rows=1,x:focus=.5,y:vertical=.46,minAspect=1.31,zoom=1,prints,detail},w,h){
  const image=images.get(name),result=buffer(w,h),iw=image.naturalWidth,ih=image.naturalHeight;
  const cut=ih/rows,margin=rows===1?0:rows===2?2:6;
  const y=Math.round(cut*row)+margin,sh=Math.floor(cut)-2*margin;
  const aspect=w/h;
  const rh=prints?h:Math.min(h,Math.round(w/minAspect)),rw=prints?w:Math.min(w,Math.round(h*2.38));
  const top=Math.round((h-rh)/2),left=Math.round((w-rw)/2);
  if(top||left){
    const wash=buffer(64,64);
    wash.drawImage(image,0,y,iw,sh,0,0,64,64);
    result.fillStyle='#050b16';result.fillRect(0,0,w,h);
    result.save();result.globalAlpha=.38;
    result.filter='blur('+Math.round(Math.min(w,h)*.078)+'px)';
    result.drawImage(wash.canvas,-w*.15,-h*.15,w*1.3,h*1.3);result.restore();
    if(aspect<1.07){
      const edge=result.createLinearGradient(0,0,w,0);
      for(const [p,c] of [[0,'#cda86b00'],[.5,'#ffd696cb'],[1,'#cda86b00']])edge.addColorStop(p,c);
      result.fillStyle=edge;result.fillRect(0,top-2,w,2);result.fillRect(0,top+rh,w,2);
    }
  }
  const scale=zoom*Math.max(rw/iw,rh/sh),sw=rw/scale,srcH=rh/scale;
  const x=Math.max(0,Math.min(iw-sw,iw*focus-sw/2));
  result.imageSmoothingQuality='high';
  result.drawImage(image,x,y+(sh-srcH)*vertical,sw,srcH,left,top,rw,rh);
  if(prints)onDesk(result,images,prints,w,h,detail);
  if(name==='accord/yalta'){
    const english=document.documentElement.lang.startsWith('en');
    result.fillStyle='#fff4db';result.shadowColor='#000';result.shadowBlur=5;
    result.font='600 '+Math.min(rw*.04,rh*.043)+'px Georgia,SimSun,serif';
    result.fillText(english?'1945  ·  The Big Three at Yalta':'1945  ·  雅尔塔三巨头会议',left+rw*.065,top+rh*.86);
  }
  return result.canvas;
}

// A broad light sweep resolves into the next painting. Use a separate matte
// rather than moving body parts in a still illustration.
function dissolve(ctx,layer,image,t,style){
  const {width:w,height:h}=ctx.canvas;
  const mix=fade(t);
  if(style==='fade'){
    ctx.save();ctx.globalAlpha=mix;ctx.drawImage(image,0,0);ctx.restore();return;
  }
  layer.globalCompositeOperation='copy';layer.drawImage(image,0,0);
  layer.globalCompositeOperation='destination-in';
  const x=(-.66+2.32*mix)*w;
  const mask=layer.createLinearGradient(x-.57*w,.24*h,x+.57*w,.76*h);
  mask.addColorStop(0,'#000');mask.addColorStop(.5,'#0008');mask.addColorStop(1,'#0000');
  layer.fillStyle=mask;layer.fillRect(0,0,w,h);
  ctx.drawImage(layer.canvas,0,0);
  ctx.save();ctx.globalCompositeOperation='screen';
  glow(ctx,x,h*.41,w*.62,.27*Math.sin(Math.PI*mix));
  ctx.restore();
}

function battleOverlay(ctx,t,i,progress,w,h){
  if(i<campaigns.length){
    const [date,label,year,en]=campaigns[i],english=document.documentElement.lang.startsWith('en');
    const size=Math.min(w*.047,h*.038),x=w*.061,y=h*.884;
    const intensity=fade(progress*10)*fade((1-progress)*6);
    if(intensity<=0)return;
    ctx.save();ctx.globalAlpha=intensity;ctx.shadowColor='#080811';ctx.shadowBlur=6;
    ctx.fillStyle='#efd0a0';ctx.font='600 '+size*.79+'px Georgia,serif';
    ctx.fillText(english?year:date+' 年',x,y-size*1.37);
    ctx.fillStyle='#fff6e2';ctx.font='bold '+size+'px Georgia,SimSun,serif';
    ctx.fillText(english?en:label,x,y);
    ctx.restore();
  }
  const age=t-8.64;
  if(age>=-.16&&age<1.85){
    // A single warm pulse, followed by a broad pressure front, then settling dust.
    tint(ctx,w,h,'#fff1c2',age<0?.64*fade((age+.16)/.16):.64*Math.exp(-age*3.9));
    if(age>0){
      ctx.save();ctx.globalCompositeOperation='screen';
      glow(ctx,w*.51,h*.48,Math.max(w,h)*(.21+age*.65),.47*Math.exp(-age*1.8));
      ctx.restore();
    }
  }
}

async function fetchPainting(name,signal){
  const response=await fetch('/assets/chronicles/'+name+'.webp',{signal,cache:'force-cache'});
  if(!response.ok)throw Error('Missing illustration '+name);
  const image=new Image(),url=URL.createObjectURL(await response.blob());
  try{image.src=url;await image.decode();return image;}
  finally{URL.revokeObjectURL(url);}
}

export async function makeChronicle(canvas,kind,signal){
  const shots=stories[kind],plan=timelineFor(kind),battle=kind==='domination';
  const keys=[...new Set(shots.flatMap(({name,prints=[]})=>[name,...prints]))];
  const [paintings,night,blast]=await Promise.all([
    Promise.all(keys.map(async name=>[name,await fetchPainting(name,signal)])),
    kind==='religion'?import('./victory-stars.js'):null,
    battle?import('./victory-blast.js'):null
  ]);
  if(signal.aborted)return;
  const images=new Map(paintings),frames=new Map(),ctx=canvas.getContext('2d',{alpha:false});
  const explosion=blast?.distantFlash();
  let layer,stars,last=-1;
  canvas.dataset.chronicle=kind;
  function draw(t){
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt(2400000/(width*height)));
    const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
    if(!layer||canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;layer=buffer(w,h);frames.clear();stars=null;last=-1;
    }
    // Keep at most the adjoining pair of prepared shots resident.
    function frame(i){
      if(!frames.has(i))frames.set(i,prepare(images,shots[i],w,h));
      return frames.get(i);
    }
    const at=plan.shots;
    const i=Math.max(0,at.findLastIndex(start=>t>=start));
    const next=at[i+1],age=t-at[i],span=(next??plan.duration)-at[i];
    const blend=plan.mix[i+1]?clamp(1-(next-t)/plan.mix[i+1]):0;
    for(const j of frames.keys())if(j<i||j>i+1)frames.delete(j);
    const sky=night&&t>=at.at(-1)-plan.mix.at(-1);
    const shutter=kind==='diplomacy'&&i===4&&age<.43;
    if(i===last&&!battle&&!sky&&!blend&&!shutter)return;
    last=blend||shutter?-1:i;
    canvas.dataset.shot=String(i);
    const shot=i<shots.length?frame(i):null;
    if(shot){
      // Short, damped camera impulses on cannon fire, blast and treads.
      const kick=battle?(i===6?1.06:i===7?.19:i>=3&&i<6?.42:0):0;
      const gain=kick*(i===7?.82:Math.exp(-age*3.3))*Math.min(w,h)*.013;
      if(gain>.08){
        const dx=gain*(Math.sin(t*83)+.38*Math.sin(t*193)),dy=gain*Math.cos(t*104);
        const inset=Math.ceil(gain*1.56);
        ctx.drawImage(shot,-inset+dx,-inset+dy,w+2*inset,h+2*inset);
      }else ctx.drawImage(shot,0,0);
    }
    if(i===6&&explosion)explosion(ctx,age,w,h);
    if(sky){
      stars??=night.heavens(w,h);
      stars.draw(ctx,t,fade((t-9.05)/.95));
    }else if(blend){
      const sweep=kind==='culture'&&i===0||kind==='science'&&i===2;
      dissolve(ctx,layer,frame(i+1),blend,sweep?'sweep':'fade');
    }
    if(battle)battleOverlay(ctx,t,i,age/span,w,h);
    if(shutter)tint(ctx,w,h,'#fff9e9',.21*Math.sin(Math.PI*age/.43)**4);
  }
  function dispose(){
    frames.clear();images.clear();layer=stars=null;
    canvas.width=canvas.height=1;
  }
  return {duration:plan.duration,titleAt:plan.titleAt,draw,dispose};
}
