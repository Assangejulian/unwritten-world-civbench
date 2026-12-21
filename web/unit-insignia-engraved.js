// Engraved-medal unit glyphs: [body (filled relief, nonzero; holes use reversed winding), line (thick strokes, optional), detail (fine engraved cuts)].
// Coordinates fit roughly -17..17. Detail strokes are drawn thin and dark over the relief.
const ring=(x,y,r,h=0)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0-${2*r} 0Z`+(h?`M${x-h} ${y}a${h} ${h} 0 1 1 ${2*h} 0a${h} ${h} 0 1 1-${2*h} 0Z`:'');
export const ENGRAVED_INSIGNIA={
 // Mangonel: timber sledge, A-frame, arm with sling cup, counterweight, spoked wheels.
 catapult:[
  'M-16 5H14V8.5H-16Z'+'M-5 5L0-5H3L1 5Z'+'M-2-6.5H6V-4H-2Z'+'M-9 3.5L10-13.5 12.5-11-6.5 6Z'+ring(12.5,-13.5,3.2,1.5)+'M-14-1H-8V4H-14Z'+ring(-10,11.5,4.6,1.1)+ring(8,11.5,4.6,1.1),
  '',
  'M-14 6.8H12M-11-1V-4L-8-1M-10 7.6V15.4M-13.9 11.5H-6.1M8 7.6V15.4M4.1 11.5H11.9M-7 5L-4 2M-1-5.2H5'],
 // Trebuchet: timber tower, long beam, counterweight box, sling.
 trebuchet:[
  'M-16 12H16V15.5H-16Z'+'M-12 12L-2-8H2L12 12H8L0-3-8 12Z'+'M-16-15L15-6 14-3-17-12Z'+'M-16-11H-8V-3H-16Z',
  'M14-5Q16 2 12 6',
  'M-14-9H-10M-14-6H-10M-6 10L6 10M-1-6V12M-12 14H12'],
 bomber:[
  'M-3-17H3L5-3 17 2V8L4 5V11H9V16H-9V11H-4V5L-17 8V2L-5-3Z',
  '',
  'M0-15V14M-14 4L-5 1M14 4L5 1M-7 13.5H7'],
};

// ---- shared engraved fragments ----
const W=(x,y,r)=>ring(x,y,r,r*.28),SP=(x,y,r)=>`M${x} ${y-r*.9}V${y+r*.9}M${x-r*.9} ${y}H${x+r*.9}M${x-r*.64} ${y-r*.64}L${x+r*.64} ${y+r*.64}M${x-r*.64} ${y+r*.64}L${x+r*.64} ${y-r*.64}`;
const HULL='M-17 5H17L11 13H-11Z',HULLD='M-14 8H14M-11 10.5H11';
const ELE='M-16 4Q-16-9-4-10Q6-11 9-6Q13-8 15-3L16 8 13.5 8Q13 2 11 0L9 6V15H5V8H-5V15H-9V8Q-14 8-16 4Z',ELED='M10-3Q12 2 14 3M-12-2Q-4-6 4-4M7-4.5H8.5';
Object.assign(ENGRAVED_INSIGNIA,{
 // ---- batch 3: siege & engineers ----
 batteringram:['M-16 8V-1L0-12 16-1V8Z'+'M-18 1H14L18 3.5 14 6H-18Z'+W(-10,12,4)+W(10,12,4),'','M-12 0L0-9 12 0M-16 3.5H14M-8-4V8M0-9V8M8-4V8'],
 siegetower:['M-9 16V-12L-6-17H6L9-12V16Z'+W(-9,14,3.5)+W(9,14,3.5)+'M9-12L17-6 15-4 9-8Z','','M-9-6H9M-9 2H9M-9 9H9M-3-13V16M3-13V16M-5-15H5'],
 athenian_trireme:[HULL+'M-1 5V-17H1V5Z'+'M-10-14H10V0H-10Z'+'M17 5L22 7 17 8Z'+ring(-12,3,1.5),'',HULLD+'M-10-7H10M0-14L-10 0M0-14L10 0M-13 9L-16 15M-8 9L-11 15M-3 9L-6 15M2 9L-1 15M7 9L4 15'],
 punt_expedition_ship:['M-18 2Q-12 9 0 9Q12 9 18 2L15 0Q8 5 0 5Q-8 5-15 0Z'+'M-1 5V-16H1V5Z'+'M-12-14H12L10-12H-10ZM-12-2H12L10 0H-10Z'+'M-10-12H10V-2H-10Z','','M-10-7H10M-12 4Q0 9 12 4M-5-12V-2M5-12V-2'],
 stealthfighter:['M0-18L17 10 9 10 5 15H-5L-9 10H-17Z','','M0-15V14M-12 8L0-10 12 8M-5 13H5'],
 observationdrone:['M-16 0Q-8-5 0-5H6Q14-4 16 0Q14 4 6 5H0Q-8 5-16 0Z'+'M-15-1L-18-9-14-8-11-1Z'+ring(4,8,2.5),'','M-10 0H12M5-3V3'],
 balloon:['M0-18Q13-18 12-5Q11 2 4 6H-4Q-11 2-12-5Q-13-18 0-18Z'+'M-4 11H4L3 17H-3Z','','M0-18V6M-6-16Q-8-6-4 6M6-16Q8-6 4 6M-12-6H12M-4 6L-3 11M4 6L3 11'],
 giantdeathrobot:['M-5-17H5V-10H-5Z'+'M-11-8H11V6H-11Z'+'M-16-7H-12V8H-16ZM12-7H16V8H12Z'+'M-9 7H-3V17H-9ZM3 7H9V17H3Z','','M-3-14H3M-7-4H7M-7 0H7M-7 3H7M0-8V6'],
 // ---- batch 7: support, religious, civilian ----
 herbalist:['M-1 17V-4H1V17Z'+'M0-4Q-14-6-14-16Q-3-17 0-6Z'+'M0 2Q14 0 15-10Q4-12 0 0Z'+'M0 9Q-11 9-12 1Q-3 0 0 7Z','','M-1-6L-11-14M1 0L11-8M-1 7L-9 2'],
 surgeon:['M-14 15L4-3 7 0-11 18Z'+'M4-3L13-14Q17-12 15-9L7 0Z'+'M3-17H9V-11H15V-5H9V1H3V-5H-3V-11H3Z','','M-12 14L5-1M6-14V-2M0-8H12'],
 fieldmedic:['M-15-9H15V15H-15Z'+'M-6-9V-15H6V-9H3V-12H-3V-9Z'+'M-3-6V-1H-8V5H-3V10H3V5H8V-1H3V-6Z','','M-15-5H-10M15-5H10M-13 12H13'],
 ambulance:['M-16 9V-5H4L8-11H14L17-3V9Z'+W(-9,11,4)+W(10,11,4),'','M-11-1H-7M-9-3V1M6-9H13L15-3H6ZM-16 6H17'],
 great_person:['M-11 15L9-12 11-10-9 17Z'+'M-5 9Q-4-6 13-15Q16 0-5 9Z','','M-3 6Q2-5 11-12M2 2L6 4M5-3L9-1'],
 great_admiral:['M-1.5-15H1.5V12H-1.5Z'+'M-6-13H6V-10H-6Z'+ring(0,-17,2.5,1)+'M-14 2Q-14 15 0 15Q14 15 14 2L11 1Q11 12 0 12Q-11 12-11 1Z'+'M-17 3L-12-1-10 4ZM17 3L12-1 10 4Z','','M-12 6Q-8 12 0 12'],
 roman_legion:['M-1-12Q8-14 16-10V7Q8 13-1 9Z'+'M-12 16L-4-12-2-16 0-12-8 17Z'+'M-14 10L-5 12-5.5 14-14.5 12Z','','M2-10Q8-12 14-9V5Q8 9.5 2 7.5M8-12V9.5M3-1H14'+ring(8,-1,2.2)],
 persian_immortal:['M-14 17L5-9 3-10 12-17 10-7 7-8-12 19Z'+'M-16-8Q-10-14-3-8V6Q-9 12-16 6Z','','M-14-6Q-9-10-5-6V5Q-9 9-14 5M-14-2H-5M-14 2H-5'],
 dharma_elephant:[ELE+'M-7-10L-6-18H3L4-10Z','',ELED+'M-6-14H3M-1-18V-10'],
});
Object.assign(ENGRAVED_INSIGNIA,{
 settler:[ring(1,-13,3.5)+'M-4-8H6L7 6H-5Z'+'M-5 6H-1L-2 17H-5ZM3 6H7L7 17H4Z'+'M-13-9Q-13-13-8-13H-4V-3H-8Q-13-3-13-7Z'+'M11-14H13V17H11Z','','M-12-8H-5M-12-6H-5M-3-2H6M12-14V-17'],
 catapult:['M16 5H-14V8.5H16Z'+'M5 5L0-5H-3L-1 5Z'+'M2-6.5H-6V-4H2Z'+'M9 3.5L-10-13.5-12.5-11 6.5 6Z'+ring(-12.5,-13.5,3.4)+'M14-1H8V4H14Z'+ring(10,11.5,4.6,1.1)+ring(-8,11.5,4.6,1.1),'','M14 6.8H-12M10 7.6V15.4M6.1 11.5H13.9M-8 7.6V15.4M-11.9 11.5H-4.1M7 5L4 2M1-5.2H-5M-14-15Q-12-17-10-15'],
 observationdrone:['M-3-5H3V5H-3Z'+'M-12-11L-9-12 12 9 9 12ZM12-11L9-12-12 9-9 12Z'+ring(-11,-11,4.5,2.6)+ring(11,-11,4.5,2.6)+ring(-11,11,4.5,2.6)+ring(11,11,4.5,2.6)+'M-4 7H4V12H-4Z','','M-2-3H2M-4 9.5H4'],
 envoy:['M-12-10H12V-6H-12Z'+'M-10-6H10V12H-10Z'+'M-12 12H12V16H-12Z'+ring(4,6,3.5),'','M-7-2H7M-7 1H7M-7 4H0M-12-8H12M-12 14H12'],
 wuju_guard:['M-12-13Q-6-19 0-13L1-9H-13Z'+'M-7-19Q-3-22 1-18L-1-16Q-4-19-7-17Z'+'M-11-9H-1V-4H-11Z'+'M1-6H14V15H1Z'+'M-14 16L-2-6 0-5-12 17Z','','M-12-11H0M3-3H12V13H3ZM7.5-6V15M1 4.5H14'],
 praetorian_guard:['M-12-11Q-6-17 0-11L1-7H-13Z'+'M-12-14Q-6-21 1-15L-1-13Q-6-18-11-12Z'+'M-11-7H-1V-2H-11Z'+'M1-10Q16-10 16 3Q16 16 1 16Q-1 3 1-10Z'+'M-14 16L-3-4-1-3-12 17Z','',ring(8,3,2.8)+'M8-8V-1M8 7V14M-12-9H0'],
 ptolemaic_flagship:[HULL+'M-1 5V-17H1V5Z'+'M-12-15H12Q13-5 12 1H-12Q-13-5-12-15Z'+'M17 5L21-2 19 6Z'+'M-17 5L-21-2-19 6Z','',HULLD+'M-8-8Q0-12 8-8M-3-8H3M-14 8L-17 15M-8 9L-11 16M-2 9L-5 16M4 9L1 16M10 8L7 15'],
 zulu_impi:['M2-17Q15-10 14 2Q13 14 3 17Q-6 10-6 0Q-5-12 2-17Z'+'M-16 14L4-8 5.5-6.5-14 15.5Z'+'M4-8L7-12 8-7Z','','M4-14V14M0-6H8M0 4H8M-1-1H2M7 9H10'],
});
Object.assign(ENGRAVED_INSIGNIA,{envoy:['M-9-8H9V7H-9Z'+'M-14-12Q-12-14-10-12V12Q-12 14-14 12Z'+'M10-12Q12-14 14-12V12Q12 14 10 12Z'+ring(0,11,3.5)+'M-1 13L-3 18 0 16 3 18 1 13Z','','M-6-4H6M-6-1H6M-6 2H3M-12-11V11M12-11V11']});
// v5: settler as a planted banner (Civ-style founding flag)
Object.assign(ENGRAVED_INSIGNIA,{settler:['M-9-16H-6V14H-9Z'+ring(-7.5,-17,2.2)+'M-6-14Q2-17 8-13Q12-11 16-12L13-6 16 0Q11 1 7-1Q1-4-6-1Z'+'M-15 13Q-7.5 9 0 13V16H-15Z','','M-6-9Q2-12 8-8.5Q11-7 14-7.5M-6-5Q1-8 7-5M-7.5-13V12M-12 14.5H-3']});
// Compact silhouettes for 22–30 px company markers. Negative space and the
// primary object carry the identity; fine incisions are for larger panels.
const crest='M-12 1Q-12-12 1-12Q13-12 13 1H6V3H12L10 13 3 16V6H-3V16L-11 12-13 4H-6V1Z';
const saddle='M-8 14L-5 3Q-8-5 0-9L1-14 6-10Q13-9 16-1L16 3 11 5 6 1 4 5 9 14Z';
const bridle='M-4 8Q3 2 1-6M8-7L4 0M9 3L14-3M8-5H10';
const stock='M-2-15L0-19 2-15 2 6 4 15 1 18-4 17-3 5Z';
const rifle='M-16 9L-11 15-4 6 1 5 7-2 5-4 15-14 13-16 2-6 0-8-7 1-7 4Z';
const wheel=ring(-7,7,8,4.4)+ring(-7,7,2);
const keel='M-18 4H7L18 1 12 10Q-4 15-14 10Z';
const surf='M-12 14Q-7 11-2 14T9 14';
const tread='M-14 5H14L17 8 12 14H-12L-17 8Z';
const rollers='M-12 9H12M-8 8V12M0 8V12M8 8V12';
Object.assign(ENGRAVED_INSIGNIA,{
 heavychariot:[wheel+'M-16-4H-1L0 1H-14ZM-13-7V-13H-4V-7ZM1 4L1-5Q6-11 7-13L9-8 18-2 15 2 10 0 13 13H9L5 5 3 14H0Z','M-6-2L-3-16','M-14 7H0M-7 1V13M6-5L10-3'],
 scythed_chariot:[ring(0,1,10,6)+ring(0,1,2.5)+'M-9-2Q-19-4-19 7L-15 3-9 4ZM9 4Q19 6 19-6L14-1 9-2ZM-2-8Q-2-18 10-17L4-14 3-8Z','M-5-4L5 6M5-4L-5 6M0 11V16'],
 maryannu_chariot:[wheel+'M-16-5L-12-13-4-13 0-4-2 0-15 0Z M3-15Q19-1 3 14L2 10Q11-1 2-11Z M-1-3H12V-6L18-1 12 4V1H-1Z','M3-12L-1-1 3 11','M-13 7H-1M-7 1V13'],
 atcrew:['M-16-2L-11-7H4L8-3 17-2V2H6V5H-8L-12 0H-16Z M-7 5L-16 12H-10L-2 7 7 13H13L4 5Z M-6-14H2V-9H-6Z','','M-7-2H3M-2-13V-9'],
 artillery:[wheel+'M-11-1L-5-9 1-5 13-14 16-11 2 0-4 3Z','M-3 9L13 12M-4 8L8 4','M-11 7H-3'],
 hwacha:[wheel+'M-16-6L5-12 10-2-10 4ZM6-14L12-18 13-12ZM10-9L17-13 18-7ZM12-4L19-6 18 0Z','M-3 6L11 13','M-11-3L5-8M-9 0L7-5'],
 maurya_war_elephant:['M-8-9Q0-17 8-9L16-11 18-2 15 7 9 5 6 2 4 15H-2L-5 12-2 9-5 2-9 6-15 8-18-3-15-11Z','M-7 4Q-8 11-12 12M7 4Q8 11 12 12','M-9-8L-7 1M9-8L7 1M-5-4H5M-2 3H1M-2 7H1'],
 keshig:[saddle+'M-9-16Q-25 0-9 15L-9 9Q-17-1-8-11Z','M-10-12L-8 10M-18-1H-5',bridle],
 cossack:[saddle+'M-16-13L-5-15-5-8-10-5-10 15-14 15-13-6Z','M-16 3L-5-1',bridle],
 mamluk_knight:[saddle+'M-18 6Q-8 2-12-15Q1-5-13 11Z','M-16 3L-9 11M-13 8L-16 12',bridle],
 hetairoi:[saddle+'M-17 12L-7-14-4-16-4-10-14 14Z M-11-9L-17-8-13-2Z','',bridle],
 hatamoto_samurai:['M-12-5Q0-13 12-5L16 1H-16ZM-11 4H11L16 10 8 9 4 15H-4L-8 9-16 10ZM-15-16Q0-2 15-16Q10-5 0-4Q-10-5-15-16Z','','M-11-3H11M-6 6L-3 7M3 7L6 6M-2 11H2'],
 sea_dog:[keel+'M-13 0L-5-13-4 0ZM-1 1L0-17 14-13 8-9 16-6 2-6 3 2Z',surf,'M-9 8H7M4-13L8-10'],
 janissary:[rifle+'M-12-10Q-6-21 1-13L-1-7-5-8-10-2Z M7 8L13 2 11 10 3 15Z','','M-9-11L-2-10M-11 9L0-2'],
 warakaq:[ring(-4,2,5)+'M-15-10Q-19 6-8 14L-1 18 4 11Q11 6 8-9L5-6Q6 8-4 10Q-13 4-11-7Z M0-10L7-17 10-13 4-8Z','M11 5L17-9M11-5L17-9 18-3'],
 builder:['M-15 11L7-11 10-8-12 14ZM-13-6L-10-9 13 12 10 15Z M-16-6L-7-15 0-11-10-1Z M-4-16Q12-16 17 1L10-6 5-10Z','','M-7-5L6 8'],
 scout:['M-11 2L-6 9 9 0 2-11Z M5-12L10-15 18-2 12 1ZM-17 6L-13 4-9 10-14 13Z','M0 7L-4 16M0 7L9 14','M-4-6L2 4'],
 warrior:[ring(-6,5,10,6.5)+ring(-6,5,3)+'M-1-16Q10-19 16-9L12-3 3-7ZM4 14L10-9 14-8 8 16Z','','M6-14L13-9'],
 swordsman:['M12-16L16-16 15-8-1 7-7 1ZM-12 0L-9-3 3 9 0 12ZM-15 11L-7 3-3 7-11 15Z'+ring(-13,13,3),'','M-3 3L12-12'],
 spearman:['M-15 13L7-9 10-6-12 16ZM3-9L16-17 12-3 6-4Z M-14-10Q-8-14-3-11L-2-6-13 5Z','','M-10-9L-9-2M7-7L12-12'],
 archer:['M-1-18Q22-1-1 18L2 11Q14 0 2-11Z M-18-2H8V-6L19 0 8 6V2H-18Z','M0-16L-13 0 0 16'],
 crossbow:[stock+'M-18-2Q0-23 18-2L16 1Q0-13-16 1Z','M-16-2L0 6 16-2','M0-12V4M-2 12H2'],
 qin_crossbow:[stock+'M-18-6Q0-21 18-6L16-3Q0-12-16-3ZM-14 0Q0-10 14 0L13 4Q0-3-13 4Z','M-14 2L0 10 14 2','M0-14V6'],
 slinger:[ring(1,-6,5.8)+'M-12 16L-3 6 1 10-7 18Z','M-13-12Q-17 1-2 8Q14 5 13-12M-1 8L9 15'],
 manatarms:[crest+'M-8-12Q-5-20 11-16L6-10Z','','M-9-3H9M0-10V2'],
 pikeman:['M-10 17L-3-6-10-9-4-11-1-18 2-12 10-14 7-8 12-4 2-5-6 18Z','','M-2-9L5-9'],
 musket:[rifle+'M-4-4L-9-9-5-11 0-6Z','M-3 4Q3 9 5 2','M-13 10L-9 11'],
 rifleman:[rifle+'M6-3L18-10 11-2Z M-6 6L-1 12 2 9-2 3Z','','M-10 7L2-5'],
 infantry:['M-17-1L-14-5H-7L-7-9H5L7-5H18V-1H6L1 5H-4L-9 0-17 4Z M-7 2H-3L-6 12H-11Z M-1 2H4Q3 7 10 9L7 13Q-1 10-1 2Z','','M-4-6H4M9-3H14'],
 pikeandshot:[rifle+'M-14-15L-3-10-6-7 10 12 7 15-9-5-12-3Z','','M-7 2L0-5'],
 skirmisher:['M-11 16L7-8 11-5-6 18Z M-2-13Q5-17 16-9L11 0 4-4Z','M-15 0L-5-5M-15 7L-6 2'],
 ranger:[rifle+'M-10-2L-10-16-14-12-14-5ZM-6-5L-1-13-7-13Z','M3 13Q11 13 14 3','M-11 9L1-4'],
 specops:[ring(0,0,13,9)+ring(0,0,3),'M0-18V-7M0 7V18M-18 0H-7M7 0H18'],
 machinegun:['M-15-4L-9-7H4V1H-7L-15 5ZM5-5H18V-2H5ZM-5-13H4V-9H-5ZM-1 3L-10 14H-6L1 7 8 14H13L4 3Z','','M-5-4H1'],
 modernat:['M-17 0L-13-1 12-12 16-5-10 6-14 8ZM-4 6L1 4 4 11-1 14Z M10-13L15-16 19-8 17-6Z','','M-10 0L-8 4M6-8L8-4'],
 horseman:[saddle+'M-3-10Q-16-7-15 10L-10 4-13 14-6 7Z','',bridle],
 knight:[crest+'M-6-12Q-17-18-17-5Q-14-12-10-8L-8-4Z M-6-10Q5-24 13-10Z','','M-10-2H10M-2 7V14M2 7V14'],
 courser:[saddle,'M-16-6H-7M-17 0H-9M-15 6H-10',bridle],
 cuirassier:['M-6-16Q0-6 6-16L15-11Q9-4 13 4L10 12 0 17-10 12-13 4Q-9-4-15-11Z','','M0-8V13M-9 0L0 4 9 0M-11 7L0 11 11 7'],
 cavalry:['M-12 8Q5 1 14-16Q15-1-9 12L-13 17-17 13Z M11 8Q-5 1-14-16Q-15-1 9 12L13 17 17 13Z','M-13 5L-6 14M13 5L6 14'],
 han_cavalry:[saddle+'M-16-9L-13-15-11-9-12 15H-16Z M-11-12L-3-10-6-6-11-7Z','',bridle],
 xuanjia_knight:[saddle+'M-12-11L-2-15-6 2-14 12-10-2Z','',bridle+'M-7-8L3 7M-5 0L2 10M-10-4L-6-3'],
 mandekalu_cavalry:[saddle+ring(-11,4,6,2.3),'',bridle],
 cannon:[wheel+'M-14-2L10-12 14-5-6 2ZM10-13L15-15 18-6 14-4Z','M-5 5L11 12','M-10 7H-4M0-6L2-2'],
 bombard:['M-16-6L-9-12 5 0-3 7ZM-17-6L-10-14-14-16-20-9ZM-11 12V7H12V12Z'+ring(11,-8,5),'M0 5L12 9','M-10-6L-4 0'],
 tank:[tread+'M-15 3L-11-3H11L15 3ZM-9-5L-6-12H2L5-9H18V-6H4V-5Z','',rollers],
 mechanized:['M-17 4V-6H6L16 0V4Z M-11-8L-8-13H-1V-8Z'+ring(-11,9,4,1.5)+ring(-1,9,4,1.5)+ring(9,9,4,1.5),'','M5-4L10 0H5ZM-13-2H-3'],
 modernarmor:['M-15 1H-7V14H-15ZM7 1H15V14H7ZM-6 2H6L4 12H-4Z M-16-1L-11-7H11L16-1ZM-7-8L-4-13H4L7-8ZM-2-18H2V1H-2Z','','M-12 5H-9M9 5H12M-12 10H-9M9 10H12M0-8V-2'],
 rocketartillery:[tread+'M-16-2L8-14 15-5-9 5ZM10-16L13-18 16-13 13-11Z','',rollers+'M-10-1L7-10M-6 1L10-7'],
 antiair:[tread+'M-11 2L-10-5 0-5 6 2ZM-9-5L-4-17-1-16-5-4Z M-4-4L4-16 7-14 0-3Z','M10-7H18M14-11V-3','M-11 9H11'],
 sam:[tread+'M-8 2L-4-1 1-11 6-17 7-9 2 1 3 4ZM4 2L9-1 11-6 16-10 16-4 12 4Z','',rollers],
 galley:[keel+'M-10-13H8Q13-7 8 1H-10Q-7-5-10-13Z M-3-17H0V4H-3Z','M-9 8L-14 15M-3 8L-8 15M3 8L-2 15','M-2-12V1M-12 7H9'],
 frigate:[keel+'M-13 1Q-9-4-12-10H-3L-4 1ZM-1 0Q3-8-1-16H7Q11-6 8 0Z M11-9L17 0H12Z',surf,'M-9 7H-6M-3 7H0M4 7H7'],
 quadrireme:[keel+'M-12-11H-2V0H-12ZM1-14H10L12 0H1Z','M-11 8L-15 13M-6 8L-10 14M0 8L-4 15M6 8L2 15','M-12 6H11M-10-6H-5M4-8H9'],
 caravel:[keel+'M-15 1L-4-13V1ZM-1 1L0-18Q4-6 13 1ZM1-16L11-13 1-10Z',surf,'M-9 8H8'],
 privateer:[keel+'M-12 1L-11-13Q0-16 12-12L13 1Z','M-7-10L7-2M6-10L-6-2', 'M-7-10L7-2M6-10L-6-2M-9 7H6'],
 ironclad:[keel+'M-10 2L-5-6H8L13 2Z M-3-8V-16H3V-8Z','M-4-15Q-12-19-14-10M8-4L16-5','M-5-1H6'],
 destroyer:[keel+'M-13 2L-11-5H-5V-10H0V-3H6V2ZM7 1V-4H12L16 1Z',surf+'M1-6L12-14M7-14H12L11-9','M-12 8H6'],
 battleship:[keel+'M-15 2V-5H-10L-7 2ZM-6 2V-8H0V-13H3V2ZM5 1V-4H12V1Z',surf+'M-11-3L-17-9M9-3L17-10M-3-11H5','M-11 8H7'],
 missilecruiser:[keel+'M-12 2V-7H-7V-3H-3V2ZM-3-3L4-15 8-16 8-11 2 0Z M5 0L13-12 16-13 16-8 11 0Z',surf,'M-13 8H9'],
 assaultship:[keel+'M-14 2V-8H-5V2ZM-2 2V-4H2V-8H7V-4H12V2Z',surf+'M-11-12H-7M-9-15V-10','M-12 7H9M-1-1H9'],
 aircraftcarrier:['M-19 2H18L14 6H-15ZM-15 8H14L9 13H-10Z M-13-1V-8H-7V-1ZM-10-9V-14H-8V-9ZM-4-8H3L4-16H7L9-10 16-9 17-7 8-6 5-1H2L3-6H-4Z','','M-11 4H11'],
 submarine:['M-16 1Q-14-5-3-5V-9H2V-5H8Q19-4 19 2Q19 9 7 9H-9L-17 5-19 8V-3Z','M0-7V-14H6M-9 14H10','M-8 2H-6M-2 2H0M4 2H6M10 2H12'],
 nuclearsubmarine:['M-18 5L-13 1H10Q19 1 19 6Q19 12 9 12H-10L-18 9Z M-11 0V-6H-6V0Z M0-3V-12L4-18 8-12V-3L4-6Z','M-8-6V-11H-5M-8 15H6','M-10 6H5'],
 fighter:['M-2-13L0-17 2-13 3-6 16-4 17 1 3 0 2 10 8 12 8 15H-8V12L-2 10-3 0-17 1-16-4-3-6Z','M-8-12H8','M0-6V3'],
 jetfighter:['M0-19L3-12 4-5 16 5 16 9 5 5 5 10 10 15 1 13 0 17-1 13-10 15-5 10-5 5-16 9-16 5-4-5-3-12Z','','M0-10V7M-4 0L-10 5M4 0L10 5'],
 stealthbomber:['M-19 4L0-13 19 4 16 10 9 6 5 11 0 7-5 11-9 6-16 10Z','','M-11 3L0-6 11 3'],
 drone:['M-19-4L-2-6 0-13 2-6 19-4 19 0 3-1 2 9 9 13 8 15-1 13-8 15-9 13-2 9-3-1-19 0Z','','M0-5V6'],
 helicopter:['M-6-6H4Q15-6 17 4L14 8H-4L-9 3-17 0-18-8-15-9-12-4-6-1Z','M0-6V-11M-14-11H13M-6 12H12L15 10M-1 9V12M8 9V12','M6-4V3H14'],
 archaeologist:['M-16-1L-11-5-8-13H3L7-5 12-2Q0 2-16-1Z M-11 10L12-10 16-6-7 14Z M-14 7L-6 14-16 15Z','','M-10-6H5M-7 9L-3 12'],
 naturalist:[ring(5,-6,10,7)+'M-13 12L-2 0 1 3-9 16Z M-1-5Q4-4 9-11Q12 2 0-2Z','','M-11 11L-8 13'],
 rockband:['M-1 0L11-13 14-10 2 2Q8 8 0 10Q-4 21-13 13Q-21 3-10 0Q-7-6-1 0ZM10-14L14-16 17-13 15-9Z','',ring(-6,6,3)+'M-4 4L12-12M-11 7L-7 11'],
 trader:['M-15 2V-4Q-13-14-2-14H4Q12-13 13-5V2Z M-17 4H13L17 1 18 5 11 8H-15Z'+ring(-9,11,4.5,1.8)+ring(8,11,4.5,1.8),'','M-8-10V1M-1-12V1M6-11V1'],
 militaryengineer:['M-15 12L6-9 9-6-12 15Z M-4-15Q8-18 16-5L11-1 7-7Z M-3 12L11 0 16 5 3 17Z','','M5 10L8 13M10 5L13 8'],
 missionary:['M-16 0Q-9-2-2 2V15Q-9 11-16 13ZM2 2Q9-2 16 0V13Q8 11 2 15Z M-2-17H2V-13H8V-9H2V-2H-2V-9H-8V-13H-2Z'],
 apostle:['M-2-12H2V-7H8V-3H2V16H-2V-3H-8V-7H-2Z'+ring(0,-5,10,8),'M-15-12L-12-10M15-12L12-10M-15 3L-12 1M15 3L12 1'],
 inquisitor:['M-13 9L-9-4Q-8-12 0-16Q9-11 10-2L14 9 2 15-10 11Z M-8-3L0-8 8-3 4 5 0 8-5 4Z','','M-9 8L-5 5M9 8L5 5M-4 0H4'],
 guru:[ring(0,-9,5)+'M-3-2Q-8 0-7 7L-14 5Q-14 12-6 12H6Q14 12 14 5L7 7Q8 0 3-2Z','M-9-6Q-12-16 0-17Q12-16 9-6M-9 15H9','M-6 9L6 7'],
 warriormonk:['M-13-8L-10-11-5-7-4-15H0V-8L2-16 6-15 5-6 9-12 12-10 10 3 5 8V15H-7V8L-14 0Z','','M-10-6L-1-1-5 3M-7 8H5'],
});
// 纪元律典 units reuse the closest engraved family silhouette.
for(const [k,src]of [['camelrider','horseman'],['journalist','rockband'],['autonomousinfantry','infantry'],['swarmdrone','drone']])if(!ENGRAVED_INSIGNIA[k]&&ENGRAVED_INSIGNIA[src])ENGRAVED_INSIGNIA[k]=ENGRAVED_INSIGNIA[src];
