import {t as localizedText} from './i18n.js';
import {cityDefense,UNITS,BUILDINGS,WONDERS,PRODUCTION} from '/rules.mjs';
import {UNIT_INSIGNIA} from './unit-etchings.js';
import {productionSlots} from './production-slots.js';
import {PICTO_SYMBOLS,pictoId} from './ui-b/ui-b-picto.js';

const art=new Map();
let productionSheet;
function modelStamp(ctx,item,ready){
 const index=productionSlots.get(item);
 if(index===undefined||typeof Image==='undefined')return false;
 if(!productionSheet){
  const image=productionSheet=new Image();
  image.decoding='async';
  image.onload=()=>{image.onload=image.onerror=null;ready?.();};
  image.onerror=()=>{image.onload=image.onerror=null;};
  image.src='/assets/order-models/production.webp';
 }
 if(!productionSheet.complete||productionSheet.naturalWidth!==1728)return false;
 ctx.beginPath();ctx.arc(0,1,14.2,0,Math.PI*2);ctx.clip();
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.fillStyle='#1e242b';ctx.fillRect(-15,-14,30,30);
 ctx.drawImage(productionSheet,index%18*96,Math.floor(index/18)*96,96,96,-14,-13,28,28);
 return true;
}
const cityGlyph=city=>city.freeCity?'◇ ':city.isCapital?'✦ ':' ';
export function cityBannerGrowth(city){
 const status=city.growthStatus;if(!status||!Number.isFinite(status.rate))return null;
 const growing=status.rate>0,turns=growing?status.turns:status.starvationTurns;
 if(Number.isFinite(turns)&&turns>0)return {label:(growing?'+':'−')+turns,turns,change:growing?1:-1,text:`预计 ${turns} 回合后人口 ${growing?'+1':'−1'}`};
 return {label:'—',turns:null,change:0,text:status.rate<0?'食物不足，人口已为 1，不再减少':'食物收支持平，人口暂不增长'};
}
export function cityBannerProduction(city){
 // An opponent's redacted null queue must not be presented as an idle city.
 if(!Object.hasOwn(city,'productionStatus'))return null;
 const item=city.production?.item,status=city.productionStatus;
 return {item:item||null,name:item?PRODUCTION[item]?.name||item:'选择生产',turns:status?.turns??null,progress:status?Math.max(0,Math.min(1,city.production.progress/status.cost)):0};
}
function productionIcon(c,item,x,y,ready){
 c.save();c.translate(x,y);c.fillStyle='#f3efcf';c.strokeStyle='#f3efcf';
 if(item&&modelStamp(c,item,ready)){c.restore();return;}
 if(UNIT_INSIGNIA[item]){const [body,line,detail]=UNIT_INSIGNIA[item];c.scale(.52,.52);c.fill(new Path2D(body),'nonzero');if(line){c.lineWidth=2.4;c.lineJoin='round';c.lineCap='round';c.stroke(new Path2D(line));}if(detail){c.strokeStyle='#1e1409b8';c.lineWidth=1.1;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(detail));}}
 else if(item){let img=art.get(item);if(!img){img=new Image();img.onload=()=>{img.onload=img.onerror=null;ready?.();};img.onerror=()=>{img.onload=img.onerror=null;};const symbol=PICTO_SYMBOLS[pictoId(WONDERS[item]?'wonder':'building',BUILDINGS[item]?.replaces||item)]||'<path d="M12 2L15 9 22 12 15 15 12 22 9 15 2 12 9 9Z"/>';img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f3efcf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+symbol+'</svg>');art.set(item,img);}if(img.complete&&img.naturalWidth)c.drawImage(img,-11,-11,22,22);}
 else{c.lineWidth=2;c.beginPath();for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%4<2?11:8.4;(i?c.lineTo:c.moveTo).call(c,Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.stroke();c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.stroke();}c.restore();
}
export function cityLabelSize(ctx,city){ctx.font='bold 12px "Microsoft YaHei","PingFang SC",sans-serif';return {width:Math.max(178,ctx.measureText(cityGlyph(city)+localizedText(city.name)).width+102),height:cityDefense(city).hasWalls?53:47};}
// Owner livery (Civ VI-style, matching the unit flags): the banner body takes the owner's primary colour
// (darkened when it is too pale for ivory type), a thin trim and the population ring use the secondary colour.
const hex=h=>{const v=String(h||'').replace('#','');const n=parseInt(v.length===3?[...v].map(c=>c+c).join(''):v.slice(0,6),16);return Number.isFinite(n)?[n>>16&255,n>>8&255,n&255]:[100,125,134];};
const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const lum=h=>{const [r,g,b]=hex(h);return (r*299+g*587+b*114)/255000;};
export function bannerLivery(owner){
 const primary=owner?.color||'#647d86',base=lum(primary)>.46?mix(primary,'#000000',Math.min(.55,(lum(primary)-.3)*1.2)):primary;
 const sec=owner?.secondaryColor||mix(base,'#f4ead2',.7),trim=Math.abs(lum(sec)-lum(base))<.22?(lum(base)>.5?'#1b140b':'#efe4c4'):sec;
 return {base,top:mix(base,'#ffffff',.22),bottom:mix(base,'#000000',.5),trim,disc:mix(base,'#000000',.62),ink:lum(base)>.56?'#17110a':'#f7f0dc'};
}
export function drawCityLabel(ctx,city,owner,x,y,ready){
 const px=Math.round(x),py=Math.round(y);
 const {width,height}=cityLabelSize(ctx,city),health=cityDefense(city),work=cityBannerProduction(city),growth=cityBannerGrowth(city),right=px+width-25,nameX=px+32,L=bannerLivery(owner);
 ctx.save();ctx.imageSmoothingQuality='high';const bg=ctx.createLinearGradient(0,py,0,py+34);bg.addColorStop(0,L.top);bg.addColorStop(.45,L.base);bg.addColorStop(1,L.bottom);ctx.shadowColor='#0009';ctx.shadowBlur=5;ctx.shadowOffsetY=3;ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(px,py,width-5,34,17);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 ctx.save();ctx.clip();ctx.fillStyle='#ffffff1f';ctx.fillRect(px,py,width,8);ctx.fillStyle='#00000040';ctx.fillRect(px,py+21,width,13);ctx.restore();
 ctx.strokeStyle='#d8c58f';ctx.lineWidth=1.2;ctx.stroke();ctx.strokeStyle=L.trim+'99';ctx.lineWidth=.8;ctx.beginPath();ctx.roundRect(px+2.2,py+2.2,width-9.4,29.6,14.8);ctx.stroke();
 ctx.fillStyle=L.disc;ctx.beginPath();ctx.arc(px+17,py+17,13,0,Math.PI*2);ctx.fill();ctx.strokeStyle=L.trim;ctx.lineWidth=1.6;ctx.stroke();ctx.strokeStyle='#e7d9a8';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(px+17,py+17,14.6,0,Math.PI*2);ctx.stroke();
 if(growth?.turns&&city.growthStatus?.capacity>0&&Number.isFinite(city.food)){const f=Math.max(0,Math.min(1,city.food/city.growthStatus.capacity));ctx.strokeStyle=growth.change>0?'#a7dc8f':'#ff9c84';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px+17,py+17,11.2,-Math.PI/2,-Math.PI/2+Math.PI*2*f);ctx.stroke();}
 ctx.fillStyle='#fff9e7';ctx.textAlign='center';ctx.font='bold 12px Georgia';ctx.fillText(city.population,px+17,py+21);
 if(growth){ctx.fillStyle='#0d0b08d9';ctx.beginPath();ctx.roundRect(px+2,py+35,30,12,4);ctx.fill();ctx.fillStyle=growth.change>0?'#bde5ae':growth.change<0?'#ffb4a0':'#c6cbbd';ctx.font='bold 11px Georgia';ctx.fillText(growth.label,px+17,py+44,28);}
 ctx.textAlign='left';ctx.font='bold 12px "Microsoft YaHei","PingFang SC",sans-serif';ctx.fillStyle=L.ink==='#17110a'?'#ffffff55':'#00000080';ctx.fillText(cityGlyph(city)+localizedText(city.name),nameX,py+17,width-87);ctx.fillStyle=L.ink;ctx.fillText(cityGlyph(city)+localizedText(city.name),nameX,py+16,width-87);
 const bar=(top,value,max,color)=>{ctx.fillStyle='#000000a6';ctx.fillRect(nameX,top,width-90,3);ctx.fillStyle=color;ctx.fillRect(nameX,top,(width-90)*Math.max(0,Math.min(1,value/Math.max(1,max))),3);};
 bar(py+23,health.hp,health.maxHp,health.hp<health.maxHp*.5?'#d67b65':'#9acb94');if(health.hasWalls)bar(py+28,health.walls,health.maxWalls,'#b8cedc');
 if(city.freeCity||Number.isFinite(city.loyalty)){ctx.font='10px "Microsoft YaHei","PingFang SC",sans-serif';ctx.textAlign='left';const delta=city.loyaltyStatus?.change;ctx.fillStyle='#0d0b08cc';ctx.beginPath();ctx.roundRect(nameX,py+35,67,12,3);ctx.fill();ctx.fillStyle=city.loyalty<50?'#f8ad8f':'#d2d9bc';ctx.fillText(city.freeCity?localizedText('自由城市'):localizedText('忠诚')+' '+Math.round(city.loyalty)+(delta<0?' ↓':''),nameX+4,py+44);}
 if(work){const disc=ctx.createRadialGradient(right-5,py+10,1,right,py+17,19);disc.addColorStop(0,mix(L.base,'#ffffff',.35));disc.addColorStop(.45,L.disc);disc.addColorStop(1,'#0a0806');ctx.fillStyle=disc;ctx.beginPath();ctx.arc(right,py+17,18,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c7ba92';ctx.lineWidth=2;ctx.stroke();if(work.item){ctx.strokeStyle='#9cd7d4';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(right,py+17,15.5,-Math.PI/2,-Math.PI/2+Math.PI*2*work.progress);ctx.stroke();}productionIcon(ctx,work.item,right,py+16,ready);
 if(work.turns!==null){ctx.fillStyle='#0d0b08e6';ctx.beginPath();ctx.roundRect(right-11,py+31,22,14,5);ctx.fill();ctx.fillStyle='#f0e5c8';ctx.font='bold 11px Georgia';ctx.textAlign='center';ctx.fillText(Number.isFinite(work.turns)?String(work.turns):'∞',right,py+42);}}
 ctx.restore();return {x,y,width,height,city:city.id,tile:city.tile,growth,production:work?.item||null,productionTurns:work?.turns??null};
}
export function drawCityPressure(ctx,city,center,y){
 if(!(city.loyalty<50&&city.loyaltyStatus?.source))return null;
 const text='↓ '+localizedText(city.loyaltyStatus.source.name);ctx.save();ctx.font='10px "Microsoft YaHei","PingFang SC",sans-serif';const width=ctx.measureText(text).width+18,height=19,x=center-width/2,px=Math.round(x),py=Math.round(y);ctx.fillStyle='#49271ee8';ctx.beginPath();ctx.roundRect(px,py,width,height,8);ctx.fill();ctx.fillStyle='#ffd3ac';ctx.textAlign='left';ctx.fillText(text,px+9,py+13);ctx.restore();return {x,y,width,height,city:city.id,tile:city.tile};
}

// Visual records retain their own last-seen appearance without reading live city state.
export function drawRememberedCityMarker(ctx,city,owner,p,zoom){
 ctx.save();ctx.strokeStyle=owner?.color||'#c5bc93';ctx.fillStyle='#1a120b';ctx.lineWidth=1.6;ctx.setLineDash([2,2]);
 if(!city.appearance||zoom<.35){ctx.beginPath();ctx.moveTo(p.x,p.y-7);ctx.lineTo(p.x+7,p.y);ctx.lineTo(p.x,p.y+7);ctx.lineTo(p.x-7,p.y);ctx.closePath();ctx.fill();ctx.stroke();}ctx.setLineDash([]);
 if(zoom<.35){ctx.restore();return null;}
 const title=(city.isCapital?'✦ ':'◇ ')+localizedText(city.name);ctx.font='11px "Microsoft YaHei",sans-serif';const width=Math.max(100,ctx.measureText(title).width+18),height=34,x=p.x-width/2,y=p.y-(city.appearance?56*zoom+height+8:45);
 ctx.fillStyle='#2a1f15e8';ctx.beginPath();ctx.roundRect(x,y,width,height,2);ctx.fill();ctx.fillStyle='#e6d9b6';ctx.textAlign='left';ctx.fillText(title,x+9,y+14);ctx.font='9px "Microsoft YaHei",sans-serif';ctx.fillStyle='#b4a37e';ctx.fillText(localizedText(owner?.independent?'自由城市 · 地图记录':city.isCapital?'首都 · 地图记录':'已知城市 · 地图记录'),x+9,y+27,width-18);ctx.restore();
 return {x,y,width,height,city:city.id,tile:city.tile,remembered:true};
}
