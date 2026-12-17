// Use a hidden terminal prompt. No bot credentials belong in the web build.
import { stdin, stdout } from 'node:process'
import { once } from 'node:events'

async function readToken() {
  if (!stdin.isTTY) throw new Error('Запустите скрипт в терминале.')
  stdin.setRawMode(true)
  stdin.setEncoding('utf8')
  stdout.write('Bot token (hidden):\n')
  let value = ''
  try {
    while (true) {
      const [part] = await once(stdin, 'data')
      for (const char of part) {
        if (char === '\x03') throw new Error('Отменено')
        if (char === '\r' || char === '\n') return value.trim()
        if (char === '\x7f' || char === '\b') value = value.slice(0, -1)
        else value += char
      }
    }
  } finally {
    stdin.setRawMode(false)
    stdin.pause()
  }
}

async function run() {
  const [target, expectedId] = process.argv.slice(2)
  if (target && (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(target) || !/^\d+$/.test(expectedId)))
    throw new Error('Укажите HTTPS-адрес сайта и числовой ID бота.')
  const token = await readToken()
  if (!/^\d+:[\w-]+$/.test(token)) throw new Error('Неверный формат токена')
  async function api(method, payload = {}) {
    const body = new URLSearchParams()
    for (const [key,value] of Object.entries(payload)) body.append(key, JSON.stringify(value))
    const res = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST', cache: 'no-store',
      body, signal: AbortSignal.timeout(15000), redirect: 'error'
    })
    if (!res.ok) throw new Error(method + ' HTTP ' + res.status)
    const data = await res.json()
    if (!data.ok) throw new Error(method + ' failed')
    return data.result
  }
  const { id, username, has_main_web_app } = await api('getMe')
  const current = await api('getChatMenuButton')
  const webhook = await api('getWebhookInfo')
  const describe = menu => ({
    type: menu.type, playLabel: menu.text === 'Играть',
    origin: menu.web_app?.url && new URL(menu.web_app.url).origin,
    root: menu.web_app && new URL(menu.web_app.url).href === new URL('/', menu.web_app.url).href,
  })
  console.log({ id, username, main: !!has_main_web_app, menu: describe(current), webhook: !!webhook.url })
  if (!target) return
  if (String(id) !== expectedId) throw new Error('ID не совпал')
  const url = new URL(target).href
  if (current.web_app && new URL(current.web_app.url).href !== url &&
      new URL(current.web_app.url).origin !== 'https://chess-kawaii.marvelouszebu32.chatgpt.site')
    throw new Error('Кнопка открывает другое приложение.')
  const text = 'Играть'
  const matches = menu => menu.type === 'web_app' && new URL(menu.web_app.url).href === url && menu.text === text
  if (!matches(current)) {
    const ok = await api('setChatMenuButton', {menu_button: { type: 'web_app', text, web_app: { url } }})
    if (ok !== true) throw new Error('Telegram не подтвердил изменение меню')
    for (const ms of [600, 1500, 3500]) {
      await new Promise(r=>setTimeout(r,ms))
      const check = await api('getChatMenuButton')
      if (matches(check)) break
      console.log(describe(check))
      if (ms === 3500) throw new Error('Не удалось подтвердить обновление меню')
    }
  }
  console.log('Verified:', username, 'web_app', text, url)
}
run().catch(err => {
  console.error(err.cause?.code || (err.constructor === Error ? err.message : err.name))
  process.exitCode = 1
})
