import {DIRECTIONS,isWater} from '/rules.mjs';

const fir=['#c1e0d3','#b5d6b9','#dce6b2','#91ccdf'];
const broadleaf=['#d5deae','#ecdb91','#bddfaf','#a3dcc9'];
const rainforest=['#96c4ca','#b4c4a7','#95c3b2','#a7bdc9'];
const taiga=['#c1caca','#bcd4c7','#bad3db','#99bdc2'];
const riverbank=['#b7cca8','#d1d99a','#cddd90','#c2d294'];
export const crownPivot={forest:.07/.96,jungle:.62/.47};

// On a steep face the uphill branches can enter the ridge even when the
// centre of the root is grounded. Test the low edge, not the treetop.
function clearSlope(r,x,z,y,h,broad){
  const radius=h*(broad?.38:.32),limit=y+h*(broad?.35:.21);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    if(r.surfaceHeight(x+radius*Math.cos(a),z+radius*Math.sin(a))>limit)return false;
  }
  return true;
}

// Plant after river generation so roots avoid the curved painted bank, not
// just a line between two hex corners. Every point belongs to its own plot.
export function plantWoodland(r,tiles,clearance,random){
  const trunks=[],leaves=[],jungle=[],enhanced=r.mapFx?.contact>0;
  const stats=r.sceneryStats={treesPlaced:0,treesCleared:0};
  for(const t of tiles){
    const trees=[];
    r.lightingCasters.trees.set(t.id,trees);
    if(t.hidden||!['forest','jungle'].includes(t.feature)||t.cityId!=null||t.naturalWonder||isWater(t))continue;
    // Districts retain their underlying forest for game rules, never for
    // scenery. Clear the entire plot even before the replacement GLB loads.
    if(t.district||t.visible!==false&&t.construction)continue;
    const p=r.position(t),wet=t.feature==='jungle',mixed=enhanced&&t.terrain==='grass'&&!t.hill;
    const clearing=t.improvement==='lumbermill'||t.improvement==='camp';
    const sloped=r.reliefProfiles.get(t.id)?.sloped;
    const shore=[];
    for(const [i,[dq,dr]] of DIRECTIONS.entries()){
      const neighbor=r.index.get(`${t.q+dq},${t.r+dr}`);
      if(neighbor&&!neighbor.hidden&&isWater(neighbor))shore.push(-i*Math.PI/3);
    }
    // Reserve the six possible road approaches, even if the far end is
    // still hidden or pillaged. Nearby road changes cannot replant the grove.
    const count=t.road?12:15,clustered=enhanced&&!t.road&&!clearing;
    // Pull saplings toward two parent stands, leaving an off-centre
    // glade. Seed on the plot, not the camera or visible neighbours.
    const turnBase=enhanced?random(t.id)*6.28:0;
    const patches=[];
    if(clustered)for(let i=0;i<2;i++){
      const a=turnBase+i*(2.32+random(t.id+91)*1.38),d=9+random(t.id*31+57+i)*9;
      patches.push({x:d*Math.cos(a),z:d*Math.sin(a)});
    }
    for(let j=0;j<count;j++){
      const n=t.id*19+j,turn=random(n+6)-.5;
      const angle=t.road?(j%6+.5)*Math.PI/3+turn*.21:
        j*2.399+turn*.45+turnBase;
      const reach=clearing?24+random(n)*3:t.road?(j<6?17:24)+random(n)*3:
        Math.sqrt((j+random(n))/count)*27.6;
      let dx=Math.cos(angle)*reach,dz=Math.sin(angle)*reach,age=1;
      if(clustered){
        const [a,b]=patches;
        const parent=(dx-a.x)**2+(dz-a.z)**2<(dx-b.x)**2+(dz-b.z)**2?a:b;
        const pull=j%5===4?0:.18+.27*random(n+10);
        dx+=(parent.x-dx)*pull;dz+=(parent.z-dz)*pull;
        age=1.22-.45*Math.min(1,Math.hypot(dx-parent.x,dz-parent.z)/20);
      }
      const radius=clustered?Math.hypot(dx,dz):reach,x=p.x+dx,z=p.y+dz;
      const bank=radius>18&&r.riverContact?.(x,z,0,0,9);
      if(bank&&bank.distance<bank.halfWidth+2.2||shore.some(a=>dx*Math.cos(a)+dz*Math.sin(a)>22.5))continue;
      const grove=enhanced?.83+.33*random(Math.floor(x/90)*7.13+Math.floor(z/90)*3.71):1;
      const broad=wet||mixed&&(j%4===1||j%5===2),low=wet&&j%3===2;
      const size=wet?(low?8+random(n+5)*4:15+random(n+5)*6):7.8+random(n+5)*12;
      const h=enhanced?size*grove*Math.min(1.08,age)*(radius>23?.85:1):9+random(n+5)*10;
      const base=r.surfaceHeight(x,z);
      // Let outer sprays mingle, but not the trunk or the centre of a crown.
      if(trees.some(tree=>Math.hypot(tree.x-x,tree.z-z)<Math.max(5,(tree.height+h)*(wet?.25:.18)))||
        !clearance.treeAllowed(x,z,base,h,wet?.51:.4)||sloped&&!clearSlope(r,x,z,base,h,broad)){
        stats.treesCleared++;continue;
      }
      stats.treesPlaced++;
      trees.push({x,z,height:h,radius:h*(wet?.61:.49)});
      const species=broad?'jungle':'forest';
      trunks.push({species,position:[x,base+h*.18,z],scale:[h*.04,h*.45,h*.04],color:'#80573b'});
      const palette=wet?rainforest:t.terrain==='tundra'?taiga:broad?(t.river?riverbank:broadleaf):fir;
      const girth=h*(enhanced?.645+.21*random(n+3):.62),spread=enhanced?(wet?.47:.39):.35;
      const vertical=broad?(enhanced?.47:.4):(enhanced?.96:.92);
      const aspect=enhanced?.8+.28*random(n+11):1;
      const pivot=crownPivot[species];
      (broad?jungle:leaves).push({distant:j%4===0,position:[x,base+h*vertical*pivot,z],
        scale:[(broad?h*spread:girth)*aspect,h*vertical,(broad?h*spread:girth)*(1.84-.84*aspect)],rotation:[0,random(n+2)*6.28,0],
        color:enhanced?palette[Math.floor(random(n+8)*4)]:random(n+8)>.5?'#8aab66':'#b0bb73'});
    }
  }
  return {trunks,leaves,jungle};
}
