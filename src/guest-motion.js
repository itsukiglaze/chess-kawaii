import { crops } from './expressions.js'
import { guestGesture } from './guest-props.js'

// All pivots and silhouettes are in the coordinates of the original collage.
// The uniform stays on the board while the chin rotates over the collar.
const cast={
  alya:{
    chin:[342,491],
    body:'M194 618L212 548Q220 525 303 493L334 478H360L390 497Q466 520 472 553L491 618Z',
    head:'M16 0H248V66H277L286 77L315 82L312 67H410V0H640V608H479L458 543Q452 522 378 493Q341 500 305 493Q232 519 225 543L206 608H16Z',
    hair:[{pivot:[304,78],edge:'M250 0H412V71L364 68L310 65L318 86L281 76L250 65Z'}],
    eyes:'M176 358L192 351L192 344L213 339L208 330L230 334Q271 322 307 366Q300 363 297 388Q290 430 247 416Q212 413 176 358ZM372 366Q388 331 429 330L455 332L473 330L470 339L486 343L503 358Q476 416 423 416Q386 421 384 391L382 362Z',
    lashes:'M189 374Q229 412 293 379M384 379Q447 412 489 374',
    mouths:{neutral:[342,451,20,5],joy:[342,452,23,7],shy:[349,459,20,5],focus:[340,463,10,5],surprise:[343,459,20,26],sad:[341,453,28,5]},
  },
  masha:{
    chin:[977,491],
    body:'M825 618L847 542Q854 524 934 493L960 478H992L1020 493Q1104 520 1110 553L1123 618Z',
    head:'M658 0H896V68H918V82L957 78L964 69H1035V0H1281V608H1111L1097 543Q1090 521 1012 493Q977 500 939 493Q866 519 859 544L839 608H658Z',
    hair:[{pivot:[939,75],edge:'M900 0H1032V74L963 68L956 88L918 89L915 70H900Z'}],
    eyes:'M815 360L837 349L850 342L840 331L862 335Q907 321 944 364L935 395Q928 425 883 415Q842 411 815 360ZM1001 368Q1031 325 1086 334L1111 329L1107 342L1116 348L1139 360Q1102 418 1053 418Q1008 423 1016 366Z',
    lashes:'M825 376Q880 412 931 379M1019 379Q1083 412 1129 376',
    mouths:{neutral:[977,453,21,14],joy:[978,455,31,24],shy:[985,458,22,6],focus:[970,465,12,5],surprise:[979,456,20,30],sad:[976,449,26,6]},
  },
  miku:{
    chin:[343,1083],
    body:'M205 1199L232 1124Q243 1107 300 1095L318 1087H368L390 1095Q438 1100 455 1124L480 1199Z',
    head:'M141 640H548L577 798L552 856Q589 1019 501 1058L443 1103H417L421 1080Q340 1099 261 1080L267 1103H192L163 1045Q94 1040 102 933L127 851L101 798Z',
    hair:[
      {pivot:[142,809],edge:'M0 711H156L138 849Q119 929 157 1007L170 1188H0Z'},
      {pivot:[542,809],edge:'M687 711H531L547 849Q562 929 523 1007L507 1188H687Z'},
    ],
    eyes:'M197 963L214 939L223 934L219 927L232 927Q274 905 309 952Q311 1014 277 1016Q227 1018 197 973ZM376 957Q395 918 428 921L451 926L468 926L465 936Q481 942 490 965Q467 1017 411 1015Q383 1014 383 966Z',
    lashes:'M201 970Q250 1010 300 973M383 973Q432 1010 482 970',
    mouths:{neutral:[343,1044,21,6],joy:[344,1048,28,26],shy:[351,1056,21,11],focus:[344,1054,10,5],surprise:[344,1051,19,26],sad:[343,1049,25,6]},
  },
  teto:{
    chin:[986,1083],
    body:'M853 1199L872 1127Q883 1106 937 1096L962 1087H1010L1036 1096Q1084 1101 1098 1124L1121 1199Z',
    head:'M796 630H1176L1131 744Q1207 842 1187 924L1211 998L1168 987L1151 1045L1090 1105L1055 1102L1053 1090L1013 1085Q986 1093 956 1085L910 1090L908 1102L879 1105L815 1055L802 986L754 997L778 925Q757 845 840 744Z',
    hair:[
      {pivot:[803,848],edge:'M663 688H835L849 759Q761 856 793 921L805 1005L808 1103H663Z'},
      {pivot:[1165,848],edge:'M1301 688H1135L1120 759Q1211 856 1177 921L1165 1005L1159 1103H1301Z'},
    ],
    eyes:'M841 964L851 942L864 936L861 928L877 927Q922 903 952 953Q956 1017 912 1015Q869 1015 841 964ZM1014 956Q1047 904 1091 927L1107 924L1107 935L1117 942L1130 966Q1109 1015 1054 1015Q1024 1015 1016 956Z',
    lashes:'M846 970Q898 1010 942 973M1024 973Q1075 1010 1125 970',
    mouths:{neutral:[986,1045,23,18],joy:[986,1048,35,28],shy:[982,1053,16,9],focus:[984,1048,14,9],surprise:[987,1050,22,33],sad:[986,1046,45,28]},
  },
}

export function guestMotionDefs() {
  let defs=''
  for(const [id,{body,head,eyes,hair}] of Object.entries(cast)){
    const layers={body,head,eyes}
    hair.forEach(({edge},i)=>layers['hair'+i]=edge)
    for(const [layer,path] of Object.entries(layers)){
      defs+=`<clipPath id="part-${id}-${layer}"><path d="${path}"/></clipPath>`
    }
  }
  for(const [name,skin] of [['normal','#fcece4'],['blush','#ffe4df']]){
    defs+=`<radialGradient id="skin-${name}">
      <stop offset=".8" stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity="0"/>
    </radialGradient>`
  }
  return defs+`<clipPath id="extend-hair"><path d="M10 604H223V612H10ZM467 604H641V612H467ZM656 604H858V612H656ZM1090 604H1280V612H1090ZM0 1184H687V1192H0Z"/></clipPath>`
}

function speechLayer(id,mood) {
  const [x,y,w,h]=cast[id].mouths[mood]
  const blush=mood==='shy'||mood==='surprise'
  const down=mood==='focus'||mood==='sad'
  const fang=id==='teto' && !down
  return `<g transform="translate(${x} ${y})">
    <g class="guest-speech" opacity="0">
      <ellipse rx="${Math.max(40,w*1.8)}" ry="${Math.max(26,h*1.36)}" fill="url(#skin-${blush?'blush':'normal'})"/>
      <g stroke="#975458" stroke-linejoin="round" stroke-linecap="round" stroke-width="4">
        <path class="lips" fill="none" d="${down?'M-14 3Q0 -5 14 3':'M-18 -3Q0 10 18 -3'}"/>
        <g class="syllable" opacity="0">
          <path d="M-23 -9C-22 -17 22 -17 23 -9C23 26 -23 26 -23 -9Z" fill="#b9596c"/>
          <path d="M-17 5Q-2 -5 17 5C10 20 -10 20 -17 5Z" fill="#ffafb0" stroke="none"/>
          ${fang?'<path d="M-19 -10L-12 0L-5 -11Z" fill="white" stroke="none"/>':''}
        </g>
      </g>
    </g>
  </g>`
}

export function guestPortrait(id,mood,role) {
  const {chin:[x,y],lashes,hair}=cast[id]
  const box=crops[id][0]
  const [left,top,size]=box.split(' ')
  const pose=id+(mood==='neutral'?'':'-'+mood)
  const part=name=>`<g clip-path="url(#part-${id}-${name})"><use href="#pose-${pose}" x="${left}" y="${top}" width="${size}" height="${size}"/></g>`
  // Continue the very ends below the crop, so tilted hair still reaches
  // the bottom of the portrait while the shoulders stay still.
  const edgeY=id==='miku'?1184:604
  const extend=name=>`<g transform="translate(0 ${edgeY}) scale(1 16) translate(0 -${edgeY})" clip-path="url(#extend-hair)">${part(name)}</g>`
  const speaker=role==='speaker'
  const eyeY=y-165
  const blink=mood==='neutral'?`<g class="guest-blink">
    <g clip-path="url(#part-${id}-eyes)">
      <rect class="guest-eyes" x="${x-180}" y="${eyeY}" width="360" height="108" fill="#fcebe3" style="transform-origin:${x}px ${eyeY}px"/>
    </g>
    <path class="guest-lashes" d="${lashes}" stroke="#68464a" stroke-width="9" stroke-linecap="round" fill="none"/>
  </g>`:''
  return `<svg class="portrait guest-portrait" aria-hidden="true" viewBox="${box}" preserveAspectRatio="xMidYMax meet" data-pose="${mood}" data-role="${role}">
    <path d="M${x-18} ${y-15}h36v37h-36Z" fill="#f9d5c7"/>
    ${part('body')}
    <g class="guest-head" style="transform-origin:${x}px ${y}px">
      ${hair.map(({pivot:[px,py]},i)=>`<g class="guest-lock lock-${i}" style="transform-origin:${px}px ${py}px">${part('hair'+i)}${id==='miku'?extend('hair'+i):''}</g>`).join('')}
      ${part('head')}
      ${id==='alya'||id==='masha'?extend('head'):''}
      ${blink}
      ${speaker?speechLayer(id,mood):''}
    </g>
    ${speaker?`<g transform="translate(${x} ${y})">${guestGesture(id,mood)}</g>`:''}
  </svg>`
}
