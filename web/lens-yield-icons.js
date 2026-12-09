// Reuse the six yield symbols from the game's own SVG sprite in index.html.
export const LENS_YIELD_ART={
 science:{short:'科',ink:'#9ccfff'},production:{short:'产',ink:'#ffc381'},
 culture:{short:'文',ink:'#deb4f5'},faith:{short:'信',ink:'#fff0be'},
 gold:{short:'金',ink:'#ffdd7d'},food:{short:'粮',ink:'#c8e49b'}
};
const glyphs=new Map();
export const signedYield=value=>value<0?'−'+Math.abs(value):'+'+value;
export function lensYieldGlyph(key){
 if(!Object.hasOwn(LENS_YIELD_ART,key)||typeof Path2D!=='function'||typeof document==='undefined')return null;
 if(glyphs.has(key))return glyphs.get(key);
 const symbol=document.getElementById('i-'+key);
 if(!symbol?.children.length)return null;
 try{
  const result=new Path2D();
  for(const element of symbol.children){
   if(element.localName==='path'){
    const data=element.getAttribute('d');if(!data)return null;
    result.addPath(new Path2D(data));
   }else if(element.localName==='circle'){
    const cx=Number(element.getAttribute('cx')),cy=Number(element.getAttribute('cy')),r=Number(element.getAttribute('r'));
    if(!Number.isFinite(cx+cy+r)||r<=0)return null;
    result.moveTo(cx+r,cy);result.arc(cx,cy,r,0,2*Math.PI);
   }else return null; // Invalid/absent art keeps the short readable label.
  }
  glyphs.set(key,result);return result;
 }catch{return null;}
}
