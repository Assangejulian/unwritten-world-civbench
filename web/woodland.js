import {DIRECTIONS,isWater} from '/rules.mjs';

const fir=['#cad2bf','#b5c59c','#d8d9a9','#a7c9c9'];
const broadleaf=['#ded39b','#e7da8b','#d1c880','#c5d8ab'];
const rainforest=['#95c7c3','#bacc99','#95c7aa','#a7bfc9'];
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
    const count=t.road?12:15;
    for(let j=0;j<count;j++){
      const n=t.id*19+j,turn=random(n+6)-.5;
      const angle=t.road?(j%6+.5)*Math.PI/3+turn*.21:
        j*2.399+turn*.45+(enhanced?random(t.id)*6.28:0);
      const radius=clearing?24+random(n)*3:t.road?(j<6?17:24)+random(n)*3:
        Math.sqrt((j+random(n))/count)*27.6;
      const x=p.x+Math.cos(angle)*radius,z=p.y+Math.sin(angle)*radius;
      const bank=radius>18&&r.riverContact?.(x,z,0,0,9);
      if(bank&&bank.distance<bank.halfWidth+2.2||shore.some(a=>radius*Math.cos(angle-a)>22.5))continue;
      const grove=enhanced?.83+.33*random(Math.floor(x/90)*7.13+Math.floor(z/90)*3.71):1;
      const broad=wet||mixed&&j%4===1,low=wet&&j%3===2;
      const size=wet?(low?8+random(n+5)*4:15+random(n+5)*6):7.8+random(n+5)*12;
      const h=enhanced?size*grove*(radius>23?.85:1):9+random(n+5)*10;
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
      const palette=wet?rainforest:broad?broadleaf:fir;
      const girth=h*(enhanced?.59+.22*random(n+3):.62),spread=enhanced?(wet?.45:.37):.35;
      const vertical=broad?(enhanced?.47:.4):(enhanced?.96:.92);
      const pivot=crownPivot[species];
      (broad?jungle:leaves).push({distant:j%4===0,position:[x,base+h*vertical*pivot,z],
        scale:[broad?h*spread:girth,h*vertical,broad?h*spread:girth],rotation:[0,random(n+2)*6.28,0],
        color:enhanced?palette[Math.floor(random(n+8)*4)]:random(n+8)>.5?'#8aab66':'#b0bb73'});
    }
  }
  return {trunks,leaves,jungle};
}
