import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { say, smallTalk, voices } from '../src/dialogue.js'
import { replyText } from '../src/coach.js'

const ids = ['monika', 'sayori', 'natsuki', 'yuri', 'alya', 'masha', 'miku', 'teto']

function play(sequence) {
  const game = new Chess()
  for (const san of sequence.split(' ')) game.move(san, { strict: true })
  return game
}

// Accept every variant in the coach's own pool, including randomly chosen ones.
function variants(id, event, fields) {
  const pool = voices[id][event]
  if (!pool) return [say(id, event, fields)]
  return pool.map(line => line.replace(/\{(\w+)\}/g, (_, key) => {
    assert.ok(fields[key], `Unexpected placeholder in ${id}.${event}: ${key}`)
    return fields[key]
  }))
}

function checkReaction(game, event, fields = {}, context = {}) {
  const before = [game.fen(), game.history()]
  for (const id of ids) {
    const actual = replyText(game, id, context)
    assert.ok(variants(id, event, fields).includes(actual), `${id} expected ${event}, got ${actual}`)
  }
  assert.deepEqual([game.fen(), game.history()], before)
}

test('Eight distinct voices use their own variants without repeats until the pool runs out', () => {
  assert.deepEqual(new Set(Object.keys(voices)), new Set(ids))
  const fields = { from: 'f3', to: 'e5', victim: 'пешку' }
  const intros = new Set()
  for (const id of ids) {
    assert.ok(voices[id].quiet.length >= 5 && voices[id].thinking.length >= 4, id)
    for (const event of Object.keys(voices.monika)) {
      const expected = variants(id, event, fields)
      assert.ok(expected.length && expected.every(line => line.trim()), `${id}.${event}`)
      const actual = expected.map(() => say(id, event, fields))
      assert.equal(new Set(actual).size, expected.length, `Repeated ${id}.${event}`)
      assert.deepEqual(new Set(actual), new Set(expected))
      if (event === 'intro') intros.add(actual[0])
    }
  }
  assert.equal(intros.size, ids.length)
})

test('The three chat replies vary by speaker and do not repeat across a cycle boundary', () => {
  const game = new Chess()
  const all = new Set()
  for (const id of ids) {
    const replies = [0, 1, 2, 3].map(n => smallTalk(game, id, 'joke', n))
    assert.notEqual(replies[2], replies[3])
    for (const answer of replies.slice(0, 3)) {
      assert.ok(answer.trim())
      assert.notEqual(answer, smallTalk(game, id, 'score'))
      all.add(answer)
    }
  }
  assert.equal(all.size, ids.length * 3)
})

test('Replaying the same move after undo changes the response only with repeat enabled', () => {
  const game = play('e4 e5')
  checkReaction(game, 'center')
  game.undo()
  game.undo()
  game.move('e4')
  game.move('e5')
  checkReaction(game, 'repeat', {}, { repeat: true })
  checkReaction(game, 'center', {}, { repeat: false })
})

test('Early queen advice applies to either player’s first queen sortie', () => {
  checkReaction(play('e4 e5 Qh5 Nc6'), 'earlyQueen')
  checkReaction(play('e4 e5 Nf3 Qf6 Nc3'), 'earlyQueen')
  const second = play('e4 e5 Qh5 Nc6 Qf3 Nf6')
  const late = play('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 Nc3 Nf6 Qe2 h6')
  for (const id of ids) {
    assert.notEqual(replyText(second, id), say(id, 'earlyQueen'))
    assert.notEqual(replyText(late, id), say(id, 'earlyQueen'))
  }
})

test('After a queen capture the speaker distinguishes losing a queen from winning one', () => {
  const game = play('e4 e5 Nf3 Qh4 Nxh4')
  checkReaction(game, 'queenLost')
  game.move('Nc6')
  checkReaction(game, 'queenTaken')
})

test('Short and long castling elicit different comments for the coach and the player', () => {
  for (const [line, next] of [
    ['e4 e5 Nf3 Nc6 Bc4 Nf6 O-O', 'Bc5'],
    ['d4 d5 Nc3 Nf6 Bf4 Nc6 Qd2 e6 O-O-O', 'Be7']
  ]) {
    const game = play(line)
    checkReaction(game, 'castle')
    game.move(next)
    checkReaction(game, 'playerCastle')
  }
})

test('Trade, threat and opportunity messages reflect the available captures', () => {
  checkReaction(play('e4 e5 Nf3 Nc6 d4 exd4'), 'trade')
  const board = '4k3/8/8/4p3/8/5N2/8/4K3'
  const fields = { from: 'f3', to: 'e5', victim: 'пешку' }
  checkReaction(new Chess(board + ' w - - 0 1'), 'chance', fields)
  checkReaction(new Chess(board + ' b - - 0 1'), 'danger', fields)
})

test('A check takes priority over a repeated move and names the actual checking piece', () => {
  checkReaction(play('e4 d5 Bb5+'), 'check', { from: 'b5' }, { repeat: true })
  const discovered = new Chess('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1')
  discovered.move('Bc4+')
  checkReaction(discovered, 'check', { from: 'e1' })
})

test('Score compares piece values from the perspective of whoever is to move', () => {
  // Same number of pieces. White has a rook, black has a knight.
  const board = '4k3/8/8/8/8/8/7n/R3K3'
  const white = new Chess(board + ' w - - 0 1')
  const black = new Chess(board + ' b - - 0 1')
  const checked = play('e4 d5 Bb5+')
  for (const id of ids) {
    const even = say(id, 'scoreEven')
    assert.equal(smallTalk(new Chess(), id, 'score'), even)
    assert.equal(smallTalk(white, id, 'score'), say(id, 'scoreAhead'))
    assert.equal(smallTalk(black, id, 'score'), say(id, 'scoreBehind'))
    const warning = smallTalk(checked, id, 'score')
    assert.ok(warning.includes(even) && warning !== even)
  }
})
