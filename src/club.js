import { gesture } from './club-props.js'

// Anchor points and cut lines are in the 720×1280 club frame. Keep the
// uniform anchored to the bottom when a coach turns her head or nods.
const cast = {
  monika: {
    eye:[188,368,32], size:1.05, ink:'#374d2f', iris:['#4f8a3f','#aeec75','#edffca'],
    head:'M90 230H287V357L273 380L258 405L237 432L246 466H233L221 439L230 409L228 399Q190 415 148 400L157 437L142 467H128L139 430L111 392H90Z',
    body:'M144 465L152 422L175 414L177 402H199L201 414L223 422L231 465Z',
    face:'M131 356L135 345L142 350L142 339L152 349L152 342Q161 349 170 350L169 337L181 355L181 349L205 353L199 341Q210 350 224 349L218 344L238 350L236 344L246 353L240 379L228 393L238 387L231 400Q190 414 146 400L138 388L147 393Z',
  },
  sayori: {
    eye:[524,610,28], size:.98, ink:'#28496a', iris:['#4596d8','#9ddcfe','#eaf8ff'],
    head:'M439 609Q434 562 459 533L488 501L550 499Q597 514 604 549L611 610L605 601L604 620L611 645L581 655L556 657L536 646H511L494 658L456 649L435 637L444 620L443 599Z',
    body:'M466 703L482 661L513 654L514 640H534L536 654L565 661L582 703Z',
    face:'M474 604Q478 589 503 585Q509 605 524 609V604Q535 611 544 586Q567 590 576 605L572 620L561 636L577 630L573 636Q524 658 473 636L469 630L487 637Z',
  },
  natsuki: {
    eye:[183,865,30], size:.97, ink:'#72334e', iris:['#e36892','#ffb4ce','#ffe5ef'],
    head:'M124 752H241L265 784L269 847L274 921H225Q218 910 201 910L193 904H172L166 910Q147 912 141 921H94L99 850L102 792Z',
    body:'M130 951L142 918L171 909V897H195V909L224 919L236 951Z',
    face:'M133 866L155 860L166 856L189 846L180 854Q198 844 210 825L233 859L229 883L224 889L227 888L224 896Q182 911 141 896L138 888L141 889Z',
  },
  yuri: {
    eye:[526,864,29], size:.99, ink:'#4d3259', iris:['#9960a4','#dfaadf','#fae0fb'],
    head:'M432 747H620V879L592 906L579 916L552 901L520 903L495 900L464 909L451 870Z',
    body:'M443 958V848H464L481 893L516 896H539L574 892L588 852H611V958Z',
    face:'M473 850L500 830Q511 864 542 868Q537 852 537 833Q556 850 580 853L577 878L566 889L573 885V894Q530 912 488 896L479 884L486 889L474 869Z',
  },
}

const cut = (id,d) => `<clipPath id="club-${id}"><path d="${d}"/></clipPath>`
const frame = (id,part) => `<g clip-path="url(#mask-${id})"><use href="#frame-club" clip-path="url(#club-${id}-${part})"/></g>`

export function clubDefs() {
  return `
    <linearGradient id="club-skin" x2="0" y2="1"><stop stop-color="#ffeadc"/><stop offset=".65" stop-color="#fff2e1"/><stop offset="1" stop-color="#fff7e9"/></linearGradient>
    <radialGradient id="club-cheek"><stop stop-color="#ff8795"/><stop offset="1" stop-color="#ff9797" stop-opacity="0"/></radialGradient>
    <linearGradient id="club-tie" x2="0" y2="1"><stop stop-color="#fb4663"/><stop offset="1" stop-color="#b60f36"/></linearGradient>
    <linearGradient id="club-sleeve" x2="0" y2="1"><stop stop-color="#c297a7"/><stop offset="1" stop-color="#8b667a"/></linearGradient>
    ${cut('eye','M-17 -5Q-11 -20 3 -16Q13 -15 16 -9L16 7Q11 19 -3 17Q-17 15 -17 -5Z')}
    ${cut('monika-tail','M266 335L322 348V466H279L254 389Z')}
    ${cut('natsuki-left','M59 769H130L105 854L102 896H60Z')}
    ${cut('natsuki-right','M307 769H236L261 854L264 896H307Z')}
    ${Object.entries(cast).map(([id,c])=>`
      ${cut(id+'-head',c.head)}${cut(id+'-body',c.body)}${cut(id+'-face',c.face)}
      <linearGradient id="iris-${id}" x2="0" y2="1">
        <stop stop-color="${c.ink}"/><stop offset=".32" stop-color="${c.iris[0]}"/>
        <stop offset=".74" stop-color="${c.iris[1]}"/><stop offset="1" stop-color="${c.iris[2]}"/>
      </linearGradient>`).join('')}`
}

function eye(id, mood, side) {
  const c=cast[id], s=side*c.size
  const shut=mood==='joy' && (id==='sayori' || (id==='monika' && side===1) || (id==='natsuki'&&side===-1))
  const angle=({focus:13, sad:-14, shy:-6, surprise:3}[mood]??(id==='natsuki'?7:0))
  const gaze=mood==='shy' ? side*(id==='yuri'?5:-5) : 0
  const radius=mood==='surprise'?10:13
  const closed=`<path d="M-16 4Q-2 -9 14 2" stroke="${c.ink}" stroke-width="5.5" stroke-linecap="round" fill="none"/>`
  // Each pair is mirrored at the bridge of the nose. Correct the catchlight
  // and sideways glance so both pupils still look at the same point.
  return `<g transform="translate(${side*c.eye[2]} 0) scale(${-s} ${c.size}) rotate(${angle})">
    ${shut ? closed : `<g class="lids-up">
      <g clip-path="url(#club-eye)">
        <path fill="#fffdfa" d="M-20 -20H20V20H-20Z"/>
        <g transform="translate(${gaze} ${mood==='shy'||mood==='focus'?4:0})">
          <g class="pupil" style="--look:${side*3}px">
            <ellipse rx="${radius}" ry="${radius+4}" cx="1" cy="1" fill="url(#iris-${id})"/>
            <ellipse rx="${radius*.74}" ry="4.2" cx="1" cy="${radius*.8}" fill="#fff" opacity=".27"/>
            <circle cx="${side*4}" cy="-10" r="3.3" fill="white"/>
            <circle cx="${-side*6}" cy="-6" r="1.4" fill="white" opacity=".9"/>
          </g>
        </g>
      </g>
      <path d="M-16 7Q-19 1 -20 -6L-23 -10L-18 -9Q-7 -26 12 -17Q16 -15 16 -11Q2 -18 -10 -11Q-17 -7 -16 7Z" fill="${c.ink}"/>
      ${mood==='sad'?'<path d="M-15 10Q-7 14 4 14Q1 18 -6 17Q-18 18 -15 10" fill="#a0d8ed" stroke="#fff" stroke-width="2"/>':''}
    </g>
    <g class="lids-down">${closed}</g>`}
  </g>`
}

const mouths={
  neutral:'M-6 -1Q0 4 6 -1', focus:'M-6 1Q0 -1 6 1', shy:'M-5 0Q0 4 5 0',
  sad:'M-6 2Q0 -4 6 2', surprise:'M-4 0a4 5 0 1 0 8 0a4 5 0 1 0-8 0',
  joy:'M-9 -3Q0 -1 9 -3Q7 8 0 8Q-7 8 -9 -3Z',
}
function face(id, mood) {
  const c=cast[id], [x,y,dx]=c.eye
  const blushing=mood==='shy'||mood==='joy'
  const pout=id==='natsuki'&&(mood==='shy'||mood==='focus')
  const open=mood==='surprise'||mood==='joy'
  return `<g clip-path="url(#club-${id}-face)">
    <path d="${c.face}" fill="url(#club-skin)" stroke="#ffeddd" stroke-width="2"/>
    <g transform="translate(${x} ${y})">
      ${[-1,1].map(side=>`<g transform="translate(${side*(dx+4)} 16)" opacity="${blushing?1:.4}">
        <ellipse class="cheek" fill="url(#club-cheek)" rx="22" ry="11" opacity="${blushing?.83:.62}"/>
        ${blushing?'<path stroke="#ed8585" d="M-6 2l2 -5M0 2l2 -5M6 2l2 -5" stroke-width="1.6" stroke-linecap="round"/>':''}
      </g>`).join('')}
      ${eye(id,mood,-1)}${eye(id,mood,1)}
      <g transform="translate(0 ${id==='monika'?26:23})">
        <g class="lips" stroke="#b56a65" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="${open?'#ffae9d':'none'}">
          <path d="${pout?'M-8 1Q-4 -3 0 1Q4 -3 8 1':mouths[mood]}"/>
          ${mood==='joy'&&id==='natsuki'?'<path d="M-7 -2l5 1 -3 5Z" fill="#fff" stroke="none"/>':''}
        </g>
        <g class="syllable">
          <path d="M-8 -3Q-8 -6 0 -5Q8 -6 8 -3Q7 7 0 7Q-7 7 -8 -3" fill="#bb6369"/>
          <ellipse cy="3.2" rx="5.2" ry="2.8" fill="#ffb3ac"/>
        </g>
      </g>
    </g>
  </g>`
}

function hair(id) {
  if (id==='natsuki') return ['left','right'].map(side=>`
    <g class="bunch ${side}">${frame(id,side)}</g>`).join('')
  if (id==='monika') return `<g class="ponytail">${frame(id,'tail')}</g>`
  return ''
}
const bow=`<g class="ribbon" fill="url(#club-tie)">
  <path d="M572 513Q556 487 552 501Q541 533 552 531L573 526Q592 553 600 545Q620 514 600 513Z"/>
  <path d="M573 521L584 518L579 525L585 534L574 526L563 527L568 519L565 513Z" fill="#a8163a"/>
  <rect x="564" y="511" width="17" height="16" rx="6" transform="rotate(22 573 519)"/>
  <path d="M554 508q1 -6 5 -6" fill="none" stroke="#ff91a2" stroke-width="3.4" stroke-linecap="round"/>
</g>`

export function clubPortrait(id, mood, role, box) {
  const c=cast[id]
  if(!c) return ''
  const [x,y]=c.eye
  return `<svg class="portrait club-portrait" aria-hidden="true" viewBox="${box}" preserveAspectRatio="xMidYMax meet" data-pose="${mood}" data-role="${role}">
    ${id==='monika'?'<path fill="#eaf1ff" d="M127 383Q120 418 99 465L129 464L148 400ZM248 384L277 465L249 463L232 406Z"/>':''}
    <path fill="#ffdbc7" d="M${x-9} ${y+26}h18v21h-18Z"/>
    ${frame(id,'body')}
    <g class="club-head" style="transform-origin:${x}px ${y+34}px">
      ${hair(id)}
      ${frame(id,'head')}
      ${face(id,mood)}
      ${id==='sayori'?bow:''}
    </g>
    ${role==='speaker'?`<g transform="translate(${x} ${y})">${gesture(id,mood)}</g>`:''}
  </svg>`
}
