import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {Chess} from 'chess.js'

const url=process.argv[2]||new URL('../index.html',import.meta.url).href
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome']
  .find(p=>p&&existsSync(p))
const browser=await chromium.launch({executablePath})
const errors=[]
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:url.startsWith('file:')})
page.setDefaultTimeout(50000)
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{
  const post=Worker.prototype.postMessage
  window.commands=[]
  Worker.prototype.postMessage=function(message,...args){
    if(typeof message==='string')window.commands.push(message)
    return post.call(this,message,...args)
  }
})
const act=key=>page.locator('[data-action="'+key+'"]:visible').first().tap()
const movie=page.locator('.kafka-finale')
async function restore(sans,id='kafka',human='w',clock=0) {
  const chess=new Chess()
  const moves=sans.split(' ').map(san=>chess.move(san).lan)
  const snapshot={id,human,moves,minutes:clock?3:0,time:{w:clock,b:clock}}
  await page.evaluate(item=>localStorage.setItem('dokiChess.v1.current',JSON.stringify(item)),snapshot)
  await page.reload()
}
async function move(from,to) {
  for(const sq of [from,to])await page.locator('[data-sq='+sq+']').tap()
}
const position=()=>page.locator('#board [data-sq]').evaluateAll(tiles=>tiles.map(t=>t.dataset.piece))
async function expectClear(){
  assert.equal(await page.locator('.kafka-finale,.cut-stage').count(),0)
}
try{
  await page.goto(url)
  await restore('f3 e5 g4','kafka','b')
  await move('d8','h4')
  assert.equal(await movie.getAttribute('data-outcome'),'win')
  const saved=await position()
  await page.waitForFunction(()=>document.querySelector('.cut-stage:not([hidden])'))
  assert.equal(await page.locator('.cut-half').count(),2)
  assert.equal(await page.locator('.cut-cell').count(),128)
  assert.deepEqual(await position(),saved)
  await movie.waitFor({state:'detached'})
  await expectClear()
  assert.deepEqual(await position(),saved)
  await act('history')
  await act('open-game')
  await expectClear()
  assert.equal(await page.locator('body').getAttribute('data-page'),'review')
  console.log('OK: checkmate, moving halves, restored position and quiet replay')
  await restore('e4 e5')
  await move('g1','f3')
  await page.locator('#board[data-mode=active]').waitFor()
  assert.ok(await page.evaluate(()=>commands.includes('setoption name UCI_Elo value 1600')))
  await act('resign')
  await act('confirm-resign')
  assert.equal(await movie.getAttribute('data-outcome'),'loss')
  await act('analyse')
  await expectClear()
  await page.locator('.hint-arrow').waitFor()
  await restore('e4 e5','kafka','w',400)
  assert.equal(await movie.getAttribute('data-outcome'),'loss')
  await act('menu')
  await expectClear()
  console.log('OK: 1600 Elo in game, resignation, skip to analysis, clock and menu')
  await restore('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1','kafka','b')
  await move('f6','g8')
  assert.equal(await page.locator('h1').innerText(),'Ничья')
  await expectClear()
  await restore('f3 e5 g4','alya','b')
  await move('d8','h4')
  await expectClear()
  await page.emulateMedia({reducedMotion:'reduce'})
  await restore('f3 e5 g4','kafka','b')
  await move('d8','h4')
  assert.match(await page.locator('h1').innerText(),/победили/)
  await expectClear()
  assert.deepEqual(errors,[])
  console.log('OK: no cut on draw, other coaches, reduced motion')
}finally{await browser.close()}
