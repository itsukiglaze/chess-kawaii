// Core progression engine: player profile, XP & levels, transparent club rating,
// club ladder, anti-abuse ledger, legacy migration, and backup/recovery.
// Pure module (no DOM imports) so Node unit tests verify every rule directly.

import { Chess } from 'chess.js'
import { createAchievements, evaluateAchievements } from './achievements.js'
import { advanceQuests, computeActiveStreak, generateDailyQuests, localDateKey, markDayActive } from './quests.js'

export const PROGRESSION_VERSION = 1
export const COACH_ORDER = ['sayori', 'masha', 'natsuki', 'miku', 'yuri', 'kafka', 'teto', 'alya', 'monika']
export const COACH_ELOS = {
  sayori: 600, masha: 800, natsuki: 1000, miku: 1200,
  yuri: 1500, kafka: 1600, teto: 1750, alya: 1950, monika: 2200,
}
const FORMER_GUESTS = { vera: 'alya', lida: 'masha', rina: 'miku', zoya: 'teto' }
const normCoach = id => FORMER_GUESTS[id] ?? (COACH_ORDER.includes(id) ? id : 'sayori')

export const PLAYER_AVATARS = ['cat', 'crown', 'knight', 'star', 'heart', 'coffee', 'spark']
export const VALID_PLAYER_NAME = s => typeof s === 'string' && /^[\p{L}\p{M}\d _.-]{1,16}$/u.test(s.trim())
export const VALID_DATA_IMAGE = s => typeof s === 'string' && /^data:image\/(?:png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s) && s.length < 350000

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
  let remaining = Math.max(0, Math.floor(Number(totalXp) || 0))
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
    total: Math.max(0, Math.floor(Number(totalXp) || 0)),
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
  if (rawDelta > 0) {
    assistFactor = penalty <= 0 ? 1 : (hints + undos >= 4 ? 0 : Math.max(0.2, 1 - penalty))
  } else {
    assistFactor = penalty <= 0 ? 1 : 1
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

export function emptyCoachStat() {
  return { played: 0, wins: 0, losses: 0, draws: 0, bestResult: null, bestAccuracy: null, cleanWins: 0 }
}

const bestRank = { win: 3, draw: 2, loss: 1 }
function mergeBestResult(prev, next) {
  return (bestRank[next] || 0) > (bestRank[prev] || 0) ? next : prev
}

export function createEmptyProgression(now = Date.now(), dateKey = localDateKey(new Date(now))) {
  const coaches = {}
  for (const id of COACH_ORDER) coaches[id] = emptyCoachStat()
  return {
    version: PROGRESSION_VERSION,
    player: { name: 'Игрок', avatarId: 'cat', customAvatar: '' },
    xp: 0,
    rating: { value: 1000, rd: 260, games: 0, history: [] },
    stats: {
      gamesPlayed: 0, wins: 0, losses: 0, draws: 0,
      queensCaptured: 0, piecesCaptured: 0, castlings: 0, promotions: 0,
      checkmates: 0, cleanWins: 0, bestAccuracy: 0, reviewsDone: 0,
      gamesWithHint: 0, gamesWithUndo: 0,
      puzzlesSolvedTotal: 0, puzzlesNoHint: 0,
      openingsSeen: 0, openingsMastered: 0,
      chatSessions: 0, timedWins: 0, blackWins: 0, whiteWins: 0,
      longestWinStreak: 0, currentWinStreak: 0,
      totalMovesPlayed: 0,
      accuracyHistory: [],
      coaches,
    },
    club: {
      cleared: {},
      attempts: {},
      bestAccuracy: {},
      bestResult: {},
      finaleSeen: false,
      finaleAt: null,
    },
    quests: {
      date: dateKey,
      items: generateDailyQuests(dateKey),
      activeDays: [],
      streak: 0,
      bestStreak: 0,
      completedTotal: 0,
    },
    achievements: {},
    ledger: {
      awardedGameIds: [],
      awardedPuzzleIds: [],
      awardedOpeningIds: [],
      awardedReviewIds: [],
      awardedQuestKeys: [],
      awardedAchievementIds: [],
      dailyBuckets: {},
    },
    meta: {
      createdAt: now,
      migratedFromLegacy: false,
      xpLog: [],
    },
  }
}

function capArray(arr, max) {
  if (arr.length > max) arr.splice(0, arr.length - max)
}

function addXp(state, amount, label, kind, now = Date.now()) {
  const n = Math.max(0, Math.round(amount))
  if (!n) return 0
  state.xp = Math.max(0, (state.xp || 0) + n)
  state.meta.xpLog.unshift({ at: now, amount: n, label, kind })
  if (state.meta.xpLog.length > 25) state.meta.xpLog.length = 25
  return n
}

/** Game key stable across retries/reviews for idempotency. */
export function buildGameKey(entry) {
  const id = normCoach(entry?.id)
  const date = entry?.date || 0
  const moves = Array.isArray(entry?.moves) ? entry.moves.length : 0
  const code = entry?.result?.code || ''
  return `${date}:${id}:${moves}:${code}`
}

function parseGameOutcome(entry) {
  const code = entry?.result?.code
  const human = entry?.human === 'b' ? 'b' : 'w'
  if (code === '½–½') return { outcome: 'draw', score: 0.5 }
  const winCode = human === 'w' ? '1–0' : '0–1'
  return code === winCode ? { outcome: 'win', score: 1 } : { outcome: 'loss', score: 0 }
}

function inspectMoves(moves, humanColor) {
  const out = { userPlies: 0, queensCaptured: 0, piecesCaptured: 0, castlings: 0, promotions: 0, endedByMate: false }
  if (!Array.isArray(moves) || !moves.length) return out
  try {
    const chess = new Chess()
    for (const uci of moves) {
      const m = chess.move(uci)
      if (!m) break
      if (m.color === humanColor) {
        out.userPlies++
        if (m.captured) {
          out.piecesCaptured++
          if (m.captured === 'q') out.queensCaptured++
        }
        if (m.flags.includes('k') || m.flags.includes('q')) out.castlings++
        if (m.promotion) out.promotions++
      }
    }
    out.endedByMate = chess.isCheckmate()
  } catch {}
  return out
}

const BOARD_END_REASONS = new Set(['Мат', 'Пат', 'Троекратное повторение', 'Недостаточно фигур для мата', 'Правило 50 ходов'])

export function isEligibleGame(entry, stats = null) {
  const human = entry?.human === 'b' ? 'b' : 'w'
  const parsed = stats ?? inspectMoves(entry?.moves, human)
  const reason = entry?.result?.reason || ''
  if (BOARD_END_REASONS.has(reason)) return true
  if (parsed.endedByMate) return true
  return parsed.userPlies >= 6
}

function baseWinXp(coachElo) {
  if (coachElo >= 2200) return 180
  if (coachElo >= 1950) return 150
  if (coachElo >= 1750) return 130
  if (coachElo >= 1600) return 115
  if (coachElo >= 1500) return 105
  if (coachElo >= 1200) return 85
  if (coachElo >= 1000) return 72
  if (coachElo >= 800) return 60
  return 50
}

function puzzleBaseXp(rating) {
  if (rating >= 1500) return 55
  if (rating >= 1300) return 45
  if (rating >= 1000) return 35
  return 25
}

export function sanitizeProgression(raw, { now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const base = createEmptyProgression(now, dateKey)
  if (!raw || typeof raw !== 'object') return base

  if (raw.player && typeof raw.player === 'object') {
    base.player.name = VALID_PLAYER_NAME(raw.player.name) ? raw.player.name.trim() : 'Игрок'
    base.player.avatarId = PLAYER_AVATARS.includes(raw.player.avatarId) ? raw.player.avatarId : 'cat'
    base.player.customAvatar = VALID_DATA_IMAGE(raw.player.customAvatar) ? raw.player.customAvatar : ''
  }
  base.xp = Math.max(0, Math.floor(Number(raw.xp) || 0))
  if (raw.rating && typeof raw.rating === 'object') {
    base.rating.value = clamp(Math.round(Number(raw.rating.value) || 1000), 400, 2600)
    base.rating.rd = clamp(Math.round(Number(raw.rating.rd) || 260), 55, 300)
    base.rating.games = Math.max(0, Math.floor(Number(raw.rating.games) || 0))
    base.rating.history = Array.isArray(raw.rating.history) ? raw.rating.history.slice(-40) : []
  }
  if (raw.stats && typeof raw.stats === 'object') {
    for (const k of Object.keys(base.stats)) {
      if (k === 'coaches' || k === 'accuracyHistory') continue
      if (typeof raw.stats[k] === 'number' && Number.isFinite(raw.stats[k])) {
        base.stats[k] = Math.max(0, raw.stats[k])
      }
    }
    base.stats.accuracyHistory = Array.isArray(raw.stats.accuracyHistory) ? raw.stats.accuracyHistory.slice(-30) : []
    if (raw.stats.coaches && typeof raw.stats.coaches === 'object') {
      for (const id of COACH_ORDER) {
        const c = raw.stats.coaches[id]
        if (!c || typeof c !== 'object') continue
        base.stats.coaches[id] = {
          played: Math.max(0, Number(c.played) || 0),
          wins: Math.max(0, Number(c.wins) || 0),
          losses: Math.max(0, Number(c.losses) || 0),
          draws: Math.max(0, Number(c.draws) || 0),
          bestResult: ['win', 'draw', 'loss'].includes(c.bestResult) ? c.bestResult : null,
          bestAccuracy: typeof c.bestAccuracy === 'number' && Number.isFinite(c.bestAccuracy) ? c.bestAccuracy : null,
          cleanWins: Math.max(0, Number(c.cleanWins) || 0),
        }
      }
    }
  }
  if (raw.club && typeof raw.club === 'object') {
    base.club.cleared = raw.club.cleared && typeof raw.club.cleared === 'object' ? { ...raw.club.cleared } : {}
    base.club.attempts = raw.club.attempts && typeof raw.club.attempts === 'object' ? { ...raw.club.attempts } : {}
    base.club.bestAccuracy = raw.club.bestAccuracy && typeof raw.club.bestAccuracy === 'object' ? { ...raw.club.bestAccuracy } : {}
    base.club.bestResult = raw.club.bestResult && typeof raw.club.bestResult === 'object' ? { ...raw.club.bestResult } : {}
    base.club.finaleSeen = !!raw.club.finaleSeen
    base.club.finaleAt = raw.club.finaleAt || null
  }
  if (raw.quests && typeof raw.quests === 'object') {
    base.quests.date = typeof raw.quests.date === 'string' ? raw.quests.date : dateKey
    base.quests.items = Array.isArray(raw.quests.items) && raw.quests.items.length === 3 ? raw.quests.items : generateDailyQuests(dateKey)
    base.quests.activeDays = Array.isArray(raw.quests.activeDays) ? [...new Set(raw.quests.activeDays)].sort().slice(-180) : []
    base.quests.streak = computeActiveStreak(base.quests.activeDays, dateKey)
    base.quests.bestStreak = Math.max(base.quests.streak, Number(raw.quests.bestStreak) || 0)
    base.quests.completedTotal = Math.max(0, Number(raw.quests.completedTotal) || 0)
  }
  if (raw.achievements && typeof raw.achievements === 'object') {
    for (const [id, ts] of Object.entries(raw.achievements)) {
      if (typeof ts === 'number' && Number.isFinite(ts)) base.achievements[id] = ts
    }
  }
  if (raw.ledger && typeof raw.ledger === 'object') {
    for (const key of ['awardedGameIds', 'awardedPuzzleIds', 'awardedOpeningIds', 'awardedReviewIds', 'awardedQuestKeys', 'awardedAchievementIds']) {
      if (Array.isArray(raw.ledger[key])) base.ledger[key] = [...new Set(raw.ledger[key])].slice(-300)
    }
    if (raw.ledger.dailyBuckets && typeof raw.ledger.dailyBuckets === 'object') {
      base.ledger.dailyBuckets = { ...raw.ledger.dailyBuckets }
    }
  }
  if (raw.meta && typeof raw.meta === 'object') {
    base.meta.createdAt = typeof raw.meta.createdAt === 'number' ? raw.meta.createdAt : now
    base.meta.migratedFromLegacy = !!raw.meta.migratedFromLegacy
    base.meta.xpLog = Array.isArray(raw.meta.xpLog) ? raw.meta.xpLog.slice(0, 25) : []
  }
  return base
}

/** Roll over daily quests on date change; auto-credits any unclaimed completed quests. */
export function syncQuests(state, dateKey = localDateKey(), now = Date.now()) {
  const autoClaimed = []
  if (state.quests.date !== dateKey) {
    for (const q of state.quests.items) {
      if (q.progress >= q.target && !q.claimed) {
        const key = `${state.quests.date}:${q.id}`
        if (!state.ledger.awardedQuestKeys.includes(key)) {
          state.ledger.awardedQuestKeys.push(key)
          capArray(state.ledger.awardedQuestKeys, 300)
          q.claimed = true
          state.quests.completedTotal++
          const gain = addXp(state, q.xp, `Задание: ${q.title}`, 'quest', now)
          autoClaimed.push({ quest: q, xp: gain })
        }
      }
    }
    state.quests.date = dateKey
    state.quests.items = generateDailyQuests(dateKey)
  }
  // Keep only last 14 days of anti-abuse daily buckets.
  const bucketKeys = Object.keys(state.ledger.dailyBuckets).sort()
  if (bucketKeys.length > 14) {
    for (const k of bucketKeys.slice(0, bucketKeys.length - 14)) delete state.ledger.dailyBuckets[k]
  }
  state.quests.streak = computeActiveStreak(state.quests.activeDays, dateKey)
  state.quests.bestStreak = Math.max(state.quests.bestStreak || 0, state.quests.streak)
  return autoClaimed
}

export function checkAchievements(state, catalog, now = Date.now()) {
  const unlocked = []
  for (let pass = 0; pass < 3; pass++) {
    const lvl = levelFromXp(state.xp).level
    const evaluated = evaluateAchievements(state, catalog, { level: lvl })
    let added = 0
    for (const a of evaluated) {
      if (a.met && !state.achievements[a.id] && !state.ledger.awardedAchievementIds.includes(a.id)) {
        state.achievements[a.id] = now
        state.ledger.awardedAchievementIds.push(a.id)
        capArray(state.ledger.awardedAchievementIds, 300)
        addXp(state, a.xp, `Достижение: ${a.title}`, 'achievement', now)
        unlocked.push(a)
        added++
      }
    }
    if (!added) break
  }
  return unlocked
}

export function syncTrainingCounts(state, { solvedPuzzles = [], openingProgress = {} } = {}) {
  const puzzleCount = solvedPuzzles instanceof Set ? solvedPuzzles.size : (Array.isArray(solvedPuzzles) ? solvedPuzzles.length : 0)
  state.stats.puzzlesSolvedTotal = Math.max(state.stats.puzzlesSolvedTotal, puzzleCount)
  let seen = 0, mastered = 0
  for (const prog of Object.values(openingProgress || {})) {
    if (prog?.seen) seen++
    if (prog?.perfect) mastered++
  }
  state.stats.openingsSeen = Math.max(state.stats.openingsSeen, seen)
  state.stats.openingsMastered = Math.max(state.stats.openingsMastered, mastered)
}

/** Migrate legacy Chess.kawaii saves once without losing history or double-awarding XP. */
export function loadOrMigrateProgression(raw, { archive = [], solvedPuzzles = new Set(), openingProgress = {}, catalog = null, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const achCatalog = catalog ?? createAchievements()
  const state = sanitizeProgression(raw, { now, dateKey })
  const isFresh = !raw || typeof raw !== 'object'
  if (isFresh && (archive.length || solvedPuzzles.size || Object.keys(openingProgress).length)) {
    state.meta.migratedFromLegacy = true
    const chronological = [...archive].reverse()
    for (const entry of chronological) {
      if (!entry?.result) continue
      const coachId = normCoach(entry.id)
      const gKey = buildGameKey(entry)
      const human = entry.human === 'b' ? 'b' : 'w'
      const mv = inspectMoves(entry.moves, human)
      const { outcome, score } = parseGameOutcome(entry)
      const c = state.stats.coaches[coachId]
      c.played++
      c[outcome === 'win' ? 'wins' : outcome === 'draw' ? 'draws' : 'losses']++
      c.bestResult = mergeBestResult(c.bestResult, outcome)
      state.club.attempts[coachId] = (state.club.attempts[coachId] || 0) + 1
      state.club.bestResult[coachId] = mergeBestResult(state.club.bestResult[coachId], outcome)
      if (isEligibleGame(entry, mv)) {
        state.stats.gamesPlayed++
        state.stats[outcome === 'win' ? 'wins' : outcome === 'draw' ? 'draws' : 'losses']++
        state.stats.queensCaptured += mv.queensCaptured
        state.stats.piecesCaptured += mv.piecesCaptured
        state.stats.castlings += mv.castlings
        state.stats.promotions += mv.promotions
        state.stats.totalMovesPlayed += mv.userPlies
        if (outcome === 'win') {
          if (mv.endedByMate) state.stats.checkmates++
          if (human === 'b') state.stats.blackWins++
          else state.stats.whiteWins++
          if (entry.minutes > 0) state.stats.timedWins++
          state.stats.currentWinStreak++
          state.stats.longestWinStreak = Math.max(state.stats.longestWinStreak, state.stats.currentWinStreak)
          state.club.cleared[coachId] ??= { clearedAt: entry.date || now, attemptsAtClear: c.played, bestAccuracy: null, clean: false }
        } else {
          state.stats.currentWinStreak = 0
        }
        const upd = computeRatingUpdate(state.rating, { coachElo: COACH_ELOS[coachId], score, date: entry.date || now, coachId })
        state.rating.value = upd.after
        state.rating.rd = upd.rd
        state.rating.games++
        state.rating.history.push(upd.entry)
        capArray(state.rating.history, 40)
        addXp(state, outcome === 'win' ? baseWinXp(COACH_ELOS[coachId]) : outcome === 'draw' ? 35 : 20, `Перенесена партия (${coachId})`, 'game', entry.date || now)
      }
      if (typeof entry.review?.accuracy?.[human] === 'number') {
        const acc = entry.review.accuracy[human]
        state.stats.reviewsDone++
        state.stats.bestAccuracy = Math.max(state.stats.bestAccuracy, acc)
        c.bestAccuracy = c.bestAccuracy === null ? acc : Math.max(c.bestAccuracy, acc)
        state.club.bestAccuracy[coachId] = state.club.bestAccuracy[coachId] == null ? acc : Math.max(state.club.bestAccuracy[coachId], acc)
        state.stats.accuracyHistory.push({ date: entry.date || now, value: acc, coachId, result: outcome })
        capArray(state.stats.accuracyHistory, 30)
        state.ledger.awardedReviewIds.push(gKey)
      }
      state.ledger.awardedGameIds.push(gKey)
    }
    capArray(state.ledger.awardedGameIds, 300)
    capArray(state.ledger.awardedReviewIds, 300)
    for (const pid of solvedPuzzles) {
      state.ledger.awardedPuzzleIds.push(pid)
      addXp(state, 30, 'Перенесена задача', 'puzzle', now)
    }
    capArray(state.ledger.awardedPuzzleIds, 300)
    for (const [oid, prog] of Object.entries(openingProgress)) {
      if (prog?.seen) {
        state.ledger.awardedOpeningIds.push(`learn:${oid}`)
        addXp(state, 15, 'Перенесён дебют', 'opening', prog.lastAt || now)
      }
      if (prog?.perfect) {
        state.ledger.awardedOpeningIds.push(`drill:${oid}`)
        addXp(state, 40, 'Освоенный дебют', 'opening', prog.lastAt || now)
      }
    }
    capArray(state.ledger.awardedOpeningIds, 300)
  }
  syncTrainingCounts(state, { solvedPuzzles, openingProgress })
  syncQuests(state, dateKey, now)
  checkAchievements(state, achCatalog, now)
  return state
}

function getDailyBucket(state, dateKey) {
  state.ledger.dailyBuckets[dateKey] ??= { games: 0 }
  return state.ledger.dailyBuckets[dateKey]
}

export function recordGameFinished(state, entry, {
  hints = 0, undos = 0, talked = false, clubMatch = false,
  catalog, now = Date.now(), dateKey = localDateKey(new Date(now)),
} = {}) {
  const achCatalog = catalog ?? createAchievements()
  syncQuests(state, dateKey, now)
  const gKey = buildGameKey(entry)
  if (state.ledger.awardedGameIds.includes(gKey)) {
    return { duplicate: true, xp: 0, ratingDelta: 0, eligible: false, achievements: [], questsCompleted: [], clubClearedNow: false, finaleUnlockedNow: false }
  }
  state.ledger.awardedGameIds.push(gKey)
  capArray(state.ledger.awardedGameIds, 300)

  const coachId = normCoach(entry.id)
  const coachElo = COACH_ELOS[coachId]
  const human = entry.human === 'b' ? 'b' : 'w'
  const mv = inspectMoves(entry.moves, human)
  const { outcome, score } = parseGameOutcome(entry)
  const eligible = isEligibleGame(entry, mv)
  const levelBefore = levelFromXp(state.xp).level
  const hadAllCleared = COACH_ORDER.every(id => !!state.club.cleared[id])

  const c = state.stats.coaches[coachId]
  c.played++
  c[outcome === 'win' ? 'wins' : outcome === 'draw' ? 'draws' : 'losses']++
  c.bestResult = mergeBestResult(c.bestResult, outcome)
  state.club.attempts[coachId] = (state.club.attempts[coachId] || 0) + 1
  state.club.bestResult[coachId] = mergeBestResult(state.club.bestResult[coachId], outcome)

  let xpEarned = 0
  let ratingUpdate = null
  let note = ''
  let clubClearedNow = false

  if (!eligible) {
    note = 'Короткая партия — опыт и рейтинг не начислены.'
  } else {
    markDayActive(state.quests, dateKey)
    state.stats.gamesPlayed++
    state.stats[outcome === 'win' ? 'wins' : outcome === 'draw' ? 'draws' : 'losses']++
    state.stats.queensCaptured += mv.queensCaptured
    state.stats.piecesCaptured += mv.piecesCaptured
    state.stats.castlings += mv.castlings
    state.stats.promotions += mv.promotions
    state.stats.totalMovesPlayed += mv.userPlies
    if (hints > 0) state.stats.gamesWithHint++
    if (undos > 0) state.stats.gamesWithUndo++
    if (talked) state.stats.chatSessions++

    const clean = hints === 0 && undos === 0
    if (outcome === 'win') {
      if (clean) { state.stats.cleanWins++; c.cleanWins++ }
      if (mv.endedByMate) state.stats.checkmates++
      if (human === 'b') state.stats.blackWins++
      else state.stats.whiteWins++
      if (entry.minutes > 0) state.stats.timedWins++
      state.stats.currentWinStreak++
      state.stats.longestWinStreak = Math.max(state.stats.longestWinStreak, state.stats.currentWinStreak)
      if (!state.club.cleared[coachId]) {
        state.club.cleared[coachId] = {
          clearedAt: now,
          attemptsAtClear: state.club.attempts[coachId],
          bestAccuracy: null,
          clean,
        }
        clubClearedNow = true
      } else if (clean) {
        state.club.cleared[coachId].clean = true
      }
    } else {
      state.stats.currentWinStreak = 0
    }

    const bucket = getDailyBucket(state, dateKey)
    bucket.games++
    const repeatFactor = bucket.games > 8 ? 0.5 : 1
    const assistMult = clean ? (outcome === 'loss' ? 1 : 1.2) : Math.max(0.45, 1 - hints * 0.18 - undos * 0.12)
    const base = outcome === 'win' ? baseWinXp(coachElo) : outcome === 'draw' ? 35 : 20
    const clubBonus = clubMatch && clubClearedNow ? 25 : 0
    const rawXp = Math.round(base * assistMult * repeatFactor) + clubBonus
    xpEarned = addXp(state, rawXp, outcome === 'win' ? `Победа над тренером (${coachElo})` : outcome === 'draw' ? `Ничья с тренером (${coachElo})` : 'Завершённая партия', 'game', now)

    ratingUpdate = computeRatingUpdate(state.rating, { coachElo, score, hints, undos, date: now, coachId })
    state.rating.value = ratingUpdate.after
    state.rating.rd = ratingUpdate.rd
    state.rating.games++
    state.rating.history.push(ratingUpdate.entry)
    capArray(state.rating.history, 40)
  }

  const questsCompleted = []
  if (eligible) {
    questsCompleted.push(...advanceQuests(state.quests, 'game'))
    if (talked) questsCompleted.push(...advanceQuests(state.quests, 'talk'))
    if (outcome === 'win') {
      questsCompleted.push(...advanceQuests(state.quests, 'win'))
      if (coachElo >= 1200) questsCompleted.push(...advanceQuests(state.quests, 'win-1200'))
      if (coachElo >= 1500) questsCompleted.push(...advanceQuests(state.quests, 'win-1500'))
      if (hints === 0 && undos === 0) questsCompleted.push(...advanceQuests(state.quests, 'win-clean'))
    }
  }

  const achievements = checkAchievements(state, achCatalog, now)
  const allClearedNow = COACH_ORDER.every(id => !!state.club.cleared[id])
  const finaleUnlockedNow = !hadAllCleared && allClearedNow
  if (finaleUnlockedNow) state.club.finaleAt = now
  const levelAfter = levelFromXp(state.xp).level

  return {
    duplicate: false,
    eligible,
    outcome,
    note,
    xp: xpEarned,
    rating: ratingUpdate,
    achievements,
    questsCompleted,
    clubClearedNow,
    finaleUnlockedNow,
    leveledUp: levelAfter > levelBefore ? levelAfter : null,
  }
}

export function recordGameReview(state, entry, review, { catalog, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const achCatalog = catalog ?? createAchievements()
  syncQuests(state, dateKey, now)
  const gKey = buildGameKey(entry)
  const human = entry?.human === 'b' ? 'b' : 'w'
  const acc = review?.accuracy?.[human]
  if (typeof acc !== 'number' || !Number.isFinite(acc)) return { duplicate: true, xp: 0, achievements: [], questsCompleted: [], leveledUp: null }
  if (state.ledger.awardedReviewIds.includes(gKey)) {
    return { duplicate: true, xp: 0, achievements: [], questsCompleted: [], leveledUp: null }
  }
  state.ledger.awardedReviewIds.push(gKey)
  capArray(state.ledger.awardedReviewIds, 300)

  const coachId = normCoach(entry.id)
  const mv = inspectMoves(entry.moves, human)
  const levelBefore = levelFromXp(state.xp).level
  markDayActive(state.quests, dateKey)
  state.stats.reviewsDone++
  state.stats.bestAccuracy = Math.max(state.stats.bestAccuracy, acc)
  const c = state.stats.coaches[coachId]
  c.bestAccuracy = c.bestAccuracy === null ? acc : Math.max(c.bestAccuracy, acc)
  state.club.bestAccuracy[coachId] = state.club.bestAccuracy[coachId] == null ? acc : Math.max(state.club.bestAccuracy[coachId], acc)
  if (state.club.cleared[coachId]) {
    state.club.cleared[coachId].bestAccuracy = state.club.cleared[coachId].bestAccuracy == null ? acc : Math.max(state.club.cleared[coachId].bestAccuracy, acc)
  }
  state.stats.accuracyHistory.push({ date: entry.date || now, value: acc, coachId, result: parseGameOutcome(entry).outcome })
  capArray(state.stats.accuracyHistory, 30)

  let xp = 0
  if (mv.userPlies >= 6) {
    let bonus = 10
    if (acc >= 95 && !entry.hints && !entry.undos) bonus += 35
    else if (acc >= 85) bonus += 20
    xp = addXp(state, bonus, `Разбор партии (${acc}%)`, 'review', now)
  }
  const questsCompleted = [
    ...advanceQuests(state.quests, 'review', { uniqueKey: gKey }),
    ...(acc >= 80 && mv.userPlies >= 6 ? advanceQuests(state.quests, 'accuracy-80', { uniqueKey: gKey }) : []),
  ]
  const achievements = checkAchievements(state, achCatalog, now)
  const levelAfter = levelFromXp(state.xp).level
  return { duplicate: false, xp, acc, achievements, questsCompleted, leveledUp: levelAfter > levelBefore ? levelAfter : null }
}

export function recordPuzzleSolved(state, puzzle, { hintStep = 0, solvedTotal = null, catalog, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const achCatalog = catalog ?? createAchievements()
  syncQuests(state, dateKey, now)
  const levelBefore = levelFromXp(state.xp).level
  const firstTime = !state.ledger.awardedPuzzleIds.includes(puzzle.id)
  let xp = 0
  markDayActive(state.quests, dateKey)
  if (firstTime) {
    state.ledger.awardedPuzzleIds.push(puzzle.id)
    capArray(state.ledger.awardedPuzzleIds, 300)
    state.stats.puzzlesSolvedTotal = solvedTotal != null ? Math.max(state.stats.puzzlesSolvedTotal + 1, solvedTotal) : state.stats.puzzlesSolvedTotal + 1
    if (hintStep === 0) state.stats.puzzlesNoHint++
    const mult = hintStep === 0 ? 1 : hintStep === 1 ? 0.7 : 0.5
    xp = addXp(state, Math.round(puzzleBaseXp(puzzle.rating) * mult), `Задача: ${puzzle.title}`, 'puzzle', now)
  }
  const questsCompleted = [
    ...advanceQuests(state.quests, 'puzzle', { uniqueKey: puzzle.id }),
    ...(hintStep === 0 ? advanceQuests(state.quests, 'puzzle-nohint', { uniqueKey: puzzle.id }) : []),
  ]
  const achievements = checkAchievements(state, achCatalog, now)
  const levelAfter = levelFromXp(state.xp).level
  return { firstTime, xp, achievements, questsCompleted, leveledUp: levelAfter > levelBefore ? levelAfter : null }
}

export function recordOpeningEvent(state, opening, mode, { clean = false, seenTotal = null, masteredTotal = null, catalog, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const achCatalog = catalog ?? createAchievements()
  syncQuests(state, dateKey, now)
  const levelBefore = levelFromXp(state.xp).level
  markDayActive(state.quests, dateKey)
  if (seenTotal != null) state.stats.openingsSeen = Math.max(state.stats.openingsSeen, seenTotal)
  if (masteredTotal != null) state.stats.openingsMastered = Math.max(state.stats.openingsMastered, masteredTotal)
  let xp = 0
  const questsCompleted = []
  const key = `${mode}:${opening.id}`
  const firstTime = !state.ledger.awardedOpeningIds.includes(key)
  if (mode === 'learn') {
    if (firstTime) {
      state.ledger.awardedOpeningIds.push(key)
      capArray(state.ledger.awardedOpeningIds, 300)
      xp = addXp(state, 15, `Изучен дебют: ${opening.variant || opening.name}`, 'opening', now)
    }
    questsCompleted.push(...advanceQuests(state.quests, 'opening-learn', { uniqueKey: opening.id }))
  } else if (mode === 'drill' && clean) {
    if (firstTime) {
      state.ledger.awardedOpeningIds.push(key)
      capArray(state.ledger.awardedOpeningIds, 300)
      xp = addXp(state, 40, `Освоен дебют: ${opening.variant || opening.name}`, 'opening', now)
    }
    questsCompleted.push(...advanceQuests(state.quests, 'opening-drill', { uniqueKey: opening.id }))
  }
  const achievements = checkAchievements(state, achCatalog, now)
  const levelAfter = levelFromXp(state.xp).level
  return { firstTime, xp, achievements, questsCompleted, leveledUp: levelAfter > levelBefore ? levelAfter : null }
}

export function claimQuestReward(state, questId, { catalog, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const achCatalog = catalog ?? createAchievements()
  syncQuests(state, dateKey, now)
  const q = state.quests.items.find(item => item.id === questId)
  if (!q || q.claimed || q.progress < q.target) return { ok: false, xp: 0, achievements: [], leveledUp: null }
  const key = `${state.quests.date}:${q.id}`
  if (state.ledger.awardedQuestKeys.includes(key)) {
    q.claimed = true
    return { ok: false, xp: 0, achievements: [], leveledUp: null }
  }
  const levelBefore = levelFromXp(state.xp).level
  q.claimed = true
  state.ledger.awardedQuestKeys.push(key)
  capArray(state.ledger.awardedQuestKeys, 300)
  state.quests.completedTotal++
  markDayActive(state.quests, dateKey)
  const xp = addXp(state, q.xp, `Задание: ${q.title}`, 'quest', now)
  const achievements = checkAchievements(state, achCatalog, now)
  const levelAfter = levelFromXp(state.xp).level
  return { ok: true, xp, quest: q, achievements, leveledUp: levelAfter > levelBefore ? levelAfter : null }
}

export function averageAccuracy(state) {
  const hist = state.stats.accuracyHistory
  if (!hist.length) return null
  const sum = hist.reduce((s, item) => s + item.value, 0)
  return Math.round((sum / hist.length) * 10) / 10
}

export function clubSummary(state) {
  const clearedIds = COACH_ORDER.filter(id => !!state.club.cleared[id])
  const nextId = COACH_ORDER.find(id => !state.club.cleared[id]) || null
  return {
    total: COACH_ORDER.length,
    cleared: clearedIds.length,
    allCleared: clearedIds.length === COACH_ORDER.length,
    nextId,
    rows: COACH_ORDER.map((id, idx) => ({
      id,
      rank: idx + 1,
      elo: COACH_ELOS[id],
      cleared: !!state.club.cleared[id],
      isNext: id === nextId,
      attempts: state.club.attempts[id] || state.stats.coaches[id]?.played || 0,
      bestResult: state.club.bestResult[id] || state.stats.coaches[id]?.bestResult || null,
      bestAccuracy: state.club.bestAccuracy[id] ?? state.stats.coaches[id]?.bestAccuracy ?? null,
    })),
  }
}

export function unclaimedRewardsCount(state) {
  return state.quests.items.filter(q => !q.claimed && q.progress >= q.target).length
}

export function exportProgressionBackup(state) {
  return JSON.stringify({ app: 'Chess.kawaii', exportedAt: Date.now(), progression: state }, null, 2)
}

export function importProgressionBackup(text, { catalog, now = Date.now(), dateKey = localDateKey(new Date(now)) } = {}) {
  const parsed = JSON.parse(text)
  const raw = parsed?.progression ?? parsed
  if (!raw || typeof raw !== 'object' || (typeof raw.xp !== 'number' && !raw.stats)) {
    throw new Error('Файл не похож на резервную копию Chess.kawaii.')
  }
  const state = sanitizeProgression(raw, { now, dateKey })
  syncQuests(state, dateKey, now)
  checkAchievements(state, catalog ?? createAchievements(), now)
  return state
}
