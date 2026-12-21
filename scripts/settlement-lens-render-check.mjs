// Exercise the real renderer's paths and pointer listeners, without a browser or GPU.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
registerHooks({resolve(spec,ctx,next){if(/^\/[a-z][\w-]*\.mjs$/.test(spec))return {url:new URL('../src'+spec,import.meta.url).href,shortCircuit:true};return next(spec,ctx);}});
globalThis.Path2D=class{
 constructor(data){this.parts=data?[data]:[];}
 addPath(path){this.parts.push(...path.parts);}
 moveTo(){}
 arc(){this.parts.push('circle');}
};
const {MapRenderer:Base,R,SQ}=await import('../web/map.js'),{MapRenderer:Physical}=await import('../web/map3d.js');
function ink(){
 let path=[],part=null,dash=[];return {paints:[],outlines:[],icons:[],labels:[],disks:[],order:[],globalCompositeOperation:'source-over',save(){},restore(){},translate(){},scale(){},
  beginPath(){path=[];part=null;},moveTo(x,y){part=[[x,y]];path.push(part);},lineTo(x,y){part.push([x,y]);},closePath(){},
  fill(){if(path.some(p=>p.length===6)){this.paints.push({fill:this.fillStyle,path});this.order.push('fill');}},
  stroke(glyph){if(glyph)this.icons.push(glyph.parts);else if(path.some(p=>p.length===2)){
    const mark={style:this.strokeStyle,path,width:this.lineWidth,dash,blend:this.globalCompositeOperation};
    this.outlines.push(mark);this.order.push(mark);
  }},
  setLineDash(value){dash=[...value];},measureText(s){return {width:6*s.length};},rect(){},arc(x,y){this.disks.push([x,y]);},
  strokeText(){},fillText(text,x,y){this.labels.push([text,x,y]);}};
}
const tiles=Array.from({length:8},(_,i)=>({id:i,q:i,r:0,terrain:'grass',visible:i!==4,hidden:i===5}));
const period=R*SQ*tiles.length;
const r=Object.assign(Object.create(Physical.prototype),{game:{map:{tiles,width:tiles.length,wrapX:true}},zoom:1,width:1600,height:500,cam:{x:500,y:90},showBorders:false,visibleCopies:[0,1],cameraBounds:{period},renderOffset:0,heightAt:()=>0,surfaceHeight:()=>0});
const tiers=['recommended','legal','unscored','blocked','legal','blocked'];
r.settlementLens=new Map(tiles.slice(0,6).map(t=>[t.id,{tile:t.id,tier:tiers[t.id]}]));
const out=ink();r.drawPlanningBands(out,[{cycle:0,tiles},{cycle:1,tiles}]);
assert.equal(out.paints.length,4,'all visible site tiers are drawn, including uncertain and blocked sites');
assert.equal(out.paints[0].path.length,2,'only one recommendation on each world copy');
for(const p of out.paints){assert.equal(p.path.length,2);assert.ok(p.path.every(x=>x.length===6));assert.ok(Math.abs(p.path[1][0][0]-p.path[0][0][0]-period)<.001);}
r.placementLabels=[{tile:0},{tile:1,blocked:true},{tile:2},{tile:4},{tile:5,blocked:true}];
const placement=ink();r.drawPlanning(placement,tiles);
assert.deepEqual(placement.paints.map(p=>p.path.length).sort(),[1,2],'placement overrides settler with three red/green visible polygons');
r.renderOffset=37;r.drawPlacementLabels(placement);
assert.equal(r.renderOffset,37,'restore camera copy after HUD pass');
assert.deepEqual(placement.labels,[],'no generic legal labels or fallback check marks');
assert.deepEqual(placement.disks,[],'blocked terrain does not get another red cross');
r.placementLabels=[
 {tile:0,adjacency:2,yieldKey:'science',best:true},
 {tile:1,blocked:true},{tile:2,adjacency:0,yieldKey:'science'},
 {tile:4,adjacency:3,yieldKey:'science'},{tile:5,adjacency:1,yieldKey:'science'}
];
r.drawPlacementLabels(placement);
assert.deepEqual(placement.labels.map(l=>l[0]),['科 +2','科 +2'],'only visible, nonzero yields on both copies');
assert.ok(Math.abs(placement.labels[1][1]-placement.labels[0][1]-period)<.001);
assert.equal(r.renderOffset,37);
r.placementLabels=null;r.settlementLens=null;const empty=ink();r.drawPlanning(empty,tiles);assert.equal(empty.paints.length,0);

const subdivisions=out=>out.outlines.filter(x=>!x.style.startsWith('rgba')).reduce((sum,x)=>sum+x.path.length,0);
const dividers=out=>out.outlines.filter(x=>x.style.startsWith('rgba')&&x.width<1.1&&x.dash.length===2);
const countDividers=out=>dividers(out).reduce((sum,x)=>sum+x.path.length,0);
function checkBand(a,b,{tier='recommended',otherTier=tier,delta=0,copies=[{cycle:0,tiles:[a,b]}],expected,fillCount=1,inside=0}){
 r.settlementLens=new Map([[a.id,{tier}],[b.id,{tier:otherTier}]]);
 r.heightAt=t=>t.id===a.id?3:3+delta;
 const c=ink();r.drawPlanningBands(c,copies,{behind:true});
 assert.equal(c.paints.length,fillCount);assert.equal(subdivisions(c),expected);assert.equal(countDividers(c),inside);
 if(fillCount===1&&c.paints[0].path.length===2){
  const [left,right]=c.paints[0].path.map(p=>p.map(JSON.stringify));
  const shared=left.filter(v=>right.includes(v));
  assert.equal(shared.length,2,'the two filled polygons still share exact corners');
  if(inside){
   const [divider]=dividers(c);assert.deepEqual(new Set(divider.path[0].map(JSON.stringify)),new Set(shared));
   assert(divider.dash.every(n=>n>0)&&divider.width<1.1);
   assert.equal(divider.blend,'destination-over');
   assert(c.order.indexOf(divider)<c.order.indexOf('fill'),'solid fill lies below the dash with no exposed seam');
  }
 }
 return c;
}
const [a,b]=tiles;
checkBand(a,b,{expected:10,inside:1}); // Both cell outlines are replaced by a single divider.
checkBand(a,b,{tier:'unscored',expected:10,inside:1});
checkBand(a,b,{tier:'blocked',expected:10,inside:1});
checkBand(a,b,{delta:12,expected:10,inside:1}); // Ordinary rolling hills still join.
checkBand(a,b,{tier:'legal',otherTier:'recommended',fillCount:2,expected:11});
checkBand(a,{...b,terrain:'coast'},{expected:11});
checkBand(a,{...b,terrain:'mountain'},{delta:38,expected:11});
checkBand(a,{...b,visible:false},{expected:6});
checkBand(a,{...b,hidden:true},{expected:6});
checkBand(tiles[7],a,{copies:[{cycle:0,tiles:[tiles[7]]},{cycle:1,tiles:[a]}],expected:10,inside:1});
r.settlementLens=null;
r.placementLabels=[{tile:0},{tile:1},{tile:2,blocked:true},{tile:3,blocked:true}];
const production=ink();r.drawPlanning(production,tiles);
assert.deepEqual(production.paints.map(p=>p.path.length),[2,2]);
assert.equal(subdivisions(production),19,'only true outer or unlike edges get pronounced outlines');
assert.equal(countDividers(production),2,'one dash per green/green and red/red pair, none on mixed edges');
const [firstDivider]=dividers(production);
assert.equal(firstDivider.blend,'source-over');
assert(production.order.indexOf(firstDivider)>production.order.lastIndexOf('fill'),'in the flat renderer the dash paints over the shared fill');
console.log('PASS solid band fills and single low-contrast dashed dividers: production, settlement, slopes, fog and cylindrical seams');

const keys=['science','production','culture','faith','gold','food'],html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),symbols=new Map();
const attrs=(s,name)=>s.match(new RegExp(name+'="([^"]*)"'))?.[1]??null;
for(const key of keys){
 const source=html.split('id="i-'+key+'"',2)[1]?.split('</symbol>',1)[0];assert.ok(source,key);
 const children=[...source.matchAll(/<(path|circle)\s([^>]+)\/>/g)].map(([,localName,attr])=>({localName,getAttribute:name=>attrs(attr,name)}));
 assert.ok(children.length,key);symbols.set('i-'+key,{children});
}
globalThis.document={getElementById:id=>symbols.get(id)};
const candidates=[0,1,2,3,6,7];r.visibleCopies=[0];r.heightAt=()=>0;
r.placementLabels=keys.map((yieldKey,i)=>({tile:candidates[i],yieldKey,adjacency:i?i:-1,best:i===5}));
const badges=ink();r.drawPlacementLabels(badges);
assert.deepEqual(badges.labels.map(l=>l[0]),['−1','+1','+2','+3','+4','+5']);
const icons=badges.icons.filter((_,i)=>i%2===1); // Each symbol has a dark keyline and a colored stroke.
assert.equal(icons.length,6);
for(const [i,key] of keys.entries()){
 const paths=symbols.get('i-'+key).children.map(n=>n.localName==='circle'?'circle':n.getAttribute('d'));
 assert.deepEqual(icons[i],paths,'map symbol matches the current HUD for '+key);
}
r.placementLabels[1].symbolOnly=true;
const shared=ink();r.drawPlacementLabels(shared);
assert.deepEqual(shared.labels.map(l=>l[0]),['−1','+2','+3','+4','+5']);
assert.equal(shared.icons.length,badges.icons.length);
const P=globalThis.Path2D;globalThis.Path2D=undefined;
const fallback=ink();r.drawPlacementLabels(fallback);
assert.deepEqual(fallback.labels.map(l=>l[0]),['科 −1','产 +1','文 +2','信 +3','金 +4','粮 +5']);
assert.equal(fallback.icons.length,0);globalThis.Path2D=P;
console.log('PASS all six existing HUD symbols, positive and negative differences, no zero labels, readable no-glyph fallback');

const frame=new Map();let serial=0;
globalThis.requestAnimationFrame=fn=>{frame.set(++serial,fn);return serial;};globalThis.cancelAnimationFrame=id=>frame.delete(id);
globalThis.matchMedia=()=>({matches:false});globalThis.devicePixelRatio=1;globalThis.addEventListener=()=>{};globalThis.window=globalThis;
globalThis.ResizeObserver=class{observe(){}};
function target(){const events=new Map();return {style:{},classList:{add(){},remove(){}},getContext:()=>({}),setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:400,height:250}),addEventListener(k,fn){events.set(k,fn);},fire(type,e){events.get(type)?.({type,...e});}};}
globalThis.document={createElement:()=>target(),addEventListener(){}};
const canvas=target(),mini=target(),clicks=[],hovers=[];
const m=new Base(canvas,mini,(t,e,unit)=>clicks.push([t.id,unit?.id]),(t,e,unit)=>t&&hovers.push([t.id,unit?.id]));frame.clear();
m.game={map:{tiles}};let physical=0,bodies=0;
m.hitCityLabel=(x,y,type)=>type?tiles[1]:tiles[3];m.hitUnit=()=>{bodies++;return {tile:2,id:55};};m.pick=()=>{physical++;return tiles[0];};
const ev={button:0,pointerType:'mouse',pointerId:1,clientX:80,clientY:55};
const hover=()=>{canvas.fire('pointermove',ev);for(const [id,fn] of [...frame]){frame.delete(id);fn();}};
const click=()=>{canvas.fire('pointerdown',ev);canvas.fire('pointerup',ev);};
hover();click();assert.deepEqual(hovers.pop(),[1,undefined]);assert.deepEqual(clicks.pop(),[2,55]);assert.equal(bodies,1);assert.equal(physical,0);
m.placementLabels=[{tile:0}];hover();click();assert.deepEqual(hovers.pop(),[0,undefined]);assert.deepEqual(clicks.pop(),[0,undefined]);assert.equal(bodies,1);assert.equal(physical,2);
m.placementLabels=[];hover();click();assert.deepEqual(hovers.pop(),[1,undefined]);assert.deepEqual(clicks.pop(),[2,55]);assert.equal(physical,2);
console.log('PASS placement still targets physical hex through city badges/units, default pointer behaviour restored');
