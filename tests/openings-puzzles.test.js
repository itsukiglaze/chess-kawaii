import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { detectOpening, getOpening, openingCatalog, openingCourses, openingLines, pickSmartOpening } from '../src/openings.js'
import { puzzleGroups, puzzles } from '../src/puzzles.js'

test('All training openings and course lines are legal, annotated, and detected cleanly', () => {
  assert.equal(openingCourses.length, 10)
  assert.equal(openingLines.length, 20)
  assert.ok(openingCatalog.length >= 20)
  const ids = new Set()
  for (const op of openingLines) {
    assert.ok(op.id && op.name && op.courseName && op.eco && op.idea && op.steps.length >= 8)
    assert.ok(!ids.has(op.id), `Duplicate opening id ${op.id}`)
    ids.add(op.id)
    assert.equal(getOpening(op.id).name, op.name)

    const chess = new Chess()
    for (const step of op.steps) {
      assert.ok(step.why && step.why.length > 10, `Missing explanation in ${op.id}.${step.move}`)
      const m = chess.move(step.move)
      assert.ok(m, `Illegal move ${step.move} in opening ${op.id}`)
    }
    const detected = detectOpening(chess.history({ verbose: true }))
    assert.ok(detected, `Failed to detect opening ${op.id}`)
    assert.equal(detected.eco, op.eco)
  }

  // Smart picker prioritizes unstarted, then imperfect, then oldest.
  const first = pickSmartOpening({})
  assert.equal(first.id, openingLines[0].id)
  const partialProgress = Object.fromEntries(openingLines.map((l, i) => [
    l.id,
    i === 3 ? { seen: true, drills: 0, perfect: false, lastAt: 10 } : { seen: true, drills: 1, perfect: true, lastAt: 100 + i },
  ]))
  assert.equal(pickSmartOpening(partialProgress).id, openingLines[3].id)

  // Sub-prefix detection works in regular games.
  const partial = new Chess()
  for (const san of ['e4', 'c5']) partial.move(san)
  assert.equal(detectOpening(partial.history({ verbose: true }))?.name, 'Сицилианская защита')
  assert.equal(detectOpening([]), null)
})

test('All tactical puzzles have valid FENs, legal solution lines, and expected outcomes', () => {
  assert.ok(puzzles.length >= 15)
  const ids = new Set()
  for (const p of puzzles) {
    assert.ok(puzzleGroups[p.group], `Unknown group ${p.group}`)
    assert.ok(!ids.has(p.id), `Duplicate puzzle id ${p.id}`)
    ids.add(p.id)
    assert.ok(p.title && p.coachHint && p.note)
    assert.ok(p.moves.length % 2 === 1, `Odd ply count expected in ${p.id}`)

    const chess = new Chess(p.fen)
    assert.equal(chess.isGameOver(), false, `Puzzle ${p.id} starts already game over`)
    for (let i = 0; i < p.moves.length; i++) {
      const move = chess.move(p.moves[i])
      assert.ok(move, `Illegal move ${p.moves[i]} at ply ${i} in ${p.id}`)
      if (i < p.moves.length - 1) {
        assert.equal(chess.isCheckmate(), false, `Early mate in ${p.id}`)
      }
    }
    if (p.group === 'mate1' || p.group === 'mate2') {
      assert.equal(chess.isCheckmate(), true, `Expected checkmate at end of ${p.id}`)
    }
  }
})
