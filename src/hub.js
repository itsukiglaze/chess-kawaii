// Dedicated UI for «Мой профиль» Hub (Profile, Club Ladder, Daily Quests, Achievements),
// player avatar presets & editor, accuracy chart, and reward toast queue.
import { $, cat, icon, showModal, closeModal, toast, trainers } from './ui.js'
import { portrait } from './portraits.js'
import { achievementCategories, evaluateAchievements } from './achievements.js'
import { difficultyLabels } from './quests.js'
import {
  PLAYER_AVATARS, VALID_PLAYER_NAME, averageAccuracy, clubSummary,
  levelFromXp, ratingConfidence, unclaimedRewardsCount,
} from './progression.js'

export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]))

const avatarSvgs = {
  cat,
  crown: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#44353f"/><path d="M14 44 10 21l14 11 8-16 8 16 14-11-4 23Z" fill="#ffd97d" stroke="#5a3f1e" stroke-width="2.5" stroke-linejoin="round"/><rect x="15" y="44" width="34" height="7" rx="3.5" fill="#f7b955" stroke="#5a3f1e" stroke-width="2.5"/><circle cx="32" cy="36" r="3.5" fill="#ff8fb6"/></svg>`,
  knight: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#3a4c3e"/><path d="M20 49h24v4H20Zm2-4c0-9 10-12 10-18-3 2-6 2-9 3l-3 3c-2 2-6-1-4-5l7-8-1-5c5 1 7 4 9 5 11 0 14 10 12 20l-2 5Z" fill="#f6f2e8" stroke="#2d382e" stroke-width="2.6" stroke-linejoin="round"/><circle cx="25" cy="24" r="2" fill="#2d382e"/></svg>`,
  star: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#3e3959"/><path d="m32 10 6.5 14 15.5 1.8-11.5 10.7 3 15.3L32 44.2 18.5 51.8l3-15.3L10 25.8 25.5 24Z" fill="#ffaccb" stroke="#4c2c44" stroke-width="2.6" stroke-linejoin="round"/></svg>`,
  heart: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#523747"/><path d="M32 49C14 38 12 24 22 18c6-3 10 2 10 6 0-4 4-9 10-6 10 6 8 20-10 31Z" fill="#ff9bc0" stroke="#53283d" stroke-width="2.6" stroke-linejoin="round"/><circle cx="23" cy="25" r="3" fill="#ffe6f0" opacity=".7"/></svg>`,
  coffee: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#4d3d36"/><path d="M16 26h26v13a13 13 0 0 1-26 0Z" fill="#f8efe5" stroke="#49332b" stroke-width="2.6" stroke-linejoin="round"/><path d="M42 29h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#f8efe5" stroke-width="4" stroke-linecap="round"/><path d="M23 19q2-4 0-7M31 19q2-4 0-7M38 19q2-4 0-7" fill="none" stroke="#ffaccb" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  spark: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#324852"/><path d="m32 10 5.5 16.5L54 32l-16.5 5.5L32 54l-5.5-16.5L10 32l16.5-5.5Z" fill="#9de3f5" stroke="#243a44" stroke-width="2.6" stroke-linejoin="round"/></svg>`,
}

const avatarLabels = {
  cat: 'Котик', crown: 'Корона', knight: 'Конь', star: 'Звезда',
  heart: 'Сердце', coffee: 'Чай', spark: 'Искра',
}

export function renderPlayerAvatar(player = {}) {
  if (player.customAvatar && /^data:image\/(?:png|webp);base64,/.test(player.customAvatar)) {
    return `<img class="player-custom-avatar" src="${player.customAvatar}" alt="">`
  }
  return avatarSvgs[player.avatarId] || cat
}

function renderAccuracyChart(history) {
  if (!history.length) {
    return `<div class="hub-empty-chart">${icon('ChartNoAxesColumn')}<span>Завершите партию и нажмите «Разобрать всю партию», чтобы увидеть график точности.</span></div>`
  }
  const w = 360, h = 112, padL = 32, padR = 12, padT = 12, padB = 22
  const innerW = w - padL - padR, innerH = h - padT - padB
  const pts = history.map((item, i) => {
    const x = history.length === 1 ? padL + innerW / 2 : padL + (i / (history.length - 1)) * innerW
    const y = padT + (1 - Math.max(0, Math.min(100, item.value)) / 100) * innerH
    return { x, y, item }
  })
  const line = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${pts[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ${line} ${pts.at(-1).x.toFixed(1)},${(padT + innerH).toFixed(1)}`
  const grid = [100, 50, 0].map(v => {
    const y = (padT + (1 - v / 100) * innerH).toFixed(1)
    return `<line x1="${padL}" x2="${w - padR}" y1="${y}" y2="${y}" class="acc-grid"/><text x="${padL - 5}" y="${Number(y) + 4}" class="acc-axis">${v}</text>`
  }).join('')
  const dots = pts.map((p, i) => {
    const dt = new Date(p.item.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
    const coach = trainers[p.item.coachId]?.name || p.item.coachId
    return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${history.length > 16 ? 2.8 : 3.6}" class="acc-dot ${p.item.result}"><title>${coach} (${dt}): ${p.item.value}%</title></circle>`
  }).join('')
  return `<div class="acc-chart" role="img" aria-label="График точности последних ${history.length} партий">
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
      ${grid}
      <polygon points="${area}" class="acc-area"/>
      <polyline points="${line}" class="acc-line"/>
      ${dots}
      <text x="${padL}" y="${h - 4}" class="acc-axis start">Раньше</text>
      <text x="${w - padR}" y="${h - 4}" class="acc-axis end">Недавно</text>
    </svg>
  </div>`
}

function renderProfileTab(state, { puzzleCount, puzzleTotal, openingSeen, openingMastered, openingTotal }) {
  const lvl = levelFromXp(state.xp)
  const conf = ratingConfidence(state.rating)
  const avg = averageAccuracy(state)
  const played = state.stats.gamesPlayed
  const winRate = played ? Math.round((state.stats.wins / played) * 100) : 0
  const club = clubSummary(state)
  const recentRating = [...state.rating.history].slice(-6).reverse()
  const ratingChips = recentRating.map(r => {
    const sign = r.delta > 0 ? `+${r.delta}` : String(r.delta)
    const cls = r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : 'flat'
    return `<span class="rating-delta ${cls}" title="${trainers[r.coachId]?.name || r.coachId}">${sign}</span>`
  }).join('')

  const coachRows = club.rows.map(r => {
    const st = state.stats.coaches[r.id]
    const best = r.bestResult === 'win' ? 'Победа' : r.bestResult === 'draw' ? 'Ничья' : r.bestResult === 'loss' ? 'Поражение' : '—'
    return `<div class="coach-stat-row">
      <span class="avatar ${r.id}">${portrait(r.id, r.cleared ? 'joy' : 'neutral')}</span>
      <div class="coach-stat-main">
        <b>${trainers[r.id].name} <span class="elo">${r.elo}</span></b>
        <small>${st.wins}В / ${st.draws}Н / ${st.losses}П · Лучший: ${best}${r.bestAccuracy !== null ? ` · ${r.bestAccuracy}%` : ''}</small>
      </div>
      <button class="secondary compact-btn" data-action="club-play" data-id="${r.id}">${r.cleared ? 'Реванш' : 'Играть'}</button>
    </div>`
  }).join('')

  return `
    <div class="hub-grid">
      <article class="hub-card hub-hero">
        <button class="hub-avatar-btn" data-action="edit-player" title="Изменить имя и аватар" aria-label="Изменить имя и аватар">
          <span class="hub-avatar">${renderPlayerAvatar(state.player)}</span>
          <span class="hub-avatar-edit">${icon('Pencil')}</span>
        </button>
        <div class="hub-hero-info">
          <div class="hub-name-row">
            <h2>${escapeHtml(state.player.name)}</h2>
            <span class="hub-level-pill">Ур. ${lvl.level} · ${lvl.title}</span>
          </div>
          <div class="hub-xp-line">
            <div class="progress-track"><div class="progress-fill pink" style="width:${lvl.pct}%"></div></div>
            <span>${lvl.current} / ${lvl.next} XP</span>
          </div>
          <div class="hub-hero-actions">
            <button class="secondary compact-btn" data-action="edit-player">${icon('Pencil')}Изменить профиль</button>
            <button class="secondary compact-btn" data-action="hub-tab" data-id="club">${icon('Trophy')}Клуб (${club.cleared}/9)</button>
          </div>
        </div>
      </article>

      <article class="hub-card hub-rating">
        <div class="hub-card-head">
          <h3>${icon('TrendingUp')}Ориентировочный рейтинг клуба</h3>
          <span class="conf-badge ${conf.key}">Достоверность: ${conf.label}</span>
        </div>
        <div class="rating-big">
          <strong>~${state.rating.value}</strong>
          <span>±${conf.rd} · партий: ${state.rating.games}</span>
        </div>
        ${ratingChips ? `<div class="rating-history">Последние сдвиги: ${ratingChips}</div>` : ''}
        <p class="hub-note">Внутренняя приблизительная оценка силы на основе результатов против тренеров, с учётом подсказок и отмен ходов. Не является официальным рейтингом FIDE Elo.</p>
      </article>
    </div>

    <div class="hub-kpis">
      <div class="hub-kpi"><span>Партии</span><strong>${played}</strong><small>${state.stats.wins}В · ${state.stats.draws}Н · ${state.stats.losses}П</small></div>
      <div class="hub-kpi"><span>Победы</span><strong>${winRate}%</strong><small>Серия: ${state.stats.longestWinStreak}</small></div>
      <div class="hub-kpi"><span>Ср. точность</span><strong>${avg !== null ? avg + '%' : '—'}</strong><small>Лучшая: ${state.stats.bestAccuracy ? state.stats.bestAccuracy + '%' : '—'}</small></div>
      <div class="hub-kpi"><span>Активные дни</span><strong>${state.quests.streak}</strong><small>Рекорд: ${state.quests.bestStreak} дн.</small></div>
    </div>

    <div class="hub-grid">
      <article class="hub-card">
        <div class="hub-card-head"><h3>${icon('ChartNoAxesColumn')}График точности</h3><span>${state.stats.accuracyHistory.length} игр с разбором</span></div>
        ${renderAccuracyChart(state.stats.accuracyHistory)}
      </article>

      <article class="hub-card">
        <div class="hub-card-head"><h3>${icon('GraduationCap')}Обучение</h3></div>
        <div class="training-meter">
          <div><b>Тактические задачи</b><span>${puzzleCount} / ${puzzleTotal}</span></div>
          <div class="progress-track"><div class="progress-fill green" style="width:${Math.round((puzzleCount / Math.max(1, puzzleTotal)) * 100)}%"></div></div>
          <button class="secondary compact-btn" data-action="puzzles">${icon('Sparkles')}Решать задачи</button>
        </div>
        <div class="training-meter">
          <div><b>Дебюты (изучено / освоено)</b><span>${openingSeen}/${openingTotal} · ${openingMastered}/${openingTotal} ★</span></div>
          <div class="progress-track"><div class="progress-fill pink" style="width:${Math.round((openingMastered / Math.max(1, openingTotal)) * 100)}%"></div></div>
          <button class="secondary compact-btn" data-action="opening-lab">${icon('BookOpen')}Открыть дебюты</button>
        </div>
      </article>
    </div>

    <article class="hub-card">
      <div class="hub-card-head"><h3>${icon('Swords')}Статистика по тренерам</h3><span>Побеждено: ${club.cleared}/9</span></div>
      <div class="coach-stat-list">${coachRows}</div>
    </article>

    <article class="hub-card hub-backup">
      <div class="hub-card-head"><h3>${icon('ShieldCheck')}Резервная копия прогресса</h3></div>
      <p class="hub-note">Весь прогресс хранится локально и работает без интернета. Можно сохранить копию в файл JSON и восстановить её в другом браузере.</p>
      <div class="hub-backup-actions">
        <button class="secondary compact-btn" data-action="export-progress">${icon('Download')}Сохранить копию</button>
        <label class="secondary compact-btn file-btn">${icon('Upload')}Восстановить<input type="file" accept="application/json,.json" data-action-file="import-progress"></label>
      </div>
    </article>
  `
}

function renderClubTab(state) {
  const summary = clubSummary(state)
  const pct = Math.round((summary.cleared / summary.total) * 100)
  const cards = summary.rows.map(r => {
    const statusLabel = r.cleared ? 'Пройден ★' : r.isNext ? 'Следующий вызов' : 'Доступен'
    const statusCls = r.cleared ? 'cleared' : r.isNext ? 'next' : 'open'
    const best = r.bestResult === 'win' ? 'Победа' : r.bestResult === 'draw' ? 'Ничья' : r.bestResult === 'loss' ? 'Поражение' : '—'
    return `<article class="ladder-card ${r.id} ${statusCls}">
      <div class="ladder-top">
        <span class="ladder-rank">#${r.rank}</span>
        <span class="ladder-status ${statusCls}">${statusLabel}</span>
      </div>
      <div class="ladder-body">
        <span class="ladder-art">${portrait(r.id, r.cleared ? 'joy' : 'neutral')}</span>
        <div class="ladder-info">
          <h3>${trainers[r.id].name}</h3>
          <span class="elo">${r.elo} Эло</span>
          <small>Попыток: <b>${r.attempts}</b></small>
          <small>Лучший: <b>${best}</b></small>
          <small>Точность: <b>${r.bestAccuracy !== null ? r.bestAccuracy + '%' : '—'}</b></small>
        </div>
      </div>
      <button class="${r.isNext ? 'primary' : 'secondary'} compact-btn ladder-play" data-action="club-play" data-id="${r.id}">
        ${icon(r.cleared ? 'RotateCcw' : 'Play')}${r.cleared ? 'Сыграть снова' : 'Вызвать'}
      </button>
    </article>`
  }).join('')

  return `
    <article class="hub-card club-header-card">
      <div class="hub-card-head">
        <h3>${icon('Trophy')}Прохождение шахматного клуба</h3>
        <span>${summary.cleared} / ${summary.total}</span>
      </div>
      <div class="progress-track"><div class="progress-fill green" style="width:${pct}%"></div></div>
      <div class="club-header-foot">
        <p class="hub-note">Побеждайте тренеров в порядке возрастания силы (600 → 2200), чтобы открыть финал клуба. Все персонажи остаются свободно доступны и в обычном режиме игры.</p>
        ${summary.allCleared ? `<button class="primary compact-btn" data-action="club-finale">${icon('Crown')}Посмотреть финал клуба</button>` : ''}
      </div>
    </article>
    <div class="ladder-grid">${cards}</div>
  `
}

function renderQuestsTab(state) {
  const claimable = unclaimedRewardsCount(state)
  const cards = state.quests.items.map(q => {
    const pct = Math.min(100, Math.round((q.progress / q.target) * 100))
    const ready = !q.claimed && q.progress >= q.target
    const actionBtn = q.claimed
      ? `<span class="quest-done">${icon('Check')}Получено</span>`
      : ready
        ? `<button class="primary compact-btn" data-action="claim-quest" data-id="${q.id}">Забрать +${q.xp} XP</button>`
        : `<button class="secondary compact-btn" data-action="${q.action}">${q.cta}${icon('ChevronRight')}</button>`
    return `<article class="hub-card quest-card ${q.claimed ? 'done' : ready ? 'ready' : ''}">
      <div class="quest-top">
        <span class="quest-diff ${q.diff}">${difficultyLabels[q.diff]}</span>
        <span class="quest-xp">+${q.xp} XP</span>
      </div>
      <h3>${q.title}</h3>
      <div class="quest-progress">
        <div class="progress-track"><div class="progress-fill ${ready || q.claimed ? 'green' : 'pink'}" style="width:${pct}%"></div></div>
        <span>${q.progress} / ${q.target}</span>
      </div>
      <div class="quest-foot">${actionBtn}</div>
    </article>`
  }).join('')

  const logRows = state.meta.xpLog.slice(0, 8).map(item => {
    const dt = new Date(item.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    return `<div class="xp-log-row"><span>${escapeHtml(item.label)}</span><small>${dt}</small><b>+${item.amount} XP</b></div>`
  }).join('')

  return `
    <article class="hub-card streak-card">
      <div class="hub-card-head">
        <h3>${icon('Flame')}Серия активных дней: ${state.quests.streak}</h3>
        <span>Выполнено заданий: ${state.quests.completedTotal}</span>
      </div>
      <p class="hub-note">Каждый день автоматически подбираются три задания разной сложности${claimable ? ` · Готово к получению: <b>${claimable}</b>` : ''}. Пропуск дня не даёт штрафов — играйте в комфортном темпе.</p>
    </article>
    <div class="quest-grid">${cards}</div>
    <article class="hub-card">
      <div class="hub-card-head"><h3>${icon('History')}Последние начисления опыта</h3><span>Всего: ${state.xp} XP</span></div>
      ${logRows ? `<div class="xp-log">${logRows}</div>` : '<p class="hub-note">Сыграйте партию, решите задачу или повторите дебют — здесь появится история опыта.</p>'}
    </article>
  `
}

function renderAchievementsTab(state, catalog, filter) {
  const lvl = levelFromXp(state.xp)
  const items = evaluateAchievements(state, catalog, { level: lvl.level })
  const unlockedCount = items.filter(a => a.unlocked).length
  const filtered = items.filter(a => filter === 'unlocked' ? a.unlocked : filter === 'locked' ? !a.unlocked : true)
  const pct = Math.round((unlockedCount / items.length) * 100)

  const cards = filtered.map(a => {
    const dateStr = a.unlockedAt ? new Date(a.unlockedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
    return `<article class="hub-card ach-card ${a.unlocked ? 'unlocked' : ''}">
      <div class="ach-icon">${icon(a.icon)}</div>
      <div class="ach-body">
        <div class="ach-head">
          <h3>${a.title}</h3>
          <span class="ach-xp">+${a.xp} XP</span>
        </div>
        <p>${a.desc}</p>
        <div class="ach-meta">
          <div class="progress-track"><div class="progress-fill ${a.unlocked ? 'green' : 'pink'}" style="width:${a.pct}%"></div></div>
          <span>${a.unlocked ? dateStr : `${a.value} / ${a.target}`}</span>
        </div>
        <small class="ach-cat">${achievementCategories[a.category]}</small>
      </div>
    </article>`
  }).join('')

  return `
    <article class="hub-card">
      <div class="hub-card-head">
        <h3>${icon('Award')}Достижения клуба</h3>
        <span>${unlockedCount} / ${items.length} (${pct}%)</span>
      </div>
      <div class="progress-track"><div class="progress-fill green" style="width:${pct}%"></div></div>
      <div class="opening-modes ach-filters" role="group" aria-label="Фильтр достижений">
        <button type="button" data-action="ach-filter" data-id="all" aria-pressed="${filter === 'all'}">Все (${items.length})</button>
        <button type="button" data-action="ach-filter" data-id="unlocked" aria-pressed="${filter === 'unlocked'}">Открытые (${unlockedCount})</button>
        <button type="button" data-action="ach-filter" data-id="locked" aria-pressed="${filter === 'locked'}">В процессе (${items.length - unlockedCount})</button>
      </div>
    </article>
    <div class="ach-grid">${cards || '<p class="hub-note">В этом фильтре пока нет достижений.</p>'}</div>
  `
}

export function renderHub({ state, tab, achFilter, catalog, counts }) {
  const root = $('#hub')
  if (!root) return
  const lvl = levelFromXp(state.xp)
  const claimable = unclaimedRewardsCount(state)
  const unlockedAch = Object.keys(state.achievements).length
  const club = clubSummary(state)
  const tabs = [
    ['profile', 'User', 'Профиль'],
    ['club', 'Trophy', `Клуб ${club.cleared}/9`],
    ['quests', 'Flame', claimable ? `Задания (${claimable})` : 'Задания'],
    ['achievements', 'Award', `Достижения ${unlockedAch}/${catalog.length}`],
  ]
  const tabBar = `<div class="hub-tabs" role="tablist" aria-label="Разделы профиля">${tabs.map(([id, ico, label]) =>
    `<button type="button" role="tab" data-action="hub-tab" data-id="${id}" aria-selected="${tab === id}">${icon(ico)}<span>${label}</span></button>`
  ).join('')}</div>`

  let body = ''
  if (tab === 'club') body = renderClubTab(state)
  else if (tab === 'quests') body = renderQuestsTab(state)
  else if (tab === 'achievements') body = renderAchievementsTab(state, catalog, achFilter)
  else body = renderProfileTab(state, counts)

  root.innerHTML = `
    <div class="hub-topbar">
      <button class="secondary compact-btn" data-action="play">${icon('ChevronLeft')}К игре</button>
      <div class="hub-title-chip">${icon('Sparkles')}Ур. ${lvl.level} · ${lvl.total} XP</div>
    </div>
    ${tabBar}
    <div class="hub-content">${body}</div>
  `
}

async function scalePlayerImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Выберите файл PNG, JPEG или WebP.')
  }
  const bmp = await createImageBitmap(file)
  const size = 240, scale = size / Math.max(bmp.width, bmp.height)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  const w = bmp.width * scale, h = bmp.height * scale
  ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h)
  bmp.close()
  return c.toDataURL('image/webp', 0.92)
}

export function openPlayerEditor(state, onSave) {
  let avatarId = state.player.avatarId || 'cat'
  let customAvatar = state.player.customAvatar || ''
  const presets = PLAYER_AVATARS.map(id =>
    `<button type="button" class="avatar-choice" data-preset="${id}" aria-pressed="${!customAvatar && avatarId === id}" title="${avatarLabels[id]}">${avatarSvgs[id]}</button>`
  ).join('')
  showModal('Мой профиль', `
    <form id="player-edit">
      <div class="guest-row">
        <div id="player-preview" class="hub-avatar">${renderPlayerAvatar({ avatarId, customAvatar })}</div>
        <label class="change-art">${icon('ImagePlus')}Загрузить свой аватар
          <input type="file" accept="image/png,image/jpeg,image/webp" id="player-file">
        </label>
      </div>
      <div class="avatar-presets" role="group" aria-label="Готовые аватары">${presets}</div>
      <label>Имя игрока<input id="player-name" type="text" required maxlength="16" autocomplete="off"></label>
      <small>Имя и аватар сохраняются локально в этом браузере.</small>
      <span id="player-error" role="alert"></span>
      <div class="confirm">
        <button type="button" class="secondary" data-action="close">Отмена</button>
        <button type="submit" id="player-save" class="primary">Сохранить</button>
      </div>
    </form>
  `)
  const form = $('#player-edit')
  const input = $('#player-file')
  const nameEl = $('#player-name')
  const preview = $('#player-preview')
  const errEl = $('#player-error')
  const saveBtn = $('#player-save')
  nameEl.value = state.player.name || 'Игрок'
  const syncPreview = () => {
    preview.innerHTML = renderPlayerAvatar({ avatarId, customAvatar })
    for (const b of form.querySelectorAll('.avatar-choice')) {
      b.setAttribute('aria-pressed', String(!customAvatar && b.dataset.preset === avatarId))
    }
  }
  for (const b of form.querySelectorAll('.avatar-choice')) {
    b.onclick = () => { avatarId = b.dataset.preset; customAvatar = ''; errEl.textContent = ''; syncPreview() }
  }
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    saveBtn.disabled = true
    try {
      customAvatar = await scalePlayerImage(file)
      errEl.textContent = ''
      syncPreview()
    } catch {
      errEl.textContent = 'Не удалось открыть картинку. Подойдут PNG, JPEG или WebP.'
    } finally {
      saveBtn.disabled = false
    }
  }
  form.onsubmit = e => {
    e.preventDefault()
    const trimmed = nameEl.value.trim()
    if (!VALID_PLAYER_NAME(trimmed)) {
      errEl.textContent = 'Используйте буквы, цифры, пробел, дефис или точку (до 16 символов).'
      return
    }
    state.player = { name: trimmed, avatarId, customAvatar }
    closeModal()
    onSave()
    toast('Профиль сохранён')
  }
}

// FIFO queue for non-intrusive achievement & level-up banners.
const awardQueue = []
let awardTimer = null
function pumpAwards() {
  const el = $('#award-toast')
  if (!el || awardTimer) return
  const next = awardQueue.shift()
  if (!next) { el.hidden = true; return }
  el.innerHTML = `${icon(next.icon || 'Award')}<div><b>${escapeHtml(next.title)}</b><small>${escapeHtml(next.sub)}</small></div>`
  el.dataset.kind = next.kind || 'ach'
  el.hidden = false
  awardTimer = setTimeout(() => {
    awardTimer = null
    el.hidden = true
    setTimeout(pumpAwards, 180)
  }, 3400)
}

export function enqueueAwards({ achievements = [], leveledUp = null, questsCompleted = [] } = {}) {
  for (const a of achievements) {
    awardQueue.push({ kind: 'ach', icon: a.icon, title: `Достижение: ${a.title}`, sub: `+${a.xp} XP · ${a.desc}` })
  }
  for (const q of questsCompleted) {
    awardQueue.push({ kind: 'quest', icon: 'Flame', title: 'Задание выполнено!', sub: `${q.title} (+${q.xp} XP)` })
  }
  if (leveledUp) {
    awardQueue.push({ kind: 'level', icon: 'Star', title: `Новый уровень — ${leveledUp}!`, sub: 'Откройте профиль, чтобы посмотреть прогресс' })
  }
  pumpAwards()
}
