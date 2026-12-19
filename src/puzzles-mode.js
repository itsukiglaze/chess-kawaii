// Tactical puzzles controller: puzzle state, auto-replies, hints, list modal, and panel rendering.
import { Chess } from 'chess.js'
import { puzzleGroups, puzzles } from './puzzles.js'
import { hintText } from './coach.js'
import { $, closeModal, icon, showModal, stars } from './ui.js'
import { save } from './storage.js'

export function createPuzzlesController(ctx) {
  let index = 0
  let step = 0
  let status = 'solving'
  let hintStep = 0
  let timer = null

  const current = () => puzzles[index]
  const clearTimer = () => { clearTimeout(timer); timer = null }

  function open(idx = null) {
    ctx.cancel()
    ctx.clearEgg()
    closeModal()
    const target = idx !== null ? idx : Math.max(0, puzzles.findIndex(p => !ctx.solvedPuzzles.has(p.id)))
    index = ((target % puzzles.length) + puzzles.length) % puzzles.length
    const p = current()
    const game = new Chess(p.fen)
    const human = game.turn()
    step = 0
    status = 'solving'
    hintStep = 0
    ctx.setState({
      phase: 'puzzle', game, log: [], cursor: 0, result: null, review: null,
      openingBook: null, human, view: human, reaction: 'focus',
      reply: `${p.title} (${puzzleGroups[p.group]}). ${human === 'w' ? 'Ход белых.' : 'Ход чёрных.'}`,
    })
    ctx.render()
    if (ctx.compact()) window.scrollTo(0, 0)
  }

  function move(uci) {
    const st = ctx.getState()
    if (st.phase !== 'puzzle' || status !== 'solving') return
    const p = current()
    const expected = p.moves[step]
    const mv = st.game.move(uci)
    if (!mv) return
    st.log.push(mv)
    ctx.setState({ cursor: st.log.length, hint: '' })
    const immediateMate = (p.group === 'mate1' || p.group === 'mate2') && st.game.isCheckmate()
    if (uci === expected || immediateMate) {
      step++
      if (step >= p.moves.length || st.game.isCheckmate()) {
        status = 'solved'
        ctx.solvedPuzzles.add(p.id)
        save('puzzles', [...ctx.solvedPuzzles])
        const reward = ctx.onSolved(p, hintStep)
        ctx.playSound('win')
        ctx.setState({
          reaction: 'joy',
          reply: reward.xp > 0 ? `Решено! (+${reward.xp} XP) ${p.note}` : `Решено! ${p.note}`,
        })
        ctx.render(true)
      } else {
        ctx.playSound(st.game.inCheck() ? 'check' : mv.captured ? 'capture' : 'move')
        ctx.setState({ reaction: 'surprise', reply: 'Верно! Продолжай комбинацию…' })
        ctx.render(true)
        const id = ctx.nextSerial()
        timer = setTimeout(() => {
          if (id !== ctx.getSerial() || ctx.getState().phase !== 'puzzle') return
          const auto = st.game.move(p.moves[step])
          if (!auto) return
          st.log.push(auto)
          step++
          ctx.playSound(st.game.inCheck() ? 'check' : auto.captured ? 'capture' : 'move')
          ctx.setState({ cursor: st.log.length, reaction: 'focus', reply: 'Твой решающий ход!' })
          ctx.render(true)
        }, 380)
      }
    } else {
      status = 'wrong'
      ctx.playSound('loss')
      ctx.setState({ reaction: 'sad', reply: 'Не совсем так — попробуй другой ход!' })
      ctx.render(true)
      const id = ctx.nextSerial()
      timer = setTimeout(() => {
        if (id !== ctx.getSerial() || ctx.getState().phase !== 'puzzle') return
        st.game.undo()
        st.log.pop()
        status = 'solving'
        ctx.setState({ cursor: st.log.length, reaction: 'focus' })
        ctx.render()
      }, 550)
    }
  }

  function showHint() {
    const st = ctx.getState()
    if (st.phase !== 'puzzle' || status !== 'solving') return
    const p = current()
    if (hintStep === 0) {
      hintStep = 1
      ctx.setState({ reply: p.coachHint, reaction: 'focus' })
      ctx.render()
    } else {
      hintStep = 2
      const target = p.moves[step]
      ctx.setState({ hint: target, reply: hintText(st.game, target, ctx.config.id) })
      ctx.render()
    }
  }

  function listModal() {
    const groupsHtml = Object.entries(puzzleGroups).map(([key, label]) => {
      const list = puzzles.map((p, i) => [p, i]).filter(([p]) => p.group === key)
      const rows = list.map(([p, i]) => {
        const ok = ctx.solvedPuzzles.has(p.id)
        const cur = i === index
        return `<button class="record puzzle-item ${cur ? 'selected' : ''}" data-action="pick-puzzle" data-n="${i}">
          <span><b>${p.title}</b> · ${p.rating}<small>${ok ? 'Решено ✓' : 'Не решено'}</small></span>
          ${ok ? icon('Check') : icon('ChevronRight')}
        </button>`
      }).join('')
      return `<h3>${label}</h3>${rows}`
    }).join('')
    showModal(`Задачи клуба (${ctx.solvedPuzzles.size}/${puzzles.length})`, groupsHtml)
  }

  function renderPanel() {
    const st = ctx.getState()
    const p = current()
    const solved = status === 'solved'
    const past = st.cursor !== st.log.length
    $('#heading').innerHTML = `${stars}<h1>${solved ? 'Задача решена!' : p.title}</h1>${stars}`
    ctx.speech(st.reply, ctx.config.id, ctx.currentMood())
    const san = (m, n) => m ? `<button class="san ${st.cursor === n ? 'current' : ''}" ${solved ? '' : 'disabled'} data-action="jump" data-n="${n}"><span>${m.san}</span></button>` : ''
    let rows = ''
    for (let i = 0; i < st.log.length; i += 2) {
      rows += `<div class="line"><b>${1 + i / 2}.</b>${san(st.log[i], i + 1)}${san(st.log[i + 1], i + 2)}</div>`
    }
    const controls = solved
      ? `<div class="game-actions">
          <button class="secondary" data-action="puzzle-retry">${icon('RotateCcw')}Заново</button>
          <button class="secondary" data-action="puzzle-list">${icon('List')}Все задачи</button>
        </div>
        <button class="primary" data-action="puzzle-next">Следующая задача ${icon('ChevronRight')}</button>`
      : `<div class="game-actions">
          <button class="secondary" data-action="puzzle-list">${icon('List')}Задачи (${ctx.solvedPuzzles.size}/${puzzles.length})</button>
          <button class="secondary" data-action="puzzle-next">Пропустить ${icon('ChevronRight')}</button>
        </div>
        <button class="primary" data-action="puzzle-hint">${icon('Lightbulb')}${hintStep === 0 ? 'Подсказка' : 'Показать ход'}</button>`
    $('#live').innerHTML = `<section class="notation">
      <div class="move-head">${icon('Sparkles')}${puzzleGroups[p.group]} <span>${solved ? 'Решено ✓' : st.human === 'w' ? 'Ход белых' : 'Ход чёрных'}</span></div>
      <div class="moves">${rows || `<div class="empty">${p.title} · рейтинг ${p.rating}<br>${st.human === 'w' ? 'Найди лучший ход за белых' : 'Найди лучший ход за чёрных'}</div>`}</div>
      <div class="nav-moves">
        ${ctx.btn('first', 'ChevronsLeft', 'Начало', solved && st.cursor ? '' : 'disabled')}
        ${ctx.btn('prev', 'ChevronLeft', 'Назад', solved && st.cursor ? '' : 'disabled')}
        ${ctx.btn('next', 'ChevronRight', 'Вперёд', solved && past ? '' : 'disabled')}
        ${ctx.btn('last', 'ChevronsRight', 'Конец', solved && past ? '' : 'disabled')}
      </div>
      </section>${controls}`
  }

  return {
    open,
    move,
    showHint,
    listModal,
    renderPanel,
    clearTimer,
    retry: () => open(index),
    next: () => open((index + 1) % puzzles.length),
    getMood: reaction => status === 'solved' ? 'joy' : status === 'wrong' ? 'sad' : reaction,
    isBoardActive: (gameTurn, human) => status === 'solving' && gameTurn === human,
    canJump: () => status === 'solved',
    playerInfo: () => {
      const p = current()
      return { p, groupLabel: puzzleGroups[p.group], status, index, total: puzzles.length }
    },
  }
}
