import { Chess } from 'chess.js'
import { hintText } from './coach.js'

const WIN_K = 0.00368208
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

/** Convert centipawns from the side-to-move's view into White's centipawn score and mate. */
export function toWhiteEval(turn, line) {
  if (!line) return { cp: 0, mate: null }
  const sign = turn === 'w' ? 1 : -1
  const mate = line.mate === null ? null : line.mate * sign
  const cp = mate === null ? line.score * sign : Math.sign(mate) * (32000 - Math.abs(mate))
  return { cp, mate }
}

/** Convert White-perspective eval to White's win probability (0..100). */
export function winPercent(cp, mate = null) {
  if (mate !== null) {
    if (mate > 0) return 100
    if (mate < 0) return 0
    return cp > 0 ? 100 : cp < 0 ? 0 : 50
  }
  const bounded = clamp(cp, -1500, 1500)
  return 100 / (1 + Math.exp(-WIN_K * bounded))
}

/** Format White-perspective evaluation for the eval bar and graph tooltips. */
export function formatEval(cp, mate = null) {
  if (mate !== null) {
    if (mate === 0) return cp >= 0 ? '1–0' : '0–1'
    return (mate > 0 ? '+M' : '-M') + Math.abs(mate)
  }
  const tenths = Math.round(cp / 10)
  if (!tenths) return '0.0'
  return (tenths > 0 ? '+' : '') + (tenths / 10).toFixed(1)
}

/** Map White-perspective eval to White fill percentage (4..96%) for the eval bar. */
export function barFillPercent(cp, mate = null) {
  if (mate !== null) {
    if (mate > 0 || (mate === 0 && cp > 0)) return 100
    if (mate < 0 || (mate === 0 && cp < 0)) return 0
  }
  return clamp(winPercent(cp, mate), 4, 96)
}

/** Compute single-move accuracy (0..100) from win-percentage drop (0..100). */
export function moveAccuracy(winLoss) {
  if (winLoss <= 0) return 100
  const raw = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669
  return clamp(Math.round(raw * 10) / 10, 0, 100)
}

/** Classify a played move relative to the engine's best alternative. */
export function classifyMove({ playedLan, bestLan, winBefore, winAfter, secondWinBefore = null, mateAfter = null }) {
  if (playedLan === bestLan) {
    const gap = secondWinBefore === null ? 0 : Math.max(0, winBefore - secondWinBefore)
    const mark = gap >= 14 ? '!' : ''
    return { mark, acc: 100, loss: 0 }
  }
  const loss = Math.max(0, winBefore - winAfter)
  const acc = moveAccuracy(loss)
  // Missing a forced survival or allowing a mate when position wasn't already lost counts as a blunder.
  const walkedIntoMate = mateAfter !== null && mateAfter < 0 && winBefore >= 28
  if (loss >= 20 || walkedIntoMate) return { mark: '??', acc, loss }
  if (loss >= 10) return { mark: '?', acc, loss }
  if (loss >= 5) return { mark: '?!', acc, loss }
  return { mark: '', acc, loss }
}

export const markLabels = {
  '!': 'Сильный ход',
  '?!': 'Неточность',
  '?': 'Ошибка',
  '??': 'Зевок',
}

export const markClasses = {
  '!': 'great',
  '?!': 'inaccuracy',
  '?': 'mistake',
  '??': 'blunder',
}

/** Terminal evaluation after the final move if the game ended on the board. */
export function terminalEval(chess) {
  if (chess.isCheckmate()) {
    const whiteWon = chess.turn() === 'b'
    return { cp: whiteWon ? 32000 : -32000, mate: 0 }
  }
  if (chess.isDraw()) return { cp: 0, mate: null }
  return null
}

/** Run full-game analysis move-by-move using the shared Stockfish engine. */
export async function analyzeGame(moves, engine, { timeMs = 170, onProgress, isCancelled } = {}) {
  if (!moves.length) return null
  const chess = new Chess()
  const positions = []
  const ucis = moves.map(m => m.lan)

  // Search positions 0 .. N-1 (plus final position if non-terminal).
  for (let i = 0; i <= moves.length; i++) {
    if (isCancelled?.()) return null
    const terminal = terminalEval(chess)
    let evalWhite, best = null, secondEvalWhite = null
    if (terminal) {
      evalWhite = terminal
    } else {
      const { best: top, lines } = await engine.search(chess.fen(), {
        moves: ucis.slice(0, i),
        timeMs,
        multiPv: i < moves.length ? 2 : 1,
      })
      if (isCancelled?.()) return null
      evalWhite = toWhiteEval(chess.turn(), lines[0])
      best = top || lines[0]?.move || null
      if (lines[1]) secondEvalWhite = toWhiteEval(chess.turn(), lines[1])
    }
    positions.push({ turn: chess.turn(), evalWhite, best, secondEvalWhite })
    if (i < moves.length) {
      chess.move(ucis[i])
      onProgress?.(i + 1, moves.length)
    }
  }

  const plies = []
  const sums = { w: 0, b: 0 }
  const counts = { w: 0, b: 0 }
  const tally = {
    w: { '!': 0, '?!': 0, '?': 0, '??': 0 },
    b: { '!': 0, '?!': 0, '?': 0, '??': 0 },
  }

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i]
    const before = positions[i]
    const after = positions[i + 1]
    const side = move.color
    const whiteWinBefore = winPercent(before.evalWhite.cp, before.evalWhite.mate)
    const whiteWinAfter = winPercent(after.evalWhite.cp, after.evalWhite.mate)
    const winBefore = side === 'w' ? whiteWinBefore : 100 - whiteWinBefore
    const winAfter = side === 'w' ? whiteWinAfter : 100 - whiteWinAfter
    const secondWinBefore = before.secondEvalWhite
      ? (side === 'w'
        ? winPercent(before.secondEvalWhite.cp, before.secondEvalWhite.mate)
        : 100 - winPercent(before.secondEvalWhite.cp, before.secondEvalWhite.mate))
      : null
    const mateAfterSide = after.evalWhite.mate === null
      ? null
      : (side === 'w' ? after.evalWhite.mate : -after.evalWhite.mate)

    const { mark, acc } = classifyMove({
      playedLan: move.lan,
      bestLan: before.best,
      winBefore,
      winAfter,
      secondWinBefore,
      mateAfter: mateAfterSide,
    })

    sums[side] += acc
    counts[side]++
    if (mark) tally[side][mark]++

    plies.push({
      best: before.best,
      cp: after.evalWhite.cp,
      mate: after.evalWhite.mate,
      mark,
      acc: Math.round(acc),
    })
  }

  return {
    evalStart: positions[0].evalWhite,
    plies,
    accuracy: {
      w: counts.w ? Math.round(sums.w / counts.w) : 100,
      b: counts.b ? Math.round(sums.b / counts.b) : 100,
    },
    tally,
  }
}

/** Build an interactive SVG evaluation graph across all plies. */
export function renderEvalGraph(review, cursor) {
  if (!review?.plies?.length) return ''
  const plies = review.plies
  const start = review.evalStart ?? { cp: 0, mate: null }
  const points = [start, ...plies]
  const w = 320, h = 68
  const xAt = i => points.length === 1 ? w / 2 : (i / (points.length - 1)) * w
  // Map win probability (0..100) to SVG y (h..0), with 50% at h/2.
  const yAt = p => {
    const pct = winPercent(p.cp, p.mate)
    return clamp(h - (pct / 100) * h, 2, h - 2)
  }

  const coords = points.map((p, i) => [xAt(i), yAt(p)])
  const linePath = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${w} ${h} L0 ${h} Z`
  const cx = xAt(clamp(cursor, 0, plies.length))
  const cy = yAt(points[clamp(cursor, 0, plies.length)])

  const dots = plies.map((p, i) => {
    if (!p.mark) return ''
    const x = xAt(i + 1).toFixed(1)
    const y = yAt(p).toFixed(1)
    return `<circle class="graph-dot ${markClasses[p.mark]}" cx="${x}" cy="${y}" r="3.1"/>`
  }).join('')

  return `<button type="button" class="eval-graph" data-action="graph-jump" aria-label="График оценки позиции">
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <rect width="${w}" height="${h}" class="graph-bg"/>
      <path d="${areaPath}" class="graph-white"/>
      <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" class="graph-mid"/>
      <path d="${linePath}" class="graph-line"/>
      ${dots}
      <line x1="${cx.toFixed(1)}" y1="0" x2="${cx.toFixed(1)}" y2="${h}" class="graph-cursor"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.8" class="graph-head"/>
    </svg>
  </button>`
}

/** Return the White-perspective eval stored in `review` for ply `cursor` (0..N). */
export function reviewEvalAt(review, cursor) {
  if (!review?.plies?.length) return null
  if (cursor <= 0) return review.evalStart ?? { cp: 0, mate: null }
  const entry = review.plies[Math.min(cursor, review.plies.length) - 1]
  return entry ? { cp: entry.cp, mate: entry.mate } : null
}

/** Return the recommended UCI move arrow if the move at `cursor` was suboptimal. */
export function reviewHintAt(review, log, cursor) {
  if (!review?.plies?.length || cursor <= 0 || cursor > log.length) return ''
  const entry = review.plies[cursor - 1]
  const move = log[cursor - 1]
  if (!entry?.mark || entry.mark === '!' || !entry.best || entry.best === move.lan) return ''
  return entry.best
}

/** Generate a concise Russian comment for the move at `cursor` from a full review. */
export function reviewComment(review, log, cursor, human, coachId, showSummary = false) {
  if (!review) return ''
  if (showSummary || cursor <= 0 || cursor > log.length) {
    const mine = review.accuracy[human]
    const theirs = review.accuracy[human === 'w' ? 'b' : 'w']
    const t = review.tally[human]
    const stats = []
    if (t['!']) stats.push(`сильных: ${t['!']}`)
    if (t['?!']) stats.push(`неточностей: ${t['?!']}`)
    if (t['?']) stats.push(`ошибок: ${t['?']}`)
    if (t['??']) stats.push(`зевков: ${t['??']}`)
    return `Точность: вы ${mine}%, соперник ${theirs}%.${stats.length ? ' ' + stats[0][0].toUpperCase() + stats[0].slice(1) + (stats.length > 1 ? ', ' + stats.slice(1).join(', ') : '') + '.' : ' Чистая партия!'}`
  }
  const idx = cursor - 1
  const move = log[idx]
  const entry = review.plies[idx]
  if (!entry) return ''
  const moveNo = `${1 + Math.floor(idx / 2)}.${move.color === 'b' ? '..' : ''} ${move.san}`
  const scoreLabel = formatEval(entry.cp, entry.mate)
  if (entry.best && move.lan === entry.best) {
    const tag = entry.mark === '!' ? ' — сильный ход!' : ' — лучший ход.'
    return `${moveNo}${tag} Оценка: ${scoreLabel}.`
  }
  const label = entry.mark ? `${markLabels[entry.mark].toLowerCase()}` : 'хороший ход'
  if (entry.mark && entry.best) {
    const before = new Chess(move.before)
    const advice = hintText(before, entry.best, coachId).replace(/^.*?[.!] /, '')
    return `${moveNo}${entry.mark} (${label}, ${scoreLabel}). ${advice}`
  }
  return `${moveNo} (${label}). Оценка: ${scoreLabel}.`
}
