// Original marginalia, drawn once per parchment sheet in map coordinates.
// An ink vignette is a navigator's guess from nearby discoveries. It must
// never query terrain or elevation on the other side of the veil.
function stroke(c,d,fill=false,w=1.5){
 const path=new Path2D(d);
 c.lineWidth=w;
 if(fill)c.fill(path);
 c.stroke(path);
}
function waves(c,x,y,n){
 c.save();c.translate(x,y);
 for(let i=0;i<n;i++){
  const u=i*25;
  stroke(c,`M${u} 0 q6 3 12 -2 q5 5 13 2 m-19 5 q6 2 12 -1`,false,1.1);
 }
 c.restore();
}
function leviathan(c){
 c.fillStyle='#cbb686';
 // Split fluke, three coils and a long, scaled neck.
 stroke(c,'M172 78 Q196 62 183 39 Q196 41 201 52 Q207 39 223 38 Q211 45 207 59 Q206 77 196 79',true,2.2);
 stroke(c,'M192 73 Q204 64 199 55 M201 61 L212 45 M196 57 L188 45');
 stroke(c,'M67 77 C94 23 124 41 134 74 Q157 20 186 78 L168 78 Q157 50 147 78 L112 78 Q101 47 84 77 Z',true,2.2);
 stroke(c,'M78 72 Q100 27 124 72 M141 71 Q157 35 176 71 M92 50 l2 -9 7 6 5 -7 3 9 9 -4 1 10 8 -1 -1 9 M150 52 l3 -7 5 5 7 -4 1 7 7 -2 1 8');
 for(let i=0;i<7;i++){
  const u=83+i*6,v=55+Math.pow(i-3,2)*1.31;
  stroke(c,`M${u} ${v}l${(3-i)*1.1} -7 M${u+55} ${v+5}l${(3-i)*.91} -6`,false,1.15);
 }
 stroke(c,'M40 17 L54 2 L53 14 L68 8 L62 20 L79 17 L69 29 L81 31 L67 40 L77 46 L60 52 L65 61 L49 59',true,1.8);
 stroke(c,'M40 79 C21 62 49 43 45 30 Q38 27 32 33 L21 39 L6 32 L17 33 L29 25 L7 26 Q0 19 10 16 L26 14 Q35 6 51 15 C80 37 41 53 70 76',true,2.4);
 stroke(c,'M49 24 C66 38 30 55 51 77 M52 32 l-7 1 M50 38 l-7 1 M47 44 l-7 1 M44 50 l-8 1 M42 56 l-9 2 M42 62 l-9 3 M44 68 l-8 3 M47 73 l-6 3 M13 25 l2 4 2 -4 3 4 2 -4 M11 19 l4 -1 M28 16 Q35 15 41 20 Q46 13 53 20 M56 20 Q68 28 58 40 M58 46 Q48 59 61 70');
 stroke(c,'M57 55 Q70 48 84 48 Q78 59 74 68 Q64 59 57 62 Z M62 57 L80 51 M62 59 L77 56 M66 60 L74 62',true);
 c.beginPath();c.arc(35,20,2.3,0,Math.PI*2);c.fillStyle=c.strokeStyle;c.fill();
 waves(c,13,78,8);waves(c,34,87,5);waves(c,154,86,2);
 stroke(c,'M4 72 Q16 72 22 65 Q20 75 30 75 M79 86 l33 0 M116 93 l28 -1 M169 95 l14 -1 M199 76 Q217 72 217 68');
}
function ridge(c){
 c.fillStyle='#ddc99a';
 stroke(c,'M0 68 L24 39 L33 43 L50 20 L75 54 L83 43 L93 42 L112 19 L121 28 L131 33 L160 67 M29 71 L48 52 L55 51 L80 7 L98 34 L101 47 L125 69',true,2);
 stroke(c,'M65 34 L79 9 L73 36 L84 28 L94 34 M100 37 L111 22 L108 40 L116 34 L128 37 M37 41 L50 22 L44 40 L54 35 M4 73 L28 72 M71 70 L105 71 M132 73 L165 71');
 for(let i=0;i<7;i++)stroke(c,`M${76-i*2} ${23+i*6} l${-8-i*2} ${14-i} M${116+i*3} ${40+i*3} l10 10`,false,1.1);
 for(const x of [14,21,127,136,144]){
  const y=71-x%5;
  stroke(c,`M${x} ${y}v-19l-7 14 7-2 7 2-7-14`,true);
 }
}
function frontier(map,id){
 const {tiles,width,height}=map,col=id%width,row=Math.floor(id/width);
 let sea=0,land=0,nearest=100;
 for(let dy=-7;dy<=7;dy++){
  if(row+dy<0||row+dy>=height)continue;
  for(let dx=-7;dx<=7;dx++){
   let x=col+dx;
   if(map.wrapX)x=(x+width)%width;
   if(x<0||x>=width)continue;
   const t=tiles[(row+dy)*width+x];
   if(!t||t.hidden)continue;
   const distance=dx*dx+dy*dy*.8;
   nearest=Math.min(nearest,distance);
   const influence=1/(1+distance)**2;
   if(t.terrain==='coast'||t.terrain==='ocean')sea+=influence;
   else land+=influence;
  }
 }
 return {sea:sea>land*.82,near:nearest};
}
export function paintFrontier(r,ctx,mask,anchors,scale,hash){
 const map=r.game.map;
 if(!anchors.length||!map.width||!r.position)return 0;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.setTransform(scale,0,0,scale,0,0);
 let count=0;
 for(const [t,offset] of anchors){
  const {sea,near}=frontier(map,t.id);
  if(near>50)continue;
  const p=r.position(t),point=r.project?.(p.x+offset,p.y);
  const x=point?.x??(p.x+offset-r.cam.x)*r.zoom+r.width/2,y=point?.y??(p.y-r.cam.y)*r.zoom*.6+r.height/2;
  const a=hash(t.id,59),b=hash(t.id,7);
  const size=r.zoom*(.73+b*.25)*Math.min(1,.5+.23*Math.sqrt(near));
  ctx.save();ctx.translate(x,y);ctx.scale(a<.5?-size:size,size);
  ctx.strokeStyle=sea?'#3e5349':'#765934';
  const full=sea?near>=.8&&near<22:near>3.5&&b>.45;
  ctx.globalAlpha=full?(sea?.71:.44):.32;
  if(full){
   ctx.translate(sea?-110:-80,-42);
   if(sea)leviathan(ctx);else ridge(ctx);
  }else if(sea){
   waves(ctx,-50,-9,4);waves(ctx,-29,3,2);
  }else{
   stroke(ctx,'M-36 5 Q-12 2 0 -9 Q15 4 38 5 M-20 10 L10 9 M-47 2 L-28 -5 L-20 -3 M13 -5 L23 -9 L48 0');
  }
  ctx.restore();count++;
 }
 ctx.restore();
 ctx.save();ctx.resetTransform();ctx.globalCompositeOperation='destination-out';ctx.drawImage(mask,0,0);ctx.restore();
 return count;
}
