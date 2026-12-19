import { Chess } from 'chess.js'
import { Engine } from './engine.js'
import { hintText, replyText } from './coach.js'
import { say, smallTalk } from './dialogue.js'
import { createBoard, glyph } from './board.js'
import { portrait, defaultPortrait, addPortraits } from './portraits.js'
import { animateSpeech } from './speech.js'
import { kafkaFinale, stopFinale } from './kafka-finale.js'
import { editProfile, guestGreeting } from './profile.js'
import { interactions, moodAfterMove, tapSequence } from './expressions.js'
import { $, icon, stars, trainers, formats, enableSound, sound, showModal, closeModal, toast, delay } from './ui.js'
import { analyzeGame, barFillPercent, formatEval, markClasses, renderEvalGraph, reviewComment, reviewEvalAt, terminalEval, toWhiteEval } from './review.js'
import { detectOpening, getOpening, openingLines } from './openings.js'
import { puzzles } from './puzzles.js'
import { createAchievements } from './achievements.js'
import { localDateKey } from './quests.js'
import {
  claimQuestReward, compactRewardSummary, exportProgressionBackup, importProgressionBackup,
  levelFromXp, loadOrMigrateProgression, recordGameFinished, recordGameReview,
  recordOpeningEvent, recordPuzzleSolved, syncQuests, unclaimedRewardsCount,
} from './progression.js'
import { showClubFinale } from './club-finale.js'
import { enqueueAwards, escapeHtml, openPlayerEditor, renderHub, renderPlayerAvatar } from './hub.js'
import { coachId, load, loadArray, loadObject, save } from './storage.js'
import { showAboutModal, showHistoryModal, showSettingsModal, showTimeOptionsModal } from './modals.js'
import { createPuzzlesController } from './puzzles-mode.js'
import { createOpeningsController } from './openings-mode.js'

const config = {
  id: 'alya', side: 'w', minutes: 0, theme: 'green', sound: true, coords: true,
  marks: true, evalBar: true, openingId: null, openingMode: 'guided', ...loadObject('prefs'),
}
config.id = coachId(config.id)
if (!trainers[config.id]) config.id = 'alya'

const archive = loadArray('games')
const solvedPuzzles = new Set(loadArray('puzzles'))
const openingProgress = loadObject('openings')
const achCatalog = createAchievements({ puzzleTotal: puzzles.length, openingTotal: openingLines.length })
let progression = loadOrMigrateProgression(load('progression', null), { archive, solvedPuzzles, openingProgress, catalog: achCatalog })
save('progression', progression)

const engine = new Engine()
const other = color => color === 'w' ? 'b' : 'w'
const trainer = () => trainers[config.id]
const line = event => say(config.id, event)
const jokes = {}, compliments = {}, specials = {}
const playSound = type => config.sound && sound(type, config.id)
const compact = () => matchMedia('(max-width: 820px)').matches
const liveEvalCache = new Map()
const hintedPositions = new Set()

let phase = 'setup', game = new Chess(), log = [], human = 'w', view = 'w', time = {}, tickAt = 0,
  hint = '', pending = '', reply = '', cursor = 0, result = null, serial = 0, retry = false,
  reaction = 'neutral', boardMood = 'neutral', analysisMood = 'focus',
  greeting = line('intro'), previousMove = '', repeated = false, warned = false,
  waitLine = '', finishedLine = '', beforeHint = '',
  egg = 0, eggTimer = null, eggActive = false, finaleTimer = null,
  review = null, reviewSummary = false, reviewProgress = { done: 0, total: 0 }, activeRecord = null, evalTimer = null,
  openingBook = null, hubTab = 'profile', achFilter = 'all',
  gameHints = 0, gameUndos = 0, gameTalked = false, clubMatch = false, lastReward = null

const thinking = () => phase === 'game' && game.turn() !== human
const positionKey = (n = log.length) => log.slice(0, n).map(m => m.lan).join(' ')
const btn = (action, ico, label, attrs = '') =>
  `<button class="tool" type="button" data-action="${action}" aria-label="${label}" title="${label}" ${attrs}>${icon(ico)}</button>`
const clockLabel = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function saveProgression() {
  save('progression', progression)
  refreshProfileButton()
}

function refreshProfileButton() {
  const el = $('#profile-btn')
  if (!el) return
  const lvl = levelFromXp(progression.xp)
  const claimable = unclaimedRewardsCount(progression)
  el.innerHTML = `<span class="mini-player-avatar">${renderPlayerAvatar(progression.player)}</span><span class="profile-lvl">Ур. ${lvl.level}</span>${claimable ? '<i class="notify-dot" aria-hidden="true"></i>' : ''}`
  el.title = `Мой профиль · ${progression.player.name} (Ур. ${lvl.level}, ~${progression.rating.value})`
  el.setAttribute('aria-label', el.title)
  el.classList.toggle('active', phase === 'profile')
}

function refreshSettings() {
  document.body.dataset.theme = config.theme
  const el = $('#sound')
  el.innerHTML = icon(config.sound ? 'Volume2' : 'VolumeX')
  el.title = config.sound ? 'Выключить звук' : 'Включить звук'
  el.setAttribute('aria-label', el.title)
  el.setAttribute('aria-pressed', String(config.sound))
  save('prefs', config)
  refreshProfileButton()
}

function avatar(id, mood = 'neutral') {
  return `<span class="avatar ${id}">${id === 'me' ? renderPlayerAvatar(progression.player) : portrait(id, mood)}</span>`
}

function clearFinaleTimer() {
  clearTimeout(finaleTimer)
  finaleTimer = null
}

function clearEgg() {
  clearTimeout(eggTimer)
  egg = 0
  eggActive = false
  $('#panel').classList.remove('glitch')
}

function cancel() {
  clearTimeout(evalTimer)
  puzzlesCtrl.clearTimer()
  openingsCtrl.clearTimer()
  serial++
  engine.cancel()
  pending = ''
  retry = false
  hint = ''
}

const getSharedState = () => ({ phase, game, log, cursor, result, review, reviewSummary, openingBook, human, view, hint, reply, reaction })
function patchSharedState(patch) {
  if ('phase' in patch) phase = patch.phase
  if ('game' in patch) game = patch.game
  if ('log' in patch) log = patch.log
  if ('cursor' in patch) cursor = patch.cursor
  if ('result' in patch) result = patch.result
  if ('review' in patch) review = patch.review
  if ('reviewSummary' in patch) reviewSummary = patch.reviewSummary
  if ('openingBook' in patch) openingBook = patch.openingBook
  if ('human' in patch) human = patch.human
  if ('view' in patch) view = patch.view
  if ('hint' in patch) hint = patch.hint
  if ('reply' in patch) reply = patch.reply
  if ('reaction' in patch) reaction = patch.reaction
}

const puzzlesCtrl = createPuzzlesController({
  config, solvedPuzzles, btn, compact, playSound, render, speech, currentMood, cancel, clearEgg,
  getState: getSharedState, setState: patchSharedState,
  getSerial: () => serial, nextSerial: () => ++serial,
  onSolved(p, hintStep) {
    const reward = recordPuzzleSolved(progression, p, { hintStep, solvedTotal: solvedPuzzles.size, catalog: achCatalog })
    saveProgression()
    enqueueAwards(reward)
    return reward
  },
})

const openingsCtrl = createOpeningsController({
  config, openingProgress, btn, compact, playSound, render, speech, currentMood, cancel, clearEgg,
  getState: getSharedState, setState: patchSharedState,
  getSerial: () => serial, nextSerial: () => ++serial,
  onOpeningEvent(op, mode, { clean }) {
    const seenTotal = openingLines.filter(l => openingProgress[l.id]?.seen).length
    const masteredTotal = openingLines.filter(l => openingProgress[l.id]?.perfect).length
    const reward = recordOpeningEvent(progression, op, mode, { clean, seenTotal, masteredTotal, catalog: achCatalog })
    saveProgression()
    enqueueAwards(reward)
    return reward
  },
})

const renderBoard = createBoard({
  onMove: requestMove,
  onSetup: () => { toast('Выберите тренера и нажмите «Начать партию»'); $('#panel').scrollIntoView({ block: 'nearest' }) },
  onBlocked: () => { if (phase === 'game' && cursor !== log.length) jump(log.length) },
})

addPortraits()
for (const el of document.querySelectorAll('[data-icon]')) el.outerHTML = icon(el.dataset.icon)

function player(c) {
  const me = c === human
  if (phase === 'puzzle') {
    const { p, groupLabel, status, index, total } = puzzlesCtrl.playerInfo()
    const active = status === 'solving' && game.turn() === c
    const badge = me ? `${solvedPuzzles.size}/${total}` : `${index + 1}/${total}`
    return `${avatar(me ? 'me' : config.id, boardMood)}
      <div class="player-info">
        <div class="name">${me ? `${escapeHtml(progression.player.name)} (${human === 'w' ? 'Белые' : 'Чёрные'})` : trainer().name}${me ? '' : `<span class="elo" title="Рейтинг задачи">${p.rating}</span>`}
          ${active ? '<span class="turn-dot"></span>' : ''}</div>
        <div class="subline">${me ? 'Решено задач' : groupLabel}</div>
      </div>
      ${c === view ? btn('flip', 'ArrowDownUp', 'Перевернуть доску') : ''}<div class="clock">${icon(me ? 'Check' : 'Sparkles')}<strong>${badge}</strong></div>`
  }
  if (phase === 'opening' && openingsCtrl.getLine()) {
    const op = openingsCtrl.getLine()
    const tMode = openingsCtrl.getMode()
    const posTurn = tMode === 'learn' ? (cursor ? new Chess(log[cursor - 1].after).turn() : 'w') : game.turn()
    const active = openingsCtrl.getStatus() === 'active' && posTurn === c && (tMode === 'learn' || c === human)
    const mastered = openingLines.filter(l => openingProgress[l.id]?.perfect).length
    const badge = me ? `${mastered}/${openingLines.length}` : op.eco
    const sub = me ? (tMode === 'learn' ? 'Изучение' : 'По памяти') : op.courseName
    return `${avatar(me ? 'me' : config.id, boardMood)}
      <div class="player-info">
        <div class="name">${me ? `${escapeHtml(progression.player.name)} (${human === 'w' ? 'Белые' : 'Чёрные'})` : trainer().name}${me ? '' : `<span class="elo" title="Ошибки в текущей попытке">${tMode === 'drill' ? `Ош: ${openingsCtrl.getMistakes()}` : 'Теория'}</span>`}
          ${active ? '<span class="turn-dot"></span>' : ''}</div>
        <div class="subline">${sub}</div>
      </div>
      ${c === view ? btn('flip', 'ArrowDownUp', 'Перевернуть доску') : ''}<div class="clock">${icon(me ? 'Check' : 'BookOpen')}<strong>${badge}</strong></div>`
  }
  const active = phase === 'game' && game.turn() === c
  const pieces = log.slice(0, cursor).filter(m => m.color === c && m.captured).map(m => m.captured)
    .sort((a, b) => 'pnbrq'.indexOf(a) - 'pnbrq'.indexOf(b))
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9 }
  const score = log.slice(0, cursor).reduce((n, m) =>
    n + ((value[m.captured] || 0) + (m.promotion ? value[m.promotion] - 1 : 0)) * (m.color === c ? 1 : -1), 0)
  const captured = pieces.map(p => `<i>${glyph(other(c), p)}</i>`).join('')
  const timer = config.minutes ? `<strong data-time="${c}">${clockLabel(time[c])}</strong>` : icon('InfinityIcon')
  const clock = phase === 'setup'
    ? `<button class="clock" data-action="time" title="Контроль времени" aria-label="Контроль времени">${icon('Clock3')}${timer}${icon('ChevronDown')}</button>`
    : `<div class="clock ${active ? 'ticking' : ''}">${icon('Clock3')}${timer}</div>`
  return `${avatar(me ? 'me' : config.id, boardMood)}
    <div class="player-info">
      <div class="name">${me ? escapeHtml(progression.player.name) : trainer().name}${me ? `<span class="elo" title="Ориентировочный рейтинг клуба">~${progression.rating.value}</span>` : `<span class="elo" title="Примерный рейтинг Эло">${trainer().elo}</span>`}
        ${active ? '<span class="turn-dot"></span>' : ''}</div>
      ${captured ? `<div class="taken">${captured}${score > 0 ? `<b>+${score}</b>` : ''}</div>` : ''}
    </div>
    ${c === view && phase !== 'setup' ? btn('flip', 'ArrowDownUp', 'Перевернуть доску') : ''}${clock}`
}

function updateEvalBar() {
  const bar = $('#eval-bar')
  if (!bar) return
  if (phase === 'setup' || phase === 'puzzle' || phase === 'opening' || !config.evalBar) { bar.hidden = true; return }
  bar.hidden = false
  bar.dataset.view = view
  let data = review ? reviewEvalAt(review, cursor) : liveEvalCache.get(positionKey(cursor))
  if (!data) {
    if (cursor === 0) data = { cp: 0, mate: null }
    else if (cursor === log.length && game.isGameOver()) data = terminalEval(game)
  }
  const pct = data ? barFillPercent(data.cp, data.mate) : 50
  bar.style.setProperty('--eval', pct.toFixed(1) + '%')
  bar.dataset.side = pct >= 50 ? 'w' : 'b'
  bar.querySelector('.eval-score').textContent = data ? formatEval(data.cp, data.mate) : '—'
}

function scheduleLiveEval() {
  clearTimeout(evalTimer)
  if (!config.evalBar || phase !== 'game' || thinking() || pending || cursor !== log.length || !engine.ready || !log.length) return
  const key = positionKey(cursor)
  if (liveEvalCache.has(key)) return
  const id = serial
  evalTimer = setTimeout(async () => {
    if (id !== serial || !config.evalBar || phase !== 'game' || thinking() || pending || cursor !== log.length) return
    try {
      const { lines } = await engine.search(game.fen(), { moves: log.map(m => m.lan), timeMs: 150 })
      if (id !== serial || !lines?.[0]) return
      liveEvalCache.set(key, toWhiteEval(game.turn(), lines[0]))
      if (positionKey(cursor) === key) updateEvalBar()
    } catch {}
  }, 140)
}

function drawBoard(animate = false) {
  stopFinale()
  let position = game
  const past = cursor !== log.length
  if (past) position = cursor ? new Chess(log[cursor - 1].after) : new Chess()
  const activePuzzle = phase === 'puzzle' && puzzlesCtrl.isBoardActive(game.turn(), human)
  const activeOpening = phase === 'opening' && openingsCtrl.isBoardActive(cursor, log.length, game.turn(), human)
  const mode = phase === 'setup' ? 'setup' : (activePuzzle || activeOpening || (phase === 'game' && !thinking() && !past)) ? 'active' : 'blocked'
  const mark = review && cursor > 0 ? review.plies[cursor - 1]?.mark || '' : ''
  renderBoard(position, {
    view, mode, coords: config.coords, marks: config.marks,
    last: log[cursor - 1], mark, markClass: mark ? markClasses[mark] : '',
    animate, hint: past && phase === 'game' ? '' : hint,
  })
  updateEvalBar()
  $('#top-player').innerHTML = player(other(view))
  $('#bottom-player').innerHTML = player(view)
}

function speech(message, pose = config.id, mood = 'neutral') {
  boardMood = mood
  const clickable = phase === 'setup' && !eggActive
  const tag = clickable ? 'button' : 'div'
  const attr = clickable ? 'data-action="react" title="Нажмите на портрет, чтобы увидеть реакцию" aria-label="Показать следующую эмоцию"' : ''
  $('#intro').innerHTML = `<${tag} ${attr} class="speaker ${config.id}" data-mood="${mood}">
    ${icon('Heart', 'float-heart')}${stars}${portrait(pose, mood, 'speaker')}
    </${tag}><div class="bubble${message.length > 75 ? ' longer' : ''}" aria-live="polite"></div>`
  if (phase === 'setup') $('.bubble').textContent = message
  else {
    $('.bubble').innerHTML = message
    animateSpeech($('.speaker'), $('.bubble').textContent)
  }
}

function introduce(greet = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const bubble = $('.bubble'), text = bubble.innerText, stage = $('.speaker')
  const id = config.id
  const welcome = greet && !stage.querySelector('.custom')
  if (welcome) stage.querySelector('.portrait').outerHTML = portrait(id, 'joy', 'speaker')
  animateSpeech(stage, text, 18)
  const tail = document.createElement('span')
  tail.style.visibility = 'hidden'
  const shown = document.createTextNode('')
  bubble.setAttribute('aria-live', 'off')
  bubble.setAttribute('aria-label', text)
  bubble.replaceChildren(shown, tail)
  const since = performance.now()
  function frame(now) {
    if (!bubble.isConnected) return
    const length = Math.min(text.length, 4 + Math.max(0, Math.floor((now - since) / 18)))
    shown.data = text.slice(0, length)
    tail.textContent = text.slice(length)
    if (length < text.length) requestAnimationFrame(frame)
    else if (welcome) {
      setTimeout(() => {
        if (stage.isConnected) stage.querySelector('.portrait').outerHTML = portrait(id, 'neutral', 'speaker')
      }, 850)
    }
  }
  frame(since)
}

function renderSetup() {
  human = config.side === 'b' ? 'b' : 'w'
  view = human
  time = { w: config.minutes * 60000, b: config.minutes * 60000 }
  $('#heading').innerHTML = `${stars}<h1>Выберите тренера</h1>${stars}`
  const aside = interactions[config.id]?.tap[reaction]
  speech(aside || guestGreeting(config.id, greeting), config.id, reaction)
  $('#coaches').innerHTML = Object.entries(trainers).map(([id, t]) =>
    `<button data-action="coach" data-id="${id}" aria-pressed="${id === config.id}" class="coach ${id}" aria-label="${t.name}, около ${t.elo} Эло">
      <span class="art">${icon(t.icon, 'motif')}${portrait(id, 'neutral', 'card')}</span>
      <span class="card-label"><strong title="${t.name}">${t.name}</strong><span title="Примерный рейтинг Эло">${t.elo}</span></span>
      ${id === config.id ? `<span class="badge">${icon('Check')}</span>` : ''}
    </button>`).join('')
  const op = getOpening(config.openingId)
  const opBtn = $('[data-action="openings"]')
  if (opBtn) {
    opBtn.dataset.active = String(!!op)
    opBtn.querySelector('span').textContent = op ? op.short : 'Дебют'
    opBtn.title = op ? `Дебют: ${op.name}` : 'Выбрать дебют для тренировки'
  }
  const sides = { w: 'Белые', random: 'Случайный цвет', b: 'Чёрные' }
  $('#sides').innerHTML = Object.entries(sides).map(([id, name]) =>
    `<button data-action="side" data-id="${id}" aria-label="${name}" title="${name}" aria-pressed="${config.side === id}">${id === 'random' ? icon('Shuffle') : glyph(id, 'p')}</button>`).join('')
    + btn('profile', 'Pencil', 'Изменить карточку тренера')
}

function render(animate = false) {
  document.body.dataset.page = phase
  const playNav = $('nav [data-action="play"]'), openNav = $('nav [data-action="opening-lab"]'), puzzleNav = $('nav [data-action="puzzles"]')
  if (playNav) playNav.classList.toggle('active', !['puzzle', 'opening', 'profile'].includes(phase))
  if (openNav) openNav.classList.toggle('active', phase === 'opening')
  if (puzzleNav) puzzleNav.classList.toggle('active', phase === 'puzzle')
  const isHub = phase === 'profile'
  $('#table').hidden = isHub
  $('#panel').hidden = isHub
  $('#hub').hidden = !isHub
  refreshProfileButton()
  if (isHub) {
    stopFinale()
    const autoClaimed = syncQuests(progression)
    if (autoClaimed.length) {
      save('progression', progression)
      enqueueAwards({ questsCompleted: autoClaimed.map(x => x.quest) })
    }
    const counts = {
      puzzleCount: solvedPuzzles.size,
      puzzleTotal: puzzles.length,
      openingSeen: openingLines.filter(l => openingProgress[l.id]?.seen).length,
      openingMastered: openingLines.filter(l => openingProgress[l.id]?.perfect).length,
      openingTotal: openingLines.length,
    }
    renderHub({ state: progression, tab: hubTab, achFilter, catalog: achCatalog, counts })
    return
  }
  $('#live').hidden = phase === 'setup'
  $('#setup').hidden = phase !== 'setup'
  if (phase === 'setup') renderSetup()
  else renderLive()
  drawBoard(animate)
}

function currentMood() {
  if (phase === 'puzzle') return puzzlesCtrl.getMood(reaction)
  if (phase === 'opening') return openingsCtrl.getMood(reaction)
  if (pending === 'review' || pending === 'reviewAll' || pending === 'hint') return 'focus'
  if (hint && (phase !== 'game' || cursor === log.length)) return phase === 'game' ? 'focus' : analysisMood
  if (review && !reviewSummary && cursor > 0 && cursor <= log.length) {
    const m = log[cursor - 1], mark = review.plies[cursor - 1]?.mark
    if (m?.color === human) {
      if (mark === '!') return 'joy'
      if (mark === '?!') return 'focus'
      if (mark === '?') return 'sad'
      if (mark === '??') return 'surprise'
    }
    return 'neutral'
  }
  if (cursor !== log.length) return 'neutral'
  if (result) return result.code === '½–½' ? 'shy' : result.code === (human === 'w' ? '1–0' : '0–1') ? 'surprise' : 'joy'
  if (retry) return 'sad'
  if (thinking()) {
    const move = log.at(-1)
    if (move?.captured === 'q' || move?.promotion || game.inCheck()) return 'surprise'
    return 'focus'
  }
  return reaction
}

function renderReviewCard() {
  if (pending === 'reviewAll') {
    const pct = reviewProgress.total ? Math.round(reviewProgress.done * 100 / reviewProgress.total) : 0
    return `<div class="review-card review-progress">
      <div class="review-meta"><span class="review-progress-text">Анализ ходов: ${reviewProgress.done} / ${reviewProgress.total}</span><b>${pct}%</b></div>
      <div class="progress-track"><div class="review-progress-fill" style="width:${pct}%"></div></div>
    </div>`
  }
  if (!review) return ''
  const t = review.tally[human]
  const counts = [['!', t['!']], ['?!', t['?!']], ['?', t['?']], ['??', t['??']]].filter(([, n]) => n > 0)
    .map(([m, n]) => `<span class="tally ${markClasses[m]}">${m} <b>${n}</b></span>`).join('')
  return `<div class="review-card">
    <div class="review-meta">
      <div class="acc-group">
        <span class="acc white" title="Точность белых"><i></i>${review.accuracy.w}%</span>
        <span class="acc black" title="Точность чёрных"><i></i>${review.accuracy.b}%</span>
      </div>
      <div class="tally-group">${counts || '<span class="tally clean">Без ошибок</span>'}</div>
    </div>
    ${renderEvalGraph(review, cursor)}
  </div>`
}

function renderRewardCard(done) {
  if (!done || !lastReward || lastReward.duplicate) return ''
  if (!lastReward.eligible) {
    return `<div class="reward-card muted">${escapeHtml(lastReward.note || 'Короткая партия — опыт и рейтинг не начислены.')}</div>`
  }
  const r = lastReward.rating
  const deltaStr = r ? (r.delta > 0 ? `+${r.delta}` : String(r.delta)) : ''
  const rCls = r ? (r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : 'flat') : ''
  return `<div class="reward-card">
    <span class="reward-xp">+${lastReward.xp} XP</span>
    ${r ? `<span class="reward-rating ${rCls}">~${r.after} (${deltaStr})</span>` : ''}
    ${lastReward.clubClearedNow ? `<span class="reward-club">${icon('Trophy')}Клуб: пройден!</span>` : ''}
    ${lastReward.achievements?.length ? `<span class="reward-ach">${icon('Award')}+${lastReward.achievements.length}</span>` : ''}
  </div>`
}

function renderLive() {
  if (phase === 'puzzle') return puzzlesCtrl.renderPanel()
  if (phase === 'opening') return openingsCtrl.renderPanel()
  const done = phase !== 'game', past = cursor !== log.length
  const title = done ? (phase === 'review' ? 'Просмотр партии' : result.title) :
    past ? 'Просмотр ходов' : retry ? 'Движок остановлен' : thinking() ? trainer().name + ' думает…' :
    game.inCheck() ? 'Вам шах!' : 'Ваш ход'
  $('#heading').innerHTML = `${stars}<h1>${title}</h1>${stars}`
  const canReview = log.some(m => m.color === human)
  const canFullReview = done && log.length > 0
  const summary = done ? `${phase === 'review' ? result.title + ' · ' : ''}${result.code} · ${result.reason}` : ''
  const reviewNote = done && review ? reviewComment(review, log, cursor, human, config.id, reviewSummary) : ''
  const info = done ? (pending === 'review' ? waitLine : pending === 'reviewAll' ? `Разбираю партию… (${reviewProgress.done} из ${reviewProgress.total})` : hint ? reply :
    `<b class="score-summary">${summary}</b>${reviewNote || finishedLine}`) :
    past ? 'Сейчас ты смотришь прошлые ходы. Вернёмся к партии?' :
    retry ? 'Не удалось получить ход. Попробуем ещё раз?' :
    thinking() || pending === 'hint' ? waitLine : reply
  speech(info, config.id, currentMood())
  const san = (m, n) => {
    if (!m) return ''
    const mark = review?.plies?.[n - 1]?.mark || ''
    const badge = mark ? `<em class="mark ${markClasses[mark]}">${mark}</em>` : ''
    return `<button class="san ${cursor === n ? 'current' : ''}" data-action="jump" data-n="${n}"><span>${m.san}</span>${badge}</button>`
  }
  let rows = ''
  for (let i = 0; i < log.length; i += 2) {
    rows += `<div class="line"><b>${1 + i / 2}.</b>${san(log[i], i + 1)}${san(log[i + 1], i + 2)}</div>`
  }
  const fullLabel = pending === 'reviewAll' ? `Остановить (${reviewProgress.done}/${reviewProgress.total})` :
    review ? 'Обновить разбор' : 'Разобрать всю партию'
  const controls = done
    ? `<div class="game-actions review-actions">
        ${canFullReview ? `<button class="secondary full-review" data-action="review-all" ${pending && pending !== 'reviewAll' ? 'disabled' : ''}>${icon('ChartNoAxesColumn')}<span>${fullLabel}</span></button>` : ''}
        ${canReview ? `<button class="secondary" data-action="analyse" ${pending ? 'disabled' : ''}>${icon('Lightbulb')}${hint ? 'Скрыть совет' : 'Разбор хода'}</button>` : ''}
        <button class="secondary" data-action="pgn">${icon('Download')}Скачать PGN</button></div>
       <button class="primary" data-action="menu">${icon('RotateCcw')}Новая партия</button>`
    : `<div class="game-actions">
        <button class="secondary" data-action="undo" ${!log.some(m => m.color === human) ? 'disabled' : ''}>${icon('Undo2')}Отменить ход</button>
        ${log.some(m => m.color === human)
          ? `<button class="secondary" data-action="resign">${icon('Flag')}Сдаться</button>`
          : `<button class="secondary" data-action="menu">${icon('ChevronLeft')}К тренерам</button>`}
      </div>${retry ? '<button class="primary" data-action="retry">Повторить</button>' : past
        ? `<button class="primary" data-action="last">К партии ${icon('ChevronsRight')}</button>`
        : `<button class="primary" data-action="hint" ${thinking() || pending ? 'disabled' : ''}>${icon('Lightbulb')}${hint ? 'Скрыть подсказку' : 'Подсказка'}</button>`}`
  const detected = detectOpening(log.slice(0, cursor))
  const clubBanner = clubMatch ? `<div class="opening-banner club-match-banner">${icon('Trophy')}<span>Клубный матч · <b>${trainer().name}</b> (${trainer().elo})</span></div>` : ''
  const openingBanner = (openingBook?.active || detected) ? `<div class="opening-banner">${icon('BookOpen')}${
    openingBook?.active
      ? `<span>Тренировка: <b>${openingBook.name}</b> (${Math.min(log.length, openingBook.moves.length)}/${openingBook.moves.length})</span>`
      : `<span>${detected.eco} · <b>${detected.name}</b></span>`
  }</div>` : ''
  $('#live').innerHTML = `<section class="notation">
    <div class="move-head">${icon('List')}Ходы <span>${formats[config.minutes]}</span>
      ${done ? '' : `<button data-action="talk" ${thinking() || pending || past ? 'disabled' : ''}>${icon('MessagesSquare')}Поговорить</button>`}</div>
    ${clubBanner}${openingBanner}${renderRewardCard(done)}
    ${renderReviewCard()}
    <div class="moves">${rows || '<div class="empty">Здесь появятся ходы партии</div>'}</div>
    <div class="nav-moves">
      ${btn('first', 'ChevronsLeft', 'Начало', cursor ? '' : 'disabled')}
      ${btn('prev', 'ChevronLeft', 'Назад', cursor ? '' : 'disabled')}
      ${btn('next', 'ChevronRight', 'Вперёд', past ? '' : 'disabled')}
      ${btn('last', 'ChevronsRight', 'Конец', past ? '' : 'disabled')}
    </div>
    </section>${controls}`
  const movesEl = $('.moves'), currentEl = $('.san.current')
  if (currentEl) movesEl.scrollTop = currentEl.offsetTop - movesEl.clientHeight / 2 + 18
}

function jump(n) {
  if (phase === 'puzzle' && !puzzlesCtrl.canJump()) return
  if (phase === 'opening') { openingsCtrl.handleJump(n); return }
  if (phase !== 'game' && phase !== 'puzzle') cancel()
  reviewSummary = false
  cursor = Math.max(0, Math.min(log.length, n))
  render()
}

async function analyse() {
  if (phase === 'game' || pending) return
  if (hint) { hint = ''; render(); return }
  let at = Math.max(0, cursor - 1)
  if (log[at]?.color !== human) at += at > 0 ? -1 : 1
  if (log[at]?.color !== human) return
  const position = new Chess(log[at].before)
  const id = ++serial
  cursor = at
  reviewSummary = false
  pending = 'review'
  waitLine = line('hintWait')
  render()
  try {
    const { best, lines } = await engine.search(position.fen(), { moves: log.slice(0, at).map(m => m.lan), timeMs: 600 })
    if (id !== serial) return
    if (lines?.[0]) liveEvalCache.set(positionKey(at), toWhiteEval(position.turn(), lines[0]))
    const played = log[at]
    analysisMood = played.lan === best ? 'joy' : 'focus'
    const comment = hintText(position, best, config.id)
    reply = played.lan === best ? `${line('praise')} ${played.san} — лучший ход. ` + comment.replace(/^.*?[.!] /, '') :
      `В партии — ${played.san}. ${comment}`
    hint = best
  } catch {
    if (id !== serial) return
    toast('Не удалось разобрать ход. Попробуйте ещё раз.')
  }
  pending = ''
  render()
}

async function reviewAll() {
  if (phase === 'game' || !log.length) return
  if (pending === 'reviewAll') { cancel(); render(); return }
  if (pending) return
  cancel()
  const id = serial
  pending = 'reviewAll'
  reviewSummary = false
  reviewProgress = { done: 0, total: log.length }
  render()
  try {
    const resultReview = await analyzeGame(log, engine, {
      timeMs: 170,
      isCancelled: () => id !== serial,
      onProgress: (done, total) => {
        if (id !== serial) return
        reviewProgress = { done, total }
        const pct = Math.round(done * 100 / total)
        const fill = $('.review-progress-fill'), txt = $('.review-progress-text'), pctEl = $('.review-progress b')
        const btnEl = $('[data-action="review-all"] span'), bubble = $('#intro .bubble')
        if (fill) fill.style.width = pct + '%'
        if (txt) txt.textContent = `Анализ ходов: ${done} / ${total}`
        if (pctEl) pctEl.textContent = pct + '%'
        if (btnEl) btnEl.textContent = `Остановить (${done}/${total})`
        if (bubble) bubble.textContent = `Разбираю партию… (${done} из ${total})`
      },
    })
    if (id !== serial || !resultReview) return
    review = resultReview
    reviewSummary = true
    cursor = log.length
    if (activeRecord) {
      activeRecord.review = resultReview
      save('games', archive)
    }
    const revReward = recordGameReview(progression, activeRecord || snapshot(), resultReview, { catalog: achCatalog })
    if (!revReward.duplicate) {
      saveProgression()
      enqueueAwards(revReward)
      if (revReward.xp > 0) toast(`Разбор завершён: +${revReward.xp} XP`)
    }
    pending = ''
    render()
  } catch (err) {
    if (id !== serial || err.name === 'AbortError') return
    console.error(err)
    pending = ''
    toast('Не удалось разобрать партию. Попробуйте ещё раз.')
    render()
  }
}

function setup() {
  cancel()
  clearFinaleTimer()
  clearEgg()
  closeModal()
  save('current', null)
  phase = 'setup'
  game = new Chess()
  log = []
  cursor = 0
  result = null
  review = null
  reviewSummary = false
  activeRecord = null
  openingBook = null
  gameHints = 0
  gameUndos = 0
  gameTalked = false
  clubMatch = false
  lastReward = null
  hintedPositions.clear()
  liveEvalCache.clear()
  reaction = 'neutral'
  greeting = line('intro')
  render()
  window.scrollTo(0, 0)
}

function start(opts = null) {
  clearFinaleTimer()
  clearEgg()
  closeModal()
  phase = 'game'
  review = null
  reviewSummary = false
  activeRecord = null
  gameHints = 0
  gameUndos = 0
  gameTalked = false
  clubMatch = Boolean(opts && typeof opts === 'object' && opts.club === true)
  lastReward = null
  hintedPositions.clear()
  liveEvalCache.clear()
  human = config.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : config.side
  view = human
  tickAt = performance.now()
  previousMove = ''
  repeated = warned = false
  const op = getOpening(config.openingId)
  if (op && config.openingMode === 'position') {
    openingBook = null
    for (const uci of op.moves) log.push(game.move(uci))
    cursor = log.length
    reply = `Начинаем с позиции «${op.name}» (${op.eco}). ${op.idea}`
    reaction = 'focus'
  } else if (op) {
    openingBook = { ...op, active: true }
    reply = `Отрабатываем дебют «${op.name}» (${op.line}). ${op.idea}`
    reaction = 'focus'
  } else {
    openingBook = null
    reply = line('start')
    reaction = config.id === 'alya' && reply.includes('«') ? 'shy' : 'neutral'
  }
  if (thinking()) waitLine = openingBook?.active ? `Играю «${openingBook.name}»…` : line('thinking')
  playSound('start')
  render()
  saveCurrent()
  if (compact()) window.scrollTo(0, 0)
  if (thinking()) search(false)
}

function openPromoteModal(from, to, color) {
  const pieces = { q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь' }
  showModal('Превращение пешки', `<div class="promote">${Object.entries(pieces).map(([p, title]) =>
    `<button data-action="promote" data-id="${from + to + p}" aria-label="${title}">${glyph(color, p)}</button>`).join('')}</div>`)
}

function requestMove(from, to, promotion) {
  if (phase === 'puzzle') {
    if (!puzzlesCtrl.isBoardActive(game.turn(), human)) return
    if (promotion) openPromoteModal(from, to, human)
    else puzzlesCtrl.move(from + to)
    return
  }
  if (phase === 'opening') {
    if (!openingsCtrl.isInteractive(cursor, log.length, game.turn(), human)) return
    if (promotion) openPromoteModal(from, to, game.turn())
    else openingsCtrl.move(from + to)
    return
  }
  if (phase !== 'game' || thinking() || cursor !== log.length) return
  if (promotion) openPromoteModal(from, to, human)
  else makeMove(from + to)
}

function makeMove(uci) {
  if (phase !== 'game' || tick()) return
  const expectedBook = openingBook?.active && log.length < openingBook.moves.length ? openingBook.moves[log.length] : ''
  const move = game.move(uci)
  cancel()
  log.push(move)
  cursor = log.length
  tickAt = performance.now()
  if (game.isCheckmate()) return finish(other(game.turn()), 'Мат')
  if (game.isDraw()) return finish(null, game.isStalemate() ? 'Пат' : game.isThreefoldRepetition() ? 'Троекратное повторение' :
    game.isInsufficientMaterial() ? 'Недостаточно фигур для мата' : 'Правило 50 ходов')
  playSound(game.inCheck() ? 'check' : move.captured ? 'capture' : 'move')
  let bookMsg = ''
  if (expectedBook) {
    if (uci === expectedBook) {
      if (log.length >= openingBook.moves.length) {
        openingBook.active = false
        bookMsg = `Линия «${openingBook.name}» разыграна! Дальше играем самостоятельно.`
      } else if (!thinking()) {
        bookMsg = `По теории (${openingBook.name}): ${move.san}. Твой ход!`
      }
    } else {
      openingBook.active = false
      const plan = new Chess(move.before).move(expectedBook)
      bookMsg = `Отход от теории «${openingBook.name}» (по плану — ${plan.san}). Продолжаем партию!`
    }
  }
  if (thinking()) {
    repeated = move.lan === previousMove
    previousMove = ''
    waitLine = openingBook?.active && log.length < openingBook.moves.length
      ? `Играю «${openingBook.name}»…` : bookMsg || line('thinking')
  } else {
    reply = bookMsg || replyText(game, config.id, { repeat: repeated })
    reaction = bookMsg ? (uci === expectedBook ? 'joy' : 'surprise') : moodAfterMove(game, log, repeated)
    if (reaction === 'neutral' && config.id === 'alya' && reply.includes('«')) reaction = 'shy'
    repeated = false
  }
  render(move.color !== human)
  saveCurrent()
  if (thinking()) search(false)
  else scheduleLiveEval()
}

function recordHintUsed() {
  const key = positionKey(log.length)
  if (!hintedPositions.has(key)) {
    hintedPositions.add(key)
    gameHints++
    saveCurrent()
  }
}

async function search(forHint) {
  clearTimeout(evalTimer)
  const id = ++serial
  pending = forHint ? 'hint' : 'move'
  if (!forHint && openingBook?.active && log.length < openingBook.moves.length) {
    await delay(380)
    if (id !== serial) return
    pending = ''
    makeMove(openingBook.moves[log.length])
    return
  }
  if (forHint) {
    waitLine = line('hintWait')
    beforeHint = reply
    renderLive()
  }
  try {
    const [{ best, lines }] = await Promise.all([
      engine.search(game.fen(), {
        moves: log.map(m => m.lan), elo: forHint ? undefined : trainer().elo,
        timeMs: forHint ? 550 : trainer().elo >= 1900 ? 700 : 430,
      }),
      delay(forHint ? 0 : config.minutes ? 600 : 980),
    ])
    if (id !== serial) return
    if (!best) throw new Error('No legal reply')
    pending = ''
    if (forHint) {
      if (lines?.[0]) liveEvalCache.set(positionKey(log.length), toWhiteEval(game.turn(), lines[0]))
      recordHintUsed()
      reply = hintText(game, best, config.id)
      hint = best
      render()
    } else makeMove(best)
  } catch (err) {
    if (id !== serial || err.name === 'AbortError') return
    console.error(err)
    pending = ''
    if (forHint) toast('Подсказка недоступна. Попробуйте ещё раз.')
    else retry = true
    render()
  }
}

function undo() {
  if (phase !== 'game' || !log.some(m => m.color === human) || tick()) return
  cancel()
  do { game.undo(); previousMove = log.pop().lan } while (game.turn() !== human && log.length > 0)
  if (openingBook) {
    openingBook.active = log.length < openingBook.moves.length && log.every((m, i) => m.lan === openingBook.moves[i])
  }
  cursor = log.length
  gameUndos++
  reply = line('undo')
  reaction = config.id === 'alya' ? 'shy' : 'joy'
  tickAt = performance.now()
  render()
  saveCurrent()
}

function tick() {
  if (phase !== 'game' || !config.minutes || retry) return false
  if (pending && !engine.ready) { tickAt = performance.now(); return false }
  const c = game.turn()
  const now = performance.now()
  time[c] = Math.max(0, time[c] - (now - tickAt))
  tickAt = now
  if (time[c] <= 0) {
    finish(other(c), 'Время истекло')
    return true
  }
  if (c === human && time[c] < 30000 && !warned) {
    warned = true
    toast(line('lowTime'))
  }
  const el = $(`[data-time="${c}"]`)
  if (el) {
    el.textContent = clockLabel(time[c])
    el.classList.toggle('urgent', time[c] < 30000)
  }
  return false
}
setInterval(tick, 200)

function snapshot() {
  return {
    id: config.id, human, minutes: config.minutes, time: { ...time }, moves: log.map(m => m.lan),
    date: Date.now(), result, hints: gameHints, undos: gameUndos, talked: gameTalked, clubMatch,
  }
}
function saveCurrent() { if (phase === 'game') save('current', snapshot()) }
window.addEventListener('pagehide', saveCurrent)
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCurrent() })

function outcomeLine() {
  const won = result.code === (human === 'w' ? '1–0' : '0–1')
  if (result.reason === 'Время истекло') return line(won ? 'timeWin' : 'timeLoss')
  if (result.reason === 'Вы сдались') return line('resign')
  return line(result.code === '½–½' ? 'draw' : won ? 'win' : 'loss')
}

function finish(winner, reason) {
  cancel()
  clearFinaleTimer()
  closeModal()
  phase = 'done'
  cursor = log.length
  result = {
    title: winner ? (winner === human ? 'Вы победили!' : 'Вы проиграли') : 'Ничья',
    code: winner ? (winner === 'w' ? '1–0' : '0–1') : '½–½',
    reason,
  }
  finishedLine = outcomeLine()
  const entry = snapshot()
  const fullReward = recordGameFinished(progression, entry, { hints: gameHints, undos: gameUndos, talked: gameTalked, clubMatch, catalog: achCatalog })
  lastReward = compactRewardSummary(fullReward)
  entry.reward = lastReward
  if (fullReward.finaleUnlockedNow) progression.club.finaleSeen = true
  saveProgression()
  archive.unshift(entry)
  archive.length = Math.min(archive.length, 50)
  activeRecord = entry
  review = null
  reviewSummary = false
  save('games', archive)
  save('current', null)
  render(true)
  enqueueAwards(fullReward)
  playSound(!winner ? 'end' : winner === human ? 'win' : 'loss')
  if (winner && config.id === 'kafka') kafkaFinale($('#board'), winner === human, () => playSound('cut'))
  if (fullReward.finaleUnlockedNow) {
    finaleTimer = setTimeout(() => {
      finaleTimer = null
      if (phase === 'done') showClubFinale(progression, renderPlayerAvatar, escapeHtml)
    }, winner && config.id === 'kafka' ? 1800 : 550)
  }
}

function restore(item) {
  const restored = new Chess()
  const moves = (Array.isArray(item.moves) ? item.moves : []).map(uci => restored.move(uci))
  cancel()
  clearFinaleTimer()
  closeModal()
  clearEgg()
  openingBook = null
  hintedPositions.clear()
  liveEvalCache.clear()
  config.id = coachId(item.id)
  if (!trainers[config.id]) config.id = 'alya'
  config.minutes = item.minutes || 0
  human = item.human === 'b' ? 'b' : 'w'
  view = human
  time = { ...item.time }
  tickAt = performance.now()
  game = restored
  log = moves
  cursor = log.length
  result = item.result
  activeRecord = result ? item : null
  review = item.review ?? null
  reviewSummary = !!review
  gameHints = item.hints || 0
  gameUndos = item.undos || 0
  gameTalked = !!item.talked
  clubMatch = !!item.clubMatch
  lastReward = item.reward ?? null
  reaction = 'neutral'
  phase = result ? 'review' : 'game'
  previousMove = ''
  repeated = warned = false
  if (result) finishedLine = outcomeLine()
  else if (thinking()) waitLine = line('thinking')
  else reply = line('resume')
  render()
  if (thinking()) search(false)
  else if (phase === 'game') scheduleLiveEval()
}

function gameDate() { return activeRecord?.date ?? archive.find(g => g.result === result)?.date ?? Date.now() }

function download() {
  const day = new Date(gameDate())
  const pgnDate = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(s => String(s).padStart(2, '0')).join('.')
  const record = new Chess()
  record.header('Event', 'Chess.kawaii', 'Site', 'Local', 'White', human === 'w' ? 'Player' : trainer().name,
    'Black', human === 'b' ? 'Player' : trainer().name, 'Date', pgnDate, 'Round', '1',
    'Result', result?.code.replace('½–½', '1/2-1/2').replace('–', '-') || '*',
    'TimeControl', config.minutes ? String(config.minutes * 60) : '-')
  log.forEach(m => record.move(m.lan))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([record.pgn()], { type: 'application/x-chess-pgn' }))
  a.download = `Chess.kawaii-${config.id}-${pgnDate}.pgn`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function talk() {
  if (phase !== 'game' || thinking() || pending || cursor !== log.length) return
  gameTalked = true
  saveCurrent()
  const scene = interactions[config.id]
  specials[config.id] = 0
  const mood = currentMood()
  showModal(trainer().name, `
    <div class="chat-stage ${config.id}" data-mood="${mood}">
      ${portrait(config.id, mood, 'speaker')}
      <div id="chat-answer" class="bubble" aria-live="polite"></div>
    </div>
    <div class="chat-topics">
      <button class="secondary" data-action="ask" data-id="joke">${icon('Smile')}${['Рассмеши меня', 'Ещё одну!', 'Расскажи секрет'][(jokes[config.id] ?? 0) % 3]}</button>
      <button class="secondary" data-action="ask" data-id="score">${icon('ChartNoAxesColumn')}Кто ведёт?</button>
      <button class="secondary" data-action="ask" data-id="compliment">${icon('Heart')}Комплимент</button>
      <button class="secondary" data-action="ask" data-id="special">${icon(trainer().icon)}${scene.question}</button>
    </div>
    ${config.minutes ? '<small>Во время разговора часы идут.</small>' : ''}
    <button class="primary" data-action="close">К партии</button>`, 'chat')
  $('#chat-answer').textContent = reply
  animateSpeech($('.chat-stage'), reply)
}

function ask({ id }) {
  if (phase !== 'game' || thinking() || !$('#chat-answer')) return
  const n = jokes[config.id] ?? 0
  let message, mood = 'neutral'
  if (id === 'special') {
    const scene = interactions[config.id]
    const i = specials[config.id] ?? 0
    const step = scene.answers[i]
    mood = step[0]
    message = step[1]
    specials[config.id] = (i + 1) % scene.answers.length
    $('.chat-topics [data-id="special"]').innerHTML = icon(trainer().icon) + (specials[config.id] === 0 ? scene.question : 'А дальше?')
  } else if (id === 'compliment') {
    const i = compliments[config.id] ?? 0
    message = smallTalk(game, config.id, id, i)
    compliments[config.id] = i + 1
    mood = 'shy'
  } else {
    message = smallTalk(game, config.id, id, n)
    mood = id === 'score' ? 'focus' : n % 3 === 2 ? 'shy' : 'joy'
  }
  $('#chat-answer').textContent = message
  const stage = $('.chat-stage')
  stage.dataset.mood = mood
  stage.querySelector('.portrait').outerHTML = portrait(config.id, mood, 'speaker')
  animateSpeech(stage, message)
  if (id === 'joke') {
    jokes[config.id] = n + 1
    $('.chat-topics [data-id="joke"]').innerHTML = icon('Smile') + ['Ещё одну!', 'Расскажи секрет', 'Рассмеши меня'][n % 3]
  }
  for (const b of document.querySelectorAll('.chat-topics button')) {
    b.setAttribute('aria-pressed', String(b.dataset.id === id))
  }
  playSound(mood === 'joy' ? 'joke' : 'choose')
}

function coachSelect(id) {
  if (eggActive) { clearEgg(); render(); return }
  egg = (id === 'monika' && config.id === id) ? egg + 1 : 0
  config.id = id
  reaction = 'neutral'
  greeting = line('intro')
  save('prefs', config)
  render()
  if (egg >= 3) {
    eggActive = true
    $('#panel').classList.add('glitch')
    speech('Just Monika.', 'glitch')
    playSound('glitch')
    $('.coach.monika .art').innerHTML = portrait('glitch')
    for (const otherId of ['natsuki', 'yuri']) $(`.coach.${otherId} .art`).innerHTML = portrait(otherId + '-surprised')
    const keys = ['sayori', 'yuri', 'natsuki']
    const glitchCard = () => {
      if (!keys.length) { eggTimer = setTimeout(() => { clearEgg(); render() }, 3200); return }
      const key = keys.shift()
      $(`.coach.${key}`).innerHTML = '<span class="just">Just Monika.<b>OK</b></span>'
      eggTimer = setTimeout(glitchCard, 550)
    }
    glitchCard()
  } else {
    playSound('choose')
    introduce(true)
  }
}

function openHub(tab = 'profile') {
  cancel()
  clearFinaleTimer()
  clearEgg()
  closeModal()
  phase = 'profile'
  hubTab = tab
  render()
  window.scrollTo(0, 0)
}

const actions = {
  sound() { config.sound = !config.sound; refreshSettings(); playSound('choose') },
  play() {
    if (['review', 'done', 'puzzle', 'opening', 'profile'].includes(phase)) setup()
    else if (phase === 'game') jump(log.length)
    window.scrollTo(0, 0)
  },
  'player-profile': () => openHub('profile'),
  'hub-tab': ({ id }) => openHub(id || 'profile'),
  'award-open': () => openHub('achievements'),
  'ach-filter': ({ id }) => { achFilter = id || 'all'; render() },
  'edit-player': () => openPlayerEditor(progression, () => { saveProgression(); render() }),
  'claim-quest'({ id }) {
    const res = claimQuestReward(progression, id, { catalog: achCatalog })
    if (res.ok) { saveProgression(); playSound('win'); enqueueAwards(res); render() }
  },
  'club-play'({ id }) {
    if (!trainers[id]) return
    cancel()
    clearFinaleTimer()
    clearEgg()
    closeModal()
    config.id = id
    config.openingId = null
    save('prefs', config)
    game = new Chess()
    log = []
    cursor = 0
    result = null
    start({ club: true })
  },
  'club-finale': () => showClubFinale(progression, renderPlayerAvatar, escapeHtml),
  'export-progress'() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([exportProgressionBackup(progression)], { type: 'application/json' }))
    a.download = `Chess.kawaii-progress-${localDateKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast('Резервная копия сохранена')
  },
  'opening-lab'() {
    clearFinaleTimer()
    if (phase === 'opening' && !$('#modal').open) openingsCtrl.coursesModal()
    else openingsCtrl.open()
  },
  'opening-courses': () => openingsCtrl.coursesModal(),
  'opening-filter': ({ id }) => openingsCtrl.setFilter(id),
  'pick-trainer-line': ({ id }) => openingsCtrl.pickLine(id),
  'opening-smart': () => openingsCtrl.smartOpen(),
  'opening-trainer-mode': ({ id }) => openingsCtrl.switchMode(id),
  'opening-step': () => openingsCtrl.stepForward(),
  'opening-restart': () => openingsCtrl.restart(),
  'opening-hint': () => openingsCtrl.showHint(),
  'opening-sparring'() {
    const op = openingsCtrl.getLine()
    if (!op) return
    cancel()
    clearFinaleTimer()
    config.openingId = op.id
    config.openingMode = 'position'
    config.side = op.side
    save('prefs', config)
    game = new Chess()
    log = []
    cursor = 0
    result = null
    start()
  },
  puzzles() { clearFinaleTimer(); puzzlesCtrl.open() },
  openings: () => openingsCtrl.openingsModal(),
  'opening-mode'({ id }) { config.openingMode = id === 'position' ? 'position' : 'guided'; save('prefs', config); openingsCtrl.openingsModal() },
  'pick-opening'({ id }) { config.openingId = id || null; save('prefs', config); closeModal(); render(); playSound('choose') },
  'puzzle-list': () => puzzlesCtrl.listModal(),
  'pick-puzzle': ({ n }) => puzzlesCtrl.open(+n),
  'puzzle-retry': () => puzzlesCtrl.retry(),
  'puzzle-next': () => puzzlesCtrl.next(),
  'puzzle-hint': () => puzzlesCtrl.showHint(),
  settings: () => showSettingsModal(config, phase),
  time: () => showTimeOptionsModal(config),
  history: () => showHistoryModal(archive, phase === 'game', avatar),
  about: showAboutModal,
  talk, ask,
  theme({ theme }) { config.theme = theme; refreshSettings(); showSettingsModal(config, phase) },
  toggle({ id }) {
    config[id] = !config[id]; refreshSettings(); drawBoard(); showSettingsModal(config, phase)
    if (id === 'evalBar' && config.evalBar) scheduleLiveEval()
  },
  duration({ id }) { clearEgg(); config.minutes = Number(id); save('prefs', config); closeModal(); render() },
  close: closeModal,
  'open-game'({ n }) { if (phase !== 'game' && archive[n]) restore(archive[n]) },
  side({ id }) { clearEgg(); config.side = id; save('prefs', config); render(); playSound('choose') },
  profile: () => editProfile(config.id, defaultPortrait, greeting, () => { reaction = 'neutral'; render() }),
  react() {
    if (phase !== 'setup' || eggActive) return
    reaction = tapSequence[(tapSequence.indexOf(reaction) + 1) % tapSequence.length]
    render()
    playSound(reaction === 'joy' ? 'joke' : 'choose')
    introduce()
  },
  coach: ({ id }) => coachSelect(id),
  start, menu: setup, undo, pgn: download, analyse, 'review-all': reviewAll,
  'graph-jump'(_, e) {
    if (!review || !log.length) return
    const box = $('.eval-graph')?.getBoundingClientRect()
    const ratio = box && e?.detail ? (e.clientX - box.left) / box.width : cursor / log.length
    jump(Math.round(Math.max(0, Math.min(1, ratio)) * log.length))
  },
  promote({ id }) {
    closeModal()
    if (phase === 'puzzle') puzzlesCtrl.move(id)
    else if (phase === 'opening') openingsCtrl.move(id)
    else makeMove(id)
  },
  flip() { view = other(view); drawBoard() },
  first: () => jump(0), last: () => jump(log.length), prev: () => jump(cursor - 1), next: () => jump(cursor + 1),
  jump: ({ n }) => jump(+n),
  resign() {
    showModal('Сдаться?', `<p>Тренер получит победу. Запись партии останется в истории.</p>
      <div class="confirm"><button class="secondary" data-action="close">Продолжить</button>
      <button class="red" data-action="confirm-resign">Сдаться</button></div>`)
  },
  'confirm-resign'() { if (phase === 'game') finish(other(human), 'Вы сдались') },
  retry() { retry = false; tickAt = performance.now(); render(); search(false) },
  hint() {
    if (phase !== 'game' || thinking() || pending) return
    if (!hint) {
      if (openingBook?.active && log.length < openingBook.moves.length) {
        beforeHint = reply
        hint = openingBook.moves[log.length]
        recordHintUsed()
        reply = `По теории «${openingBook.name}»: ` + hintText(game, hint, config.id).replace(/^.*?[.!] /, '')
        render()
        return
      }
      return search(true)
    }
    hint = ''
    reply = beforeHint
    render()
  },
}

document.addEventListener('click', e => {
  const el = e.target.closest('button[data-action]')
  if (!el || el.disabled) return
  if (config.sound || el.dataset.action === 'sound' || el.dataset.id === 'sound') enableSound()
  actions[el.dataset.action]?.(el.dataset, e)
})
document.addEventListener('change', async e => {
  const input = e.target.closest('input[data-action-file="import-progress"]')
  if (!input || !input.files?.[0]) return
  try {
    const text = await input.files[0].text()
    progression = importProgressionBackup(text, { catalog: achCatalog })
    saveProgression()
    render()
    toast('Прогресс восстановлен')
  } catch (err) {
    toast(err?.message || 'Не удалось прочитать файл резервной копии')
  } finally {
    input.value = ''
  }
})
document.addEventListener('keydown', e => {
  if ($('#modal').open || phase === 'setup' || phase === 'profile' || e.target.closest('#board')) return
  if (e.key === 'ArrowLeft') jump(cursor - 1)
  if (e.key === 'ArrowRight') jump(cursor + 1)
})
$('#modal').addEventListener('pointerdown', e => {
  if (e.target !== $('#modal')) return
  const r = e.target.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal()
})

refreshSettings()
if (!engine.ready) {
  const button = $('#setup [data-action="start"]')
  const original = button.innerHTML
  async function prepare() {
    button.disabled = true
    button.textContent = 'Загрузка Stockfish…'
    try {
      await engine.prepare()
      button.innerHTML = original
    } catch {
      button.textContent = 'Загрузить движок ещё раз'
    } finally {
      button.disabled = false
    }
  }
  button.addEventListener('click', e => {
    if (!engine.ready) { e.stopPropagation(); prepare() }
  })
  prepare()
}
const saved = load('current', null)
if (saved) {
  try { restore(saved) } catch { save('current', null); setup() }
} else render()
