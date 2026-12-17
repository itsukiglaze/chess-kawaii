import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { Chess } from 'chess.js'

const executablePath = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(path=>path&&existsSync(path))
const browser=await chromium.launch({headless:true,executablePath})
const file=new URL('../index.html',import.meta.url)
const errors=[]
async function open(moves,human='w',minutes=0) {
  const page=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true})
  page.setDefaultTimeout(5500)
  page.on('pageerror',e=>errors.push(e.message))
  if(moves) {
    const game=new Chess()
    const source={id:'sayori',human,moves:moves.split(' ').map(s=>game.move(s).lan),minutes,time:{w:minutes?450:0,b:minutes*60000},result:null,date:Date.now()}
    await page.addInitScript(item=>localStorage.setItem('dokiChess.v1.current',JSON.stringify(item)),source)
  }
  await page.goto(file.href)
  return page
}
const act=(p,name)=>p.locator(`[data-action="${name}"]`).first()
const sq=(p,name)=>p.locator(`[data-sq="${name}"]`)
async function move(page,from,to) {
  await sq(page,from).tap()
  await sq(page,to).tap()
}
try {
  for(const [history,from,to,expected] of [
    ['e4 a5 e5 d5','e5','d6',{d6:'wp',d5:'',e5:''}],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6','e1','g1',{e1:'',g1:'wk',f1:'wr',h1:''}],
    ['a4 h5 a5 h4 a6 h3 axb7 hxg2','b7','a8',{a8:'wn',b7:''}]
  ]) {
    const page=await open(history)
    await move(page,from,to)
    if(to==='a8') await page.locator('[data-id="b7a8n"]').tap()
    for(const [tile,code] of Object.entries(expected)) assert.equal(await sq(page,tile).getAttribute('data-piece'),code)
    console.log('OK:',from,to)
    await page.close()
  }
  const game=await open('f3 e5 g4','b')
  await move(game,'d8','h4')
  assert.match(await game.locator('h1').innerText(),/победили/)
  assert.match(await game.locator('.bubble').innerText(),/Мат/)
  const [download]=await Promise.all([game.waitForEvent('download'),act(game,'pgn').tap()])
  let pgn=''
  for await (const chunk of await download.createReadStream()) pgn+=chunk.toString()
  const replay=new Chess()
  replay.loadPgn(pgn)
  assert(replay.isCheckmate())
  assert.equal(replay.getHeaders().Result,'0-1')
  await act(game,'analyse').tap()
  await game.waitForSelector('.hint-arrow')
  assert.match(await game.locator('.bubble').innerText(),/лучший ход/)
  console.log('OK: checkmate, exported PGN and coach review')
  await game.close()
  const clock=await open('e4 e5','w',3)
  await clock.waitForSelector('[data-page="done"]')
  assert.match(await clock.locator('.bubble').innerText(),/Время истекло/)
  await clock.close()
  const setup=await open()
  await setup.locator('[data-action=group][data-id=club]').tap()
  for(let i=0;i<3;i++) await act(setup,'coach').tap()
  await setup.locator('.just').nth(2).waitFor()
  await setup.locator('.just').first().tap()
  assert.equal(await setup.locator('.coach .card-label').count(),4)
  await act(setup,'settings').tap()
  await setup.locator('[data-theme=blue].theme').tap()
  await setup.locator('dialog [data-action="time"]').tap()
  await setup.locator('[data-id="5"]').tap()
  await act(setup,'start').tap()
  assert.match(await setup.locator('#bottom-player .clock').innerText(),/05:00/)
  await act(setup,'menu').tap()
  await setup.reload()
  await setup.waitForSelector('body[data-page="setup"]')
  assert.equal(await setup.locator('body').getAttribute('data-theme'),'blue')
  console.log('OK: flag fall, Just Monika, theme, clocks, back to menu')
  assert.deepEqual(errors,[])
} finally { await browser.close() }
