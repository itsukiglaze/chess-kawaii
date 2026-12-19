// Cozy Club Completion Finale scene shown after defeating all 9 coaches.
import { portrait } from './portraits.js'
import { icon, showModal, trainers } from './ui.js'
import { COACH_ORDER, averageAccuracy, clubSummary } from './progression.js'

const clubQuotes = [
  ['sayori', 'Ура! Теперь ты наш главный чемпион и почётный сладкоежка клуба!'],
  ['masha', 'Чай для победителя уже готов — ты прекрасно справился со всеми партиями.'],
  ['natsuki', 'Ладно, признаю… это было круто. Держи самый лучший кекс!'],
  ['miku', 'Все девять тренеров пройдены — настоящий финальный аккорд!'],
  ['yuri', 'Каждая партия читалась как увлекательная книга. Прекрасная игра.'],
  ['kafka', 'Впечатляет. Ты развязал даже самые хитрые узлы на доске.'],
  ['teto', 'Невероятно! За это я угощаю тебя фирменным багетом!'],
  ['alya', 'Ты и правда победил всех… Молодец. Только не зазнавайся, ладно?'],
  ['monika', 'Поздравляю, гроссмейстер клуба! Спасибо, что играл вместе с нами.'],
]

export function showClubFinale(state, renderPlayerAvatar, escapeHtml) {
  const summary = clubSummary(state)
  const totalAttempts = summary.rows.reduce((n, r) => n + r.attempts, 0)
  const avg = averageAccuracy(state)
  const portraits = COACH_ORDER.map(id =>
    `<div class="finale-member ${id}" title="${trainers[id].name}">
      ${portrait(id, 'joy')}
      <span>${trainers[id].name}</span>
    </div>`
  ).join('')
  const notes = clubQuotes.slice(0, 9).map(([id, text]) =>
    `<div class="finale-quote ${id}"><b>${trainers[id].name}:</b> ${text}</div>`
  ).join('')

  showModal('Гроссмейстер клуба!', `
    <div class="club-finale-view">
      <div class="finale-hero">
        <div class="finale-avatar">${renderPlayerAvatar(state.player)}</div>
        <div>
          <div class="finale-badge">${icon('Crown')}Все 9 тренеров побеждены</div>
          <p class="finale-lead"><b>${escapeHtml(state.player.name)}</b>, поздравляем! Вы прошли весь шахматный клуб Chess.kawaii.</p>
          <div class="finale-stats">
            <span>Партий: <b>${totalAttempts}</b></span>
            <span>Рейтинг клуба: <b>~${state.rating.value}</b></span>
            ${avg !== null ? `<span>Точность: <b>${avg}%</b></span>` : ''}
          </div>
        </div>
      </div>
      <div class="finale-cast" role="list" aria-label="Участники клуба">${portraits}</div>
      <div class="finale-quotes">${notes}</div>
      <div class="confirm finale-actions">
        <button class="secondary" data-action="close">Закрыть</button>
        <button class="primary" data-action="hub-tab" data-id="club">${icon('Trophy')}В зал клуба</button>
      </div>
    </div>
  `, 'club-finale-modal')
}
