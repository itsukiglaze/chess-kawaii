// Reusable modal dialogs for settings, time control, game history, and credits.
import { $, formats, icon, showModal, themes, trainers } from './ui.js'
import { coachId, formerGuests } from './storage.js'
import licenses from './licenses.js'

export function showSettingsModal(config, phase) {
  const toggle = (k, label) => `<button class="setting" data-action="toggle" data-id="${k}" role="switch" aria-checked="${config[k]}">${label}<span class="switch"></span></button>`
  showModal('Настройки', `
    <h3>Цвет доски</h3>
    <div class="themes">${Object.entries(themes).map(([key, label]) => `<button class="theme" data-action="theme" data-theme="${key}" aria-pressed="${config.theme === key}"><span></span>${label}</button>`).join('')}</div>
    ${toggle('coords', 'Координаты на доске')}${toggle('marks', 'Возможные ходы')}${toggle('evalBar', 'Полоска оценки')}${toggle('sound', 'Звук')}
    ${phase === 'setup' ? `<button class="setting" data-action="time">Контроль времени <span>${formats[config.minutes]} ${icon('ChevronRight')}</span></button>` : ''}
    <button class="setting" data-action="about">Об игре и уровнях Эло ${icon('CircleHelp')}</button>
    <button class="primary" data-action="close">Готово</button>`)
}

export function showTimeOptionsModal(config) {
  showModal('Контроль времени', `<p>У каждого игрока свой запас времени, без добавления за ход.</p>
    <div class="times">${Object.entries(formats).map(([id, name]) => `<button class="setting" data-action="duration" data-id="${id}">${name}${+id === config.minutes ? icon('Check') : ''}</button>`).join('')}</div>`)
}

export function showHistoryModal(archive, active, avatar) {
  const entries = archive.map((g, i) => {
    const cid = coachId(g.id)
    const label = formerGuests[g.id]?.[1] ?? trainers[cid]?.name ?? g.id
    const elo = trainers[cid]?.elo ?? ''
    const date = new Date(g.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    const acc = typeof g.review?.accuracy?.[g.human] === 'number' ? ` · ${g.review.accuracy[g.human]}%` : ''
    return `<button class="record" data-action="open-game" data-n="${i}" ${active ? 'disabled' : ''}>
      ${avatar(cid)}
      <span><b>${label}</b>${elo ? ` · ${elo}` : ''}<small>${date}${acc}</small></span>
      <span>${g.result?.title || ''}<small>${g.result?.code || ''}</small></span>${icon('ChevronRight')}</button>`
  }).join('')
  showModal('Мои партии', entries
    ? `<p>${active ? 'Завершите текущую партию, чтобы открыть запись.' : 'Здесь хранятся последние 50 партий в этом браузере.'}</p>${entries}`
    : `<div class="placeholder">${icon('History')}<h3>Пока нет партий</h3><p>Завершите первую партию, чтобы посмотреть её ходы или скачать запись в PGN.</p></div><button class="primary" data-action="close">Вернуться к игре</button>`)
}

export function showAboutModal() {
  showModal('Chess.kawaii', `
    <p>Выберите тренера, цвет и при желании время на часах. Нажмите на фигуру и поле назначения или перетащите фигуру. В партии можно взять ход назад и попросить совет.</p>
    <h3>Сила тренеров</h3>
    <p>Эло помогает выбрать сложность. На уровнях 600–1200 различаются глубина поиска и вероятность слабого хода. На уровнях 1500–2200 действует ограничение силы Stockfish. Рейтинги ориентировочные.</p>
    <p>Нажмите на большой портрет несколько раз, чтобы увидеть разные эмоции. Во время своего хода нажмите «Поговорить». У каждого тренера своя сценка из трёх реплик. «Кто ведёт?» сравнивает стоимость оставшихся фигур.</p>
    <p>Игра работает локально. Сохранения остаются в этом браузере.</p>
    <p>Портреты литклуба взяты из предоставленного видео с подписью Chiru / @Megumicomp. Аля, Маша, Мику и Тэто нарисованы на предоставленном коллаже. Для Кафки использован отдельный чиби-аватар. Неофициальный фан-проект.</p>
    <p>Stockfish.js 17.1 Lite © 2025 Chess.com, LLC. GPLv3. <a href="https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f" rel="noopener" target="_blank">Исходный код движка</a></p>
    <details><summary>Авторы и лицензии</summary><pre></pre></details>`)
  $('#modal pre').textContent = licenses
}
