let rocket,loaded=false;
// The small map pass uses an orthographic bake of the same flight vehicle.
export function drawSpaceLaunch(renderer,context,event,f){
  const tile=renderer.game.map.tiles[event.actor.tile];if(!tile||tile.hidden||tile.visible===false&&renderer.game.visuals?.view>=0)return;
  const p=renderer.screen(tile),scale=Math.max(.45,renderer.zoom),rise=renderer.reduced?45:Math.max(0,(f-.16)/.84)**1.65*560*scale;
  if(!rocket){rocket=new Image();rocket.onload=()=>{loaded=true;renderer.dirty=true;};rocket.src='/assets/world-systems/ascent.webp';}
  if(p.x<-100||p.x>renderer.width+100||p.y-rise>renderer.height+120||p.y<-600)return;
  context.save();context.globalAlpha=Math.min(1,(1-f)*5);
  const clouds=renderer.reduced?4:18;
  for(let i=0;i<clouds;i++){const age=(f+i/clouds)%1,spread=(10+f*45)*scale;context.fillStyle=`rgba(210,204,179,${(1-age)*.30})`;context.beginPath();context.ellipse(p.x+Math.sin(i*2.4)*spread,p.y-4*scale-age*16*scale,(5+age*20)*scale,(3+age*8)*scale,0,0,Math.PI*2);context.fill();}
  if(loaded){
    const height=88*scale,width=height*rocket.width/rocket.height,y=p.y-rise-5*scale;
    if(!renderer.reduced&&f>.08){
      const power=Math.min(1,(f-.08)/.08),tail=scale*power*(34+3*Math.sin(141*f));
      const glow=context.createLinearGradient(p.x,y,p.x,y+tail);
      glow.addColorStop(0,'#fffada');glow.addColorStop(.34,'#ffba47');glow.addColorStop(1,'#ff551300');
      context.fillStyle=glow;context.beginPath();context.moveTo(p.x-4*scale,y-2*scale);
      context.lineTo(p.x,y+tail);context.lineTo(p.x+4*scale,y-2*scale);context.fill();
    }
    context.drawImage(rocket,p.x-width*.5,y-height,width,height);
  }
  context.restore();
}
