// Hand and prop positions are relative to the chin. Mirrored hands use
// separate local origins so the fingers meet in the middle of the heart.
const pair=art=>[1,-1].map(s=>`<g transform="scale(${s} 1)">${art}</g>`).join('')
const glint=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">
  <path class="guest-glint" d="M0 -33Q4 -5 24 0Q4 5 0 33Q-4 5 -24 0Q-4 -5 0 -33Z" fill="#ffe28a" stroke="#fff8df" stroke-width="5"/>
</g>`
const cuff=`<path d="M-162 170L-113 64L-50 95L-82 170" fill="#bba19d" stroke="#866066"/>
  <path d="M-121 76L-109 52L-43 86L-53 108Z" stroke="#967276" fill="#fff9f4"/>
  <path d="M-132 114L-74 139" stroke="#e6cec4" stroke-width="8"/>`
const heart=`<path d="M0 -9C-35 -47 -67 3 0 43C67 3 35 -47 0 -9Z" fill="#f25d83" stroke="#bc4169"/>
  <path d="M-26 -3Q-23 -11 -16 -10" stroke="#ffece8" stroke-width="7" fill="none"/>`

const alya=`${pair(`<g class="heart-hand">
    ${cuff}
    <path fill="#ffeadc" stroke="#c4847b" d="M-108 56Q-110 37 -95 32Q-96 17 -82 15Q-80 2 -67 1C-48 -25 -16 -19 0 5Q5 17 -5 20Q-10 22 -16 15C-40 -5 -62 20 -38 43L-3 72Q4 79 0 87Q-6 94 -19 88L-40 79Q-52 92 -69 86Z"/>
    <path fill="none" stroke="#e8a28e" d="M-96 32L-85 33M-82 15L-73 18M-40 79L-53 69"/>
  </g>`)}
  <g transform="translate(0 27)"><g class="hand-heart">${heart}</g></g>
  ${glint(150,-38,.89)}${glint(-149,14,.65)}`

const masha=`<g class="teatime">
    ${pair(`<g transform="translate(0 23)">${cuff}</g>`)}
    <path d="M-79 5C-151 -15 -125 67 -66 58" fill="none" stroke="#9e6660" stroke-width="23"/>
    <path d="M-79 5C-151 -15 -125 67 -66 58" fill="none" stroke="#ffefdb" stroke-width="13"/>
    <path d="M-133 88Q-93 122 0 119Q93 122 133 88Z" fill="#e0a38c" stroke="#a25f60"/>
    <ellipse cy="86" rx="133" ry="17" fill="#fff4e3" stroke="#c88668"/>
    <path d="M-88 3Q-85 70 -41 79L-37 89H37L41 79Q85 70 88 3Z" fill="#fff8ec" stroke="#ac645a"/>
    <path d="M-80 34Q0 56 80 34M-40 79Q0 86 40 79" stroke="#edb15e" fill="none"/>
    <ellipse cy="3" rx="88" ry="17" fill="#fff5e6" stroke="#cf8659"/>
    <ellipse cy="6" rx="76" ry="10" fill="#b95924" stroke="none"/>
    <path d="M-50 5Q-33 1 -9 2" stroke="#ffd683" fill="none"/>
    <g transform="translate(0 47)">
      ${[0,72,144,216,288].map(a=>`<ellipse cy="-13" rx="10" ry="13" transform="rotate(${a})" stroke="none" fill="#f78991"/>`).join('')}
      <circle r="8" fill="#ffed99" stroke="#c96754" stroke-width="3"/>
    </g>
    ${pair(`<path fill="#ffecdc" stroke="#c68679" d="M-112 83Q-123 74 -118 57Q-106 34 -82 46L-57 61Q-50 71 -60 76Q-46 83 -58 91Q-52 98 -65 103Q-93 103 -112 83Z"/>
      <path d="M-60 76L-77 68M-58 91L-78 82" fill="none" stroke="#e6ad96"/>`)}
    <g fill="none" stroke="#fff9f5" stroke-width="10" stroke-opacity=".86">
      <path class="vapour" d="M-51 -22C-92 -52 -27 -66 -62 -98"/>
      <path class="vapour second" d="M47 -23C16 -57 75 -63 42 -110"/>
    </g>
  </g>`

const note=`<path d="M0 0V-66Q17 -50 32 -49Q49 -37 28 -14Q31 -30 10 -33L10 0Q5 26 -22 17Q-42 -3 -6 -10Z" stroke="#376375" fill="#99fff1"/>`
const miku=`<g transform="translate(-144 65)">
    <g class="mic-hand">
      <path d="M-86 114L-40 12L15 36L-8 114" fill="#485266" stroke="#38354d"/>
      <path d="M-52 27L-40 0L24 28L15 56Z" stroke="#406070" fill="#71e6db"/>
      <g transform="rotate(29)">
        <path d="M-25 -80H25L16 39Q0 47 -16 39Z" fill="#4d4a5b" stroke="#322e43"/>
        <path d="M-25 -60H25" stroke="#6fecda" stroke-width="11"/>
        <path d="M-6 -38V-27" stroke="#fc6197" stroke-width="11"/>
        <circle cy="-102" r="45" fill="#675f75" stroke="#393347"/>
        <path d="M-39 -118Q-4 -103 39 -118M-41 -98Q-4 -84 41 -98M-30 -78Q-4 -67 30 -78M-19 -138Q-31 -103 -18 -67M0 -144V-64M19 -138Q31 -103 18 -67" fill="none" stroke="#474052"/>
        <path d="M-45 -108Q0 -96 45 -108" fill="none" stroke="#6ce5df" stroke-width="10"/>
        <path d="M-25 -129L-16 -134" opacity=".85" stroke="#fffcfd" stroke-width="8"/>
      </g>
      <path fill="#ffe9dc" stroke="#ba8379" d="M-40 0Q-44 -27 -18 -35L11 -23Q29 -22 30 -13Q38 -6 31 5Q36 17 24 22Q27 31 13 35Q-6 34 -40 0Z"/>
      <path d="M30 -10L4 -20M31 5L5 -4M24 22L0 11" stroke="#e5a18d" fill="none"/>
    </g>
  </g>
  <g transform="translate(183 -22) rotate(17)"><g class="concert-note">${note}</g></g>
  <g transform="translate(-209 -72) rotate(-12) scale(.75)"><g class="concert-note second">${note}</g></g>
  ${glint(107,6,.6)}`
const teto=`<g transform="translate(105 42)">
    <g class="bread-hand">
      <path d="M5 100L-10 35L48 1L98 105" fill="#5e515e" stroke="#463444"/>
      <path d="M-20 37L47 -3L62 22L-7 64Z" fill="#ff7690" stroke="#754652"/>
      <g transform="rotate(31)">
        <path d="M-45 -126C-40 -237 43 -225 47 -126Q55 -46 40 85C27 160 -38 147 -41 93Z" stroke="#8e4d32" fill="#e8933b"/>
        <path d="M-38 -107Q-36 -182 -4 -192Q26 -203 35 -129Q42 -85 33 0H-34Z" fill="#ffbf5c" stroke="none"/>
        ${[-136,-80,-24,32].map(y=>`<path transform="translate(0 ${y})" d="M-32 11Q-27 -16 31 -22Q20 6 -32 11Z" fill="#fff0b4" stroke="#c16a2f" stroke-width="4"/>`).join('')}
        <path d="M-18 -165L-8 -174M17 -116L22 -119M-29 -41L-23 -45" stroke="#fff1b3" stroke-width="7"/>
      </g>
      <path d="M50 5Q50 -30 22 -38Q-2 -38 -24 -14Q-34 -4 -27 4Q-37 16 -22 23Q-26 35 -12 39Q-6 52 14 44Q45 31 50 5Z" stroke="#be7b72" fill="#ffecdf"/>
      <path d="M-27 4L-1 -11M-22 23L1 8M-12 39L9 24" fill="none" stroke="#e5a18d"/>
    </g>
  </g>
  ${glint(259,-117,.72)}${glint(120,-51,.58)}${glint(-160,-46,.79)}`

const props={alya,masha,miku,teto}
export function guestGesture(id,mood) {
  const show=mood==='joy'||mood==='shy'||(id==='masha'&&mood==='sad')
  if(!show) return ''
  const lower=mood==='joy'?0:id==='alya'?19:34
  return `<g transform="translate(0 ${lower})" stroke-width="5.4" stroke-linejoin="round" stroke-linecap="round">
    <g class="guest-gesture">${props[id]}</g>
  </g>`
}
