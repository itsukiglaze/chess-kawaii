import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import {
  analyzeGame,
  barFillPercent,
  classifyMove,
  formatEval,
  moveAccuracy,
  renderEvalGraph,
  reviewComment,
  reviewEvalAt,
  terminalEval,
  toWhiteEval,
  winPercent,
} from '../src/review.js'

test('toWhiteEval normalizes centipawns and mates to White perspective', () => {
  assert.deepEqual(toWhiteEval('w', { score: 140, mate: null }), { cp: 140, mate: null })
  assert.deepEqual(toWhiteEval('b', { score: 140, mate: null }), { cp: -140, mate: null })
  assert.deepEqual(toWhiteEval('w', { score: 31997, mate: 3 }), { cp: 31997, mate: 3 })
  assert.deepEqual(toWhiteEval('b', { score: 31998, mate: 2 }), { cp: -31998, mate: -2 })
})

test('winPercent, barFillPercent, and formatEval handle equal, advantage, and mate', () => {
  assert.equal(Math.round(winPercent(0)), 50)
  assert.ok(winPercent(300) > 70 && winPercent(-300) < 30)
  assert.equal(winPercent(31999, 1), 100)
  assert.equal(winPercent(-31999, -1), 0)
  assert.equal(winPercent(32000, 0), 100)
  assert.equal(winPercent(-32000, 0), 0)

  assert.equal(barFillPercent(5000), 96)
  assert.equal(barFillPercent(-5000), 4)
  assert.equal(barFillPercent(31999, 1), 100)
  assert.equal(barFillPercent(-31999, -1), 0)

  assert.equal(formatEval(0), '0.0')
  assert.equal(formatEval(145), '+1.5')
  assert.equal(formatEval(-82), '-0.8')
  assert.equal(formatEval(31998, 2), '+M2')
  assert.equal(formatEval(-31999, -1), '-M1')
  assert.equal(formatEval(32000, 0), '1–0')
  assert.equal(formatEval(-32000, 0), '0–1')
})

test('classifyMove assigns marks accurately and never penalizes the best move', () => {
  assert.equal(moveAccuracy(0), 100)
  assert.deepEqual(classifyMove({
    playedLan: 'e2e4', bestLan: 'e2e4', winBefore: 52, winAfter: 48, secondWinBefore: 50,
  }), { mark: '', acc: 100, loss: 0 })

  assert.equal(classifyMove({
    playedLan: 'd1h5', bestLan: 'd1h5', winBefore: 82, winAfter: 82, secondWinBefore: 60,
  }).mark, '!')

  assert.equal(classifyMove({
    playedLan: 'a2a3', bestLan: 'e2e4', winBefore: 52, winAfter: 45,
  }).mark, '?!')

  assert.equal(classifyMove({
    playedLan: 'g2g4', bestLan: 'e2e4', winBefore: 52, winAfter: 40,
  }).mark, '?')

  assert.equal(classifyMove({
    playedLan: 'f2f3', bestLan: 'e2e4', winBefore: 52, winAfter: 25,
  }).mark, '??')

  assert.equal(classifyMove({
    playedLan: 'g2g4', bestLan: 'e2e4', winBefore: 50, winAfter: 46, mateAfter: -1,
  }).mark, '??')
})

test('analyzeGame computes accuracy, marks, eval graph, and respects cancellation', async () => {
  const chess = new Chess()
  const moves = ['f3', 'e5', 'g4', 'Qh4#'].map(san => chess.move(san))
  const progress = []
  const mockScores = [
    // ply 0 (White to move): e4 (+30) vs f3
    { best: 'e2e4', lines: [{ move: 'e2e4', score: 30, mate: null }, { move: 'd2d4', score: 25, mate: null }] },
    // ply 1 (Black to move after f3): e5 (+70)
    { best: 'e7e5', lines: [{ move: 'e7e5', score: 70, mate: null }, { move: 'd7d5', score: 50, mate: null }] },
    // ply 2 (White to move after e5): d4 (-60) vs g4 (walking into mate)
    { best: 'd2d4', lines: [{ move: 'd2d4', score: -60, mate: null }, { move: 'e2e4', score: -70, mate: null }] },
    // ply 3 (Black to move after g4): Qh4# (mate in 1!)
    { best: 'd8h4', lines: [{ move: 'd8h4', score: 31999, mate: 1 }, { move: 'd7d5', score: 120, mate: null }] },
  ]
  let idx = 0
  const fakeEngine = {
    async search() { return mockScores[idx++] },
  }

  const review = await analyzeGame(moves, fakeEngine, {
    onProgress: (done, total) => progress.push([done, total]),
  })
  assert.deepEqual(progress, [[1, 4], [2, 4], [3, 4], [4, 4]])
  assert.equal(review.plies.length, 4)
  assert.equal(review.plies[2].mark, '??')
  assert.equal(review.plies[3].mark, '!')
  assert.equal(review.accuracy.b, 100)
  assert.ok(review.accuracy.w < 70)
  assert.deepEqual(reviewEvalAt(review, 0), { cp: 30, mate: null })
  assert.deepEqual(reviewEvalAt(review, 4), { cp: -32000, mate: 0 })

  const svg = renderEvalGraph(review, 3)
  assert.match(svg, /<svg/)
  assert.match(svg, /graph-dot blunder/)
  assert.match(svg, /graph-dot great/)
  assert.match(reviewComment(review, moves, 4, 'w', 'monika', true), /Точность: вы \d+%, соперник 100%/)
  assert.match(reviewComment(review, moves, 3, 'w', 'monika', false), /2\. g4\?\?/)

  // Cancellation aborts before finishing.
  let calls = 0
  const cancelled = await analyzeGame(moves, {
    async search() { calls++; return mockScores[0] },
  }, { isCancelled: () => calls >= 1 })
  assert.equal(cancelled, null)
  assert.deepEqual(terminalEval(chess), { cp: -32000, mate: 0 })
})
