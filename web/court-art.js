// Painted museum treasures, 12 archaeological relics, and Kintsugi restoration vessels.
// All items map to bespoke alpha-matted paintings under /assets/ui/chronicle/.
export const offerings = {
  military:'金盔', culture:'里拉琴', trade:'丰饶金瓮', science:'浑天仪', religion:'圣火灯', industry:'铸造锤',
  jar:'彩绘双耳瓶', tablet:'铭文碑', blade:'青铜剑', seal:'日轮金饰',
  jade:'玉璧', mask:'黄金面具', ding:'青铜鼎', crown:'帝王金冠',
  chalice:'玛瑙圣杯', flintlock:'燧发仪枪', astrolabe:'航海星盘', trinitite:'核熔玻璃'
};
const files = {
  science:'tribute-science.webp',
  culture:'tribute-culture.webp',
  religion:'tribute-religion.webp',
  trade:'tribute-trade.webp',
  industry:'tribute-industry.webp',
  military:'tribute-military.webp',
  jar:'relic-amphora.webp',
  tablet:'relic-tablet.webp',
  blade:'relic-blade.webp',
  seal:'relic-seal.webp',
  jade:'relic-jade-bi.webp',
  mask:'relic-gold-mask.webp',
  ding:'relic-bronze-ding.webp',
  crown:'relic-crown.webp',
  chalice:'relic-chalice.webp',
  flintlock:'relic-flintlock.webp',
  astrolabe:'relic-astrolabe.webp',
  trinitite:'relic-trinitite.webp'
};
export function objet(key) {
  const file = files[key] || files.jar;
  return `<img class="votive-art" src="/assets/ui/chronicle/${file}" alt="" decoding="async" draggable="false">`;
}
