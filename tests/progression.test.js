import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { createAchievements } from '../src/achievements.js'
import { advanceQuests, computeActiveStreak, generateDailyQuests } from '../src/quests.js'
import {
  COACH_ORDER, COACH_ELOS, claimQuestReward, clubSummary, computeRatingUpdate,
  createEmptyProgression, exportProgressionBackup, importProgressionBackup,
  levelFromXp, loadOrMigrateProgression, ratingConfidence, recordGameFinished,
  recordGameReview, recordOpeningEvent, recordPuzzleSolved, syncQuests,
} from '../src/progression.js'

const catalog = createAchievements({ puzzleTotal: 17, openingTotal: 20 })

function playLine(sans) {
  const g = new Chess()
  return sans.map(s => g.move(s).lan)
}

test('Achievement catalog contains 30+ unique, valid, achievable entries', () => {
  assert.ok(catalog.length >= 30, `Expected >=30 achievements, got ${catalog.length}`)
  const ids = new Set(catalog.map(a => a.id))
  assert.equal(ids.size, catalog.length)
  for (const a of catalog) {
    assert.ok(a.title.length > 0)
    assert.ok(a.desc.length > 0)
    assert.ok(a.icon.length > 0)
    assert.ok(a.target >= 1)
    assert.ok(a.xp > 0)
  }
})

test('XP and level curve scales monotonically and returns valid progress percentages', () => {
  const l0 = levelFromXp(0)
  assert.equal(l0.level, 1)
  assert.equal(l0.pct, 0)
  const l1 = levelFromXp(100)
  assert.equal(l1.level, 2)
  const lBig = levelFromXp(5000)
  assert.ok(lBig.level >= 8)
  assert.ok(lBig.pct >= 0 && lBig.pct <= 100)
  assert.ok(lBig.current < lBig.next)
})

test('Transparent rating update respects strength, assistance damping, and confidence', () => {
  const low = { value: 1000, rd: 260, games: 0 }
  assert.equal(ratingConfidence(low).key, 'low')
  const winStrong = computeRatingUpdate(low, { coachElo: 1500, score: 1, hints: 0, undos: 0 })
  const winWeak = computeRatingUpdate(low, { coachElo: 600, score: 1, hints: 0, undos: 0 })
  assert.ok(winStrong.delta > winWeak.delta)
  assert.ok(winStrong.rd < low.rd)

  const winAssisted = computeRatingUpdate(low, { coachElo: 1500, score: 1, hints: 2, undos: 1 })
  assert.ok(winAssisted.delta < winStrong.delta)
  const winHeavyAssist = computeRatingUpdate(low, { coachElo: 1500, score: 1, hints: 3, undos: 2 })
  assert.equal(winHeavyAssist.delta, 0)

  const loss = computeRatingUpdate(low, { coachElo: 800, score: 0, hints: 1, undos: 0 })
  assert.ok(loss.delta < 0)
  assert.equal(ratingConfidence({ value: 1200, rd: 80, games: 18 }).key, 'high')
})

test('Anti-abuse: short resign grants 0 XP, no rating change, no win streak or farming', () => {
  const s = createEmptyProgression(1000, '2026-12-19')
  const shortResign = {
    id: 'sayori', human: 'w', minutes: 0, date: 1001,
    moves: playLine(['e4', 'e5']),
    result: { title: 'Вы проиграли', code: '0–1', reason: 'Вы сдались' },
  }
  const r = recordGameFinished(s, shortResign, { catalog, now: 1001, dateKey: '2026-12-19' })
  assert.equal(r.eligible, false)
  assert.equal(r.xp, 0)
  assert.equal(r.rating, null)
  assert.equal(s.xp, 0)
  assert.equal(s.rating.games, 0)
  assert.equal(s.stats.gamesPlayed, 0)
  assert.equal(s.stats.coaches.sayori.played, 1)
})

test('Idempotency: duplicate game, puzzle, opening, and review rewards never double-award', () => {
  const s = createEmptyProgression(1000, '2026-12-19')
  const game = {
    id: 'sayori', human: 'b', minutes: 0, date: 2000,
    moves: playLine(['f3', 'e5', 'g4', 'Qh4#']),
    result: { title: 'Вы победили!', code: '0–1', reason: 'Мат' },
  }
  const first = recordGameFinished(s, game, { catalog, now: 2000, dateKey: '2026-12-19' })
  assert.equal(first.eligible, true)
  assert.ok(first.xp > 0)
  assert.ok(first.clubClearedNow)
  const xpAfterFirst = s.xp
  const dup = recordGameFinished(s, game, { catalog, now: 2001, dateKey: '2026-12-19' })
  assert.equal(dup.duplicate, true)
  assert.equal(s.xp, xpAfterFirst)

  // Puzzle first solve vs re-solve
  const p = { id: 'm1-backrank', title: 'Коридор для ладьи', rating: 600 }
  const pz1 = recordPuzzleSolved(s, p, { hintStep: 0, catalog, now: 2100, dateKey: '2026-12-19' })
  assert.ok(pz1.xp > 0)
  const xpAfterPz = s.xp
  const pz2 = recordPuzzleSolved(s, p, { hintStep: 0, catalog, now: 2200, dateKey: '2026-12-19' })
  assert.equal(pz2.firstTime, false)
  assert.equal(pz2.xp, 0)
  assert.equal(s.xp, xpAfterPz)

  // Opening drill clean vs repeat
  const op = { id: 'italian', name: 'Итальянская партия', variant: 'Тишайшая игра' }
  const op1 = recordOpeningEvent(s, op, 'drill', { clean: true, seenTotal: 1, masteredTotal: 1, catalog, now: 2300, dateKey: '2026-12-19' })
  assert.equal(op1.xp, 40)
  const op2 = recordOpeningEvent(s, op, 'drill', { clean: true, seenTotal: 1, masteredTotal: 1, catalog, now: 2400, dateKey: '2026-12-19' })
  assert.equal(op2.xp, 0)

  // Review reward idempotency
  const rev1 = recordGameReview(s, game, { accuracy: { w: 12, b: 98 } }, { catalog, now: 2500, dateKey: '2026-12-19' })
  assert.equal(rev1.duplicate, false)
  assert.equal(s.stats.accuracyHistory.length, 1)
  const rev2 = recordGameReview(s, game, { accuracy: { w: 12, b: 98 } }, { catalog, now: 2600, dateKey: '2026-12-19' })
  assert.equal(rev2.duplicate, true)
  assert.equal(s.stats.accuracyHistory.length, 1)
})

test('Daily quests generate 3 distinct difficulties, dedup items, and rollover auto-claims', () => {
  const q1 = generateDailyQuests('2026-12-19')
  const q2 = generateDailyQuests('2026-12-19')
  assert.equal(q1.length, 3)
  assert.deepEqual(q1.map(q => q.diff), ['easy', 'medium', 'hard'])
  assert.deepEqual(q1.map(q => q.id), q2.map(q => q.id))

  const s = createEmptyProgression(1000, '2026-12-19')
  s.quests.items[0] = { id: 'puzzle-2', title: 'Решите 2 задачи', diff: 'easy', target: 2, progress: 0, xp: 50, event: 'puzzle', claimed: false, seenIds: [] }
  advanceQuests(s.quests, 'puzzle', { uniqueKey: 'p1' })
  advanceQuests(s.quests, 'puzzle', { uniqueKey: 'p1' }) // duplicate ignored
  assert.equal(s.quests.items[0].progress, 1)
  advanceQuests(s.quests, 'puzzle', { uniqueKey: 'p2' })
  assert.equal(s.quests.items[0].progress, 2)

  // Rollover auto-claims completed quest without losing XP!
  const auto = syncQuests(s, '2026-12-20', 5000)
  assert.equal(auto.length, 1)
  assert.equal(auto[0].xp, 50)
  assert.equal(s.xp, 50)
  assert.equal(s.quests.completedTotal, 1)
  assert.equal(claimQuestReward(s, 'puzzle-2', { catalog, dateKey: '2026-12-20' }).ok, false)

  // Active streak tolerates yesterday gap cleanly
  assert.equal(computeActiveStreak(['2026-12-17', '2026-12-18'], '2026-12-19'), 2)
  assert.equal(computeActiveStreak(['2026-12-16', '2026-12-17'], '2026-12-19'), 0)
})

test('Defeating all 9 coaches unlocks club-gm achievement and finale exactly once', () => {
  const s = createEmptyProgression(1000, '2026-12-19')
  let finaleCount = 0
  const moves = playLine(['f3', 'e5', 'g4', 'Qh4#'])
  for (let i = 0; i < COACH_ORDER.length; i++) {
    const id = COACH_ORDER[i]
    const res = recordGameFinished(s, {
      id, human: 'b', minutes: 0, date: 3000 + i * 1000, moves,
      result: { title: 'Вы победили!', code: '0–1', reason: 'Мат' },
    }, { clubMatch: true, catalog, now: 3000 + i * 1000, dateKey: '2026-12-19' })
    if (res.finaleUnlockedNow) finaleCount++
  }
  assert.equal(finaleCount, 1)
  assert.equal(clubSummary(s).allCleared, true)
  assert.ok(s.achievements['club-gm'])
  assert.equal(COACH_ELOS.sayori, 600)
  assert.equal(COACH_ELOS.monika, 2200)
})

test('Legacy migration reconstructs stats safely and backup roundtrip rejects bad JSON', () => {
  const moves = playLine(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'])
  const legacyArchive = [{
    id: 'vera', human: 'w', minutes: 5, date: 10000, moves,
    result: { title: 'Вы победили!', code: '1–0', reason: 'Мат' },
    review: { accuracy: { w: 96, b: 40 } },
  }]
  const s = loadOrMigrateProgression(null, {
    archive: legacyArchive,
    solvedPuzzles: new Set(['m1-backrank']),
    openingProgress: { italian: { seen: true, perfect: true, lastAt: 10000 } },
    catalog,
    now: 20000,
    dateKey: '2026-12-19',
  })
  assert.equal(s.meta.migratedFromLegacy, true)
  assert.equal(s.stats.coaches.alya.wins, 1) // former guest 'vera' mapped to 'alya'
  assert.equal(s.stats.bestAccuracy, 96)
  assert.equal(s.stats.puzzlesSolvedTotal, 1)
  assert.equal(s.stats.openingsMastered, 1)
  assert.ok(s.achievements['accuracy-95'])
  assert.ok(s.achievements['beat-alya'])

  // Re-recording migrated game should not double-award
  const dup = recordGameFinished(s, legacyArchive[0], { catalog, now: 21000, dateKey: '2026-12-19' })
  assert.equal(dup.duplicate, true)

  const backup = exportProgressionBackup(s)
  const restored = importProgressionBackup(backup, { catalog, now: 22000, dateKey: '2026-12-19' })
  assert.equal(restored.xp, s.xp)
  assert.equal(restored.rating.value, s.rating.value)
  assert.throws(() => importProgressionBackup('{"bad":true}', { catalog }))

  // Corrupted quests inside backup regenerate safely instead of crashing UI.
  const brokenQuests = JSON.parse(backup)
  brokenQuests.progression.quests.items = [null, { broken: true }, {}]
  const healed = importProgressionBackup(JSON.stringify(brokenQuests), { catalog, now: 23000, dateKey: '2026-12-19' })
  assert.equal(healed.quests.items.length, 3)
  assert.ok(healed.quests.items.every(q => q.id && q.title && q.target >= 1))
})

test('Short resign review does not unlock accuracy achievements or inflate bestAccuracy', () => {
  const s = createEmptyProgression(1000, '2026-12-19')
  const shortResign = {
    id: 'sayori', human: 'w', minutes: 0, date: 9001,
    moves: playLine(['e4', 'e5']),
    result: { title: 'Вы проиграли', code: '0–1', reason: 'Вы сдались' },
  }
  const rev = recordGameReview(s, shortResign, { accuracy: { w: 100, b: 80 } }, { catalog, now: 9002, dateKey: '2026-12-19' })
  assert.equal(rev.xp, 0)
  assert.equal(s.stats.bestAccuracy, 0)
  assert.equal(s.stats.accuracyHistory.length, 0)
  assert.equal(s.achievements['accuracy-95'], undefined)
})
