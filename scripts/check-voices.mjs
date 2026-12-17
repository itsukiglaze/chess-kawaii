// Build first, then run node scripts/check-voices.mjs.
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
].find(path => path && existsSync(path))

const browser = await chromium.launch({ headless: true, executablePath })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })

  const action = (name, id, root = page) =>
    root.locator(`[data-action="${name}"]${id ? `[data-id="${id}"]` : ''}:visible`)
  const dialog = page.locator('dialog[open]')
  const compact = text => text.replace(/\s+/g, '')
  async function opponent() {
    const label = page.locator('#top-player .name')
    const level = label.locator('.elo')
    await level.waitFor()
    const rating = await level.innerText()
    const name = (await label.innerText()).replace(rating, '').trim()
    const elo = rating.replace(/\D/g, '')
    assert.ok(name && Number(elo) > 0, 'Missing coach name or rating')
    return { name, elo }
  }
  async function verifyLabel(el, { name, elo }) {
    const text = compact(await el.innerText())
    assert.ok(text.includes(compact(name)) && text.includes(elo),
      `Expected ${name} (${elo}), got ${text}`)
  }

  await page.goto(file.href)
  assert.match(await page.title(), /^Chess\.kawaii\b/)
  const profiles = []
  for (const group of ['club', 'guests']) {
    const tab = action('group', group)
    await tab.waitFor()
    if (await tab.isEnabled()) await tab.click()
    const ids = await action('coach').evaluateAll(cards => cards.map(card => card.dataset.id))
    assert.equal(ids.length, group==='club'?4:5, group)
    for (const id of ids) {
      assert.ok(id, 'Missing coach ID')
      const card = action('coach', id)
      await card.click()
      const profile = await opponent()
      await verifyLabel(card, profile)
      const bubble = page.locator('.bubble:visible')
      await bubble.waitFor()
      const greeting = (await bubble.getAttribute('aria-label') || await bubble.innerText()).trim()
      assert.ok(greeting, `No greeting for ${id}`)
      profiles.push({ group, id, greeting, ...profile })
    }
  }
  for (const field of ['id', 'name', 'elo', 'greeting']) {
    assert.equal(new Set(profiles.map(p => compact(p[field]))).size, profiles.length, `Duplicate ${field}`)
  }
  console.log('OK:',profiles.length,'coach cards match player names and ratings, distinct greetings')

  const guest = profiles.find(p => p.group === 'guests')
  const expected = { name: guest.name, elo: guest.elo }
  await action('coach', guest.id).click()
  await action('side', 'w').click()
  await action('start').click()
  assert.deepEqual(await opponent(), expected)
  for (const sq of ['e2', 'e4']) await page.locator(`#board [data-sq="${sq}"]`).click()
  const notation = page.locator('.moves .san')
  await notation.nth(1).waitFor()
  await page.locator('#board[data-mode="active"]').waitFor()
  const moves = await notation.allTextContents()
  assert.equal(moves[0], 'e4')
  assert.ok(moves[1].trim())

  await action('talk').click()
  await dialog.waitFor()
  async function ask(topic) {
    const answer = dialog.locator('#chat-answer')
    const previous = await answer.count() ? (await answer.innerText()).trim() : ''
    await action('ask', topic, dialog).click()
    await answer.waitFor()
    await page.waitForFunction(old => {
      const current = document.querySelector('dialog[open] #chat-answer')?.innerText.trim()
      return current && current !== old
    }, previous)
    return (await answer.innerText()).trim()
  }
  const answers = [await ask('joke'), await ask('joke'), await ask('score')]
  assert.equal(new Set(answers).size, 3, 'Chat repeated a reply')
  console.log('OK:', guest.name, 'answered e4, told two different jokes and assessed the score')

  await dialog.locator('[data-action="close"]').first().click()
  await dialog.waitFor({ state: 'hidden' })
  await action('resign').click()
  await action('confirm-resign').click()
  await page.locator('body[data-page="done"]').waitFor()
  await page.reload()
  await action('history').click()
  const record = action('open-game')
  await verifyLabel(record, expected)
  await record.click()
  await page.locator('body[data-page="review"]').waitFor()
  assert.deepEqual(await opponent(), expected)
  assert.deepEqual(await notation.allTextContents(), moves)
  assert.deepEqual(errors, [])
  console.log('OK: guest name, rating and moves survived resignation and reload')

  await action('menu').click()
  await page.setViewportSize({width:360,height:700})
  const sample=await page.locator('#intro .portrait').screenshot()
  await action('profile').click()
  await dialog.locator('#guest-file').setInputFiles({
    name:'portrait.png',mimeType:'image/png',buffer:sample,
  })
  await dialog.locator('#guest-preview img').waitFor()
  await dialog.locator('#guest-name').fill('Весна')
  await dialog.locator('#guest-hello').fill('Тест <игры> с моим портретом')
  await dialog.locator('#guest-apply').click()
  await page.reload()
  await verifyLabel(action('coach',guest.id),{...expected,name:'Весна'})
  assert.equal(await page.locator('.bubble').innerText(),'Тест <игры> с моим портретом')
  assert.equal(await page.locator('#coaches .custom').count(),1)
  await action('profile').click()
  await dialog.locator('#guest-reset').click()
  await dialog.locator('#guest-apply').click()
  await verifyLabel(action('coach',guest.id),expected)
  assert.equal(await page.locator('#coaches .custom').count(),0)
  assert.deepEqual(errors,[])
  console.log('OK: guest portrait, name and greeting can be saved and reset on mobile')
} finally {
  await browser.close()
}
