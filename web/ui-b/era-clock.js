import {language} from '../i18n.js';

// Coordinates follow the 1254-unit engravings. Only moving parts are cut out.
// Reuse the source plate for the fixed rim, foreground bridges and reliefs.
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const point=(radius,angle)=>[radius*Math.cos(angle),radius*Math.sin(angle)].map(v=>v.toFixed(2)).join(' ');
const plate=id=>`<image id="ec-plate" href="/assets/ui/eras/${id}.webp" width="1254" height="1254"/>`;
const star=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r})" d="M0-1 .12-.18 .57-.57 .18-.11 1 0 .18.11 .57.57 .11.18 0 1-.11.18-.57.57-.18.11-1 0-.18-.11-.57-.57-.12-.18Z"/>`;
const faces=[
 ['luna',310,775,-305,165,`<path d="M390 670 C294 579 147 680 176 805 C205 947 416 947 447 799 C408 912 289 875 324 838 L343 822 L331 812 L335 800 L323 791 L331 776 L319 768 L334 762 L293 731 Q317 622 390 670Z"/>`],
 ['terra',938,775,305,165,'<ellipse cx="938" cy="775" rx="161" ry="154"/>'],
 ['solar',625,302,0,-329,`<path d="M625 80 C611 127 599 125 599 184 Q550 170 551 122 Q520 132 542 196 Q505 195 465 166 Q474 195 502 222 Q485 239 413 218 Q460 271 490 268 C464 310 441 255 379 309 Q421 332 489 325 Q478 343 417 381 Q449 388 506 361 Q508 389 413 425 Q472 449 519 401 Q514 443 482 456 Q524 456 566 409 Q558 453 531 493 Q576 472 590 429 Q600 482 625 515 Q663 448 658 417 Q668 469 722 491 Q692 450 708 412 Q734 448 776 454 Q734 404 741 380 Q778 430 825 425 Q777 389 756 348 Q806 377 841 359 Q773 326 767 303 Q827 326 871 299 Q814 270 763 282 Q805 266 838 214 Q771 242 742 234 Q778 209 791 167 Q745 201 711 193 Q740 163 701 132 Q681 165 656 181 Q675 164 625 80Z"/>`]
];
function firmament(){
  let state=49;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  return `<defs>
    <radialGradient id="ec-night"><stop stop-color="#283378"/><stop offset=".49" stop-color="#102567"/><stop offset=".93" stop-color="#061445"/><stop offset="1" stop-color="#02082a"/></radialGradient>
    ${faces.map(([id,,,,,shape])=>`<clipPath id="ec-${id}">${shape}</clipPath>`).join('')}
  </defs>${plate('celestial')}
  <g transform="translate(626 619)">
    <circle r="526" fill="url(#ec-night)" stroke="#d5a45b" stroke-width="5"/>
    <g fill="none" stroke="#ecbc73" stroke-width="1.55">
      <circle r="481" stroke-dasharray="1 12" stroke-width="6"/><circle r="458" opacity=".6"/><circle r="348" opacity=".6"/><circle r="333" opacity=".8"/><circle r="210" opacity=".55"/><circle r="152" opacity=".65" stroke-dasharray="5 8"/>
    </g>
    <g class="ec-sky" fill="#ffdb8c">
      ${series(460,i=>{
        const r=512*Math.sqrt(random()),a=random()*2*Math.PI,x=Math.round(r*Math.cos(a)),y=Math.round(r*Math.sin(a));
        return i%14?`<circle cx="${x}" cy="${y}" r="${(random()*2+.6).toFixed(1)}" opacity="${(.25+random()*.75).toFixed(2)}"/>`:star(x,y,7+Math.round(random()*8));
      })}
      <g class="ec-stars">${series(24,i=>`<g transform="rotate(${i*15})">${star(0,-455,i%3?12:25)}${i%2?'':star(0,-209,14)}</g>`)}</g>
      <path d="M-428 67 -368 -31 -279 -49 -235 -132 -181 -118 -95 -183 M241 -164 287 -126 365 -156 393 -67 446 -37 M-154 380 -62 303 8 344 87 300 123 389 176 375" stroke="#ffce7f" stroke-width="2" opacity=".6" fill="none"/>
      <g class="ec-sparks" fill="#fff3b5">${[[-428,67],[-368,-31],[-279,-49],[-235,-132],[-181,-118],[-95,-183],[241,-164],[287,-126],[365,-156],[393,-67],[446,-37],[-154,380],[-62,303],[8,344],[87,300],[123,389],[176,375]].map(([x,y],i)=>star(x,y,i%3?10:21)).join('')}</g>
    </g>
    <g class="ec-orbit">${faces.map(([id,cx,cy,x,y],i)=>`
      <g class="ec-body" data-body="${id}" style="--dx:${x}px;--dy:${y}px;--lag:${i*130}ms">
        <g class="ec-upright"><g transform="translate(-${cx} -${cy})">
          <use href="#ec-plate" clip-path="url(#ec-${id})"/>
        </g></g>
      </g>`).join('')}</g>
  </g>`;
}

// Matching pitch, opposite directions and inverse tooth counts keep the train in mesh.
function cog(x,y,teeth,sign,spokes,phase=0){
  const r=teeth*3.5,step=2*Math.PI/teeth;
  const contour=series(teeth,j=>[[-.5,-6],[-.3,-6],[-.15,5],[.15,5],[.3,-6]].map(([n,offset])=>point(r+offset,(j+n)*step)).join(' ')+' ');
  const inner=r-19;
  return `<g transform="translate(${x} ${y}) rotate(${phase})"><g class="ec-gear" style="--wind:${sign*360*78/teeth}deg">
    <path fill="url(#ec-alloy)" stroke="#421d0a" stroke-width="1.5" fill-rule="evenodd" d="M${contour}Z M${inner} 0a${inner} ${inner} 0 1 1 -${inner*2} 0a${inner} ${inner} 0 1 1 ${inner*2} 0"/>
    <circle r="${inner+2}" stroke="#ffdf97" fill="none" stroke-width="2"/>
    <g fill="url(#ec-alloy)" stroke="#713a13" stroke-width="1.8">
    ${series(spokes,i=>`<path transform="rotate(${360*i/spokes})" d="M-13 0 L-6 -${inner+3} H6 L13 0Z"/>`)}
    <circle r="${Math.min(r*.35,37)}"/></g>
    <circle r="13" fill="#391606" stroke="#e9ae67" stroke-width="3"/>
    <path stroke="#e8cb86" stroke-width="4" d="M-8 4 8-4"/>
  </g></g>`;
}
function clockwork(){
  return `<defs>
    <linearGradient id="ec-alloy" x2=".87" y2=".65">
      <stop stop-color="#a14f15"/><stop offset=".22" stop-color="#ffda83"/><stop offset=".32" stop-color="#994310"/><stop offset=".62" stop-color="#f6a445"/><stop offset=".79" stop-color="#ffdf98"/><stop offset="1" stop-color="#9c440b"/>
    </linearGradient>
    <clipPath id="ec-minutes">
      <path clip-rule="evenodd" d="M111 622a514 514 0 1 0 1028 0a514 514 0 1 0 -1028 0 M270 622a355 355 0 1 0 710 0a355 355 0 1 0 -710 0"/>
    </clipPath>
    <clipPath id="ec-round"><circle cx="626" cy="616" r="338"/></clipPath>
    <clipPath id="ec-bridge"><path d="M278 591 Q430 633 425 563 L423 343 466 338 458 478 Q517 546 442 574 L389 609 Q524 645 581 543 L605 442 590 265 657 265 636 435 665 546 Q758 650 975 586 L975 669 Q726 619 654 702 L655 790 695 836 825 836 800 923 726 945 709 884 546 884 526 945 440 890 429 837 557 837 602 788 601 703 Q527 622 277 676Z"/></clipPath>
  </defs>${plate('machine')}
  <g clip-path="url(#ec-minutes)">
    <g class="ec-numerals"><use href="#ec-plate"/></g>
  </g>
  <g clip-path="url(#ec-round)">
    <circle cx="626" cy="616" r="339" fill="#150903" opacity=".69"/>
    ${cog(607,441,40,1,7)}${cog(410,547,24,-1,6,5)}${cog(514,641,16,1,5,3)}
    ${cog(625,852,52,-1,8,2)}${cog(848,484,30,-1,6,7)}
    <g transform="translate(625 852)"><g class="ec-balance">
      ${series(17,i=>`<circle r="${38+i*6}" fill="none" stroke="${i%2?'#efbd81':'#946038'}" stroke-width="3.5"/>`)}
      <path d="M-137 0H137 M0-135V135" stroke="url(#ec-alloy)" stroke-width="15"/>
    </g></g>
    <use href="#ec-plate" clip-path="url(#ec-bridge)"/>
  </g>`;
}

let celestial,mechanism;
export function eraClock(g,era){
  const a=g.ages,left=Math.max(0,a.nextTurn-g.turn);
  const progress=Math.max(0,Math.min(1,1-left/Math.max(1,a.length||a.nextTurn-a.startTurn)));
  const mechanical=era>=4,en=language()==='en';
  const title=en?`Next age in ${left} turn${left===1?'':'s'} · Turn ${a.nextTurn}`:`距下个时代还有 ${left} 回合 · 第 ${a.nextTurn} 回合结算`;
  const hand=(degrees,short)=>{
    const scale=short ? (mechanical ? .64 : .39) : 1;
    const open=!short&&!mechanical;
    const stem=open?'L99 70 A17 17 0 0 1 99 36 L99 34 Q93 28 100 11 Q107 28 101 34 L101 36 A17 17 0 0 1 101 70':'L99 34 Q93 28 100 11 Q107 28 101 34';
    return `<g transform="rotate(${degrees} 100 100) translate(0 ${100*(1-scale)}) scale(1 ${scale})" stroke="#1e1613" stroke-width=".95" fill="${short?'#cb8430':'#ffe59a'}">
      <path fill-rule="evenodd" d="M100 118 Q90 110 98 104 ${stem} L102 104 Q110 110 100 118 Z M100 19 L98 28 L100 32 L102 28 Z ${open?'M100 38 a15 15 0 1 1 0 30 a15 15 0 1 1 0 -30 Z':''}"/>
      <path transform="translate(0 ${open?38:0})" d="M100 45 C85 42 95 35 96 38 M100 45 C115 42 105 35 104 38" fill="none" stroke="#ffe29c" stroke-width="1.4"/>
    </g>`;
  };
  return `<div class="era-instrument">
    <div class="era-dial" data-dial="${mechanical?'mechanical':'celestial'}" role="progressbar" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100*progress)}">
      <svg class="ec-plate" viewBox="0 0 1254 1254" aria-hidden="true">${mechanical?(mechanism??=clockwork()):(celestial??=firmament())}</svg>
      <svg class="ec-pointer" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="97" stroke="#b58b464a" stroke-width="1.8" fill="none"/>
        <circle cx="100" cy="100" r="97" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="${progress} 1" transform="rotate(-90 100 100)"/>
        ${hand(progress*30+era*30,true)}${hand(progress*360,false)}
        <circle cx="100" cy="100" r="4" fill="#81261c" stroke="#f7d491" stroke-width="1.3"/>
      </svg>
    </div>
    <div class="b4-age-countdown">${title}</div>
  </div>`;
}
