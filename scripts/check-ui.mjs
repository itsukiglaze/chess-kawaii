// Run after npm run build. The browser opens the same local file as the player.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Chess } from 'chess.js'
import { chromium } from 'playwright-core'

const file = new URL('../index.html', import.meta.url)
assert.ok(existsSync(file), 'Build index.html with npm run build first')
const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find(path => path && existsSync(path))

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })

  const find = selector => page.locator(selector)
  const button = (action, id) => find(`[data-action="${action}"]${id ? `[data-id="${id}"]` : ''}`)
  const square = sq => find(`#board [data-sq="${sq}"]`)
  const state = phase => find(`body[data-page="${phase}"]`).waitFor()
  const notation = () => find('.moves .san').allTextContents()

  async function checkBoard(moves) {
    const game = new Chess()
    for (const san of moves) game.move(san, { strict: true })
    const expected = Object.fromEntries(game.board().flat().filter(Boolean)
      .map(piece => [piece.square, piece.color + piece.type]))
    const actual = await find('#board [data-sq]').evaluateAll(tiles =>
      Object.fromEntries(tiles.filter(tile => tile.querySelector('.piece'))
        .map(tile => [tile.dataset.sq, tile.dataset.piece])))
    assert.deepEqual(actual, expected)
  }

  async function waitForReply(ply) {
    await find(`.moves .san.current[data-n="${ply}"]`).waitFor()
    await find('#board[data-mode="active"]').waitFor()
    const moves = await notation()
    assert.equal(moves.length, ply)
    await checkBoard(moves)
    return moves
  }

  await page.goto(file.href)
  await state('setup')
  assert.equal(await find('#coaches .coach').count(), 5)
  await button('coach','kafka').click()
  assert.match(await find('#top-player .name').innerText(), /Кафка\s*1600/)
  assert.equal(await find('#board .square').count(), 64)
  assert.equal(await find('#board .square').first().getAttribute('data-sq'), 'a8')
  await checkBoard([])
  await button('start').click()
  await state('game')
  await button('hint').click()
  await find('#board .hint-arrow').waitFor()
  const text = await find('#intro .bubble').innerText()
  const match = text.match(/([a-h][1-8])[–×]([a-h][1-8])/)
  assert.ok(match, `No move in hint: ${text}`)
  new Chess().move(match[1] + match[2])
  assert.deepEqual(await notation(), [])
  await square('e2').click()
  assert.equal(await square('e4').evaluate(tile => tile.classList.contains('dot')), true)
  await square('e4').click()
  const first = await waitForReply(2)
  assert.equal(first[0], 'e4')
  assert.equal(await find('#board .hint-arrow').count(), 0)
  console.log('OK: offline start, legal Stockfish hint, e4 by click, AI reply', first[1])

  await button('undo').click()
  assert.deepEqual(await notation(), [])
  assert.ok(await button('undo').isDisabled())
  await checkBoard([])
  await square('d2').dragTo(square('d4'))
  const recorded = await waitForReply(2)
  assert.equal(recorded[0], 'd4')
  await button('resign').click()
  await button('confirm-resign').click()
  await state('done')
  assert.match(await find('#intro .bubble').innerText(), /0–1/)
  console.log('OK: undo, d4 by drag, confirmed resignation')

  await page.reload()
  await state('setup')
  await button('history').click()
  await button('open-game').click()
  await state('review')
  assert.deepEqual(await notation(), recorded)
  await checkBoard(recorded)
  await button('first').click()
  await checkBoard([])
  await button('next').click()
  await checkBoard(['d4'])
  await button('last').click()
  await checkBoard(recorded)
  console.log('OK: archive after reload, replay and navigation')

  await button('menu').click()
  await state('setup')
  await button('group', 'club').click()
  await button('coach', 'yuri').click()
  await button('side', 'b').click()
  await button('start').click()
  await state('game')
  const opening = await waitForReply(1)
  assert.match(await find('#top-player .name').innerText(), /Юри/)
  assert.equal(await find('#board .square').first().getAttribute('data-sq'), 'h1')
  assert.ok(await button('undo').isDisabled())
  assert.deepEqual(errors, [])
  console.log('OK: playing Black, AI opened with', opening[0])
} finally {
  await browser.close()
}
