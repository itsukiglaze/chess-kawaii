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

  // 5. Interactive Opening Learning System: courses modal, learn walkthrough, drill recall, persistence, smart next & sparring.
  await page.locator('nav [data-action="opening-lab"]').click()
  await page.locator('body[data-page="opening"]').waitFor()
  await page.locator('[data-action="opening-courses"]').click()
  await page.locator('[data-action="pick-trainer-line"][data-id="italian"]').click()
  assert.match(await page.locator('#heading h1').innerText(), /Тишайшая игра/)
  assert.equal(await page.locator('.opening-mode-bar [data-id="learn"]').getAttribute('aria-pressed'), 'true')
  await page.locator('#board .hint-arrow').waitFor()

  // Step through all 10 plies in Learn mode using button + keyboard ArrowRight.
  for (let i = 0; i < 8; i++) await page.locator('[data-action="opening-step"]').click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('#intro .bubble').innerText(), /изучена!/)

  // Switch to Drill (По памяти) mode, test wrong-move revert, restart cleanly, and master without errors.
  await page.locator('.primary[data-action="opening-trainer-mode"][data-id="drill"]').waitFor()
  await page.locator('.opening-mode-bar [data-id="drill"]').click()
  await page.waitForFunction(() => document.querySelectorAll('.moves .san').length === 0)
  await move('d2', 'd4')
  assert.match(await page.locator('#intro .bubble').innerText(), /Не совсем по линии/)
  await page.waitForFunction(() => document.querySelector('#board [data-sq="d2"]')?.dataset.piece === 'wp')

  await page.locator('[data-action="opening-restart"]').click()
  await move('e2', 'e4'); await page.locator('.moves .san[data-n="2"]').waitFor()
  await move('g1', 'f3'); await page.locator('.moves .san[data-n="4"]').waitFor()
  await move('f1', 'c4'); await page.locator('.moves .san[data-n="6"]').waitFor()
  await move('c2', 'c3'); await page.locator('.moves .san[data-n="8"]').waitFor()
  await move('d2', 'd3'); await page.locator('.moves .san[data-n="10"]').waitFor()
  assert.match(await page.locator('#intro .bubble').innerText(), /освоена ★/)

  // Verify persisted course progress, color filter, Smart Training & Sparring launch.
  await page.locator('[data-action="opening-courses"]').click()
  assert.match(await page.locator('#dialog-title').innerText(), /1\/20/)
  assert.match(await page.locator('[data-action="pick-trainer-line"][data-id="italian"]').innerText(), /Освоено ★/)
  await page.locator('[data-action="opening-filter"][data-id="b"]').click()
  assert.equal(await page.locator('[data-action="pick-trainer-line"][data-id="italian"]').count(), 0)
  await page.locator('#modal [data-action="opening-smart"]').click()
  assert.match(await page.locator('#heading h1').innerText(), /Гамбит Эванса/)
  await page.locator('[data-action="opening-sparring"]').click()
  await page.locator('body[data-page="game"]').waitFor()
  assert.match(await page.locator('.opening-banner').innerText(), /Гамбит Эванса/)

  // Verify Black-side Drill auto-plays White's 1. e4 and shows hint arrow after 2 consecutive mistakes.
  await page.locator('nav [data-action="opening-lab"]').click()
  await page.locator('body[data-page="opening"]').waitFor()
  await page.locator('[data-action="opening-courses"]').click()
  await page.locator('[data-action="pick-trainer-line"][data-id="sicilian-najdorf"]').click()
  await page.locator('.opening-mode-bar [data-id="drill"]').click()
  await page.locator('.moves .san[data-n="1"]').waitFor()
  assert.equal(await page.locator('#board .square').first().getAttribute('data-sq'), 'h1')
  await move('e7', 'e5')
  await page.waitForFunction(() => document.querySelector('#board [data-sq="e7"]')?.dataset.piece === 'bp')
  await move('d7', 'd5')
  await page.locator('#board .hint-arrow').waitFor()
  await page.waitForFunction(() => document.querySelector('#board [data-sq="d7"]')?.dataset.piece === 'bp')
  await page.locator('nav [data-action="play"]').click()
  await page.locator('body[data-page="setup"]').waitFor()

  // 6. Responsive layout check (900px desktop, 390px and 360px mobile: zero horizontal overflow).
  for (const vp of [{ width: 900, height: 700 }, { width: 390, height: 844 }, { width: 360, height: 700 }]) {
    await page.setViewportSize(vp)
    await page.locator('nav [data-action="opening-lab"]').click()
    await page.locator('body[data-page="opening"]').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.locator('nav [data-action="puzzles"]').click()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.locator('nav [data-action="play"]').click()
    await page.locator('body[data-page="setup"]').waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  }

  assert.deepEqual(errors, [])
  console.log('OK: puzzles, guided/position openings, 10-course trainer (learn/drill/smart/sparring), mobile layout')
} finally {
  await browser.close()
}
