// Daily quest generation and calm active-day streak tracking.
// Pure module (no DOM imports) — deterministic per local calendar day.

export function localDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function addDays(dateKey, delta) {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, m - 1, d + delta)
  return localDateKey(dt)
}

export const difficultyLabels = {
  easy: 'Лёгкое',
  medium: 'Среднее',
  hard: 'Сложное',
}

const questPools = {
  easy: [
    { id: 'play-1', title: 'Сыграйте 1 полноценную партию', target: 1, xp: 45, action: 'play', cta: 'К игре', event: 'game' },
    { id: 'puzzle-2', title: 'Решите 2 тактические задачи', target: 2, xp: 50, action: 'puzzles', cta: 'К задачам', event: 'puzzle' },
    { id: 'opening-learn-1', title: 'Изучите 1 дебютный вариант', target: 1, xp: 45, action: 'opening-lab', cta: 'К дебютам', event: 'opening-learn' },
    { id: 'talk-1', title: 'Поговорите с тренером во время партии', target: 1, xp: 40, action: 'play', cta: 'К игре', event: 'talk' },
  ],
  medium: [
    { id: 'play-2', title: 'Сыграйте 2 полноценные партии', target: 2, xp: 80, action: 'play', cta: 'К игре', event: 'game' },
    { id: 'win-1', title: 'Победите любого тренера', target: 1, xp: 85, action: 'play', cta: 'К игре', event: 'win' },
    { id: 'puzzle-4', title: 'Решите 4 тактические задачи', target: 4, xp: 85, action: 'puzzles', cta: 'К задачам', event: 'puzzle' },
    { id: 'opening-drill-1', title: 'Повторите дебют без ошибок', target: 1, xp: 80, action: 'opening-lab', cta: 'К дебютам', event: 'opening-drill' },
    { id: 'review-1', title: 'Сделайте разбор завершённой партии', target: 1, xp: 75, action: 'history', cta: 'К партиям', event: 'review' },
  ],
  hard: [
    { id: 'win-1200', title: 'Победите тренера с рейтингом 1200+', target: 1, xp: 120, action: 'play', cta: 'К игре', event: 'win-1200' },
    { id: 'win-1500', title: 'Победите тренера с рейтингом 1500+', target: 1, xp: 145, action: 'play', cta: 'К игре', event: 'win-1500' },
    { id: 'win-clean', title: 'Победите без подсказок и отмен ходов', target: 1, xp: 135, action: 'play', cta: 'К игре', event: 'win-clean' },
    { id: 'acc-80', title: 'Достигните точности 80%+ в разборе партии', target: 1, xp: 130, action: 'history', cta: 'К партиям', event: 'accuracy-80' },
    { id: 'puzzle-nohint-3', title: 'Решите 3 задачи без подсказок', target: 3, xp: 125, action: 'puzzles', cta: 'К задачам', event: 'puzzle-nohint' },
  ],
}

export function generateDailyQuests(dateKey) {
  const seed = hashString(`chess-kawaii-quests:${dateKey}`)
  const pick = (pool, offset) => {
    const item = pool[(seed + offset) % pool.length]
    return {
      ...item,
      diff: offset === 1 ? 'easy' : offset === 7 ? 'medium' : 'hard',
      progress: 0,
      claimed: false,
      seenIds: [], // per-quest dedup for puzzles/openings so repeating one item cannot farm a quest
    }
  }
  return [
    pick(questPools.easy, 1),
    pick(questPools.medium, 7),
    pick(questPools.hard, 19),
  ]
}

/** Compute active streak up to today (or yesterday if player hasn't played yet today). */
export function computeActiveStreak(activeDays = [], todayKey = localDateKey()) {
  const set = new Set(activeDays)
  let anchor = set.has(todayKey) ? todayKey : set.has(addDays(todayKey, -1)) ? addDays(todayKey, -1) : null
  if (!anchor) return 0
  let count = 0
  let cur = anchor
  while (set.has(cur)) {
    count++
    cur = addDays(cur, -1)
  }
  return count
}

export function markDayActive(questsState, dateKey = localDateKey()) {
  if (!questsState.activeDays.includes(dateKey)) {
    questsState.activeDays.push(dateKey)
    questsState.activeDays.sort()
    if (questsState.activeDays.length > 180) {
      questsState.activeDays = questsState.activeDays.slice(-180)
    }
  }
  questsState.streak = computeActiveStreak(questsState.activeDays, dateKey)
  questsState.bestStreak = Math.max(questsState.bestStreak || 0, questsState.streak)
}

/** Advance matching daily quests safely with optional per-item dedup key. */
export function advanceQuests(questsState, event, { amount = 1, uniqueKey = null } = {}) {
  const newlyCompleted = []
  for (const q of questsState.items) {
    if (q.event !== event || q.claimed || q.progress >= q.target) continue
    if (uniqueKey) {
      q.seenIds ??= []
      if (q.seenIds.includes(uniqueKey)) continue
      q.seenIds.push(uniqueKey)
    }
    const before = q.progress
    q.progress = Math.min(q.target, q.progress + amount)
    if (before < q.target && q.progress >= q.target) {
      newlyCompleted.push(q)
    }
  }
  return newlyCompleted
}
