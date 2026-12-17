import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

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
  page.setDefaultTimeout(20000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })

  const sq = s => page.locator(`#board [data-sq="${s}"]`)
  const move = async (a, b) => { await sq(a).click(); await sq(b).click() }

  await page.goto(file.href)

  // 1. Tactical puzzles: wrong move revert, 2-step hint, Mate in 1 solve, persistence.
  await page.locator('nav [data-action="puzzles"]').click()
  await page.locator('body[data-page="puzzle"]').waitFor()
  assert.match(await page.locator('#heading h1').innerText(), /Коридор для ладьи/)

  await move('g1', 'f1')
  assert.match(await page.locator('#intro .bubble').innerText(), /Не совсем так/)
  await page.waitForFunction(() => document.querySelector('#board [data-sq="g1"]')?.dataset.piece === 'wk')

  await page.locator('[data-action="puzzle-hint"]').click()
  await page.locator('[data-action="puzzle-hint"]').click()
  await page.locator('#board .hint-arrow').waitFor()

  await move('d1', 'd8')
  await page.locator('[data-action="puzzle-next"]').waitFor()
  assert.match(await page.locator('#intro .bubble').innerText(), /Решено!/)

  // 2. Mate in 2 puzzle with automated defender reply & Black-to-move flip check.
  await page.locator('[data-action="puzzle-list"]').click()
  await page.locator('[data-action="pick-puzzle"][data-n="6"]').click()
  assert.match(await page.locator('#heading h1').innerText(), /Оперная атака/)
  await move('b3', 'b8')
  await page.waitForFunction(() => document.querySelectorAll('.moves .san').length === 2)
  await move('d1', 'd8')
  assert.match(await page.locator('#heading h1').innerText(), /Задача решена!/)

  await page.locator('[data-action="puzzle-list"]').click()
  await page.locator('[data-action="pick-puzzle"][data-n="9"]').click()
  assert.equal(await page.locator('#board .square').first().getAttribute('data-sq'), 'h1')

  // Reload and verify solved count persisted.
  await page.reload()
  await page.locator('nav [data-action="puzzles"]').click()
  assert.match(await page.locator('#bottom-player').innerText(), /2\/17/)

  // 3. Guided opening training & auto-detection.
  await page.locator('nav [data-action="play"]').click()
  await page.locator('body[data-page="setup"]').waitFor()
  await page.locator('[data-action="openings"]').click()
  await page.locator('[data-action="pick-opening"][data-id="italian"]').click()
  assert.match(await page.locator('[data-action="openings"]').innerText(), /Итальянская/)

  await page.locator('[data-action="side"][data-id="w"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('body[data-page="game"]').waitFor()
  await move('e2', 'e4')
  await page.locator('.moves .san[data-n="2"]').waitFor()
  assert.deepEqual(await page.locator('.moves .san').allTextContents(), ['e4', 'e5'])
  assert.match(await page.locator('.opening-banner').innerText(), /Итальянская партия/)

  // Guided hint shows next theory move immediately.
  await page.locator('[data-action="hint"]').click()
  await page.locator('#board .hint-arrow').waitFor()
  assert.match(await page.locator('#intro .bubble').innerText(), /По теории/)

  // 4. Start directly from opening position (Sicilian Najdorf).
  await page.locator('[data-action="resign"]').click()
  await page.locator('[data-action="confirm-resign"]').click()
  await page.locator('[data-action="menu"]').click()
  await page.locator('[data-action="openings"]').click()
  await page.locator('[data-action="opening-mode"][data-id="position"]').click()
  await page.locator('[data-action="pick-opening"][data-id="sicilian-najdorf"]').click()
  await page.locator('[data-action="side"][data-id="b"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('.moves .san[data-n="10"]').waitFor()
  assert.match(await page.locator('.opening-banner').innerText(), /Найдорф/)

  // 5. Mobile layout check (no horizontal overflow).
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.locator('nav [data-action="puzzles"]').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.locator('nav [data-action="play"]').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  assert.deepEqual(errors, [])
  console.log('OK: puzzles (M1, M2, Black flip, persistence), guided & position openings, mobile layout')
} finally {
  await browser.close()
}
