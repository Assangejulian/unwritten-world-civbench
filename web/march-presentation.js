// Map ink only. Paths and relative entry turns come from the same legal action/planner used to issue the order.
// Planner arrivals are one-based: 1 is now, 2 means after one End Turn.
export const remainingMarchTurns=arrival=>Number.isInteger(arrival)&&arrival>=1?arrival-1:null;
export function marchArrivalText(arrival){
 const remaining=remainingMarchTurns(arrival);
 return remaining===0?'本回合可到达':remaining>0?'预计 '+remaining+' 回合后抵达':'';
}
export function marchHint(route){
 if(route.nearbyHostile)return '附近有已发现的敌军，按当前敌情不能自动续走 · 可手动逐格移动';
 const stop=route.budgetStop;
 const budget=stop?' · 本回合余 '+Number(stop.remaining.toFixed(2))+'，下一格需 '+Number(stop.cost.toFixed(2))+' 移动力':'';
 return (marchArrivalText(route.turns)||'预计路线')+(route.cost!==undefined?' · 消耗 '+Number(route.cost.toFixed(1))+' 移动力':'')+budget;
}
function futureStop(route,i){
 const arrival=route.arrivals?.[i],remaining=remainingMarchTurns(arrival),end=i===route.path.length-1;
 // One badge at the final planned hex of each future turn, never an ETA while the order is blocked by a known hostile.
 return !route.nearbyHostile&&remaining>0&&(end||route.arrivals[i+1]!==arrival)?{end,remaining}:null;
}
export function markMarchStop(before,after,owner,tile){
 if(owner<0||!before||!after||before.id!==after.id||before.visuals?.view!==after.visuals?.view)return null;
 const top=before.events?.[0]?.id??0;
 return (after.events||[]).find(e=>e.id>top&&e.player===owner&&e.marchStopped&&(tile===undefined||e.tile===tile))||null;
}
// A quiet wash inside the range. Only the reachable perimeter catches light.
export function paintMoveCell(ctx,tile,trace,zoom,perimeter){
 if(!tile||tile.hidden)return;
 const width=Math.max(.8,Math.min(1.65,zoom));
 ctx.save();trace();ctx.clip();ctx.lineJoin='round';
 ctx.fillStyle='rgba(116,214,245,.067)';ctx.fill();
 if(perimeter)perimeter();
 for(const [w,ink] of [[14,'rgba(56,182,231,.075)'],[7,'rgba(44,175,243,.20)'],[3,'rgba(158,240,255,.83)']]){
   ctx.lineWidth=w*width;ctx.strokeStyle=ink;ctx.stroke();
 }
 ctx.restore();
}
// Each segment is local across a wrapped seam. 3D paints its usual visible chart copies; the single 2D chart
// additionally paints a seam-crossing segment at both edges instead of drawing a line through the whole world.
export function paintMarch(ctx,route,tilePoint,_round,period=0,singleChart=false,compact=false,deferBadges=false){
 if(!route?.path||route.path.length<2)return;
 const result=route.path.map(tilePoint);if(result.some(p=>!p))return;
 const arr=route.arrivals||[],near=(x,ref)=>period>0?x+Math.round((ref-x)/period)*period:x;
 let previous=result[0];ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const badges=[];
 for(let i=1;i<result.length;i++){
  const dest=result[i],b={x:near(dest.x,previous.x),y:dest.y},n=arr[i]??1,current=n===1;
  const segment=(x1,x2)=>{ctx.beginPath();ctx.moveTo(x1,previous.y);ctx.lineTo(x2,b.y);ctx.setLineDash(current?[]:[5,5]);ctx.strokeStyle='rgba(26,37,38,.83)';ctx.lineWidth=current?3.8:3.25;ctx.stroke();ctx.strokeStyle=current?'#e8d9a8':'#b4c8c8';ctx.lineWidth=current?1.8:1.35;ctx.stroke();};
  segment(previous.x,b.x);
  if(singleChart&&Math.abs(b.x-dest.x)>.01)segment(previous.x+dest.x-b.x,dest.x);
  const stop=!deferBadges&&futureStop(route,i);
  if(stop)badges.push({...stop,x:singleChart?dest.x:b.x,y:b.y});
  previous=singleChart?dest:b;
 }
 if(!deferBadges)drawMarchBadges(ctx,badges,_round,compact);ctx.restore();
}
const turnStops=new WeakMap();
export function marchStops(route){
 if(!route?.path||route.path.length<2||route.nearbyHostile)return [];let stops=turnStops.get(route);if(stops)return stops;
 stops=[];const p=route.path;for(let i=1;i<p.length;i++){const stop=futureStop(route,i);if(stop)stops.push({...stop,tile:p[i]});}
 turnStops.set(route,stops);return stops;
}
export function drawMarchBadges(ctx,badges,_round,compact){
 if(!badges.length)return;ctx.save();ctx.setLineDash([]);ctx.font='600 '+(compact?'9':'11')+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const {x,y,end,remaining} of badges){
  const label=String(remaining),w=Math.max(17,Math.ceil(ctx.measureText(label).width)+8),h=compact?12:15,cy=y+(end?8:6),fg='#c6d5d3';
  ctx.fillStyle='#263834';ctx.strokeStyle=fg;ctx.lineWidth=end?1.3:.85;ctx.beginPath();ctx.roundRect(x-w/2,cy-h/2,w,h,3);ctx.fill();ctx.stroke();ctx.fillStyle=fg;ctx.fillText(label,x,cy+.5);
 }
 ctx.restore();
}
