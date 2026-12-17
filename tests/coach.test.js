import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { hintText, replyText } from '../src/coach.js'

function position(...moves) {
  const game = new Chess()
  for (const move of moves) game.move(move)
  return game
}

test('Coach explains opening moves, including defense of an attacked pawn', () => {
  assert.match(hintText(new Chess(), 'e2e4', 'sayori'), /e2–e4.+центр.+f1/)
  const game = position('e4', 'e5', 'Nf3')
  assert.match(replyText(game, 'natsuki'), /e5.+f3/)
  assert.match(hintText(game, 'b8c6', 'yuri'), /b8–c6.+защитишь пешку на e5/)
})

test('Mate clue leaves the move for the player to find', () => {
  const game = position('f3', 'e5', 'g4')
  const reply = replyText(game, 'monika')
  assert.match(reply, /мат в один ход/)
  assert.doesNotMatch(reply, /h4/)
  assert.match(hintText(game, 'd8h4', 'monika'), /d8–h4.+мат/)
})

test('Special moves mention the rook, captured pawn or promotion piece', () => {
  const castle = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  assert.match(hintText(castle, 'e1c1', 'monika'), /ладья.+d1/)
  const ep = position('e4', 'a6', 'e5', 'd5')
  assert.match(replyText(ep, 'sayori'), /на проходе/)
  assert.match(hintText(ep, 'e5d6', 'sayori'), /e5×d6.+d5 на проходе/)
  const promotion = new Chess('8/1P5k/8/8/8/8/8/5K2 w - - 0 1')
  assert.match(hintText(promotion, 'b7b8n', 'yuri'), /в коня/)
  assert.match(hintText(promotion, 'b7b8q', 'yuri'), /в ферзя/)
})

test('Pinned pieces cannot take, and check replies identify the attacker', () => {
  const game = new Chess('4k3/4n3/8/5Q2/8/8/8/4R1K1 w - - 0 1')
  assert.doesNotMatch(replyText(game, 'monika'), /f5/)
  assert.doesNotMatch(hintText(game, 'f5f3', 'monika'), /из-под удара/)
  const check = new Chess('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')
  assert.match(replyText(check, 'natsuki'), /Шах с e2/)
  assert.match(hintText(check, 'e1d1', 'yuri'), /из-под шаха/)
})

test('Four distinct voices fit the bubble and leave position and game history intact', () => {
  const game = position('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6')
  const original = [game.fen(), game.pgn(), game.hash(), game.history()]
  const messages = new Set()
  for (const id of ['sayori', 'natsuki', 'yuri', 'monika']) {
    const reply = replyText(game, id)
    const hint = hintText(game, 'b5a4', id)
    assert.ok(reply.length <= 90 && hint.length <= 90)
    messages.add(reply)
    assert.deepEqual([game.fen(), game.pgn(), game.hash(), game.history()], original)
  }
  assert.equal(messages.size, 4)
})
