import club from '../assets/club.png'
import smile from '../assets/smile.png'
import glitch from '../assets/glitch.png'
import { guestSymbols } from './guest-art.js'
import { guestImage } from './profile.js'
import { expressionSymbols, isGuest } from './expressions.js'
import { clubDefs, clubPortrait } from './club.js'
import { guestMotionDefs, guestPortrait } from './guest-motion.js'
import { kafkaDefs, kafkaPortrait } from './kafka.js'

// The original video frames stay intact. Each path is in the video's 720 × 1280 coordinates.
const shapes = {
  monika: ['club', '91 236 230 230', 'M119 280 Q116 253 123 247 Q129 239 157 245 Q173 235 187 239 Q201 235 218 245 Q244 238 252 246 Q261 253 257 279 C277 302 286 328 276 365 C281 405 313 429 314 465 H276 Q276 443 274 438 L257 411 L275 464 Q262 460 250 465 L237 429 L242 445 L244 465 H235 L230 454 L229 465 H147 L146 455 L140 465 H132 Q144 440 138 430 L127 463 Q115 460 100 464 Q111 437 122 402 L110 378 L109 390 Q94 349 98 325 Q100 303 119 280 Z M145 399 L179 406 L153 417 Z M229 399 L197 406 L224 417 Z'],
  sayori: ['club', '421 495 207 207', 'M439 611 C437 571 455 527 489 509 Q506 498 525 503 Q539 498 553 503 Q562 491 575 510 Q592 511 606 517 Q610 521 601 540 Q613 563 610 610 L607 600 Q607 613 601 618 Q599 632 605 641 L595 634 Q591 648 584 650 L583 646 Q576 657 565 653 Q564 661 558 655 Q569 667 578 702 H472 Q480 672 491 655 L483 657 L482 652 Q469 658 464 645 Q462 656 453 634 L444 642 Q450 632 449 619 L442 604 L439 611 Z'],
  natsuki: ['club', '59 734 248 216', 'M69 817 L65 817 Q71 811 74 799 Q85 769 123 773 Q150 746 183 755 Q211 746 243 774 Q281 766 293 803 L301 817 L296 816 Q297 843 270 856 Q258 887 264 914 L257 905 L250 917 L249 911 Q242 921 224 921 L233 950 H133 L142 921 Q128 922 116 911 L116 918 L109 905 L101 914 Q108 887 98 856 Q71 848 69 817 Z M83 850 L83 867 L85 867 L85 852 Z M91 854 L92 876 L95 879 L94 855 Z M273 853 L272 877 L275 874 L276 852 Z M282 851 V868 H284 V850 Z'],
  yuri: ['club', '425 746 204 204', 'M454 950 Q455 897 446 868 Q435 812 460 782 Q495 742 527 754 Q559 742 593 782 Q617 815 608 866 Q598 902 599 950 Z'],
  smile: ['smile', '91 232 234 234', 'M120 277 Q117 247 125 241 Q131 236 158 241 Q175 231 188 234 Q201 231 217 241 Q240 235 251 241 Q259 246 257 276 C275 298 286 326 275 361 C281 401 311 432 313 465 H275 Q277 444 271 436 L256 409 L274 464 Q262 460 249 465 L236 429 L241 445 L243 465 H234 L230 454 L229 465 H147 L145 455 L140 465 H133 Q144 441 139 430 L127 463 Q115 460 101 464 Q112 436 123 400 L111 377 L109 386 Q95 346 99 322 Q100 300 120 277 Z M145 399 L179 406 L153 417 Z M229 399 L197 406 L224 417 Z'],
  glitch: ['glitch','77 497 205 205','M120 529 Q118 504 125 498 H236 Q243 505 240 529 Q269 563 255 606 C263 644 287 654 289 702 H253 L239 639 L256 694 L233 692 L224 661 L239 638 L223 661 L234 702 H127 L139 662 L122 638 L138 662 L128 692 L104 694 Q117 665 122 639 L111 612 L113 630 Q83 574 120 529 Z'],
}

for (const id of ['natsuki','yuri']) {
  const [, view, path] = shapes[id]
  shapes[id+'-surprised'] = ['glitch', view, path]
}

export function addPortraits() {
  const frames = Object.entries({club, smile, glitch}).map(([key, url]) =>
    `<image id="frame-${key}" width="720" height="1280" href="${url}"/>`).join('')
  const sprites = Object.entries(shapes).map(([key, [source, view, d]]) =>
    `<clipPath id="mask-${key}"><path clip-rule="evenodd" d="${d}"/></clipPath>
    <symbol id="pose-${key}" viewBox="${view}" preserveAspectRatio="xMidYMax meet">
      <use href="#frame-${source}" clip-path="url(#mask-${key})"/>
    </symbol>`).join('')
  document.body.insertAdjacentHTML('afterbegin', `<svg class="atlas" aria-hidden="true" width="0" height="0"><defs>${frames}${sprites}${clubDefs()}${guestSymbols()}${expressionSymbols()}${guestMotionDefs()}${kafkaDefs()}</defs></svg>`)
}

export function defaultPortrait(id, mood='neutral') {
  const pose=isGuest(id)&&mood!=='neutral'?id+'-'+mood:id
  return `<svg class="portrait" aria-hidden="true" viewBox="0 0 100 100"><use href="#pose-${pose}" width="100" height="100"/></svg>`
}

export function portrait(id, mood='neutral', role='icon') {
  if (role!=='icon' || mood!=='neutral') {
    const rig=clubPortrait(id,mood,role,shapes[id]?.[1])
    if (rig) return rig
  }
  const picture=guestImage(id)
  if(!picture && id==='kafka' && role!=='icon') return kafkaPortrait(mood,role)
  if(!picture && role!=='icon' && isGuest(id)) return guestPortrait(id,mood,role)
  if(!picture) return defaultPortrait(id,mood)
  return `<svg class="portrait custom" aria-hidden="true" viewBox="0 0 100 100"><image width="100" height="100" href="${picture}"/></svg>`
}
