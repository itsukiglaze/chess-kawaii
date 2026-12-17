import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Chess } from 'chess.js'

const url = process.argv[2] || 'http://127.0.0.1:4173/'
const executablePath = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium','/usr/bin/google-chrome'].find(p => p && existsSync(p))
const browser = await chromium.launch({executablePath})
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const errors = [], assets = new Set()
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{
    if (r.status()>=400) errors.push(r.status()+' '+new URL(r.url()).pathname)
    if (r.ok() && /\.webp$/.test(r.url())) assets.add(r.url())
  })
  page.on('requestfailed',r=>console.log('Network:',new URL(r.url()).pathname,r.failure()?.errorText))
  // Run the official SDK. Replace only the native client with a local recorder.
  await page.addInitScript(()=>{
    window.calls=[]
    window.TelegramWebviewProxy={postEvent:(type,json)=>window.calls.push([type,JSON.parse(json||'{}')])}
  })
  const response = await page.goto(url+'#tgWebAppVersion=8.0&tgWebAppPlatform=android')
  assert.equal(response.status(),200)
  assert.equal(new URL(page.url()).origin,new URL(url).origin)
  const btn = key => page.locator('[data-action="'+key+'"]:visible').first()
  await page.waitForFunction(()=>window.calls.some(([type])=>type==='web_app_ready'))
  await page.waitForFunction(()=>window.calls.some(([type])=>type==='web_app_expand'))
  await page.waitForFunction(()=>document.querySelector('[data-action="start"]')?.innerText.includes('Начать'))
  assert.equal(assets.size,10)
  await page.evaluate(()=>{
    const receive = window.Telegram.WebView.receiveEvent
    receive('safe_area_changed',{top:22,bottom:24,left:0,right:0})
    receive('content_safe_area_changed',{top:14,bottom:0,left:0,right:0})
  })
  const pos = await btn('start').boundingBox()
  assert.ok(pos.y+pos.height<=820, JSON.stringify(pos))
  assert.ok((await page.locator('header').boundingBox()).y>=36)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
  const kafka=page.locator('#coaches .kafka')
  const bounds=await kafka.boundingBox()
  assert.ok(bounds.height>=42 && bounds.y+bounds.height<=pos.y)
  await kafka.tap()
  await page.locator('.speaker.kafka .gold-queen').waitFor({state:'attached'})
  await page.screenshot({path:'tmp/telegram.png'})
  console.log('OK: anonymous launch, SDK, safe areas, 10 portrait assets and Kafka gesture')
  await btn('settings').tap()
  await page.waitForFunction(()=>window.Telegram.WebApp.BackButton.isVisible)
  await page.evaluate(()=>window.Telegram.WebView.receiveEvent('back_button_pressed',{}))
  await page.locator('#modal').waitFor({state:'hidden'})
  await btn('start').tap()
  await page.waitForFunction(()=>window.Telegram.WebApp.isVerticalSwipesEnabled===false)
  for (const sq of ['e2','e4']) await page.locator('[data-sq="'+sq+'"]').tap()
  await page.locator('.moves .san.current[data-n="2"]').waitFor()
  const moves=await page.locator('.moves .san').allTextContents()
  assert.equal(moves[0],'e4')
  const game=new Chess()
  for (const move of moves) game.move(move,{strict:true})
  console.log('OK: BackButton, swipe guard, legal Stockfish reply',moves.join(' '))
  await page.reload()
  await page.locator('.moves .san.current[data-n="2"]').waitFor()
  await page.locator('#intro .speaker.kafka').waitFor()
  assert.deepEqual(await page.locator('.moves .san').allTextContents(),moves)
  assert.deepEqual(errors,[])
  console.log('OK: resumed game after reload')
  await page.close()
  const plain = await browser.newPage()
  plain.setDefaultTimeout(90000)
  plain.on('requestfailed',r=>console.log('Network:',new URL(r.url()).pathname,r.failure()?.errorText))
  const start = Date.now()
  await plain.goto(url,{waitUntil:'domcontentloaded'})
  await plain.waitForSelector('#coaches .coach')
  console.log('Menu in', Date.now()-start, 'ms')
  await plain.waitForFunction(()=>document.querySelector('[data-action="start"]')?.innerText.includes('Начать'))
  console.log('Engine in', Date.now()-start, 'ms')
  assert.equal(await plain.locator('#telegram-sdk').count(),0)
  console.log('OK: browser launch without Telegram')
} finally {
  await browser.close()
}
