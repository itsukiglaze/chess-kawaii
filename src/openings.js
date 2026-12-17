// Recognized ECO openings and curated training lines.
export const openingCatalog = [
  {
    id: 'italian',
    eco: 'C50',
    name: 'Итальянская партия',
    short: 'Итальянская',
    side: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5',
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'],
    idea: 'Быстрое развитие фигур на центр и давление на слабое поле f7.',
  },
  {
    id: 'two-knights',
    eco: 'C55',
    name: 'Защита двух коней',
    short: 'Два коня',
    side: 'b',
    line: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6',
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'],
    idea: 'Активная контригра чёрных против пешки e4 вместо пассивной защиты.',
  },
  {
    id: 'ruy-lopez',
    eco: 'C65',
    name: 'Испанская партия',
    short: 'Испанская',
    side: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6',
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6'],
    idea: 'Долгосрочное давление на защитника центра c6 и борьба за центр.',
  },
  {
    id: 'scotch',
    eco: 'C45',
    name: 'Шотландская партия',
    short: 'Шотландская',
    side: 'w',
    line: '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4',
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4'],
    idea: 'Раннее вскрытие центра для свободной игры фигур и атаки.',
  },
  {
    id: 'kings-gambit',
    eco: 'C30',
    name: 'Королевский гамбит',
    short: 'Кор. гамбит',
    side: 'w',
    line: '1. e4 e5 2. f4 exf4 3. Nf3',
    moves: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3'],
    idea: 'Жертва пешки ради захвата центра и быстрой атаки на королевский фланг.',
  },
  {
    id: 'petrov',
    eco: 'C42',
    name: 'Русская партия',
    short: 'Русская',
    side: 'b',
    line: '1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6',
    moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6'],
    idea: 'Надёжная симметричная защита со встречным нападением в центре.',
  },
  {
    id: 'sicilian-najdorf',
    eco: 'B90',
    name: 'Сицилианская: Найдорф',
    short: 'Сицилианская',
    side: 'b',
    line: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6',
    moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'],
    idea: 'Острая асимметричная борьба с контролем поля b5 и контригрой на ферзевом фланге.',
  },
  {
    id: 'french',
    eco: 'C00',
    name: 'Французская защита',
    short: 'Французская',
    side: 'b',
    line: '1. e4 e6 2. d4 d5 3. Nc3 Bb4',
    moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'f8b4'],
    idea: 'Прочная пешечная цепь с подрывом центра белых ходом c5.',
  },
  {
    id: 'caro-kann',
    eco: 'B12',
    name: 'Защита Каро-Канн',
    short: 'Каро-Канн',
    side: 'b',
    line: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4',
    moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4'],
    idea: 'Надёжная структура и активный белопольный слон без слабостей.',
  },
  {
    id: 'scandinavian',
    eco: 'B01',
    name: 'Скандинавская защита',
    short: 'Скандинавская',
    side: 'b',
    line: '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5',
    moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5'],
    idea: 'Мгновенное столкновение в центре и простая расстановка фигур.',
  },
  {
    id: 'queens-gambit',
    eco: 'D30',
    name: 'Ферзевый гамбит',
    short: 'Ферз. гамбит',
    side: 'w',
    line: '1. d4 d5 2. c4 e6 3. Nc3 Nf6',
    moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6'],
    idea: 'Давление на центр d5 и борьба за пространство на ферзевом фланге.',
  },
  {
    id: 'london',
    eco: 'D02',
    name: 'Лондонская система',
    short: 'Лондонская',
    side: 'w',
    line: '1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3',
    moves: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3'],
    idea: 'Крепкая треугольная пешечная схема с активным выходом слона на f4.',
  },
  {
    id: 'kings-indian',
    eco: 'E60',
    name: 'Староиндийская защита',
    short: 'Староиндийская',
    side: 'b',
    line: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6',
    moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6'],
    idea: 'Фианкетто слона на g7 и динамичный контрудар по центру e5 или c5.',
  },
]

const recognitionLines = [
  ...openingCatalog.map(({ eco, name, moves }) => ({ eco, name, moves })),
  { eco: 'C50', name: 'Итальянская партия', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'] },
  { eco: 'C60', name: 'Испанская партия', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] },
  { eco: 'C44', name: 'Шотландская партия', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4'] },
  { eco: 'C41', name: 'Защита Филидора', moves: ['e2e4', 'e7e5', 'g1f3', 'd7d6'] },
  { eco: 'C42', name: 'Русская партия', moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6'] },
  { eco: 'C25', name: 'Венская партия', moves: ['e2e4', 'e7e5', 'b1c3'] },
  { eco: 'B50', name: 'Сицилианская защита', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6'] },
  { eco: 'B20', name: 'Сицилианская защита', moves: ['e2e4', 'c7c5'] },
  { eco: 'C00', name: 'Французская защита', moves: ['e2e4', 'e7e6'] },
  { eco: 'B10', name: 'Защита Каро-Канн', moves: ['e2e4', 'c7c6'] },
  { eco: 'B07', name: 'Защита Пирца — Уфимцева', moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6'] },
  { eco: 'D10', name: 'Славянская защита', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'] },
  { eco: 'D06', name: 'Ферзевый гамбит', moves: ['d2d4', 'd7d5', 'c2c4'] },
  { eco: 'D02', name: 'Лондонская система', moves: ['d2d4', 'g8f6', 'c1f4'] },
  { eco: 'E20', name: 'Защита Нимцовича', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'] },
  { eco: 'A10', name: 'Английское начало', moves: ['c2c4'] },
  { eco: 'A04', name: 'Дебют Рети', moves: ['g1f3', 'd7d5', 'c2c4'] },
].sort((a, b) => b.moves.length - a.moves.length)

export function getOpening(id) {
  return openingCatalog.find(item => item.id === id) || null
}

/** Detect the longest known ECO opening prefix matching `moves` (UCI/LAN array). */
export function detectOpening(moves) {
  if (!moves?.length) return null
  const ucis = moves.map(m => typeof m === 'string' ? m : m.lan)
  for (const entry of recognitionLines) {
    if (ucis.length < entry.moves.length) continue
    if (entry.moves.every((m, i) => ucis[i] === m)) return entry
  }
  return null
}
