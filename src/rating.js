// Pure XP/level curve and transparent club rating math (zero DOM dependencies).

const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

export function xpForNextLevel(level) {
  const l = Math.max(1, Math.floor(level))
  return 100 + (l - 1) * 45 + Math.floor(Math.pow(Math.max(0, l - 5), 1.45) * 8)
}

export function levelTitle(level) {
  if (level >= 30) return 'Легенда клуба'
  if (level >= 20) return 'Мастер клуба'
  if (level >= 15) return 'Стратег'
  if (level >= 10) return 'Тактик'
  if (level >= 6) return 'Игрок клуба'
  if (level >= 3) return 'Любитель'
  return 'Новичок клуба'
}

export function levelFromXp(totalXp) {
  const total = Math.max(0, Math.floor(Number(totalXp) || 0))
  let remaining = total
  let level = 1
  let need = xpForNextLevel(level)
  while (remaining >= need) {
    remaining -= need
    level++
    need = xpForNextLevel(level)
  }
  return {
    level,
    title: levelTitle(level),
    current: remaining,
    next: need,
    pct: Math.min(100, Math.round((remaining / need) * 100)),
    total,
  }
}

export function ratingConfidence(rating) {
  const games = rating?.games || 0
  const rd = rating?.rd ?? 260
  if (games >= 15 || rd <= 95) return { key: 'high', label: 'Высокая', rd }
  if (games >= 5 || rd <= 165) return { key: 'medium', label: 'Средняя', rd }
  return { key: 'low', label: 'Низкая (калибровка)', rd }
}

/** Transparent Glicko-inspired Elo update with explicit assistance damping. */
export function computeRatingUpdate(rating, { coachElo, score, hints = 0, undos = 0, date = Date.now(), coachId = 'sayori' }) {
  const current = clamp(Math.round(rating.value || 1000), 400, 2600)
  const games = Math.max(0, rating.games || 0)
  const rd = clamp(Math.round(rating.rd || 260), 55, 300)
  const expected = 1 / (1 + Math.pow(10, (coachElo - current) / 400))
  const k = games < 10 ? 48 : games < 30 ? 32 : 22
  const rawDelta = k * (score - expected)
  const penalty = hints * 0.22 + undos * 0.15
  let assistFactor = 1
  if (rawDelta > 0 && penalty > 0) {
    assistFactor = hints + undos >= 4 ? 0 : Math.max(0.2, 1 - penalty)
  }
  const delta = Math.round(rawDelta * assistFactor)
  const nextValue = clamp(current + delta, 400, 2600)
  const nextRd = Math.max(55, Math.round(rd * 0.91))
  return {
    before: current,
    after: nextValue,
    delta: nextValue - current,
    rd: nextRd,
    expected: Math.round(expected * 100) / 100,
    k,
    assistFactor: Math.round(assistFactor * 100) / 100,
    entry: { date, value: nextValue, delta: nextValue - current, coachId, score, assists: hints + undos },
  }
}

export function averageAccuracy(state) {
  const hist = state?.stats?.accuracyHistory
  if (!Array.isArray(hist) || !hist.length) return null
  const sum = hist.reduce((s, item) => s + item.value, 0)
  return Math.round((sum / hist.length) * 10) / 10
}
