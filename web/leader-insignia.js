// Enamel, repoussé metal and vellum. All art uses the same transparent 56-unit field.
// The sprite holds one copy of each visible design, even when several panels use it.
const colors={
 gold:['fff8c1','ffdc72','d68a27','a75416','ffe28b'],bronze:['fff1b0','d1924d','a0501c','582619','c38946'],
 steel:['fcffff','c1d6e6','8c9daa','4a5464','deebef'],paper:['fffee6','fae4a9','dfb77f','ae7341','fae2ac'],
 ruby:['ffa98a','e95c41','bd3029','73152a','ec7751'],jade:['c6ffda','6ccdad','219485','105357','73cabe'],
 blue:['d4efff','79b1e9','356cb4','192f6a','7fadda'],violet:['f4d9ff','c496e4','9056ad','522875','c996e9'],
 green:['f6ffae','adc95c','5c9148','29532e','99c768'],ink:['c2cfda','677c8e','35475b','172037','788e9c'],
 copper:['ffd6b5','f7a372','c26637','7e3424','e29761']
};
const tone=c=>c in colors?`url(#li-tone-${c})`:c;
const umber='#371d15',light='#fff3bd',dark='#182033',gold='#fdcb61';
const gradient=([id,stops])=>`<linearGradient id="li-tone-${id}" x1=".27" y1="0" x2=".56" y2="1">${stops.map((v,i)=>`<stop offset="${[0,.32,.55,.87,1][i]}" stop-color="#${v}"/>`).join('')}</linearGradient>
<linearGradient id="li-line-${id}" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="43" y2="56" href="#li-tone-${id}"/>`;
export function mountLmDefs(){
 if(typeof document==='undefined'||!document.body||document.getElementById('lm-defs'))return;
 document.body.insertAdjacentHTML('afterbegin',`<svg xmlns="http://www.w3.org/2000/svg" id="lm-defs" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${Object.entries(colors).map(gradient).join('')}</defs></svg>`);
}
const p=(d,c='gold',s=umber,w=1.35)=>`<path fill="${tone(c)}" stroke="${tone(s)}" stroke-width="${w}" d="${d}"/>`;
// A straight vertical or horizontal line has no object bounding box.
const l=(d,c=umber,w=1.4)=>p(d,'none',c in colors?`url(#li-line-${c})`:c,w);
const e=(x,y,a,b,c='gold',s=umber,w=1.35)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${tone(c)}" stroke="${tone(s)}" stroke-width="${w}"/>`;
const o=(x,y,a,c,s,w)=>e(x,y,a,a,c,s,w);
const mark=(x,y,a=3,c='ruby')=>o(x,y,a,c,'#ffd272',1.25)+o(x-a/4,y-a/4,a*.27,'#fffddd','none');
const g=(art,t)=>`<g transform="${t}">${art}</g>`;
const rot=(art,angle)=>g(art,`rotate(${angle} 28 28)`);
const place=(art,x,y,k=1)=>g(art,`translate(${x} ${y}) scale(${k}) translate(-28 -28)`);
const both=art=>art+g(art,'translate(56 0) scale(-1 1)');
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const spokes=(n,art)=>times(n,i=>rot(art,i*360/n));
const over=(a,b,x=39,y=38,k=.53)=>place(a,24,24,.88)+place(b,x,y,k);
const jewel=(c='jade')=>p('M4 20L16 7H40L52 20L28 50Z',c,gold,1.9)+
 p('M4 20L16 7L12 20L28 50L4 20M28 7L19 20L37 20Z','#fffef57a','none')+
 l('M4 20H52M16 7L19 20L28 50L37 20L40 7M12 20L28 7L44 20',light,1.25)+l('M11 17L18 10H25','#fff',2);
const star=(n=8,c='gold')=>spokes(n,p('M28 2L33 24H23Z',c,'#81421e',.8))+o(28,28,11,'gold')+o(28,28,8,'bronze')+mark(28,28,6.5,'jade');
const spark=(x,y,r=6)=>place(p('M28 1Q30 25 54 28Q30 31 28 55Q25 31 2 28Q25 25 28 1',light,'none'),x,y,r/27);
const torc=(c='gold')=>both(l('M27 50Q2 42 9 17',c,2.5)+times(5,i=>rot(p('M9 26Q2 22 3 14Q10 17 9 26M9 26Q10 18 17 16Q17 23 9 26',c,umber,.88),i*-19+18)))+mark(28,49,3,'ruby');
const wheel=(n=8,c='gold')=>o(28,28,22,'none',umber,7)+o(28,28,22,'none',c,4.5)+
 spokes(n,p('M26 23L25 18L27 8L26 4L28 1L30 4L29 8L31 18L30 23Z',c,umber,1))+
 o(28,28,8,c)+mark(28,28,5,'blue');
const scroll=p('M6 16Q11 9 25 11L48 8Q40 18 46 35Q50 41 44 47H10Q15 42 10 32Z','paper')+
 p('M8 18Q4 17 5 11Q5 6 12 6H46Q54 6 51 14Q50 17 45 17L12 18Q16 9 10 10Q8 10 9 13L12 13L11 18Z','gold')+
 p('M10 50Q3 50 4 44L5 40H40Q37 47 44 47L48 44Q48 50 43 50Z','bronze')+
 l('M17 23H38M18 29H36M19 35H30','#84502c',1.65);
const tome=(c='ruby')=>p('M3 11L28 15L53 11V46L31 48L28 51L25 48L3 46Z',c)+p('M6 7Q17 4 28 12Q39 4 50 7V41Q37 39 28 46Q20 39 6 41Z','paper')+
 l('M28 12V46',umber,1.8)+both(l('M10 15Q18 14 24 18M10 22Q18 21 24 25M10 29Q18 28 24 32M10 35Q17 34 21 36','#925228',1.5))+
 p('M35 9L41 7V30L38 27L35 31Z',c,umber,.8);
const plume=(c='jade')=>p('M9 44Q7 25 19 16L19 24L23 13Q35 3 52 3L45 20L36 21L42 25Q32 39 13 40Z',c,gold,1.4)+
 l('M4 52Q23 21 44 9',umber,4)+l('M4 52Q23 21 44 9',light,2)+l('M23 30L34 28M17 36L25 35M27 23L28 16',light,1.2);
const spear=p('M26 18V50L28 54L30 50V18Z','bronze')+p('M28 1L35 17L28 25L21 17Z','steel')+l('M28 3V22','#fff',1.85)+p('M24 21H32V26H24Z')+p('M25 25Q17 28 12 21Q14 30 22 31L12 35Q21 37 26 28','ruby');
const sword=p('M25 34L24 9L28 1L32 9L31 34Z','steel')+l('M28 5V33','#fff',1.5)+
 p('M26 38H30V51H26Z','bronze')+p('M18 34L20 31L28 34L36 31L38 34L36 37L28 38L20 37Z')+mark(28,36,2.8,'ruby')+o(28,51,3);
const crossed=rot(sword,-41)+rot(sword,41);
const shield=(c='blue')=>p('M28 3Q40 10 50 10L48 29Q46 44 28 54Q10 44 8 29L6 10Q16 10 28 3Z')+
 p('M28 9L44 14L43 29Q41 39 28 48Q15 39 13 29L12 14Z',c)+l('M28 10V46M15 24H41',gold,2)+mark(28,25,5,'gold');
const crescent=p('M35 4A24 24 0 1 0 51 34A19 19 0 1 1 35 4Z','gold')+place(star(5),39,19,.47);
const crown=(c='ruby')=>p('M8 40L3 13L15 22L28 5L41 22L53 13L48 40Z',c)+
 p('M4 11L16 29Q24 26 28 5Q32 26 40 29L52 11L46 44H10Z')+
 p('M10 40Q28 37 46 40V47H10Z','bronze')+mark(28,29,6,c)+mark(14,34,2.7,'blue')+mark(42,34,2.7,'blue')+
 o(5,13,3)+o(51,13,3)+o(28,6,3.5)+l('M12 43Q28 41 44 43',light,1.9);
const waves=l('M4 43Q10 38 16 43T28 43T40 43T52 43M10 50Q16 46 22 50T34 50T46 50','jade',4.4)+
 l('M4 42Q10 37 16 42T28 42T40 42T52 42M10 49Q16 45 22 49T34 49T46 49','#d1ffff',1.35);
const globe=o(28,28,23,'blue',gold,2.2)+l('M6 27H50M9 16Q28 20 47 16M9 39Q28 35 47 39',light,1.35)+e(28,28,11,22,'none',light,1.55)+l('M28 6V50',gold,1.2);
const orb=rot(globe,20)+rot(e(28,28,28,8,'none','gold',3.4),-28)+mark(46,14,3,'ruby');
const anchor=l('M28 10V46M13 19H43',umber,8)+l('M28 10V46M13 19H43','steel',5.2)+o(28,8,5,'none','gold',4)+
 p('M4 26L15 33L10 34Q26 49 46 34L41 33L52 26L50 40L47 38Q41 48 28 53Q15 48 9 38L6 40Z','gold')+
 l('M27 20V44',light,1.4)+mark(28,19,4,'blue');
const temple=(c='steel')=>p('M5 43H51V47H54V51H2V47H5Z',c)+
 times(4,i=>g(p('M8 19H15V23H14V39H15V43H8V39H9V23H8Z',c)+l('M10 24V38',light,1),`translate(${11*i} 0)`))+
 p('M2 17L28 4L54 17V21H2Z',c)+p('M11 16L28 8L45 16Z','bronze')+mark(28,13,3);
const roof=(c='jade')=>p('M3 9Q10 14 24 4H32Q46 14 53 9L48 17Q36 20 28 18Q20 20 8 17Z',c,gold,1.3)+l('M11 15H45',light,1.2);
const palace=(c='jade',tall=false)=>p('M5 44H51V49H54V52H2V49H5Z','steel')+
 p('M10 14H46V44H10Z','ruby')+times(5,i=>g(l('M12 16V43',gold,2.8),`translate(${i*8} 0)`))+
 p('M22 44V35Q28 28 34 35V44Z',dark)+g(roof(c),'translate(0 13)')+place(roof(c),28,28,.9)+
 (tall?place(roof('gold'),28,16,.56)+l('M28 2V8',gold,2.3):'');
const banner=(c='ruby')=>p('M12 10C25 -1 37 21 53 8L46 21L52 34C35 42 28 19 12 32Z',c,gold,1.4)+l('M10 6V51','bronze',5)+l('M9 8V49',light,1.4)+o(10,6,3.6)+place(star(6),29,20,.33);
const hammer=rot(p('M24 15H32V51H24Z','bronze')+p('M6 5H32Q49 8 50 23Q41 17 31 19H6Z','steel')+l('M9 7H31',light,2)+p('M22 5H34V19H22Z','gold'),36);
const calipers=o(28,11,7,'gold')+p('M26 15L10 50L16 47L28 25L40 47L46 50L30 15Z','steel')+
 l('M9 27Q28 37 47 27','gold',3.5)+mark(28,11,3,'ruby');
const bow=l('M10 9L47 13L48 48',light,1.3)+p('M7 4Q13 15 18 15Q6 34 19 37Q24 49 41 39Q46 43 52 50Q42 38 44 33Q25 43 22 34Q14 28 23 12Q13 13 7 4Z','gold')+
 l('M7 50L45 11','bronze',3.4)+l('M8 49L45 10',light,1.2)+p('M36 9L51 5L47 20L44 12Z','steel');

// Foreign affairs and offer table.
const coin=o(28,28,24,'bronze')+o(28,26,22,'gold',light,1.2)+o(28,26,17,'bronze','#915120',1.6)+
 p('M18 36L23 32Q24 30 20 27L19 23L15 22L18 18Q16 13 24 12Q35 9 37 19L35 25L31 29L32 33L39 36Q27 41 18 36Z','gold')+l('M19 17L32 15M34 19Q31 21 32 24',light);
const mint=times(3,i=>g(p('M4 31V39A16 6 0 0 0 36 39V31Z')+e(20,31,16,6,'gold')+e(20,31,11,3,'bronze')+l('M9 37V42M14 38V43M19 38V44',light,1.35),`translate(0 ${-i*9})`))+
 place(coin,37,35,.66)+spark(9,10);
const dove=p('M20 30Q10 16 16 4Q19 10 32 18L28 3Q40 13 39 26Q47 22 50 27L54 30L47 31Q39 47 23 41L8 50L4 38L18 36Q6 33 2 20Z','steel')+
 l('M9 25Q19 34 27 34M17 11Q22 20 30 25',light,1.7)+o(46,28,1.2,dark,'none')+
 p('M50 31Q41 33 40 39Q48 38 50 31M50 31Q48 41 53 45Q55 37 50 31','green','#e4d892',1);
const treaty=p('M28 3Q39 11 51 10Q54 40 28 53Q2 40 5 10Q17 11 28 3Z','blue',gold,2)+
 o(21,27,9,'none','gold',4.5)+o(35,27,9,'none','steel',4.5)+l('M29 23Q30 26 29 29','gold',4.5)+mark(28,13,3);
const handshake=p('M7 22L17 14L33 16L48 28L36 40L31 44L14 38Z','paper')+
 p('M47 18L31 12Q24 11 16 23Q16 29 24 24L28 21L43 35L52 26Z','bronze')+
 l('M24 36L31 43M29 32L37 39M34 28L41 35','#9a481f',2)+
 times(3,i=>g(l('M13 32L17 27',umber,6)+l('M13 32L17 27','#e1a35c',3.6),`translate(${i*4} ${i*3})`))+
 both(p('M2 15L8 12L17 19L7 34L2 31Z','jade',gold,1.6)+o(7,27,1.4,light,'none'));
const seal=o(28,28,23,'ruby')+o(28,28,17,'ruby',gold,2)+place(star(6),28,28,.5);
const invitation=p('M3 11H53V45H3Z','paper')+l('M4 43L25 23M52 43L31 23','#935727',1.6)+p('M3 11L28 32L53 11Z','paper')+place(seal,28,31,.42);
const scales=l('M28 6V44M9 14Q17 7 28 13Q39 7 47 14','bronze',5.4)+l('M27 7V44M9 13Q17 6 28 12Q39 6 47 13',light,1.6)+
 both(l('M3 31L13 13L22 31','#ffe3af',1.65)+p('M2 30H23Q19 40 12 39Q5 39 2 30Z')+o(13,12,2.6))+
 p('M26 34H30L34 44H39L43 49H13L17 44H22Z')+o(28,9,6)+mark(28,9,4);
const gate=(c='steel')=>p('M5 48V20L2 16L28 4L54 16L51 20V48H41V31A13 13 0 0 0 15 31V48Z',c)+
 p('M5 16L28 6L51 16Z','bronze')+l('M4 20H52',gold,2.4)+mark(28,13,3)+
 both(l('M10 24V42',light,2)+p('M5 43H15V50H5Z','bronze'));
const city=p('M14 43V19L27 6L40 19V43Z','steel')+p('M12 19L27 5L43 19Z','ruby')+l('M27 10V2H39L36 5H28',gold,2)+
 both(p('M3 21H8V25H13V21H18V33H16V47H5V33H3Z','gold')+p('M9 29H12V36H9Z',dark))+
 p('M6 34H50V49H34V43A6 6 0 0 0 22 43V49H6Z','steel')+l('M28 24V30',dark,4);
const diplomaticArt={
 gold:mint,goldPerTurn:place(coin,28,28,.77)+spokes(2,p('M5 25Q4 7 24 6L23 2L32 7L23 14V10Q11 11 5 25Z','jade',light,1.4)),
 faith:star(10),openBorders:gate()+both(p('M16 26L24 31V52L16 48Z','jade',gold,1.6)+o(20,40,1.6)),city,

 work:p('M3 7H53V49H3Z')+p('M8 12H48V44H8Z','blue')+o(37,20,5,'paper')+p('M8 37L21 19L34 39L41 30L48 37V44H8Z','jade')+p('M16 27L21 19L27 28L21 25Z','paper','none'),
 prisoner:o(28,17,10,'paper')+p('M9 48V38Q14 27 28 27Q42 27 47 38V48Z','ink')+p('M12 21L17 16L22 5L33 4L38 15L45 19L29 23Z','ink')+
 times(4,i=>g(l('M7 6V50','steel',3.8),`translate(${i*14} 0)`))+l('M3 5H53M3 51H53','bronze',4),
 alliance:treaty,peace:dove,favor:both(p('M15 29L8 51L18 47L23 54L28 35Z','ruby',gold,1.35))+place(torc(),28,22,.9)+place(star(8),28,22,.68),
 tech:over(tome('blue'),orb,40,36,.5),friendship:handshake,delegation:invitation,embassy:place(temple(),28,33,.92)+place(banner('blue'),35,11,.44),
 trade:scales,demand:jewel('ruby')+spark(15,10),denounce:scroll+place(rot(l('M28 6V50M6 28H50',umber,15)+l('M28 6V50M6 28H50','ruby',10),45),37,37,.69),
 war:place(shield('ruby'),28,29,.88)+crossed,surpriseWar:place(shield('ruby'),28,29,.85)+p('M29 3H46L30 23L45 22L14 54L23 32H12Z','gold',light,1.3)
};

const horse=p('M10 50Q10 34 23 27L11 32L5 26Q11 15 22 11L23 3L29 8Q50 6 49 50Z','bronze',gold,1.6)+
 p('M14 49Q11 37 26 29L30 23L34 38L26 49Z','paper')+
 p('M29 9Q44 13 40 45L50 47L46 39L53 40L47 29L52 30Q49 12 29 9Z','ink',gold)+
 l('M12 18L18 29M13 23Q27 19 34 12',light,1.6)+o(21,17,2,dark)+o(10,25,1,dark)+mark(16,25,2.4,'ruby');
const wheat=g(times(4,i=>g(both(p('M28 20Q18 17 18 8Q29 13 28 20','gold',umber,1.1)) ,`translate(0 ${i*7})`))+
 p('M28 14Q21 6 28 1Q35 6 28 14Z')+l('M28 15V52',gold,1.8)+both(p('M28 46Q16 40 11 27Q14 47 28 49Z','green')), 'rotate(22 28 28)');
const horns=both(p('M23 27Q1 27 4 4Q9 17 20 13Z','paper'));
const antlers=both(l('M22 29Q5 21 11 5M12 15L20 8M10 14L3 9M17 25L17 17','gold',3.7));
const animal=deer=> (deer?antlers:horns)+both(p('M22 30Q11 31 5 23Q19 20 22 30Z','bronze'))+
 p('M13 24Q16 15 28 16Q40 15 43 24L36 46Q28 55 20 46Z',deer?'bronze':'paper')+
 both(p('M16 24Q25 24 24 33L18 30Z','ink')+o(21,28,1.7,dark,'none'))+
 e(28,43,deer?6:10,6,'ink')+both(o(24,42,1.5,dark,'none'));
const fish=p('M39 24L53 16Q49 28 53 40L39 32Q22 47 3 28Q18 8 39 24Z','jade',gold,1.4)+p('M14 18L28 9L33 19M19 37L30 43L33 35','steel')+
 l('M16 21Q22 27 16 34M21 25Q27 27 21 31M27 24Q33 27 27 32',light,1.6)+o(10,27,2.5,dark,light)+g(waves,'translate(0 -1)');
const crabs=both(p('M14 29L9 23Q1 20 4 7L9 14L14 5Q20 14 14 21L19 27','ruby',gold)+l('M13 27L4 31L3 39M16 33L9 39V45M22 39L16 44V50','#f6a259',2.8)+o(22,22,3,'ink',gold))+
 p('M11 29Q28 17 45 29L40 41Q28 46 16 41Z','ruby',gold)+l('M16 30Q27 24 37 28',light);
const turtles=both(p('M17 18Q6 10 3 29L15 25M21 42L10 48L13 36Z','jade',gold))+e(28,9,5,7,'jade',gold)+e(28,30,16,21,'green',gold)+
 p('M28 16L37 24L35 36L28 41L21 36L19 24Z','jade',gold)+both(l('M19 24L13 22M21 36L16 40M27 41L27 50',gold));
const brick=(c='steel')=>p('M3 24L12 13H51L54 33L44 42H3Z',c)+l('M3 24H44L51 13M44 24V42',umber,1.4)+l('M5 25H42',light);
const pile=c=>place(brick(c),16,41,.5)+place(brick(c),40,41,.5)+place(brick(c),28,27,.54)+place(brick(c),28,14,.43);
const rock=(c='gold')=>p('M4 36L10 22L21 9L39 11L51 31L44 45L20 49Z',c)+p('M4 36L19 35L21 49Z','bronze')+
 p('M10 22L21 9L33 21L19 35Z',c)+l('M21 9L33 21L39 11M33 21L35 38L44 45M35 38L18 35M35 38L51 31',umber)+spark(17,16,7);
const crystal=(c='steel')=>p('M18 43L13 12L23 2L32 12L32 43Z',c,light)+l('M13 12L22 16L32 12M22 16L23 43',dark)+
 p('M22 50L35 18L47 12L50 25L33 50Z',c,light)+l('M35 18L43 25L50 25M43 25L28 50',dark)+p('M18 51L4 34L5 20L14 24L23 48Z',c,light);
const materials={
 wheat,cattle:animal(false),deer:animal(true),fish,crabs,turtles,stone:pile('steel'),copper:rock('copper'),iron:over(brick(),rock('ink'),37,36,.58),horses:horse,gold:rock(),
 gems:jewel('violet'),spices:rot(p('M17 14Q46 11 34 35L24 50Q28 39 17 30Q10 22 17 14Z','ruby',gold)+l('M28 17Q22 8 35 4','green',4)+l('M20 20Q16 24 25 29',light,2)+p('M26 14Q37 14 45 3Q32 1 26 14Z','green'),31),
 silk:rot(p('M10 7H46V14H42V42H46V49H10V42H14V14H10Z','gold')+p('M13 14H43V42H13Z','violet')+times(5,i=>g(l('M14 20L42 15','#ffddf2',1.55),`translate(0 ${5*i})`))+l('M28 36Q49 26 50 47','#efa6df',2.7),19),
 oil:p('M28 3C26 11 10 23 10 34A18 18 0 0 0 46 34C46 23 30 11 28 3Z','ink',gold,1.8)+l('M18 28Q13 40 25 45','#d4edff',3.8),
 uranium:spokes(3,p('M8 15Q28 -7 48 15L36 23Q28 15 20 23Z','green',light))+o(28,28,6,'gold',light),
 niter:crystal(),coal:over(rock('ink'),rock('ink'),37,39,.67),aluminum:rot(pile('steel'),-19)
};

// Historical motifs for the leader catalogue. Coordinates include room for raised edges.
const bamboo=times(6,i=>g(p('M4 7H11V49H4Z',i%2?'bronze':'gold')+l('M7 18V26M7 30V35',umber,1.6),`translate(${8*i} 0)`))+l('M3 13H53M3 41H53','#ae2a24',3)+mark(38,41,4.5,'ruby');
const bastion=p('M3 25H53V51H3Z','ink')+p('M10 16H46L50 52H6Z','steel')+p('M17 52V39A11 11 0 0 1 39 39V52Z',dark)+
 l('M4 33H14M5 42H15M41 34H52M41 43H53',umber)+p('M10 16H46V25H10Z','ruby')+roof('jade')+l('M17 18V24M27 18V24M38 18V24',gold,3);
const anvil=p('M4 15H28V10H52V19L45 21Q30 34 47 41V47H12V41Q28 35 19 26Q8 24 4 15Z','steel')+l('M9 18H47M17 43H43',light,2.3);
const camel=p('M12 32L8 45L8 49H15V45L19 33L32 34L36 49H44L40 45L38 32Q45 30 44 13L52 12L49 6L43 6L41 3L38 19Q34 24 31 15Q25 7 20 18Q14 8 9 24L4 28L4 39L9 30Z','gold')+
 p('M13 18Q24 13 31 18V33L23 37L13 33Z','ruby',gold)+l('M16 21L22 26L28 20L22 32Z',light,1.7)+o(46,8,1.2,dark,'none');
const drum=p('M6 14V42A22 9 0 0 0 50 42V14Z','ruby')+e(28,14,22,9,'paper')+
 l('M7 18L14 41L19 24L28 43L37 24L42 41L49 18',gold,1.8)+l('M10 43Q28 50 46 43',light,2.2)+l('M8 6L30 15M46 4L34 16','bronze',4)+o(27,14,3)+o(34,15,3);
const wings=both(p('M27 23Q22 17 3 6Q1 16 12 21L3 18Q6 28 16 29L7 28Q13 38 26 37Z','gold')+l('M5 12L21 24M8 22L20 29M12 32L22 34','#8e441a',1.6));
const eagle=wings+p('M24 18Q23 9 32 9L37 14L32 15L31 23L37 39L34 51L28 45L22 51L19 39Z','paper')+p('M18 22H38L35 34L28 39L21 34Z','ruby',gold)+o(29,12,1,dark);
const lock=p('M14 24V15A14 13 0 0 1 42 15V24H36V15A8 7 0 0 0 20 15V24Z','steel')+p('M7 20H49V49H7Z')+o(28,31,5,dark)+p('M25 33H31L33 43H23Z',dark);
const palmLeaves=rot(times(3,i=>g(p('M3 9H49Q52 16 49 20H3Q1 15 3 9Z',i===1?'paper':'gold')+
 o(10,14,2,'bronze')+l('M16 13H41M16 16H30M34 16H39',umber,1.2),`translate(0 ${13*i})`))+
 l('M10 13V42','#8b231a',2.4)+mark(10,41,3,'ruby'),-7);
const coffer=p('M5 15L15 6H42L51 15V47H5Z','bronze')+l('M6 17H50M6 28H50M12 17V46M44 17V46',gold,3)+l('M16 12H40',dark,2.7)+mark(28,29,7,'jade');
const woodblock=p('M5 11L12 4H51V45L44 52H5Z','bronze')+p('M5 11H44V52H5Z','paper')+
 l('M12 21H23M14 17H21M31 17V34M31 24H36M14 36V44H32',dark,3)+o(18,29,4,'none',dark,2.8);
const leaves=spokes(3,p('M28 26Q11 17 18 10Q21 4 28 8Q36 4 39 11Q44 17 28 26Z','jade',gold,2)+l('M28 24V10M28 20L22 15M28 20L34 15',light))+mark(28,28,4,'gold');
const kabuto=p('M10 30A18 21 0 0 1 46 30L53 45L39 46L28 54L17 46L3 45Z','ink',gold)+
 l('M15 36L5 38M41 36L51 38M16 42L8 44M40 42L48 44',gold,1.6)+p('M12 28H44L38 41L28 48L18 41Z','ruby')+
 both(p('M28 22Q15 17 10 3Q9 23 27 28Z')+p('M16 31L25 33V36L17 35Z',dark))+mark(28,24,5,'gold');
const helmet=p('M14 25Q10 16 5 12Q19 -2 39 8Q53 16 49 34Q48 40 52 45L44 43L42 27Z','ruby',gold)+
 p('M12 26Q15 6 33 16Q42 20 43 34L46 45L31 41L20 52L17 40L21 34L12 33L8 38Z')+
 p('M12 25L28 29L19 31L12 30Z',dark)+l('M15 22Q31 25 36 37',light,2.1);
const dice=rot(p('M9 9H43L49 16V46L43 50H12L6 45V14Z','bronze')+p('M6 8H42V44H6Z','paper')+
 o(15,17,4,'ruby')+o(33,17,4,'ruby')+o(15,35,4,'ruby')+o(33,35,4,'ruby')+o(24,26,4,'ruby'),-14);
const mask=p('M7 7Q26 13 49 7L46 29Q42 48 28 53Q14 49 10 29Z','gold')+both(p('M12 18Q19 24 25 20Q21 31 12 18Z',dark))+
 p('M17 34Q28 39 39 34Q28 54 17 34Z',dark)+l('M27 24L25 31H30',umber,2);
const owl=p('M7 5L22 12H34L49 5L46 24Q52 46 29 50Q7 47 9 24Z','bronze')+both(o(19,23,10,'paper')+o(19,23,5,'ink')+mark(18,22,2,'gold')+l('M14 36L25 43M18 33L25 37',light))+p('M23 29L33 29L28 36Z','gold');
const ship=(c='paper')=>p('M2 31L15 35H41L54 30L45 45H12Z','bronze',gold)+l('M28 3V35M13 13V34M42 11V35',gold,2.5)+
 p('M8 16H22V31Q16 29 5 31Q10 25 8 16M36 14H49Q46 20 53 29L36 31Z',c)+
 p('M18 9H39Q34 19 40 33Q27 30 14 33Q20 20 18 9',c)+place(star(6),28,21,.32)+p('M28 3L40 5L28 8Z','ruby')+g(waves,'translate(0 2)');
const snapped=both(rot(p('M4 35V21A10 10 0 0 1 24 21V26H18V21A4 4 0 0 0 10 21V35A4 4 0 0 0 18 35V31H24V35A10 10 0 0 1 4 35Z','steel'),-20))+
 p('M30 2L18 27H26L20 53L40 23H31L39 2Z','gold',light);
const road=p('M18 7L38 7L23 23L50 34L37 52H7L34 36L9 24Z','paper',gold)+l('M30 9L17 24L42 35L24 51','#ac5c2b',2.5);
const terrain=both(p('M3 34L17 8L34 37Z','jade')+p('M10 21L17 8L24 21L17 18Z','paper'))+p('M12 39L29 13L44 39Z','green')+l('M22 25L29 13L36 25L29 21Z',light,1.9);
const lotus=p('M28 3Q8 22 28 43Q48 22 28 3Z','violet',gold)+both(p('M28 43Q8 41 6 12Q22 13 28 43Z','violet',gold)+p('M28 44Q7 48 2 28Q18 27 28 44','jade',gold))+l('M28 12V38M20 50H36',light,2.2);
const obelisk=p('M28 2L37 12L41 43H15L20 12Z','paper')+p('M28 2L37 12L41 43H28Z','bronze')+
 p('M14 42H42V47H47V52H9V47H14Z')+l('M20 12H37M22 18H25M22 22H25M22 28H25M22 33H25',umber,1.8);
const tree=l('M29 50Q28 26 38 11M29 40L15 20','#b87c4c',5)+o(16,20,12,'green',gold)+o(39,17,12,'green',gold)+o(27,13,11,'green',gold)+o(33,27,10,'green',gold);
const ankh=e(28,16,10,12,'none','gold',5.5)+p('M25 26L8 24V32L25 30L22 52H34L31 30L48 32V24L31 26Z');
const elephant=p('M5 23Q4 10 21 11H37Q50 10 51 24L52 44L46 46L42 32L35 33V48H27L25 37H16L14 48H7Z','steel')+
 p('M13 7H32V31L22 37L13 31Z','ruby',gold,1.9)+p('M28 21Q30 11 39 16V32Q31 36 28 21Z','ink')+
 p('M41 29Q49 33 54 28Q50 38 41 34Z','paper')+mark(22,21,5,'jade')+o(44,21,1.6,dark);
const peacock=times(5,i=>rot(e(28,13,7,11,'jade',gold)+o(28,11,4.5,'blue',light)+o(28,11,1.8,dark),i*36-72))+
 p('M16 49Q12 35 28 31Q26 19 37 24L40 28L34 29Q43 45 32 49Z','blue',gold)+l('M10 50H45','gold',2.7);
const scimitar=p('M16 37Q41 32 49 4Q51 31 24 43Z','steel',gold)+p('M6 50L15 36L11 30L16 28L27 44L22 48L19 42L10 54Z','gold');
const cannon=rot(p('M5 13H49L52 10V32L49 29H5Z','ink',gold,1.6)+l('M13 14V28M42 14V28',gold,2.7),-23)+
 p('M3 42H40L47 49H3Z','bronze')+place(wheel(6),20,37,.67)+spark(50,8);
const tent=p('M6 22L28 6L50 22V47H6Z','paper')+p('M2 25L28 3L54 25Z','ruby')+l('M7 29H49M7 44H49','#bd3729',2.8)+p('M19 48L28 27L37 48Z','bronze');
const tug=l('M28 3V51M12 11H44','gold',4)+p('M20 10L28 2L36 10L28 16Z')+

 times(3,i=>g(p('M11 15Q7 24 9 43L14 36L17 44L19 27L16 15Z',i===1?'blue':'paper')+o(14,14,4,'gold'),`translate(${14*i} 0)`));
const mosque=both(p('M4 49V16L2 14L9 4L16 14L14 16V49Z','gold')+l('M9 22V35',dark,2.4))+
 p('M13 48V29H43V48Z','paper')+p('M13 29Q3 16 28 7Q53 16 43 29Z','jade',gold)+p('M21 49V40L28 32L35 40V49Z','bronze')+o(28,6,3.3);
const zulu=p('M28 2Q62 28 28 54Q-6 28 28 2Z','paper',gold)+p('M28 3L31 17L39 12L34 25L45 29L33 31L38 43L30 40L28 54L21 39L13 37L22 29L14 20L22 16Z','ink')+
 both(l('M20 22H24M20 27H24M20 32H24',light,2.6))+l('M28 4V51','bronze',3);
const gallery=p('M6 48V25H50V48Z','paper')+p('M6 8H50L54 26H2Z','ruby')+
 times(3,i=>g(p('M11 8H18L16 26H7Z','paper'),`translate(${i*14} 0)`))+p('M12 32H29V43H12ZM35 32H44V48H35Z','bronze');
const terraces=terrain+times(3,i=>g(p('M3 34L27 28L53 34V40L27 34L3 40Z',i%2?'jade':'green',gold),`translate(0 ${6*i})`));
const tower=p('M19 43L14 50H42L37 43L34 19H22Z','steel')+p('M17 19V12L28 4L39 12V19Z','jade',gold)+l('M28 25V32',dark,3.5);
const trowel=rot(p('M28 3L41 26L31 33H25L15 26Z','steel')+l('M28 21V47',umber,5)+p('M24 35H32V53H24Z','bronze'),45);
const typeSet=place(woodblock,28,28,.89)+spark(47,7);

const lyre=times(5,i=>g(l('M18 15V42',light,1.35),`translate(${5*i} 0)`))+
 both(p('M30 47Q9 47 8 27Q8 12 4 8Q7 1 14 5Q21 9 16 14Q9 37 30 40Z')+mark(11,9,2.7,'ruby'))+
 l('M8 16H48','gold',4)+p('M17 45H39L43 52H13Z','gold')+mark(28,44,4,'blue');
const cartouche=p('M6 6L14 3H43V50L38 54H6Z','bronze')+p('M6 6H38V53H6Z','paper')+
 l('M11 19Q21 9 33 19Q23 27 11 19M22 22V30Q23 36 16 32M23 26L32 32M11 40H29M11 45H29','#804323',2.3)+o(22,18,3.5,'jade')+l('M23 24L37 18',umber,1.4);

// Passive, active, signature, unique unit, unique building, tradition, unique district.
// Keep these keyed to the historical leader rather than the seat or translated title.
const arms={
 qin:[bamboo,over(bastion,hammer),over(wheel(8),scroll),over(bow,shield('ink')),bastion,hammer,over(wheel(8),hammer,38,29,.76)],
 'han-wudi':[over(anvil,coin),over(horse,banner()),over(camel,spark(28,28,22),40,14),over(horse,bow),over(palace('ink'),anvil),crossed],
 taizong:[palace(),drum,eagle,over(horse,shield('ink')),over(palace('gold'),invitation),wheat,over(palace('ruby'),scales,28,36,.68)],
 'wu-zetian':[over(scroll,plume('ruby'),37,26,.84),palace('gold',true),over(coffer,scroll,41,38,.47),over(bow,sword),over(palace('ruby',true),seal),star()],
 sejong:[over(palace('blue'),tome('blue')),orb,typeSet,over(wheel(6),times(3,i=>g(spear,`translate(${10*i-10} 0)`)),36,24,.81),over(temple(),tome()),tome('blue'),over(gate(),plume(),37,29,.72)],
 tokugawa:[leaves,kabuto,over(gate('bronze'),lock),over(kabuto,sword),palace('ink',true),hammer,over(city,roof(),28,20,.95)],
 alexander:[over(helmet,scroll),place(star(12),22,23,.77)+rot(spear,37),place(globe,28,24,.83)+waves,over(horse,rot(spear,22),39,25,.86),over(temple(),helmet),crossed],
 caesar:[over(eagle,banner(),41,34,.71),place(dice,28,21,.75)+waves,torc()+p('M13 12H24L22 16L28 34L35 16L33 12H44L31 43H25Z','gold'),helmet,over(gate(),torc()),crossed],
 augustus:[dove,temple('paper'),over(scroll,calipers,38,30,.73),over(helmet,shield('ruby')),place(gate(),28,25,.81)+waves,lyre],
 pericles:[mask,torc()+place(owl,28,23,.75),over(ship('blue'),treaty),ship('jade'),over(temple(),mask),lyre,over(terrain,temple(),28,36,.78)],
 cyrus:[wings+place(wheel(7),28,27,.72),crown('jade'),snapped,over(shield('jade'),spear,41,28,.86),over(tree,waves),scales],
 darius:[place(city,31,15,.55)+place(road,28,36,.7),over(scroll,mint),over(horse,invitation),over(horse,wheel(6)),over(temple('gold'),coin),scales],
 cleopatra:[place(lotus,28,22,.8)+waves,place(wheat,26,22,.86)+waves,over(crown('blue'),ankh),ship('violet'),over(temple(),plume('blue')),wheat],
 hatshepsut:[place(temple('gold'),28,22,.8)+waves,over(ship('ruby'),star(7),42,13,.46),place(tree,19,32,.76)+place(obelisk,37,28,.94),ship('ruby'),over(temple(),tree),anchor],
 ramesses:[place(star(12),28,18,.68)+ankh,over(obelisk,star(7),41,14,.46),over(cartouche,hammer),over(bow,wheel(6)),obelisk,lyre],
 ashoka:[over(obelisk,lotus),over(elephant,star(9),42,14,.42),wheel(12),over(elephant,wheel(12)),over(obelisk,scroll),star()],
 chandragupta:[peacock,over(elephant,shield('ruby')),over(palmLeaves,plume('jade'),36,30,.78),elephant,place(terraces,28,22,.86)+waves,crossed],
 saladin:[over(tome('jade'),crescent,37,25,.75),place(shield('jade'),28,28,1)+place(crescent,28,24,.54),over(tome(),scimitar,37,30,.75),over(horse,scimitar),over(mosque,tome()),tome('blue')],
 suleiman:[over(scroll,cannon,36,36,.72),cannon,over(tug,crescent),over(scimitar,banner()),gallery,crossed],
 genghis:[over(tent,bow),tug,over(scroll,banner('blue')),over(horse,rot(bow,48)),tent,crossed],
 'mansa-musa':[over(tome('jade'),mint),over(camel,mint),over(mosque,coin),over(horse,coin),over(gallery,mint),scales,over(gallery,camel)],
 shaka:[rot(spear,-34)+rot(spear,34)+zulu,place(horns,28,26,1)+place(zulu,28,34,.7),rot(spear,32)+place(zulu,16,32,.48),over(zulu,spear,42,28,.87),over(tent,zulu),crossed],
 elizabeth:[over(anchor,plume('ruby'),37,30,.71),over(ship(),crown('ruby'),41,13,.46),over(ship('gold'),animal(true),39,22,.71),over(ship('ink'),crossed),over(gate(),anchor),anchor,over(city,anchor)],
 peter:[over(anchor,hammer,35,29,.74),over(globe,scroll),over(wheel(10,'steel'),calipers,34,27,.85),over(horse,rot(sword,18),38,27,.82),over(temple(),orb),anchor,place(tower,14,34,.67)+place(tower,42,34,.67)+tower],
 pachacuti:[terraces,over(pile('bronze'),trowel,36,28,.79),place(terrain,28,20,.91)+place(road,27,38,.68),over(rot(l('M6 51L19 13A9 9 0 1 1 33 18L6 51','bronze',5),6),rock('steel')),over(bastion,wheat),hammer]
};
const legacy={
 astral:[orb,tome('blue')],legion:[banner(),crossed],verdant:[tree,wheat],merchant:[mint,scales],
 muse:[mask,lyre],mariner:[ship(),anchor],oracle:[dove,star()],foundry:[anvil,hammer]
};
for(const [key,[art,tradition]] of Object.entries(legacy)){
 arms[key]=[art,art,art,crossed,city,tradition];
}

import {RESOURCE_MARKS} from './resource-badges.js';
// Share the map silhouettes with trade and congress. Retain the painted
// miniatures where a larger diplomatic version is available.
const marks=Object.entries(RESOURCE_MARKS).map(([key,mark])=>{
 const paths=[[mark.color,mark.path],...mark.facets].map(([color,path])=>`<path fill="${color}" d="${path}"/>`).join('');
 return ['res-'+key,materials[key]||`<g transform="translate(28 28) scale(1.98)">${paths}</g>`];
});
const matters={...diplomaticArt,...Object.fromEntries(marks)};
export const LM_ICON_KEYS=Object.freeze(Object.keys(matters));
const iconAliases={formalWar:'war',tradeDeal:'trade',diplomaticFavor:'favor',openBorder:'openBorders',allies:'alliance',friend:'friendship'};
const slots={passive:0,active:1,signature:2,unit:3,building:4,tradition:5,district:6,skill:1,uniqueUnit:3,uniqueBuilding:4,uniqueDistrict:6,trait:5};
const defaults=[torc(),star(),scroll,crossed,temple(),banner(),city];
function icon(id,art,base,cls,n){
 if(typeof document!=='undefined'&&document.body&&!document.getElementById(id)){
   mountLmDefs();
   document.getElementById('lm-defs').insertAdjacentHTML('beforeend',`<symbol id="${id}" viewBox="0 0 56 56" stroke-linecap="round" stroke-linejoin="round">${art}</symbol>`);
 }
 const extra=cls?' '+String(cls).replace(/[^\w -]/g,''):'';
 return `<svg class="${base}${extra}" width="${n}" height="${n}" viewBox="0 0 56 56" focusable="false" aria-hidden="true"><use href="#${id}"/></svg>`;
}
export function lmIcon(key,cls=''){
 const alias=Object.hasOwn(iconAliases,key)?iconAliases[key]:key;
 const k=Object.hasOwn(matters,alias)?alias:'trade';
 return icon('lm-i-'+k,matters[k],'lm-ic',cls,32);
}
export function leaderInsignia(leader,slot,cls=''){
 const key=leader?.leaderKey??leader?.key??leader;
 const i=Object.hasOwn(slots,slot)?slots[slot]:0;
 const known=Object.hasOwn(arms,key)&&arms[key][i];
 return icon('li-'+(known?key:'generic')+'-'+i,known||defaults[i],'leader-insignia',cls,44);
}
