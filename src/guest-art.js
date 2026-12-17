// Original vector portraits for the four visiting coaches.
const path = (color, d) => `<path fill="${color}" d="${d}"/>`
const oval = (color, x, y, rx, ry = rx) =>
  `<ellipse fill="${color}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`
const group = (transform, art) => `<g transform="${transform}">${art}</g>`
const both = art => art + group('translate(100 0) scale(-1 1)', art)
const gradient = (id, shades) =>
  `<linearGradient id="${id}" x1="0%" x2="0%" y1="0%" y2="100%">` +
  shades.map((color, i) => `<stop offset="${i / (shades.length - 1)}" stop-color="${color}"/>`).join('') +
  '</linearGradient>'
const star = (x, y, size, color, angle = 0) => group(
  `translate(${x} ${y}) rotate(${angle}) scale(${size})`,
  path(color, 'M0-1 .31-.4 .98-.3 .49.16 .6.84 0 .53-.6.84-.49.16-.98-.3-.31-.4Z')
)

const cream = '#fffaf0'
const rose = '#e98b88'
const skin = path('#ffdabd', 'M45 71H55V84L50 90 45 84Z') +
  both(oval('#ffddc5', 22, 59, 4.5, 5.2)) +
  path('url(#guest-skin)', 'M21 49C21 25 79 25 79 49L77 62Q76 70 69 72L53 76Q50 77 47 76L31 72Q24 70 23 62Z') +
  both(oval('#ffd8c8', 29, 66, 5.3, 2))

function eyes(id, lash, shape, brow, wink = false) {
  const eye = path('#fffefd', 'M26 56Q33 48 43 54Q46 57 43 64Q36 69 29 64Z') +
    oval(`url(#guest-${id}-iris)`, 36, 59, 6.7, 7.2) +
    path('#ffffff61', 'M29.9 61Q36 57 42.1 61Q40 67 35 66Q31 66 29.9 61') +
    oval('#fff', 33, 54.7, 1.65, 1.1) + oval('#fff', 36.8, 54, .78) +
    path(lash, shape) + path(lash, brow)
  return wink ? eye + path(lash, 'M56 60Q63 51 75 57L71 58 74 60Q65 57 56 62Z M58 49Q64 44 70 49Q64 46 58 50Z') : both(eye)
}

function vera(hair) {
  const shade = '#363765'
  return path(shade, 'M10 73Q9 16 47 6Q83 6 89 75Q50 83 10 73Z') +
    path('#555786', 'M23 100Q27 81 45 78H55Q73 81 77 100Z') +
    both(path('#343966', 'M23 100L29 87L31 100M39 80L34 88L39 89L36 92L44 100H50L46 80Z')) +
    path(cream, 'M40 80L50 100 60 80 53 78H47Z') +
    skin +
    both(path('#d8e0fa', 'M50 85L42 90L40 80L45 78Z')) +
    path('#df9d41', 'M48 85H52L54 100H46Z') +
    star(50, 87, 4, '#ffda7c') +
    eyes('vera', '#704738', 'M24 51Q30 52 34 51Q43 50 45 56Q37 51 29 56L28 62Q27 55 24 51Z', 'M27 47Q36 45 43 48L43 49Q34 46 27 47Z') +
    path('#cd8270', 'M47 70Q50 70.6 53 70Q50 72 47 70Z') +
    path(hair, 'M10 73L8 55L7 59C4 25 24 3 48 4C78 2 95 29 92 58L91 54L89 75L72 78Q78 65 75 44L73 46L55 45Q53 42 53 39L52 45L34 45L33 40L31 45L24 45Q22 64 28 77Z') +
    both(path('#41426e', 'M10 73Q10 34 26 22Q14 41 16 74L14 69L14 74Z M23 75Q18 56 23 43L24 55Q24 68 28 77Z')) +
    path('#6b70a9', 'M27 42Q33 21 43 16Q35 26 33 40Z M36 40Q39 23 50 16Q43 24 43 40Z M59 35L55 18Q65 25 67 39Z') +
    path('#878fc3', 'M28 32Q39 34 47 31Q40 37 28 34Z M57 29Q65 32 72 31Q67 35 58 32Z') +
    oval('#bdc7ec', 20, 35, 1.5, 2.2) +
    star(76, 36, 9, '#d39143', 15) + star(76, 34, 9, '#ffdb78', 15) +
    star(76, 33, 4.6, '#fff5b1', 15) + star(83, 45, 3, '#ffe99c')
}

function lida(hair) {
  const shade = '#ce8650'
  const petals = Array.from({ length: 7 }, (_, i) =>
    group(`rotate(${i * 360 / 7})`, oval(cream, 0, -6, 2.7, 4.1))).join('')
  return path('#de975d', 'M40 14C35 3 47-1 57 2Q71 1 72 12Q72 20 62 22Z') +
    path('#fbc47e', 'M41 11C40 3 51-1 59 3Q68 2 70 12Q64 5 60 6Q56 6 53 10L52 5Q44 6 41 11Z') +
    path(shade, 'M14 44Q8 65 14 78Q8 83 18 90L20 87Q23 98 41 92H62Q82 98 85 83Q94 76 86 63Q93 39 75 26Z') +
    path('#a6c98c', 'M25 100Q30 78 50 78Q70 78 75 100Z') +
    path(cream, 'M35 81L50 100 65 81L55 78H45Z') +
    skin +
    both(path('#e7efcd', 'M50 84L44 90Q36 87 37 81L45 78Z') +
      path('#82ac78', 'M50 85Q39 80 42 90L49 88L45 95L49 94Z')) + oval('#fcd477', 50, 86, 2.7) +
    eyes('lida', '#776141', 'M24 53L28 53Q37 46 44 54L45 57Q37 48 28 57L28 62L26 56Z', 'M26 48Q36 48 42 44L42 45Q36 49 26 48Z') +
    path(rose, 'M46 69Q50 72 54 69Q50 74 46 69Z') +
    path(hair, 'M50 10C20 8 6 41 13 60Q15 69 8 74Q13 74 15 71Q8 87 20 91L20 87Q27 97 35 90Q24 91 27 80Q31 75 26 68Q21 59 24 47Q39 48 50 29Q47 40 42 44Q52 43 56 33Q63 46 76 48Q79 59 74 68Q69 75 73 80Q76 91 65 90Q73 97 80 87L80 91Q92 87 85 71Q87 74 92 74Q85 69 87 60C94 39 78 7 50 10Z') +
    both(path('#e29c5c', 'M15 70Q23 65 18 55Q14 41 27 29Q8 44 15 58Q19 65 15 70Z M17 76Q16 87 24 87Q17 84 24 73Q20 70 21 66Q18 73 17 76Z')) +
    path('#ffda93', 'M22 45Q25 20 47 15Q36 26 32 37Q41 34 48 20Q44 38 22 45Z M58 15Q75 24 79 43Q64 33 58 15Z') +
    path('#fff0ba', 'M32 30Q41 30 49 25Q42 32 31 33Z M59 25Q70 30 75 28L75 31Q65 30 59 25Z') +
    group('translate(23 37) rotate(-20)', path('#80af79', 'M1 0Q-13-3-11-12Q-1-10 1 0 M0 0Q-6 11-13 10Q-9 0 0 0') +
      petals + oval('#f8c256', 0, 0, 4) + oval('#ffe78d', -1, -1, 2.3))
}

function rina(hair) {
  return path('#a17acc', 'M68 24C77-5 104 6 98 39Q93 66 99 72L95 70Q96 84 84 89Q90 79 81 65Z') +
    path('#c39bee', 'M72 17Q95-3 98 28Q91 15 86 20Q95 28 94 49Q91 61 95 75Q80 55 84 41Z') +
    path('#debdff', 'M76 16Q85 5 94 18Q85 12 78 20Z') +
    path('#f98eb7', 'M66 17Q68 3 75 6L76 14L86 10L83 20L91 26L78 27Z') +
    path('#9573bc', 'M16 66C-3 20 43-2 61 9Q96 21 83 67L85 74L79 72Q76 81 62 81H39Q24 81 21 72L15 74Z') +
    path('#edeafa', 'M25 100Q27 77 50 77Q73 77 75 100Z') +
    path('#7d699e', 'M38 81H62L58 100H42Z') + skin +
    both(path('#fcfbff', 'M40 76L46 100L34 91L37 88L31 84Z') +
      path('#dbcaef', 'M25 100Q27 87 32 87L35 100Z')) +
    path('#f8a9c4', 'M47 84L53 82V90Q48 93 49 89Q49 88 51 88V85L47 86Z') +
    eyes('rina', '#584376', 'M24 52L28 53Q39 45 45 56Q35 48 28 58L28 62Q27 57 24 56L26 56Z', 'M28 47Q35 41 42 47L42 48Q36 44 28 47Z') +
    oval('#cf747f', 50, 70, 3.4, 3.3) + oval('#ffacaa', 50, 71.2, 2.6, 1.9) +
    path(hair, 'M15 65C-5 36 27-1 53 6C86 6 95 47 84 68L78 81Q73 77 74 71Q78 58 75 45Q61 47 52 32Q53 42 60 49Q46 49 43 36Q37 50 26 51L28 45L24 48Q21 58 26 71Q27 79 20 81Z') +
    path('#cfa9f3', 'M21 47Q22 31 38 20Q31 27 31 40L42 28Q37 44 21 47 M46 19L59 20L70 41Q55 35 48 25L51 43Q45 40 46 19Z') +
    path('#e8ccff', 'M33 32Q44 32 55 28Q45 35 31 35Z M56 28L68 30L68 33Z') +
    path('#ed79ab', 'M9 57C2-13 98-13 91 57L85 49C83-2 17-2 15 49Z') +
    path('#ffbdd5', 'M9 46C11-13 90-13 91 46C84-6 17-6 9 46Z') +
    both(oval('#7b568f', 16, 56, 6.4, 13.2) + oval('#f28eb9', 12.6, 55.8, 6.8, 12.8) +
      oval('#ffc2d9', 11, 55, 5, 10.6) + oval(cream, 10.5, 54, 2, 5.4))
}

function zoya(hair) {
  return path('#bc543e', 'M13 49L9 65L16 62L10 75Q16 75 23 70L19 82L36 75L50 82L63 74L81 83L77 74L90 75L85 61L93 63L86 45Z') +
    path('#ef883e', 'M22 100Q25 82 35 81H65Q75 82 78 100Z') + skin +
    both(path('#bd5c40', 'M50 86L44 78Q34 75 26 78L28 89Z') +
      path('#ffb95f', 'M50 89Q35 76 24 77Q28 92 50 91Z M22 100L28 89L31 100Z') +
      path(cream, 'M40 88H42V99H40Z') + oval('#a74b42', 41, 89, 1.8)) +
    eyes('zoya', '#72403d', 'M23 51L27 53Q40 45 45 57Q39 50 29 56L28 62L25 55L22 54L26 54Z', 'M28 47Q35 42 43 48Q35 45 28 47Z', true) +
    path('#c25b63', 'M45 68Q50 70 56 67Q50 79 45 68Z') +
    path(cream, 'M50 69L54 68L52 71Z') +
    path(hair, 'M18 69Q13 59 13 49L5 54L11 43L3 45Q15 23 29 17L17 17Q28 10 40 10L36 3L51 9Q62 1 76 4L68 10Q82 10 92 25L83 23Q93 31 98 47L90 43L95 59L87 54L84 69L79 66L74 74L76 49L26 46L25 57L28 67L24 65L21 74Z') +
    path('#eb643f', 'M15 42L23 31L38 19L28 21L45 12Q33 31 15 42Z M58 20Q84 24 88 42L72 32L77 42Z') +
    path('#ffab65', 'M32 22L53 11L49 19L63 13L58 22Z M69 18Q81 17 88 30Z') +
    path(cream, 'M12 36Q45 21 88 36L90 50Q48 36 10 50Z') +
    path('#e44844', 'M11 40Q47 25 89 40V45Q48 32 11 46Z') +
    path(hair, 'M22 47Q30 34 30 26L39 20Q39 38 22 47 M36 48Q45 39 47 27L59 16Q62 36 45 51L49 40Q44 46 36 48 M66 20Q82 30 81 52Q78 44 72 41Q74 45 72 50Q67 42 66 20') +
    path('#ffb873', 'M46 29L58 25L56 29L45 31Z')
}

export function guestSymbols() {
  const portraits = [
    ['vera', vera, ['#555e97', '#54558a', '#484978'], ['#9a542e', '#edac47', '#ffef93']],
    ['lida', lida, ['#ffcf83', '#f7b768', '#efa465'], ['#45896b', '#9fd387', '#e4f5ac']],
    ['rina', rina, ['#d8b4f8', '#b793e4', '#aa86d1'], ['#416ea7', '#71d1ed', '#bdffff']],
    ['zoya', zoya, ['#ff914c', '#fa7743', '#e36141'], ['#136b72', '#42c9b5', '#aff0bb']],
  ]
  return gradient('guest-skin', ['#ffdbc5', '#fff1da', '#fff3df']) +
    portraits.map(([id, draw, hair, iris]) =>
      gradient(`guest-${id}-hair`, hair) + gradient(`guest-${id}-iris`, iris) +
      `<symbol id="pose-${id}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet">${draw(`url(#guest-${id}-hair)`)}</symbol>`
    ).join('')
}
