// Single paths double as compact map glyphs and builder commands.
const glyphs={
  cahokia_mound:'M2 21h20l-2-4H4Zm3-4 2-4h10l2 4M9 13V8h6v5M6 8l6-5 6 5ZM10 21l1-8h2l1 8',
  moai:'M7 21h12l-3-4 2-13-9-1-2 6h4l-1 4 2 1H7v3l3 1-3 3Zm0-12-3 5h3m7-6 3 1m-3 2 1 4',
  colossal_head:'M3 10q0-8 9-8t9 8v7q0 5-9 5t-9-5Zm0-1q9-3 18 0M6 11l4 1-1 3h6l-1-3 4-1M8 18q4-2 8 0M5 14v3m14-3v3',
  alcazar:'M3 21V4h2v3h3V4h2v6h4V4h2v3h3V4h2v17ZM9 21v-4q3-6 6 0v4M6 11v3m12-3v3',
  mahavihara:'M2 22h20l-2-4H4Zm4-4v-4h12v4M7 14q0-5 5-7 5 2 5 7Zm5-7V1M9 5h6m-5-2h4',
  trading_dome:'M2 20V10h4v10m12 0V10h4v10M6 13h12M6 10q1-5 6-7 5 2 6 7ZM2 21h20M9 21v-4q3-5 6 0v4M12 3V1'
};
export function patronIcon(item){
  return glyphs[item]?`<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="#ffe4a7" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[item]}"/></svg>`:'';
}
const paths=new Map();
export function drawPatronSite(ctx,item,x,y){
  if(!glyphs[item])return false;
  if(!paths.has(item))paths.set(item,new Path2D(glyphs[item]));
  ctx.save();ctx.translate(x-12,y-12);ctx.lineJoin='round';
  ctx.strokeStyle='#382310';ctx.lineWidth=3.7;ctx.stroke(paths.get(item));
  ctx.strokeStyle='#ffe6a3';ctx.lineWidth=1.6;ctx.stroke(paths.get(item));
  ctx.restore();return true;
}
