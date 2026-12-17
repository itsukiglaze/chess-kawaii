// Original vector pieces. The artwork uses the square itself as its viewBox.
const white = {
  ink: '#23242e', body: '#fffdf6', shadow: '#c6cbd3', light: '#fff',
  detail: '#292934',
}
const black = {
  ink: '#15151f', body: '#353542', shadow: '#21212d', light: '#535565',
  detail: '#f6f2e5',
}

function draw(kind, { ink, body, shadow, light, detail }) {
  const fill = (d, color) => d ? `<path fill="${color}" d="${d}"/>` : ''
  const line = (d, color = detail, width = 3.7) =>
    `<path fill="none" stroke="${color}" stroke-width="${width}" d="${d}"/>`
  const carve = (d, shade = '', shine = '') =>
    fill(d, body) + fill(shade, shadow) + fill(shine, light) + line(d, ink, 4.4)
  const ball = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${body}" stroke="${ink}" stroke-width="4"/>`

  // All the pieces share a flared foot and a raised rim.
  const foot = (width = 1, curved = false) => `<g transform="translate(50 0) scale(${width} 1) translate(-50 0)">` +
    carve('M26 74H74C81 76 85 82 85 88Q85 90 83 90H17Q15 90 15 88C15 82 19 76 26 74Z',
          'M62 74H74Q85 77 85 90H16V85H73Q73 79 62 74Z',
          'M25 78H53L49 82H22Z') +
    (curved ? '' : line('M27 74H73', detail, 3.4)) + '</g>'
  const band = () =>
    carve('M25 62Q50 53 75 62L74 69Q74 73 78 76Q50 70 22 76Q26 72 26 69Z',
          'M62 59L75 62Q73 72 78 76L66 73Z') +
    line('M27 63Q50 55 73 63M25 76Q50 71 75 76', detail, 3.4)

  switch (kind) {
    case 'P':
      return carve(
        'M29 76Q41 67 41 52A16.5 16.5 0 1 1 59 52Q59 67 71 76Z',
        'M54 22A16.5 16.5 0 0 1 59 52Q59 67 71 76H54Q51 66 52 49Q69 39 54 22Z',
        'M39 38Q39 28 50 27Q43 32 44 38Z',
      ) + foot(.8)
    case 'R':
      return carve(
        'M18 18H32V29H42V18H58V29H68V18H82V40L71 49Q70 64 76 76H24Q30 64 29 49L18 40Z',
        'M73 18H82V40L71 49Q70 64 76 76H63L60 49L66 44H23L18 40H73Z',
        'M34 51H39L37 69H30Z',
      ) + line('M21 40H79M30 49H70') + foot(.97)
    case 'B':
      return ball(50, 16, 7.3) +
        carve(
          'M39 66C9 53 31 33 50 20C69 33 91 53 61 66Z',
          'M50 20C69 33 91 53 61 66H48C73 50 59 34 50 20Z',
          'M32 50Q32 42 45 32Q38 42 38 50Z',
        ) +
        line('M66 34L51 49', detail, 5.6) +
        carve(
          'M31 62H69Q75 62 75 67Q75 72 69 72L74 76H26L31 72Q25 72 25 67Q25 62 31 62Z',
          'M60 62H69Q75 62 75 67Q75 72 69 72L74 76H63Q68 69 60 62Z',
        ) + line('M31 63H69', detail, 3.5) + foot(.96)
    case 'N':
      return carve(
        'M23 76Q26 64 42 54Q50 48 52 44Q44 51 33 51L26 58Q22 62 18 58L13 52Q11 49 14 44L29 24L28 12Q35 13 40 19L50 12L51 20Q74 24 82 44L75 43Q86 55 86 68L78 64L79 76Z',
        'M50 20Q74 24 82 44L75 43Q86 55 86 68L78 64L79 76H54Q69 55 55 37Q56 47 42 54Q50 48 52 44Q44 51 33 51L26 58L22 60L19 55L30 45Q51 42 49 28L39 22Z',
        'M29 71Q48 53 53 49Q48 62 39 71Z',
      ) + fill('M31 34Q34 29 43 29L38 35Q33 38 31 34Z', detail) +
        line('M20 48L21 47', detail, 4) +
        line('M42 54Q54 47 54 40M48 25Q69 35 69 65', detail, 3.5) +
        foot()
    case 'Q':
      return carve(
        'M26 63L13 31Q36 59 30 19Q43 60 50 13Q57 60 70 19Q64 59 87 31L74 63Z',
        'M67 42Q76 45 87 31L74 63L62 59Z',
        'M21 41Q26 45 30 45L34 58L29 59Z',
      ) + ball(13, 30, 5.3) + ball(30, 19, 5.6) + ball(50, 13, 6) +
        ball(70, 19, 5.6) + ball(87, 30, 5.3) +
        fill('M50 41L55 48L50 54L45 48Z', detail) +
        foot(1, true) + band()
    case 'K':
      return carve('M45 8H55V15H63V24H55V39H45V24H37V15H45Z') +
        carve(
          'M26 64C-5 31 31 18 50 38C69 18 105 31 74 64Z',
          'M50 38C69 18 105 31 74 64H61Q87 21 50 38Z',
          'M22 47Q18 32 34 35Q26 37 27 47Z',
        ) + foot(1.04, true) + band() + line('M50 38V59', detail, 4)
    default:
      return ''
  }
}

const pieces = new Map()
export function pieceSvg(code) {
  if (!pieces.has(code)) {
    const paths = draw(code[1], code[0] === 'w' ? white : black)
    pieces.set(code, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${paths}</svg>`)
  }
  return pieces.get(code)
}
