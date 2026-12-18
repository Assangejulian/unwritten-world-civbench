// Shared HUD and ledger assets. Keep descriptive names available to assistive technology.
const art={
 food:['食物','food-corn.svg'],production:['生产力','orb-production.webp'],
 gold:['金币','ic-gold.webp'],faith:['信仰','orb-faith.webp'],
 science:['科技','orb-research.webp'],culture:['文化','orb-culture.webp']
};
export function yieldArt(key){
 if(!Object.hasOwn(art,key))return '';
 const [label,file]=art[key];
 return '<img class="yield-art ya-'+key+'" width="20" height="20" src="/assets/ui/annals/'+file+'" alt="'+label+'" title="'+label+'">';
}
export function yieldAmounts(values,format){
 return Object.entries(values||{}).filter(([key,n])=>Object.hasOwn(art,key)&&Number.isFinite(n)&&n)
  .map(([key,n])=>'<span class="yield-amount">'+yieldArt(key)+'<b>'+(n>0?'+':'')+format(n)+'</b></span>').join('');
}
// Only replace fixed metric names immediately following numbers in escaped text.
export function yieldText(escaped){
 return escaped.replace(/(\d)[ \t]*(食物|生产力|金币|信仰|科技|文化)(?![\u3400-\u9fff])/g,(_,digit,label)=>
  digit+yieldArt(Object.keys(art).find(key=>art[key][0]===label)));
}
