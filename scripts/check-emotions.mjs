// Build index.html first, then run node scripts/check-emotions.mjs.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { Chess } from 'chess.js'

const guests = ['alya', 'masha', 'miku', 'teto', 'kafka']
const moods = ['neutral', 'joy', 'surprise', 'focus', 'shy', 'sad']
const arcs={
  alya:['surprise','shy','joy'],
  masha:['joy','shy','surprise'],
  miku:['joy','surprise','shy'],
  teto:['surprise','joy','shy'],
  kafka:['joy','focus','shy'],
}
const pose = (id, mood) => '#pose-' + id + (mood === 'neutral' ? '' : '-' + mood)
const file = new URL('../index.html', import.meta.url)
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].find(path => path && existsSync(path))
const errors = []
const browser = await chromium.launch({ headless: true, executablePath })

const action = (page, name, id) =>
  page.locator(`[data-action="${name}"]${id ? `[data-id="${id}"]` : ''}:visible`).first()
async function move(page, from, to) {
  for (const sq of [from, to]) await page.locator(`#board [data-sq="${sq}"]`).click()
}
function expression(page, id, mood, stage = '#intro .speaker') {
  return page.locator(`${stage}[data-mood="${mood}"] .guest-head > g[clip-path] > use[href="${pose(id, mood)}"]`)
    .waitFor({ state: 'attached' })
}

// Compare the actual SVG artwork at one size and location. A changed chat
// bubble, an animation or a different background must not count as a new pose.
async function checkArt(page) {
  const probe = await page.locator('#intro .speaker .portrait').evaluateHandle(svg => {
    const copy = svg.cloneNode(false)
    copy.setAttribute('viewBox','0 0 100 100')
    copy.innerHTML = '<use width="100" height="100"/>'
    copy.style.cssText = 'position:fixed;left:0;top:0;width:192px;height:192px;z-index:9999;background:#222'
    document.body.append(copy)
    return copy
  })
  const sample = probe.asElement()
  const seen = [await sample.screenshot({ animations: 'disabled' })]
  for (const id of guests) {
    for (const mood of moods) {
      const href = pose(id, mood)
      assert.equal(await page.locator(href).count(), 1, 'Missing or duplicate ' + href)
      await sample.evaluate((svg, ref) => svg.querySelector('use').setAttribute('href', ref), href)
      const pixels = await sample.screenshot({ animations: 'disabled' })
      assert(!seen.some(other => other.equals(pixels)), 'Blank or duplicate artwork for ' + href)
      seen.push(pixels)
    }
  }
  await sample.evaluate(svg => svg.remove())
  await probe.dispose()
  console.log('OK:',seen.length-1,'distinct guest portraits')
}

async function checkGuest(id) {
  const page = await browser.newPage({
    offline: true, reducedMotion: 'reduce', viewport: { width: 1366, height: 850 },
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', err => errors.push([id, err.message]))
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push([id, req.url()]) })
  await page.goto(file.href)
  await action(page, 'group', 'guests').click()
  assert.equal(await action(page, 'group', 'guests').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await page.locator('#coaches [data-action="coach"]')
    .evaluateAll(cards => cards.map(card => card.dataset.id)), guests)
  await action(page, 'coach', id).click()
  await expression(page, id, 'neutral')
  for (const mood of ['joy','shy','focus','surprise','sad','neutral']) {
    await action(page, 'react').click()
    await expression(page, id, mood)
    assert.equal(await page.locator('#intro .guest-portrait').evaluate(svg=>svg.getAnimations({subtree:true}).length),0)
  }
  if (id === guests[0]) await checkArt(page)

  await action(page, 'side', 'w').click()
  await action(page, 'start').click()
  await action(page, 'talk').click()
  await page.locator('dialog[open] .chat-stage[data-mood]').waitFor()
  await action(page, 'ask', 'joke').click()
  await expression(page, id, 'joy', 'dialog[open] .chat-stage')
  for(const mood of ['shy', 'shy']) {
    await action(page,'ask','compliment').click()
    await expression(page, id, mood, 'dialog[open] .chat-stage')
  }
  const answers = new Set()
  for(const mood of arcs[id]){
    await action(page,'ask','special').click()
    await expression(page,id,mood,'dialog[open] .chat-stage')
    answers.add(await page.locator('#chat-answer').innerText())
  }
  assert.equal(answers.size,3)
  await action(page, 'close').click()
  await page.locator('dialog[open]').waitFor({ state: 'hidden' })

  // Start listening before each action to catch short-lived thinking states.
  await Promise.all([
    expression(page, id, 'focus', 'body:has([data-action="hint"]:disabled) #intro .speaker'),
    action(page, 'hint').click(),
  ])
  await page.locator('.hint-arrow').waitFor()
  await Promise.all([
    expression(page, id, 'focus', 'body:has(#board[data-mode="blocked"]) #intro .speaker'),
    move(page, 'e2', 'e4'),
  ])
  await page.locator('.moves .san').nth(1).waitFor()
  await page.locator('#board[data-mode="active"]').waitFor()

  const opening = new Chess()
  const snapshot = {
    id, human: 'b', moves: ['f3', 'e5', 'g4'].map(san => opening.move(san).lan),
    minutes: 0, time: { w: 0, b: 0 }, result: null, date: Date.now(),
  }
  const queen = new Chess()
  const capture = {...snapshot,human:'w',moves:['e4','e5','Nf3','Qh4'].map(m=>queen.move(m).lan)}
  await page.addInitScript(item => localStorage.setItem('dokiChess.v1.current', sessionStorage.getItem('mate')||JSON.stringify(item)), capture)
  await page.reload()
  await move(page,'f3','h4')
  await expression(page,id,'surprise')
  await expression(page,id,'sad')
  await page.evaluate(item=>sessionStorage.setItem('mate',JSON.stringify(item)),snapshot)
  await page.reload()
  await move(page, 'd8', 'h4')
  await page.locator('body[data-page="done"]').waitFor()
  assert.match(await page.locator('h1').innerText(), /победили/i)
  assert.match(await page.locator('#intro .bubble').innerText(), /мат/i)
  await expression(page, id, 'surprise')
  await page.close()
  console.log('OK:', id, 'joke, compliments, three-part scene, hint, computer move, queen loss, checkmate')
}

try {
  for (const id of guests) await checkGuest(id)
  assert.deepEqual(errors, [])
  console.log('OK: no page errors or network requests')
} finally {
  await browser.close()
}
