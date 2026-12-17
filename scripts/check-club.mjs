import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { Chess } from 'chess.js'

const url=process.argv[2] || new URL('../index.html',import.meta.url).href
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome']
  .find(p=>p && existsSync(p))
const browser=await chromium.launch({executablePath})
const errors=[]
const motions=new Set()
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:url.startsWith('file:')})
page.setDefaultTimeout(30000)
page.on('pageerror',err=>errors.push(err.message))
const act=(name,id)=>page.locator('[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'')+':visible').first().tap()
const stage=page.locator('#intro .portrait')
const guests=['alya','masha','miku','teto','kafka']
const club=['monika','sayori','natsuki','yuri']
try {
  await page.goto(url)
  for(const id of [...guests,...club]) {
    if(id===guests[0]) await act('group','guests')
    if(id===club[0]) await act('group','club')
    await act('coach',id)
    const movement=await stage.evaluate(svg=>{
      const head=svg.querySelector('.club-head,.guest-head')
      const moves=svg.getAnimations({subtree:true})
      const cue=head.getAnimations()[0]
      if (!cue) throw Error('Missing greeting animation')
      moves.forEach(a=>a.pause())
      function sample(t) {
        moves.forEach(a=>{a.currentTime=t})
        const origin=new DOMPoint(...head.style.transformOrigin.split(' ').map(parseFloat)).matrixTransform(head.getCTM())
        return [origin.x,origin.y,head.getCTM().b,getComputedStyle(svg.querySelector('.syllable')).opacity]
      }
      const frames=Array.from({length:18},(_,i)=>sample(40*i))
      const hasMotion=selector=>moves.some(a=>a.effect.target.closest(selector))
      return {cue:cue.animationName, frames, width:svg.getBoundingClientRect().width,
        gesture:hasMotion('.guest-gesture'), hair:hasMotion('.guest-lock'),
        speaking:svg.querySelector('.guest-speech')?.getAnimations().length}
    })
    const {frames}=movement
    assert.ok(new Set(frames.map(f=>f[2])).size>3,id+' head movement')
    assert.ok(frames.every(f=>Math.hypot(f[0]-frames[0][0],f[1]-frames[0][1])<movement.width*.07),id+' neck pivot')
    assert.ok(new Set(frames.map(f=>f[3])).size>1,id+' lip movement')
    motions.add(movement.cue)
    if(guests.includes(id)){
      assert.ok(movement.gesture&&movement.hair&&movement.speaking,id+' hands, hair and speech')
    }
    for(const mood of ['joy','shy','focus','surprise','sad','neutral']) {
      await act('react')
      assert.equal(await stage.getAttribute('data-pose'),mood)
    }
    if(guests.includes(id)){
      const blink=await stage.locator('.guest-blink').evaluate(el=>{
        const anim=el.getAnimations()[0]
        const {delay,duration}=anim.effect.getTiming()
        anim.pause()
        return [.84,.90].map(t=>{
          anim.currentTime=delay+duration*t
          return getComputedStyle(el).opacity
        })
      })
      assert.deepEqual(blink,['1','0'])
    }
    await act('start')
    await act('talk')
    await act('ask','compliment')
    assert.equal(await page.locator('dialog .chat-stage .portrait').getAttribute('data-pose'),'shy')
    const answers=new Set()
    for(let i=0;i<3;i++) {
      await act('ask','special')
      answers.add(await page.locator('#chat-answer').innerText())
    }
    assert.equal(answers.size,3)
    assert.ok(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await act('close')
    await act('menu')
    console.log('OK:',id,movement.cue,'speech, expressions and conversation')
  }
  assert.equal(motions.size,guests.length+club.length)
  await page.emulateMedia({reducedMotion:'reduce'})
  await act('coach','natsuki')
  await act('react')
  assert.equal(await stage.evaluate(el=>el.getAnimations({subtree:true}).length),0)
  await act('start')
  await act('hint')
  await page.locator('.hint-arrow').waitFor()
  assert.equal(await stage.getAttribute('data-pose'),'focus')
  const game=new Chess()
  await page.addInitScript(item=>{
    localStorage.setItem('dokiChess.v1.current',JSON.stringify(item))
  },{id:'sayori',human:'b',moves:['f3','e5','g4'].map(san=>game.move(san).lan),minutes:0,time:{w:0,b:0}})
  await page.reload()
  for(const sq of ['d8','h4']) await page.locator('[data-sq="'+sq+'"]').tap()
  assert.equal(await stage.getAttribute('data-pose'),'surprise')
  assert.equal(await page.locator('body').getAttribute('data-page'),'done')
  assert.deepEqual(errors,[])
  console.log('OK: reduced motion, Stockfish hint and checkmate')
} finally {await browser.close()}
