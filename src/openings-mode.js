// Opening learning controller: 10 courses / 20 lines, Learn & Drill modes, smart pick, and modals.
import { Chess } from 'chess.js'
import { getOpening, openingCourses, openingLines, pickSmartOpening } from './openings.js'
import { $, closeModal, icon, showModal, stars } from './ui.js'
import { save } from './storage.js'

const plyLabel = i => `${1 + Math.floor(i / 2)}${i % 2 ? '...' : '.'}`

function buildLineLog(steps) {
  const g = new Chess(), moves = []
  for (const s of steps) {
    const m = g.move(s.move)
    if (!m) break
    moves.push(m)
  }
  return { g, moves }
}

export function createOpeningsController(ctx) {
  let line = null
  let mode = 'learn'
  let status = 'active'
  let mistakes = 0
  let wrongStreak = 0
  let filter = 'all'
  let timer = null

  const clearTimer = () => { clearTimeout(timer); timer = null }

  function learnReply(cursor, log) {
    if (!line) return ''
    if (cursor === 0) {
      const s0 = line.steps[0], san0 = log[0]?.san || ''
      return `«${line.name}» (${line.eco}). ${line.idea} Первый ход — ${plyLabel(0)} ${san0}: ${s0.why}`
    }
    const prevStep = line.steps[cursor - 1], prevSan = log[cursor - 1]?.san || ''
    if (cursor >= log.length) {
      return `<b>${plyLabel(cursor - 1)} ${prevSan}:</b> ${prevStep.why}<br><b>Линия «${line.name}» изучена!</b> Закрепи ходы по памяти или сыграй с тренером.`
    }
    const nextStep = line.steps[cursor], nextSan = log[cursor]?.san || ''
    return `<b>${plyLabel(cursor - 1)} ${prevSan}:</b> ${prevStep.why}<br><small>Дальше ${plyLabel(cursor)} ${nextSan}: ${nextStep.why}</small>`
  }

  function markSeen(id) {
    const prev = ctx.openingProgress[id] || { drills: 0, perfect: false }
    ctx.openingProgress[id] = { ...prev, seen: true, lastAt: Date.now() }
    save('openings', ctx.openingProgress)
    const op = getOpening(id)
    if (op) ctx.onOpeningEvent(op, 'learn', { clean: false })
  }

  function finishLine(lastMove, lastStep) {
    status = 'done'
    ctx.setState({ hint: '' })
    const prev = ctx.openingProgress[line.id] || { drills: 0, perfect: false }
    const clean = mistakes === 0
    ctx.openingProgress[line.id] = {
      seen: true,
      drills: (prev.drills || 0) + 1,
      perfect: prev.perfect || clean,
      lastAt: Date.now(),
    }
    save('openings', ctx.openingProgress)
    const reward = ctx.onOpeningEvent(line, 'drill', { clean })
    ctx.playSound('win')
    ctx.setState({
      reaction: 'joy',
      reply: clean
        ? `Отлично, без единой ошибки!${reward.xp ? ` (+${reward.xp} XP)` : ''} «${line.name}» (${lastMove.san}: ${lastStep.why}) — линия освоена ★`
        : `Линия «${line.name}» пройдена! Ошибок: ${mistakes}. Повтори ещё раз без ошибок или сыграй с тренером.`,
    })
    ctx.render(true)
  }

  function jumpTrainer(n, animate = false) {
    const st = ctx.getState()
    if (st.phase !== 'opening' || !line) return
    const cursor = Math.max(0, Math.min(st.log.length, n))
    const hint = cursor < st.log.length ? line.steps[cursor].move : ''
    let reaction = 'focus'
    if (cursor >= st.log.length) {
      status = 'done'
      reaction = 'joy'
      markSeen(line.id)
    } else {
      status = 'active'
    }
    ctx.setState({ cursor, hint, reaction, reply: learnReply(cursor, st.log) })
    ctx.render(animate)
  }

  function open(id = null, nextMode = mode) {
    ctx.cancel()
    ctx.clearEgg()
    closeModal()
    const target = (id ? getOpening(id) : line || (ctx.config.openingId && getOpening(ctx.config.openingId)) || pickSmartOpening(ctx.openingProgress)) || openingLines[0]
    line = target
    mode = nextMode === 'drill' ? 'drill' : 'learn'
    mistakes = 0
    wrongStreak = 0
    if (mode === 'learn') {
      const built = buildLineLog(target.steps)
      status = 'active'
      ctx.setState({
        phase: 'opening', game: built.g, log: built.moves, cursor: 0,
        result: null, review: null, reviewSummary: false, openingBook: null,
        human: target.side, view: target.side, hint: target.steps[0]?.move || '',
        reaction: 'focus', reply: learnReply(0, built.moves),
      })
      ctx.render()
    } else {
      const game = new Chess()
      const human = target.side
      ctx.setState({
        phase: 'opening', game, log: [], cursor: 0,
        result: null, review: null, reviewSummary: false, openingBook: null,
        human, view: human, hint: '', reaction: 'focus',
      })
      if (game.turn() !== human) {
        status = 'auto'
        ctx.setState({ reply: `Повторяем «${target.name}» (${target.eco}) за чёрных. Отвечаю 1-м ходом…` })
        ctx.render()
        const serialId = ctx.getSerial()
        timer = setTimeout(() => {
          const st = ctx.getState()
          if (serialId !== ctx.getSerial() || st.phase !== 'opening' || mode !== 'drill' || !line) return
          const s0 = line.steps[0]
          const auto = st.game.move(s0.move)
          if (!auto) return
          st.log.push(auto)
          ctx.setState({ cursor: st.log.length })
          ctx.playSound(st.game.inCheck() ? 'check' : auto.captured ? 'capture' : 'move')
          if (st.log.length >= line.steps.length) finishLine(auto, s0)
          else {
            status = 'active'
            ctx.setState({ reaction: 'focus', reply: `Сыграно 1. ${auto.san}. ${s0.why} Твой ход по теории!` })
            ctx.render(true)
          }
        }, 360)
      } else {
        status = 'active'
        ctx.setState({ reply: `Повтори «${target.name}» (${target.eco}) по памяти за белых. Твой первый ход!` })
        ctx.render()
      }
    }
    if (ctx.compact()) window.scrollTo(0, 0)
  }

  function move(uci) {
    const st = ctx.getState()
    if (st.phase !== 'opening' || !line) return
    if (mode === 'learn') {
      if (st.cursor >= st.log.length) return
      const step = line.steps[st.cursor]
      if (uci === step.move) {
        const played = st.log[st.cursor]
        ctx.playSound(played.san.includes('+') || played.san.includes('#') ? 'check' : played.captured ? 'capture' : 'move')
        jumpTrainer(st.cursor + 1, true)
      } else {
        ctx.playSound('loss')
        ctx.setState({ reaction: 'sad', hint: step.move, reply: `В теории здесь ход ${st.log[st.cursor].san}: ${step.why}` })
        ctx.render()
      }
      return
    }
    if (status !== 'active' || st.game.turn() !== st.human) return
    const step = line.steps[st.log.length]
    if (!step) return
    const mv = st.game.move(uci)
    if (!mv) return
    st.log.push(mv)
    ctx.setState({ cursor: st.log.length })
    if (uci === step.move) {
      wrongStreak = 0
      ctx.setState({ hint: '' })
      if (st.log.length >= line.steps.length) {
        finishLine(mv, step)
        return
      }
      ctx.playSound(st.game.inCheck() ? 'check' : mv.captured ? 'capture' : 'move')
      ctx.setState({ reaction: 'surprise', reply: `Верно (${mv.san})! ${step.why}` })
      status = 'auto'
      ctx.render(true)
      const nextStep = line.steps[st.log.length]
      const serialId = ctx.nextSerial()
      timer = setTimeout(() => {
        const cur = ctx.getState()
        if (serialId !== ctx.getSerial() || cur.phase !== 'opening' || mode !== 'drill' || !line) return
        const auto = cur.game.move(nextStep.move)
        if (!auto) return
        cur.log.push(auto)
        ctx.setState({ cursor: cur.log.length })
        if (cur.log.length >= line.steps.length) {
          finishLine(auto, nextStep)
          return
        }
        status = 'active'
        ctx.playSound(cur.game.inCheck() ? 'check' : auto.captured ? 'capture' : 'move')
        ctx.setState({ reaction: 'focus', reply: `Отвечаю ${auto.san}. ${nextStep.why} Твой следующий ход!` })
        ctx.render(true)
      }, 360)
    } else {
      mistakes++
      wrongStreak++
      status = 'wrong'
      ctx.playSound('loss')
      const expectedSan = new Chess(mv.before).move(step.move)?.san || step.move
      if (wrongStreak >= 2) {
        ctx.setState({ reaction: 'sad', hint: step.move, reply: `Подсказка: по теории здесь ${expectedSan}. ${step.why}` })
      } else {
        ctx.setState({ reaction: 'sad', hint: '', reply: `Не совсем по линии — попробуй ещё раз! (ошибок: ${mistakes})` })
      }
      ctx.render(true)
      const serialId = ctx.nextSerial()
      timer = setTimeout(() => {
        const cur = ctx.getState()
        if (serialId !== ctx.getSerial() || cur.phase !== 'opening' || mode !== 'drill') return
        cur.game.undo()
        cur.log.pop()
        status = 'active'
        ctx.setState({ cursor: cur.log.length, reaction: 'focus' })
        ctx.render()
      }, 650)
    }
  }

  function showHint() {
    const st = ctx.getState()
    if (st.phase !== 'opening' || mode !== 'drill' || status !== 'active' || !line) return
    const step = line.steps[st.log.length]
    if (!step) return
    if (!st.hint) mistakes++
    const expectedSan = st.game.moves({ verbose: true }).find(m => m.lan === step.move)?.san || step.move
    ctx.setState({ hint: step.move, reply: `Подсказка: сыграй ${expectedSan}. ${step.why}`, reaction: 'focus' })
    ctx.render()
  }

  function stepForward() {
    const st = ctx.getState()
    if (st.phase !== 'opening' || mode !== 'learn' || !line || st.cursor >= st.log.length) return
    const m = st.log[st.cursor]
    ctx.playSound(m.san.includes('+') || m.san.includes('#') ? 'check' : m.captured ? 'capture' : 'move')
    jumpTrainer(st.cursor + 1, true)
  }

  function openingsModal() {
    const m = ctx.config.openingMode === 'position' ? 'position' : 'guided'
    const items = openingLines.map(op => {
      const active = ctx.config.openingId === op.id
      return `<button class="record opening-item ${active ? 'selected' : ''}" data-action="pick-opening" data-id="${op.id}">
        <span><b>${op.name}</b> · ${op.eco} · ${op.side === 'w' ? 'Белые' : 'Чёрные'}<small>${op.line} — ${op.idea}</small></span>
        ${active ? icon('Check') : icon('ChevronRight')}
      </button>`
    }).join('')
    showModal('Тренировка дебюта', `
      <button class="secondary opening-lab-link" data-action="opening-lab">${icon('BookOpen')}Интерактивные курсы (${openingCourses.length} курсов · ${openingLines.length} линий)</button>
      <div class="opening-modes" role="group" aria-label="Режим дебюта">
        <button type="button" data-action="opening-mode" data-id="guided" aria-pressed="${m === 'guided'}">С 1-го хода</button>
        <button type="button" data-action="opening-mode" data-id="position" aria-pressed="${m === 'position'}">С позиции дебюта</button>
      </div>
      <p>${m === 'guided' ? 'Тренер отвечает строго по выбранной теории и подсказывает план.' : 'Партия сразу начнётся после основных ходов дебюта.'}</p>
      <button class="setting" data-action="pick-opening" data-id="">Обычная партия (без дебюта)${!ctx.config.openingId ? icon('Check') : ''}</button>
      ${items}`)
  }

  function coursesModal() {
    const seenCount = openingLines.filter(l => ctx.openingProgress[l.id]?.seen).length
    const masteredCount = openingLines.filter(l => ctx.openingProgress[l.id]?.perfect).length
    const filters = [['all', 'Все'], ['w', 'Белые'], ['b', 'Чёрные'], ['review', 'На повторение']]
    const filterBar = `<div class="opening-modes course-filters" role="group" aria-label="Фильтр курсов">${filters.map(([id, label]) =>
      `<button type="button" data-action="opening-filter" data-id="${id}" aria-pressed="${filter === id}">${label}</button>`
    ).join('')}</div>`
    const coursesHtml = openingCourses.map(course => {
      const lines = course.lines.filter(l =>
        filter === 'w' ? l.side === 'w' : filter === 'b' ? l.side === 'b' : filter === 'review' ? !ctx.openingProgress[l.id]?.perfect : true
      )
      if (!lines.length) return ''
      const doneInCourse = course.lines.filter(l => ctx.openingProgress[l.id]?.perfect).length
      const rows = lines.map(l => {
        const prog = ctx.openingProgress[l.id]
        const active = ctx.getState().phase === 'opening' && line?.id === l.id
        const badge = prog?.perfect
          ? '<span class="line-status mastered">Освоено ★</span>'
          : prog?.seen ? '<span class="line-status seen">Изучено</span>' : '<span class="line-status new">Новый</span>'
        return `<button class="record opening-item line-item ${active ? 'selected' : ''}" data-action="pick-trainer-line" data-id="${l.id}">
          <span><b>${l.name}</b> · ${l.side === 'w' ? 'Белые' : 'Чёрные'}<small>${l.line}</small></span>
          ${badge}${icon('ChevronRight')}
        </button>`
      }).join('')
      return `<section class="course-block">
        <div class="course-head"><h3>${course.name} · ${course.eco}</h3><span>${doneInCourse}/${course.lines.length} ★</span></div>
        <p class="course-idea">${course.short}</p>
        ${rows}
      </section>`
    }).join('')
    const emptyNote = coursesHtml ? '' : `<div class="placeholder">${icon('Sparkles')}<h3>Все линии освоены!</h3><p>Вы прошли без ошибок все ${openingLines.length} вариантов. Можете повторить любой курс или сыграть спарринг с тренером.</p></div>`
    showModal(`Курсы дебютов (${masteredCount}/${openingLines.length})`, `
      <div class="opening-summary">
        <span>Изучено: <b>${seenCount}/${openingLines.length}</b></span>
        <span>Освоено без ошибок: <b>${masteredCount}/${openingLines.length}</b></span>
      </div>
      <button class="primary opening-smart-btn" data-action="opening-smart">${icon('Sparkles')}Умная тренировка</button>
      ${filterBar}
      ${coursesHtml || emptyNote}`)
  }

  function renderPanel() {
    const st = ctx.getState()
    const op = line
    const seenCount = openingLines.filter(l => ctx.openingProgress[l.id]?.seen).length
    const masteredCount = openingLines.filter(l => ctx.openingProgress[l.id]?.perfect).length
    const past = st.cursor !== st.log.length
    const done = status === 'done'
    const canNav = mode === 'learn' || done
    $('#heading').innerHTML = `${stars}<h1>${op.variant || op.name}</h1>${stars}`
    ctx.speech(st.reply, ctx.config.id, ctx.currentMood())
    const san = (m, n) => m ? `<button class="san ${st.cursor === n ? 'current' : ''}" ${canNav ? '' : 'disabled'} data-action="jump" data-n="${n}"><span>${m.san}</span></button>` : ''
    let rows = ''
    for (let i = 0; i < st.log.length; i += 2) {
      rows += `<div class="line"><b>${1 + i / 2}.</b>${san(st.log[i], i + 1)}${san(st.log[i + 1], i + 2)}</div>`
    }
    const controls = mode === 'learn'
      ? `<div class="game-actions">
          <button class="secondary" data-action="opening-courses">${icon('List')}Курсы (${seenCount}/${openingLines.length})</button>
          <button class="secondary" data-action="opening-sparring">${icon('Play')}Сыграть с тренером</button>
        </div>
        ${st.cursor < st.log.length
          ? `<button class="primary" data-action="opening-step">${st.cursor === 0 ? 'Начать разбор' : 'Следующий ход'} ${icon('ChevronRight')}</button>`
          : `<button class="primary" data-action="opening-trainer-mode" data-id="drill">${icon('Sparkles')}Проверить по памяти</button>`}`
      : done
        ? `<div class="game-actions review-actions">
            <button class="secondary" data-action="opening-restart">${icon('RotateCcw')}Ещё раз</button>
            <button class="secondary" data-action="opening-courses">${icon('List')}Курсы (${masteredCount}/${openingLines.length})</button>
            <button class="secondary full-review" data-action="opening-smart">${icon('Sparkles')}Следующая линия</button>
          </div>
          <button class="primary" data-action="opening-sparring">${icon('Play')}Сыграть с тренером</button>`
        : `<div class="game-actions">
            <button class="secondary" data-action="opening-courses">${icon('List')}Курсы (${masteredCount}/${openingLines.length})</button>
            <button class="secondary" data-action="opening-restart">${icon('RotateCcw')}Заново</button>
          </div>
          <button class="primary" data-action="opening-hint" ${status !== 'active' ? 'disabled' : ''}>${icon('Lightbulb')}Показать ход</button>`
    const statusTag = mode === 'learn'
      ? `${st.cursor}/${op.steps.length}`
      : done ? (mistakes === 0 ? 'Освоено ★' : `Ошибок: ${mistakes}`) : `${st.log.length}/${op.steps.length}`
    $('#live').innerHTML = `<section class="notation">
      <div class="move-head">${icon('BookOpen')}${op.eco} · ${op.side === 'w' ? 'Белые' : 'Чёрные'} <span>${statusTag}</span></div>
      <div class="opening-mode-bar" role="group" aria-label="Режим изучения дебюта">
        <button type="button" data-action="opening-trainer-mode" data-id="learn" aria-pressed="${mode === 'learn'}">Изучение</button>
        <button type="button" data-action="opening-trainer-mode" data-id="drill" aria-pressed="${mode === 'drill'}">По памяти</button>
      </div>
      <div class="moves">${rows || `<div class="empty">${op.courseName} · ${op.line}<br>${op.side === 'w' ? 'Сделай первый ход белыми по теории' : 'Жди первый ход белых и отвечай по теории'}</div>`}</div>
      <div class="nav-moves">
        ${ctx.btn('first', 'ChevronsLeft', 'Начало', canNav && st.cursor ? '' : 'disabled')}
        ${ctx.btn('prev', 'ChevronLeft', 'Назад', canNav && st.cursor ? '' : 'disabled')}
        ${ctx.btn('next', 'ChevronRight', 'Вперёд', canNav && past ? '' : 'disabled')}
        ${ctx.btn('last', 'ChevronsRight', 'Конец', canNav && past ? '' : 'disabled')}
      </div>
      </section>${controls}`
    const movesEl = $('.moves'), currentEl = $('.san.current')
    if (currentEl) movesEl.scrollTop = currentEl.offsetTop - movesEl.clientHeight / 2 + 18
  }

  return {
    open,
    move,
    showHint,
    stepForward,
    openingsModal,
    coursesModal,
    renderPanel,
    clearTimer,
    setFilter: id => { filter = id || 'all'; coursesModal() },
    getLine: () => line,
    getMode: () => mode,
    getStatus: () => status,
    getMistakes: () => mistakes,
    smartOpen: () => {
      const next = pickSmartOpening(ctx.openingProgress)
      open(next.id, ctx.openingProgress[next.id]?.seen ? 'drill' : 'learn')
    },
    restart: () => { if (line) open(line.id, mode) },
    switchMode: nextMode => { if (line) open(line.id, nextMode) },
    pickLine: id => open(id, mode),
    handleJump: n => {
      if (mode === 'drill' && status !== 'done') return
      if (mode === 'learn') { jumpTrainer(n); return }
      const st = ctx.getState()
      const cursor = Math.max(0, Math.min(st.log.length, n))
      const reply = cursor > 0 && line?.steps[cursor - 1]
        ? `<b>${plyLabel(cursor - 1)} ${st.log[cursor - 1].san}:</b> ${line.steps[cursor - 1].why}`
        : line ? `«${line.name}» (${line.eco}). ${line.idea}` : st.reply
      ctx.setState({ cursor, reply })
      ctx.render()
    },
    getMood: reaction => status === 'done' ? (mistakes === 0 ? 'joy' : 'focus') : status === 'wrong' ? 'sad' : reaction,
    isBoardActive: (cursor, logLen, gameTurn, human) => !!line && ((mode === 'learn' && cursor < logLen) || (mode === 'drill' && status === 'active' && gameTurn === human)),
    isInteractive: (cursor, logLen, gameTurn, human) => !!line && (mode === 'learn' ? cursor < logLen : (status === 'active' && gameTurn === human)),
  }
}
