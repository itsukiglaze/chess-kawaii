import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { Chess } from 'chess.js'

const file = new URL('../index.html', import.meta.url)
assert.ok(existsSync(file), 'Build index.html with npm run build first')
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find(p => p && existsSync(p))

const browser = await chromium.launch({ headless: true, executablePath })
const errors = []

try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 820 } })
  page.setDefaultTimeout(30000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })

  const game = new Chess()
  const moves = ['f3', 'e5', 'g4'].map(san => game.move(san).lan)
  await page.addInitScript(item => {
    if (!sessionStorage.getItem('init')) {
      sessionStorage.setItem('init', '1')
      localStorage.setItem('dokiChess.v1.current', JSON.stringify(item))
    }
  }, {
    id: 'sayori', human: 'b', moves, minutes: 0, time: { w: 0, b: 0 }, result: null, date: Date.now(),
  })

  await page.goto(file.href)
  await page.waitForSelector('body[data-page="game"]')
  await page.locator('#eval-bar:visible').waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  // Toggle eval bar off and back on in settings.
  await page.locator('[data-action="settings"]').click()
  await page.locator('[data-action="toggle"][data-id="evalBar"]').click()
  await page.locator('#eval-bar').waitFor({ state: 'hidden' })
  await page.locator('[data-action="toggle"][data-id="evalBar"]').click()
  await page.locator('#eval-bar:visible').waitFor()
  await page.locator('dialog [data-action="close"]').first().click()

  // Complete Fool's mate and run full-game review.
  await page.locator('[data-sq="d8"]').click()
  await page.locator('[data-sq="h4"]').click()
  await page.locator('body[data-page="done"]').waitFor()
  assert.equal(await page.locator('#eval-bar .eval-score').innerText(), '0–1')

  await page.locator('[data-action="review-all"]').click()
  await page.locator('.review-card .eval-graph').waitFor()
  const accTexts = await page.locator('.review-card .acc').allInnerTexts()
  assert.equal(accTexts.length, 2)
  assert.match(await page.locator('#intro .bubble').innerText(), /Точность: вы/)
  assert.ok(await page.locator('.moves .mark.blunder').count() >= 1)

  // Jump to g4 (ply 3) and verify square badge & comment.
  await page.locator('.moves .san[data-n="3"]').click()
  assert.equal(await page.locator('#board [data-sq="g4"] .move-badge').innerText(), '??')
  assert.match(await page.locator('#intro .bubble').innerText(), /2\. g4\?\?/)

  // Click eval graph to jump back to start / middle.
  const box = await page.locator('.eval-graph').boundingBox()
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2)
  assert.equal(await page.locator('.moves .san.current').getAttribute('data-n'), '1')

  // Reload and open from history — cached review should appear immediately.
  await page.reload()
  await page.locator('[data-action="history"]').click()
  await page.locator('[data-action="open-game"]').first().click()
  await page.locator('body[data-page="review"]').waitFor()
  await page.locator('.review-card .eval-graph').waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  // Check mobile responsive layout with review card and horizontal eval bar.
  await page.setViewportSize({ width: 390, height: 844 })
  const barBox = await page.locator('#eval-bar').boundingBox()
  const boardBox = await page.locator('#board').boundingBox()
  assert.ok(barBox.width > barBox.height && barBox.y < boardBox.y)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  assert.deepEqual(errors, [])
  console.log('OK: eval bar toggle, full-game review, graph jump, move badge, persistence, desktop & mobile')
} finally {
  await browser.close()
}
