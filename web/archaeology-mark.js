// Small engraved map pin, drawn from the view-filtered tile field only.
export function drawArchaeologyMark(ctx,t,p,zoom){
 if(!t.archaeology||t.hidden)return;
 const scale=Math.max(.55,Math.min(1.05,zoom));
 ctx.save();ctx.translate(p.x+14*scale,p.y+6*scale);ctx.scale(scale,scale);
 ctx.strokeStyle='#ceb279';ctx.fillStyle=t.visible===false?'#342e2b':'#35271d';ctx.lineWidth=1.2;
 ctx.beginPath();ctx.arc(0,0,7.5,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.lineWidth=1.1;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();
 if(t.archaeology==='shipwreck'){ctx.moveTo(-4,2);ctx.quadraticCurveTo(0,5,4,2);ctx.moveTo(-3,1);ctx.lineTo(0,-4);ctx.lineTo(3,1);ctx.closePath();}
 else{ctx.moveTo(-4,3);ctx.lineTo(4,3);ctx.moveTo(-3,1);ctx.lineTo(-3,-2);ctx.lineTo(0,-4);ctx.lineTo(3,-2);ctx.lineTo(3,1);ctx.moveTo(-1,1);ctx.lineTo(-1,-1);ctx.lineTo(1,-1);ctx.lineTo(1,1);}
 ctx.stroke();ctx.restore();
}
