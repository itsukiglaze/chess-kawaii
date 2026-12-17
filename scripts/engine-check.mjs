// Standalone integration test. Run with node scripts/engine-check.mjs.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { Chess } from 'chess.js'

const { outputFiles } = await build({
  entryPoints: ['src/engine.js'],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'chessEngine',
  loader: { '.txt': 'text', '.wasm': 'binary' },
})
const file = pathToFileURL(join(tmpdir(), 'doki-chess-' + randomUUID() + '.html'))

const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find(path => path && existsSync(path))

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  await writeFile(file, '<meta charset="UTF-8"><script>' + outputFiles[0].text + '</script>')
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(file.href)
  await page.evaluate(() => {
    window.commands = []
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message, ...args) {
      if (typeof message === 'string') window.commands.push(message)
      return post.call(this, message, ...args)
    }
    window.engine = new chessEngine.Engine()
  })
  const search = (game, options) => page.evaluate(
    ({ fen, options }) => window.engine.search(fen, options),
    { fen: game.fen(), options: { timeMs: 150, ...options } }
  )
  const game = new Chess()
  // Replay a fixed opening so an early random blunder cannot end the game
  // or force a single reply before the remaining levels are exercised.
  const cases = [
    [600, 'e4', 4, 32], [800, 'e5', 5, 24], [1000, 'Nf3', 7, 16], [1200, 'Nc6', 9, 10],
    [1500, 'Bc4'], [1600, 'Bc5'], [1750, 'O-O'], [1950, 'Nf6'], [2200, 'd3'], [undefined, 'd6'],
  ]
  for (const [elo, openingMove, depth, variations = 3] of cases) {
    const moves = game.history({ verbose: true }).map(m => m.lan)
    const { best, lines } = await search(game, { moves, elo, multiPv: 3 })
    const commands = await page.evaluate(() => window.commands.splice(0))
    const native = !!elo && !depth
    assert(commands.includes('setoption name UCI_LimitStrength value ' + native))
    if (native) assert(commands.includes('setoption name UCI_Elo value ' + elo))
    assert(commands.includes('setoption name MultiPV value ' + variations))
    assert(commands.includes('go movetime 150' + (depth ? ' depth ' + depth : '')))
    assert.equal(lines.length, 3)
    assert.equal(new Set(lines.map(line => line.move)).size, 3)
    for (const { move, score, pv } of lines) {
      assert.equal(pv[0], move)
      assert(Number.isFinite(score))
      const copy = new Chess(game.fen())
      for (const step of pv) copy.move(step)
    }
    if (elo === undefined) assert.equal(best, lines[0].move)
    console.log(elo ?? 'Full strength', new Chess(game.fen()).move(best).san)
    game.move(openingMove)
  }

  const mate = new Chess()
  for (const san of ['f3', 'e5', 'g4']) mate.move(san)
  const { best, lines } = await search(mate)
  assert.equal(best, 'd8h4')
  assert.equal(lines[0].mate, 1)
  mate.move(best)
  assert.equal((await search(mate)).best, null)

  const aborted = await page.evaluate(async fen => {
    const first = window.engine.search(fen).catch(error => error.name)
    const second = window.engine.search(fen).catch(error => error.name)
    window.engine.cancel()
    return Promise.all([first, second])
  }, game.fen())
  assert.deepEqual(aborted, ['AbortError', 'AbortError'])
  game.move((await search(game)).best)
  await page.evaluate(() => window.engine.destroy())
  assert.deepEqual(errors, [])
  console.log('OK: offline, 9 levels, full strength, history, MultiPV, mate, cancellation and recovery')
} finally {
  await browser.close()
  await unlink(file)
}
