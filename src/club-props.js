// Props use the midpoint between the eyes as (0,0). Only the speaker and
// dialogue portraits carry these layers.
const hand=`<path fill="url(#club-sleeve)" d="M-18 76L-14 6Q0 0 14 6L22 76Z"/>
  <path d="M-14 8L-16 -1Q0 -7 15 -2L14 9Z" fill="#fffafa"/>
  <path d="M-12 0Q-16 -14 -7 -18Q-2 -21 5 -18Q15 -15 11 -5L8 0Z" fill="url(#club-skin)" stroke="#edbeac" stroke-width="1.8"/>`
const pair=(x,y,a)=>[-1,1].map(s=>`<g transform="translate(${s*x} ${y}) rotate(${s*a})"><g class="hand">${hand}</g></g>`).join('')

const props={
  monika:`<g class="conduct" transform="translate(54 71)"><g class="hand">
    ${hand}<path d="M2 -13L5 -28Q7 -34 12 -31Q15 -30 13 -24L11 -10" stroke="#edbeac" stroke-width="1.8" fill="#ffeedb"/>
    <path d="M0 -13Q6 -18 7 -11" stroke="#edbeac" stroke-width="1.7" fill="none"/>
  </g></g>
  <g transform="translate(83 7) rotate(14)" fill="#c4ffca"><g class="note">
    <path d="M0 1V-27Q7 -18 12 -20Q12 -12 4 -15V1Z"/><ellipse cx="-4" rx="8" ry="6"/>
  </g></g>
  <g transform="translate(-72 -9) rotate(-12)" fill="#ffd4de"><g class="note second">
    <path d="M0 0V-24L20 -27V-4H16V-19L4 -17V0Z"/><ellipse cx="-4" rx="7" ry="5"/><ellipse cx="16" cy="-4" rx="7" ry="5"/>
  </g></g>`,
  sayori:`${pair(48,43,19)}
    <g class="rays" stroke="#ffe287" stroke-linecap="round" stroke-width="5">
      <path d="M-82 -25l-10 -8M-86 -14l-14 -1M-84 -4l-10 6M82 -25l10 -8M86 -14l14 -1M84 -4l10 6"/>
    </g>`,
  natsuki:`<g transform="translate(0 23) scale(.81)"><g class="cake">
    <path d="M-23 56H23L18 84H-18Z" fill="#a34a65" stroke="#85455e" stroke-width="3"/>
    <path d="M-15 60l3 22M-5 60l1 22M5 60l-1 22M15 60l-3 22" stroke="#ffacbe" stroke-width="5"/>
    <path d="M-23 59Q-32 48 -21 43Q-24 34 -10 32Q-9 22 3 20Q0 28 13 31Q25 34 20 44Q32 48 23 59Q17 65 11 60Q4 66 -3 61Q-11 66 -16 60Q-19 62 -23 59Z" fill="#fff4df" stroke="#e798a3" stroke-width="2.4"/>
    <path d="M-20 43Q-5 49 18 39M-9 32Q0 36 10 31" stroke="#f7bbbd" stroke-width="3" stroke-linecap="round" fill="none"/>
    <circle cy="26" r="8.5" fill="#e43457"/><circle cx="-3" cy="23" r="2.5" fill="#fff3ed"/>
    <path d="M0 20q1 -9 10 -10" stroke="#8bc875" stroke-width="3" fill="none"/>
    <path d="M-14 51l3 2M-3 39l3 -1M8 52l3 -3" stroke="#f07899" stroke-linecap="round" stroke-width="3"/>
    ${pair(26,79,12)}</g></g>`,
  yuri:`<g class="novel">
    <path d="M-45 26L-42 19Q-16 16 0 30Q12 18 43 18L46 29" stroke="#e0bba6" stroke-width="2" fill="#ffefdf"/>
    <path class="page-turn" fill="#fff9ef" d="M0 31Q7 17 36 11L35 33L0 42Z"/>
    <path d="M-49 22Q-22 19 0 33Q24 20 49 22L46 75L1 86L-45 75Z" fill="#583968" stroke="#362847" stroke-width="3"/>
    <path d="M-42 29Q-19 28 -5 38V76L-40 70ZM42 29Q19 28 5 38V76L40 70Z" fill="#76528a" stroke="#e3bf87" stroke-width="2"/>
    <path d="M24 38Q25 49 34 50Q25 51 24 62Q23 51 14 50Q23 49 24 38Z" fill="#ffe9a8"/>
    <path d="M-31 25L-22 27V47L-27 42L-32 45Z" fill="#ef9eaf"/>
    ${pair(47,72,14)}</g>`,
}
export function gesture(id,mood) {
  if(mood==='joy' || (id==='yuri' && ['shy','focus'].includes(mood)))
    return `<g class="gesture">${props[id]}</g>`
  if(mood==='surprise') return `<g transform="translate(${id==='sayori'?-81:85} -54) rotate(12)">
    <g class="shock" fill="#ffe59b"><path d="M-5 -14Q0 -19 5 -14L3 3H-3Z"/><circle cy="11" r="4"/></g></g>`
  if(mood==='sad') return `<g transform="translate(-42 14)"><path class="tear" d="M0 -2Q-11 12 0 13Q10 12 0 -2Z" fill="#a8e5ff" stroke="white" stroke-width="1.5"/></g>`
  if(mood==='shy') return pair(10,78,21)
  return ''
}
