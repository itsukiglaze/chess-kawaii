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

  await page.goto(file.href)
  await page.locator('body[data-page="setup"]').waitFor()

  // 1. Open «Мой профиль» hub & customize player name + avatar preset, verify persistence.
  await page.locator('#profile-btn').click()
  await page.locator('body[data-page="profile"]').waitFor()
  assert.match(await page.locator('.hub-rating').innerText(), /не является официальным рейтингом FIDE Elo/i)
  assert.equal(await page.locator('.coach-stat-row').count(), 9)

  await page.locator('[data-action="edit-player"]').first().click()
  await page.locator('[data-preset="crown"]').click()
  await page.locator('#player-name').fill('Мастер Юки')
  await page.locator('#player-save').click()
  assert.match(await page.locator('.hub-name-row h2').innerText(), /Мастер Юки/)

  await page.reload()
  await page.locator('#profile-btn').click()
  assert.match(await page.locator('.hub-name-row h2').innerText(), /Мастер Юки/)

  // 2. Check Achievements (>=30), filters, Quests (3 tiers), and Club ladder (9 coaches sorted 600 -> 2200).
  await page.locator('[data-action="hub-tab"][data-id="achievements"]').click()
  const achTotal = await page.locator('.ach-card').count()
  assert.ok(achTotal >= 30, `Expected >=30 achievement cards, got ${achTotal}`)
  await page.locator('[data-action="ach-filter"][data-id="unlocked"]').click()
  assert.equal(await page.locator('.ach-card').count(), 0)
  await page.locator('[data-action="ach-filter"][data-id="all"]').click()

  await page.locator('[data-action="hub-tab"][data-id="quests"]').click()
  assert.equal(await page.locator('.quest-card').count(), 3)
  assert.match(await page.locator('.streak-card').innerText(), /Пропуск дня не даёт штрафов/)

  await page.locator('[data-action="hub-tab"][data-id="club"]').click()
  assert.equal(await page.locator('.ladder-card').count(), 9)
  const elos = await page.locator('.ladder-info .elo').allInnerTexts()
  assert.deepEqual(elos.map(t => Number(t.replace(/\D/g, ''))), [600, 800, 1000, 1200, 1500, 1600, 1750, 1950, 2200])

  // 3. Verify Club match launch banner & anti-abuse on short resignation.
  await page.locator('[data-action="club-play"][data-id="sayori"]').click()
  await page.locator('body[data-page="game"]').waitFor()
  await page.locator('.club-match-banner').waitFor()
  assert.match(await page.locator('#bottom-player .name').innerText(), /Мастер Юки/)
  await page.locator('[data-sq="e2"]').click()
  await page.locator('[data-sq="e4"]').click()
  await page.locator('.moves .san[data-n="2"]').waitFor()
  await page.locator('[data-action="resign"]').click()
  await page.locator('[data-action="confirm-resign"]').click()
  await page.locator('body[data-page="done"]').waitFor()
  assert.match(await page.locator('.reward-card').innerText(), /опыт и рейтинг не начислены/)

  // 4. Finish a legitimate Fool's mate game -> awards XP, updates rating, unlocks achievements, updates accuracy chart.
  const g = new Chess()
  const mateSetup = ['f3', 'e5', 'g4'].map(s => g.move(s).lan)
  await page.evaluate(item => localStorage.setItem('dokiChess.v1.current', JSON.stringify(item)), {
    id: 'sayori', human: 'b', moves: mateSetup, minutes: 0, time: { w: 0, b: 0 }, result: null, date: Date.now(), clubMatch: true,
  })
  await page.reload()
  await page.locator('body[data-page="game"]').waitFor()
  await page.locator('[data-sq="d8"]').click()
  await page.locator('[data-sq="h4"]').click()
  await page.locator('body[data-page="done"]').waitFor()
  assert.match(await page.locator('.reward-card').innerText(), /\+\d+ XP/)
  assert.match(await page.locator('.reward-card').innerText(), /Клуб: пройден!/)
  await page.locator('#award-toast').waitFor()

  // Analyze game and verify accuracy chart renders in profile hub.
  await page.locator('[data-action="review-all"]').click()
  await page.locator('.review-card .eval-graph').waitFor()
  await page.locator('#profile-btn').click()
  await page.locator('.acc-chart svg .acc-dot').waitFor()
  assert.match(await page.locator('.hub-kpis').innerText(), /1В · 0Н · 0П/)

  // 5. Verify Club Completion Finale triggers when defeating the 9th coach (Monika) and replays from Club tab.
  const allExceptMonika = ['sayori', 'masha', 'natsuki', 'miku', 'yuri', 'kafka', 'teto', 'alya']
  await page.evaluate(({ ids, mateSetup }) => {
    const p = JSON.parse(localStorage.getItem('dokiChess.v1.progression'))
    for (const id of ids) p.club.cleared[id] = { clearedAt: Date.now(), attemptsAtClear: 1, bestAccuracy: 88, clean: true }
    delete p.club.cleared.monika
    localStorage.setItem('dokiChess.v1.progression', JSON.stringify(p))
    localStorage.setItem('dokiChess.v1.current', JSON.stringify({
      id: 'monika', human: 'b', moves: mateSetup, minutes: 0, time: { w: 0, b: 0 }, result: null, date: Date.now() + 99, clubMatch: true,
    }))
  }, { ids: allExceptMonika, mateSetup })
  await page.reload()
  await page.locator('[data-sq="d8"]').click()
  await page.locator('[data-sq="h4"]').click()
  await page.locator('dialog.club-finale-modal[open]').waitFor()
  assert.equal(await page.locator('.finale-member').count(), 9)
  await page.locator('dialog.club-finale-modal [data-action="hub-tab"][data-id="club"]').click()
  await page.locator('[data-action="club-finale"]').waitFor()

  // 6. Responsive overflow checks across 1366, 900, 390, and 360px widths on all hub tabs + setup.
  for (const vp of [{ width: 1366, height: 820 }, { width: 900, height: 700 }, { width: 390, height: 844 }, { width: 360, height: 700 }]) {
    await page.setViewportSize(vp)
    for (const tab of ['profile', 'club', 'quests', 'achievements']) {
      await page.locator(`.hub-tabs [data-action="hub-tab"][data-id="${tab}"]`).click()
      const info = await page.evaluate(() => {
        const over = document.documentElement.scrollWidth - window.innerWidth
        if (over <= 0) return { over, items: [] }
        const items = [...document.querySelectorAll('*')]
          .map(el => { const r = el.getBoundingClientRect(); return { tag: el.tagName, cls: String(el.className?.baseVal ?? el.className ?? '').slice(0, 36), right: Math.round(r.right), w: Math.round(r.width) } })
          .filter(x => x.right > window.innerWidth)
          .slice(0, 8)
        return { over, items }
      })
      assert.ok(info.over <= 0, `Horizontal overflow (${info.over}px) on tab=${tab} at ${vp.width}x${vp.height}: ${JSON.stringify(info.items)}`)
    }
    await page.locator('nav [data-action="play"]').click()
    await page.locator('body[data-page="setup"]').waitFor()
    const setupOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(setupOverflow <= 0, `Horizontal overflow (${setupOverflow}px) on setup at ${vp.width}x${vp.height}`)
    await page.locator('#profile-btn').click()
  }

  assert.deepEqual(errors, [])
  console.log(`OK: profile hub, avatar editor, ${achTotal} achievements, 3 daily quests, 9-coach club ladder, anti-abuse, accuracy chart, finale, responsive`)
} finally {
  await browser.close()
}
