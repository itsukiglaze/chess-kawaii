import source from '../assets/kafka.png'

// Work in the supplied avatar's own coordinates. Static icons and the moving
// bust share a single copy of the drawing, including its transparent edges.
const box='81 -22 1140 1140'
const cuts={
  coat:'M310 1120L395 986L389 827L459 827L481 942L559 883L601 857L623 838H724L758 860L841 912L860 826H927L912 947L986 1120Z',
  head:'M80 0H1220V408L1080 435L1030 738L1090 885L969 921L917 902L915 853L856 853L850 907L766 882L723 843Q676 850 623 843L575 883L477 920L460 852L397 852L388 912L322 898H80Z',
  tail:'M184 874H410L429 954L350 1078L334 1117H184Z',
  lock:'M1014 370L1156 372L1208 795L1050 788L1032 698L1022 483Z',
  eyeL:'M431 573Q512 568 583 572L619 640Q632 702 536 707Q475 706 448 678Q434 643 431 627Z',
  eyeR:'M721 641L751 574L886 555L897 586Q901 705 822 707Q719 713 721 641Z',
  fringe:'M441 552L479 550L507 554L515 607Q490 582 474 552Q476 583 488 611Q461 587 441 552ZM555 532L573 577Q599 637 627 648L609 532L731 505L717 652Q750 631 773 532ZM854 523Q879 557 896 574L902 521Z',
}
const cover=(id,content)=>`<g clip-path="url(#kf-${id})">${content}</g>`
const both=fn=>['L','R'].map((side,i)=>fn(side,i)).join('')
const skin='#fde7e1'
const ink='#452337'
// Reconstruct the edge of the hair just behind each extended eyelash.
const wings=[
  '<path d="M395 608L431 582L438 632L446 677L413 631Z" fill="#8d4965"/><path d="M428 572Q430 637 447 678" stroke="#582739" stroke-width="6" fill="none"/>',
  '<path d="M896 581L944 605L888 670L897 619Z" fill="#924b67"/><path d="M898 561Q903 637 886 674" stroke="#582739" stroke-width="6" fill="none"/>'
]
const lids=`<path d="M435 639Q511 700 590 645M751 645Q832 699 896 632" fill="none" stroke="${ink}" stroke-linecap="round" stroke-width="16"/>`
const mouthCover=`<ellipse cx="674" cy="760" rx="88" ry="60" fill="url(#kf-skin)"/>`
const smile=`<path d="M-36 -6Q0 20 36 -6" fill="none" stroke="#924850" stroke-width="6" stroke-linecap="round"/>`
const open=`<path d="M-37 -12Q0 -21 37 -12C34 38 -35 38 -37 -12Z" fill="#923c5b" stroke="#833b4f" stroke-width="5"/>
  <path d="M-27 5Q0 -7 27 6Q0 34 -27 5" fill="#fc9ba9"/>`

function eye(side,mood) {
  const left=side==='L'
  const erase=wings[left?0:1]+cover('eye'+side,`<rect x="380" y="550" width="575" height="180" fill="url(#kf-eyes)"/>`)
  if(mood==='joy'&&!left) return ''
  const flip=left?'':'translate(1344 0) scale(-1 1)'
  let art
  if(mood==='joy'||mood==='shy') {
    const d=mood==='joy'?'M411 634L446 637Q511 583 598 655Q513 617 451 660Z':'M421 629L452 638Q506 673 589 630Q528 696 450 657Z'
    art=`<path d="${d}" fill="${ink}"/>`
  }else{
    const wide=mood==='surprise',sad=mood==='sad'
    const upper=wide?'M437 625Q494 529 594 616':sad?'M437 643Q490 635 587 591':'M430 591Q511 614 596 637'
    const lower=wide?'Q613 709 515 707Q438 706 437 625Z':sad?'Q613 698 538 701Q468 700 437 643Z':'Q599 705 521 694Q446 689 430 591Z'
    const r=wide?42:sad?52:49
    const cx=wide?526:sad?521:535
    const cy=wide?640:sad?664:655
    art=`<clipPath id="kf-iris-${mood}-${side}"><path d="${upper+lower}"/></clipPath>
      <g clip-path="url(#kf-iris-${mood}-${side})">
        <path d="${upper+lower}" fill="#fffafd"/>
        <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r+7}" fill="url(#kf-berry)" stroke="#61283f" stroke-width="7"/>
        <ellipse cx="${cx+19}" cy="${cy-15}" rx="13" ry="9" fill="#fff"/>
        <circle cx="${cx-17}" cy="${cy+22}" r="6" fill="#ffdaea"/>
      </g>
      <path d="${upper}" fill="none" stroke="${ink}" stroke-linecap="round" stroke-width="19"/>
      <path d="M440 ${wide?621:sad?640:594}l-28 -15 12 23 23 7Z" fill="${ink}"/>`
  }
  return erase+`<g transform="${flip}">${art}</g>`
}

function pose(mood) {
  if(mood==='neutral')return ''
  const blush=mood==='shy'||mood==='surprise'
  const mouth={
    joy:open, shy:smile,
    surprise:'<ellipse rx="21" ry="28" fill="#bb6178" stroke="#853c54" stroke-width="5"/>',
    focus:'<path d="M-17 1Q4 -4 20 1" fill="none" stroke="#984c57" stroke-width="6" stroke-linecap="round"/>',
    sad:'<path d="M-32 7Q-15 -7 -3 0Q18 -8 32 7" fill="none" stroke="#984c57" stroke-width="6" stroke-linecap="round"/>',
  }[mood]
  return `${both(side=>eye(side,mood))}
    ${mouthCover}
    ${cover('fringe','<use href="#kf-source"/>')}
    ${blush?'<ellipse cx="667" cy="719" rx="215" ry="42" fill="url(#kf-blush)"/><path d="M510 705l-10 32M540 702l-10 32M568 701l-9 32M800 702l-9 31M829 708l-10 31M853 706l-9 30" stroke="#ee8d9d" opacity=".85" stroke-width="5"/>':''}
    ${mood==='sad'?'<path fill="#b8effc" stroke="#93b2cb" stroke-width="4" d="M863 684Q823 739 855 744Q894 751 863 684Z"/><circle cx="856" cy="720" r="7" fill="white"/>':''}
    <g transform="translate(674 760)">${mouth}</g>`
}

export function kafkaDefs(){
  const masks=Object.entries(cuts).map(([id,d])=>`<clipPath id="kf-${id}"><path d="${d}"/></clipPath>`).join('')
  const poses=['neutral','joy','shy','focus','surprise','sad'].map(mood=>
    `<symbol id="pose-kafka${mood==='neutral'?'':'-'+mood}" viewBox="${box}"><use href="#kf-source"/>${pose(mood)}</symbol>`).join('')
  return `<image id="kf-source" width="1312" height="1199" href="${source}"/>
    <linearGradient id="kf-eyes" x2="0" y2="1"><stop stop-color="#fde4e0"/><stop offset=".65" stop-color="#fce5df"/><stop offset=".9" stop-color="#fcdbd6"/></linearGradient>
    <radialGradient id="kf-skin"><stop offset=".7" stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity="0"/></radialGradient>
    <radialGradient id="kf-blush"><stop stop-color="#ff7b93" stop-opacity=".75"/><stop offset="1" stop-color="#ff7b93" stop-opacity="0"/></radialGradient>
    <linearGradient id="kf-berry" x2="0" y2="1"><stop stop-color="#562137"/><stop offset=".55" stop-color="#a44a73"/><stop offset="1" stop-color="#ffabbd"/></linearGradient>
    <linearGradient id="kf-gold" x2=".85" y2=".3"><stop stop-color="#fca553"/><stop offset=".5" stop-color="#fff8bd"/><stop offset="1" stop-color="#ec9c49"/></linearGradient>
    <clipPath id="kf-lenses"><ellipse cx="554" cy="251" rx="93" ry="87"/><ellipse cx="796" cy="253" rx="93" ry="88"/></clipPath>
    ${masks}${poses}`
}

// The glove is the pivot of the strings. The queen swings on its own
// suspension point, trailing the hand when it changes direction.
const puppet=`<g class="guest-gesture" stroke-linejoin="round" stroke-linecap="round">
  <g class="thread-arm"><g class="thread-tug">
    <g class="silk">
      <path d="M925 838Q637 1035 322 825L163 1011M925 838Q683 875 322 825L189 754M1018 925Q638 1025 322 825" stroke="#ff145d" stroke-width="19" opacity=".6" fill="none"/>
      <path d="M925 838Q637 1035 322 825L163 1011M925 838Q683 875 322 825L189 754M1018 925Q638 1025 322 825" stroke="#ff92b0" stroke-width="6" fill="none"/>
      <g transform="translate(322 825)">
        <g class="gold-queen" fill="url(#kf-gold)" stroke="#743244" stroke-width="9">
          <path d="M-75 60L-40 76L-42 27L-15 68L0 0L15 68L42 27L40 76L75 60L48 110H-48Z"/>
          <path d="M-38 110Q-30 147 -57 171H57Q30 147 38 110Z"/>
          <rect x="-56" y="98" width="112" height="23" rx="11"/>
          <path d="M-59 167H59L74 195Q0 208 -74 195Z"/>
          ${[[-75,53],[-43,23],[0,0],[43,23],[75,53]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="14"/>`).join('')}
          <path d="M0 93L13 109L0 125L-13 109Z" fill="#cc305b" stroke-width="5"/>
        </g>
      </g>
    </g>
    <g stroke="#351c36" stroke-width="10">
      <path fill="#473341" d="M847 1158L927 940L1047 963L1109 1158Z"/>
      <path fill="#7d415f" d="M888 1052L917 949L1050 945L1080 1053L990 1021Z"/>
      <path fill="#a93d68" d="M928 974Q877 941 883 882L905 816C931 777 954 808 942 842L937 867Q961 834 984 847Q1006 829 1026 855Q1053 854 1058 896L1047 941L1018 984Z"/>
      <path d="M940 870Q997 843 999 878Q1021 873 1023 908M999 875L992 895M904 883Q961 875 973 902Q981 931 935 924" fill="none"/>
      <path d="M909 980Q985 1021 1040 970L1044 1015Q977 1062 896 1011Z" fill="url(#kf-gold)"/>
      <path d="M980 976L1005 1006L980 1041L953 1006Z" fill="#e70961"/>
      <path d="M899 842L942 851" stroke="#ff88b1" stroke-width="9"/>
    </g>
  </g></g>
  <g class="queen-lights" fill="#fff6b8" stroke="#ffcb67" stroke-width="4">
    <path d="M216 736Q218 774 248 778Q220 785 216 823Q211 785 185 778Q210 773 216 736ZM459 884Q462 917 485 922Q463 925 459 957Q455 926 433 922Q455 917 459 884Z"/>
  </g>
</g>`

const blink=`<g class="guest-blink">
  <g>
    ${wings.join('')}
    ${both(side=>cover('eye'+side,`<path d="M390 550H944V710H390Z" fill="url(#kf-eyes)"/>`))}
    ${cover('fringe','<use href="#kf-source"/>')}
  </g>
  ${lids}
</g>`

export function kafkaPortrait(mood,role) {
  const speaker=role==='speaker'
  const face=`<use href="#pose-kafka${mood==='neutral'?'':'-'+mood}" x="81" y="-22" width="1140" height="1140"/>`
  const lips=['sad','focus'].includes(mood)?'<path d="M-20 6Q0 -6 20 6" fill="none" stroke="#8d4050" stroke-width="5"/>':smile
  return `<svg class="portrait guest-portrait kafka-portrait" viewBox="${box}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" data-role="${role}" data-pose="${mood}">
    <g class="guest-lock" style="transform-origin:375px 899px">${cover('tail',face)}</g>
    <path d="M619 804H727V864H619Z" fill="#f6c9c3"/>
    ${cover('coat',face)}
    <g class="guest-head" style="transform-origin:674px 838px">
      <g class="guest-lock lock-1" style="transform-origin:1046px 458px">${cover('lock',face)}</g>
      ${cover('head',face)}
      ${mood==='neutral'?blink:''}
      <g transform="translate(439 793)"><g class="pearl">
        <path d="M0 0V37" stroke="#ffdf9a" stroke-width="7"/><path d="M0 19L19 47L0 74L-19 47Z" stroke="#7b4551" stroke-width="5" fill="url(#kf-gold)"/>
      </g></g>
      ${cover('lenses','<path class="lens-light" fill="#ffecdb" opacity=".45" d="M265 344L374 157H439L331 344ZM350 344L462 157H480L368 344Z"/>')}
      ${speaker?`<g class="guest-speech" opacity="0">${mouthCover}
        <g transform="translate(674 760)"><g class="lips">${lips}</g><g class="syllable" opacity="0">${open}</g></g>
      </g>`:''}
    </g>
    ${speaker&&mood==='joy'?puppet:''}
  </svg>`
}
