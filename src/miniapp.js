import './app.js'

// Telegram passes the launch parameters in the fragment. No profile or signed
// launch data needs to leave the client for this single-player game.
function connect() {
  const tg = window.Telegram?.WebApp
  if (!tg) return
  const root = document.documentElement
  root.classList.add('telegram')
  tg.ready()
  tg.expand()
  if (tg.isVersionAtLeast('6.9')) tg.setHeaderColor('#26252a')
  if (tg.isVersionAtLeast('6.1')) tg.setBackgroundColor('#1f1e22')
  if (tg.isVersionAtLeast('7.10')) tg.setBottomBarColor('#1f1e22')

  const modal = document.querySelector('#modal')
  if (tg.isVersionAtLeast('6.1')) {
    const back = tg.BackButton
    const syncBack = () => modal.open ? back.show() : back.hide()
    back.onClick(() => { if (modal.open) modal.close() })
    new MutationObserver(syncBack).observe(modal, {attributeFilter:['open']})
    syncBack()
  }
  if (tg.isVersionAtLeast('7.7')) {
    // A downward move on the chessboard should never minimize the game.
    const syncSwipes = () => ['setup','profile'].includes(document.body.dataset.page)
      ? tg.enableVerticalSwipes() : tg.disableVerticalSwipes()
    new MutationObserver(syncSwipes).observe(document.body, {attributeFilter:['data-page']})
    syncSwipes()
  }
}
const sdk = document.getElementById('telegram-sdk')
if (sdk && window.Telegram?.WebApp) connect()
else sdk?.addEventListener('load', connect, {once:true})
