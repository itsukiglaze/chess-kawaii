import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { detectOpening, getOpening, openingCatalog } from '../src/openings.js'
import { puzzleGroups, puzzles } from '../src/puzzles.js'

test('All training openings are legal lines and detected cleanly', () => {
  assert.ok(openingCatalog.length >= 10)
  const ids = new Set()
  for (const op of openingCatalog) {
    assert.ok(op.id && op.name && op.eco && op.idea && op.moves.length >= 4)
    assert.ok(!ids.has(op.id), `Duplicate opening id ${op.id}`)
    ids.add(op.id)
    assert.equal(getOpening(op.id).name, op.name)

    const chess = new Chess()
    for (const uci of op.moves) {
      const m = chess.move(uci)
      assert.ok(m, `Illegal move ${uci} in opening ${op.id}`)
    }
    const detected = detectOpening(chess.history({ verbose: true }))
    assert.ok(detected, `Failed to detect opening ${op.id}`)
    assert.equal(detected.name, op.name)
  }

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
