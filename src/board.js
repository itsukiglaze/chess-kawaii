import { pieceSvg } from './pieces.js'
import { $ } from './ui.js'

const names = { p:'пешка', r:'ладья', n:'конь', b:'слон', k:'король', q:'ферзь' }
const files = 'abcdefgh'
const glyphs = {}
export function glyph(color, piece) {
  const key = color+piece.toUpperCase()
  return glyphs[key] ??= pieceSvg(key)
}

export function createBoard({ onMove, onSetup, onBlocked }) {
  const el = $('#board')
  let position, orientation, mode, coords, marks, selected, targets = [], drag
  const squares = new Map()
  function rebuild() {
    squares.clear()
    el.innerHTML = ''
    for (let i=0;i<64;i++) {
      const file = orientation==='w' ? i%8 : 7-i%8
      const rank = orientation==='w' ? 8-Math.floor(i/8) : 1+Math.floor(i/8)
      const sq = files[file]+rank
      const b = document.createElement('button')
      b.type='button'
      b.dataset.sq = sq
      b.className = `square ${(rank+file)%2?'dark':'light'}`
      if (coords && i%8===0) b.innerHTML += `<span class="rank">${rank}</span>`
      if (coords && i>=56) b.innerHTML += `<span class="file">${files[file]}</span>`
      el.append(b)
      squares.set(sq,b)
    }
  }
  function select(sq) {
    selected = sq
    targets = sq ? position.moves({ square:sq,verbose:true }) : []
    for (const [name,b] of squares) {
      const target = targets.find(m=>m.to===name)
      b.classList.toggle('selected', name===selected)
      b.classList.toggle('dot', !!(marks && target && !target.captured))
      b.classList.toggle('take', !!(marks && target?.captured))
    }
  }
  function move(from,to) {
    const candidate = targets.find(m=>m.from===from && m.to===to)
    if (!candidate) return
    select(null)
    onMove(from,to,!!candidate.promotion)
  }
  function tap(sq) {
    if (mode==='setup') return onSetup()
    if (mode!=='active') return onBlocked()
    if (selected && targets.some(m=>m.to===sq)) return move(selected,sq)
    if (selected!==sq && position.get(sq)?.color===position.turn()) select(sq)
    else select(null)
  }
  function resetDrag() {
    if (!drag) return
    drag.piece.classList.remove('dragging')
    drag.piece.style.transform=''
    el.querySelector('.over')?.classList.remove('over')
    drag=null
  }
  el.addEventListener('pointerdown',e=>{
    if (e.button!==0 || !e.isPrimary) return
    const tile = e.target.closest('[data-sq]')
    if (!tile) return
    const from = tile.dataset.sq
    if (mode!=='active' || position.get(from)?.color!==position.turn()) return
    const piece = tile.querySelector('.piece')
    resetDrag()
    drag={from,piece,id:e.pointerId,x:e.clientX,y:e.clientY,old:selected,rect:tile.getBoundingClientRect()}
    el.setPointerCapture(e.pointerId)
    select(from)
    e.preventDefault()
  })
  const under = e => document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-sq]')
  el.addEventListener('pointermove',e=>{
    if (!drag || drag.id!==e.pointerId) return
    if (!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5) return
    drag.moved=true
    const {rect,piece} = drag
    piece.classList.add('dragging')
    piece.style.transform=`translate(${e.clientX-rect.left-rect.width/2}px,${e.clientY-rect.top-rect.height/2}px) scale(1.13)`
    el.querySelector('.over')?.classList.remove('over')
    under(e)?.classList.add('over')
  })
  el.addEventListener('pointerup',e=>{
    if (!e.isPrimary || e.button!==0) return
    const to = under(e)?.dataset.sq
    if (!drag) { if (to) tap(to); return }
    const {from,moved,old} = drag
    resetDrag()
    if (moved && to!==from) move(from,to)
    else if (old===from) select(null)
  })
  el.addEventListener('lostpointercapture', resetDrag)
  el.addEventListener('pointercancel',resetDrag)
  el.addEventListener('click',e=>{
    const sq=e.target.closest('[data-sq]')?.dataset.sq
    if (sq && e.detail===0) tap(sq)
  })
  el.addEventListener('keydown',e=>{
    if (e.key==='Escape') select(null)
    const step = {ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key]
    if (step) {
      e.preventDefault()
      const tiles = [...squares.values()]
      tiles[tiles.indexOf(e.target)+step]?.focus()
    }
  })
  function arrow(uci) {
    const ids = [...squares.keys()]
    const [a,b] = [ids.indexOf(uci.slice(0,2)),ids.indexOf(uci.slice(2,4))]
    const x=a%8+.5, y=Math.floor(a/8)+.5, dx=b%8+.5-x, dy=Math.floor(b/8)+.5-y
    const end = Math.hypot(dx,dy)
    el.insertAdjacentHTML('beforeend', `<svg class="hint-arrow" viewBox="0 0 8 8" aria-hidden="true">
      <g transform="translate(${x} ${y}) rotate(${Math.atan2(dy,dx)*180/Math.PI})">
        <path fill="#f69c22" stroke="#925414" stroke-width=".023" d="M0 -.086 H${end-.42} V-.235 L${end} 0 L${end-.42} .235 V.086 H0 A.086 .086 0 0 1 0 -.086Z"/>
      </g></svg>`)
  }
  return function render(game,options) {
    resetDrag()
    const rebuildNeeded = options.view!==orientation || coords!==options.coords
    position=game
    orientation=options.view
    mode=options.mode
    coords=options.coords
    marks=options.marks
    if(rebuildNeeded) rebuild()
    el.dataset.mode=mode
    el.querySelector('.hint-arrow')?.remove()
    select(null)
    const last = options.last
    const check=game.inCheck()
    for (const [sq,b] of squares) {
      const p=game.get(sq)
      b.classList.toggle('last',last?.to===sq || last?.from===sq)
      b.classList.toggle('check', check && p?.type==='k' && p.color===game.turn())
      const badge=last?.to===sq && options.mark ? options.mark : ''
      const existing=b.querySelector('.move-badge')
      if(!badge) existing?.remove()
      else if(existing?.textContent!==badge) {
        existing?.remove()
        b.insertAdjacentHTML('beforeend',`<span class="move-badge ${options.markClass||''}" aria-hidden="true">${badge}</span>`)
      }
      b.setAttribute('aria-label', p ? `${sq}, ${p.color==='w'?'белые':'чёрные'}, ${names[p.type]}` : sq)
      const code=p ? p.color+p.type : ''
      if(b.dataset.piece===code) continue
      b.dataset.piece=code
      b.querySelector('.piece')?.remove()
      if(!p) continue
      b.insertAdjacentHTML('beforeend',`<span class="piece ${p.color}">${glyph(p.color,p.type)}</span>`)
      if(options.animate && last?.to===sq && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const ids = [...squares.keys()], a=ids.indexOf(last.from), z=ids.indexOf(last.to)
        const from=`translate(${100*(a%8-z%8)}%,${100*(Math.floor(a/8)-Math.floor(z/8))}%)`
        b.lastElementChild.animate([{transform:from,zIndex:4},{transform:'translate(0,0)',zIndex:4}], {duration:175,easing:'ease-out'})
      }
    }
    if(options.hint) arrow(options.hint)
  }
}
