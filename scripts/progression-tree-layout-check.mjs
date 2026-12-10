import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TECHS,CIVICS,ERAS} from '../src/rules.mjs';
import {TREE_CARD_MEDAL,progressionTreeLayout} from '../web/ui-b/progression-tree-layout.js';

const width=228;
const graph=cat=>new Set(Object.entries(cat).flatMap(([to,x])=>x.requires.map(from=>from+'>'+to)));
const corners=(p,h)=>[p.x-TREE_CARD_MEDAL,p.y,p.x-TREE_CARD_MEDAL+width,p.y+h];
function intersects(a,b,box){
  const [x,y]=a,[u,v]=b,[l,t,r,d]=box;
  if(x===u)return x>l&&x<r&&Math.min(y,v)<d&&Math.max(y,v)>t;
  if(y===v)return y>t&&y<d&&Math.min(x,u)<r&&Math.max(x,u)>l;
  throw Error('Connector segments must be orthogonal');
}
function checkRoutes(layout){
  const {pos,links,cardH}=layout,seen=new Set();
  for(const l of links){
    const a=pos[l.from],b=pos[l.to],left= b.x-TREE_CARD_MEDAL,right=a.x-TREE_CARD_MEDAL+width;
    assert.deepEqual(l.points[0],[right,l.sy]);
    assert.deepEqual(l.points.at(-1),[left-3,l.ty]);
    assert(l.sy>a.y&&l.sy<a.y+cardH&&l.ty>b.y&&l.ty<b.y+cardH);
    assert(l.points[1][0]>right,'always leave the right socket');
    assert(l.points.at(-2)[0]<left,'always enter the left socket');
    for(const [x,y] of l.points)assert(x>=0&&x<=layout.width&&y>=0&&y<=layout.height,'route cannot leave the scrollable chart');
    const key=l.from+':'+l.sy+' > '+l.to+':'+l.ty;assert(!seen.has(key));seen.add(key);
    const unrelated=Object.entries(pos).filter(([k])=>k!==l.from&&k!==l.to);
    for(let i=1;i<l.points.length;i++){
      const [first,last]=[l.points[i-1],l.points[i]];
      if(!l.backward)assert(first[0]<=last[0],'ordinary edges only travel forward');
      for(const [k,p] of unrelated)assert(!intersects(first,last,corners(p,cardH)),l.from+'>'+l.to+' passes through '+k);
    }
  }
}
for(const [name,catalogue,civic] of [['technology',TECHS,false],['civic',CIVICS,true]]){
  test(name+': keep the full directed dependency graph, card geometry and true era bands',()=>{
    for(const height of [140,300,380,475,740]){
      const layout=progressionTreeLayout(catalogue,ERAS,civic,height);
      assert.deepEqual(new Set(layout.links.map(l=>l.from+'>'+l.to)),graph(catalogue));
      assert.equal(layout.links.length,graph(catalogue).size);
      assert.equal(new Set(Object.values(layout.pos).map(p=>p.c+':'+p.l)).size,Object.keys(catalogue).length);
      assert.equal(layout.eras.length,ERAS.length);assert.deepEqual(layout.eras.map(e=>e.name),ERAS);
      assert(!layout.links.some(l=>l.backward));
      for(const [k,p] of Object.entries(layout.pos)){
        const b=layout.eras.find(e=>e.e===catalogue[k].era),rect=corners(p,layout.cardH);
        assert(rect[0]>=b.x&&rect[2]<=b.x+b.w&&rect[3]<=layout.height&&rect[1]>42,k+' must stay inside its own era and chart');
      }
      checkRoutes(layout);
      if(height>=380)assert(layout.height<=height,'desktop and usual phone dimensions require only horizontal scrolling');
      if(height===140)assert(layout.scrollVertically&&layout.cardH>=38,'very short viewports scroll rather than crushing cards');
    }
  });
  test(name+': resize preserves horizontal chronology, row and branch alignment',()=>{
    const a=progressionTreeLayout(catalogue,ERAS,civic,600),b=progressionTreeLayout(catalogue,ERAS,civic,380);
    assert.deepEqual(Object.keys(a.pos),Object.keys(b.pos));
    for(const k of Object.keys(a.pos))assert.equal(a.pos[k].x+','+a.pos[k].l,b.pos[k].x+','+b.pos[k].l);
  });
}
test('an intentional reverse-era edge is distinct and goes around, not through the graph',()=>{
  const cat={
    old:{requires:['new'],era:0,cost:1},
    blocker:{requires:[],era:1,cost:1},
    new:{requires:['blocker'],era:1,cost:2}
  };
  const l=progressionTreeLayout(cat,ERAS,false,440),back=l.links.find(e=>e.from==='new'&&e.to==='old');
  assert(back?.backward);assert(back.points.some(p=>p[1]>Math.max(...Object.values(l.pos).map(p=>p.y+l.cardH))));
  checkRoutes(l);
});
