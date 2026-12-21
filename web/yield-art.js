// Shared HUD and ledger assets. Keep descriptive names available to assistive technology.
const art={
 food:['食物','food-corn.svg'],production:['生产力','orb-production.webp'],
 gold:['金币','ic-gold.webp'],faith:['信仰','orb-faith.webp'],
 science:['科技','orb-research.webp'],culture:['文化','orb-culture.webp'],
 tourism:['旅游','/assets/unit-busts/caravel.webp']
};
export function yieldArt(key){
 if(!Object.hasOwn(art,key))return '';
 const [label,file]=art[key];
 return '<img class="yield-art ya-'+key+'" width="20" height="20" src="'+(file.startsWith('/')?file:'/assets/ui/annals/'+file)+'" alt="'+label+'" title="'+label+'">';
}
export function yieldAmounts(values,format){
 return Object.entries(values||{}).filter(([key,n])=>Object.hasOwn(art,key)&&Number.isFinite(n)&&n)
  .map(([key,n])=>'<span class="yield-amount">'+yieldArt(key)+'<b>'+(n>0?'+':'')+format(n)+'</b></span>').join('');
}
// Only replace fixed metric names immediately following numbers in escaped text.
const labels={Food:'food',Production:'production',Gold:'gold',Faith:'faith',Science:'science',Culture:'culture',Tourism:'tourism'};
export function yieldText(escaped){
 return escaped.replace(/(\d)[ \t]+(Food|Production|Gold|Faith|Science|Culture|Tourism)\b/g,(_,digit,label)=>
  digit+yieldArt(labels[label])).replace(/(\d)[ \t]*(食物|生产力|金币|信仰|科技|文化|旅游)(?![\u3400-\u9fff])/g,(_,digit,label)=>
  digit+yieldArt(Object.keys(art).find(key=>art[key][0]===label)));
}
