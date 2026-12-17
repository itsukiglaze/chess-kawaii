import workerSource from '../vendor/stockfish/stockfish.txt'
import wasm from '../vendor/stockfish/stockfish.wasm'

// Stockfish 17.1 only accepts native UCI_Elo values in this range.
const MIN_ELO = 1320
const MAX_ELO = 3190

// Approximate levels below UCI_Elo's floor. Each step narrows the candidate
// pool, looks further ahead and reduces the chance of overlooking a tactic.
// Temperature is the scale of the tolerated score loss in centipawns.
const trainingLevels = [
  { elo: 600,  depth: 4, variations: 32, oversight: 0.22,  temperature: 120 },
  { elo: 800,  depth: 5, variations: 24, oversight: 0.13,  temperature: 90 },
  { elo: 1000, depth: 7, variations: 16, oversight: 0.075, temperature: 65 },
  { elo: 1200, depth: 9, variations: 10, oversight: 0.04,  temperature: 48 },
]

function beginnerMove(lines, { oversight, temperature }) {
  if (Math.random() < oversight) {
    return lines[Math.floor(Math.random() * lines.length)].move
  }
  const weights = lines.map(({ score }) =>
    Math.exp(Math.min(0, score - lines[0].score) / temperature))
  let pick = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lines.length; i++) {
    pick -= weights[i]
    if (pick <= 0) return lines[i].move
  }
  return lines[0].move
}

function readLine(message) {
  const match = message.match(/\bmultipv (\d+) score (cp|mate) (-?\d+) .*?\bpv (.+)$/)
  if (!match) return null
  const [, index, unit, raw, moves] = match
  const pv = moves.split(' ')
  const mate = unit === 'mate' ? Number(raw) : null
  const score = mate === null ? Number(raw) : Math.sign(mate) * (32000 - Math.abs(mate))
  return { index: Number(index), line: { move: pv[0], score, mate, pv } }
}

// A file:// page and its worker can have different opaque origins. Send the
// WASM blob as the first message and serve it within the loader's scope.
// This leaves the vendor code intact and requires no network requests.
const workerScript = `
  self.onmessage = ({ data }) => {
    self.onmessage = null
    const fetch = () => Promise.resolve(new Response(data))
    ${workerSource}
  }
`

export class Engine {
  #worker = null
  #url = null
  #pending = null
  #bytes = typeof wasm === 'string' ? null : wasm
  #loading = null
  #generation = 0

  get ready() { return this.#bytes !== null }

  // The standalone build already contains the binary. The web build fetches
  // the same engine once, independently of the portraits and the controls.
  async prepare() {
    if (this.ready) return
    this.#loading ??= (async () => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 60000)
      try {
        const res = await fetch(wasm, { signal: controller.signal })
        if (!res.ok) throw new Error('Stockfish HTTP ' + res.status)
        const data = new Uint8Array(await res.arrayBuffer())
        if (data[0] !== 0 || data[1] !== 97 || data[2] !== 115 || data[3] !== 109)
          throw new Error('Не удалось получить Stockfish')
        this.#bytes = data
      } catch (error) {
        if (controller.signal.aborted) throw new Error('Загрузка Stockfish заняла слишком много времени')
        throw error
      } finally {
        clearTimeout(timer)
        this.#loading = null
      }
    })()
    return this.#loading
  }

  #start() {
    this.#url = URL.createObjectURL(new Blob([workerScript], { type: 'text/javascript' }))
    const worker = new Worker(this.#url)
    this.#worker = worker
    worker.onerror = (event) => {
      if (this.#worker === worker) this.#release(new Error(event.message || 'Stockfish не запустился'))
    }
    worker.postMessage(new Blob([this.#bytes], { type: 'application/wasm' }))
    worker.postMessage('uci')
  }

  #release(error) {
    this.#worker?.terminate()
    this.#worker = null
    if (this.#url) URL.revokeObjectURL(this.#url)
    this.#url = null
    if (this.#pending) {
      clearTimeout(this.#pending.timer)
      this.#pending.reject(error)
      this.#pending = null
    }
  }

  // Termination guarantees a delayed bestmove from an interrupted search
  // can never be consumed as the answer to its replacement.
  cancel() {
    this.#generation++
    if (this.#pending) this.destroy()
  }

  destroy() {
    this.#generation++
    this.#release(new DOMException('Поиск отменён', 'AbortError'))
  }

  /** Pass the complete UCI history from startpos, or just the current FEN.
   * Omit elo to analyse at full strength. Scores favour the side to move. */
  async search(fen, { elo, timeMs = 500, moves, multiPv = 1 } = {}) {
    this.cancel()
    if (!this.ready) {
      const generation = this.#generation
      await this.prepare()
      if (generation !== this.#generation) throw new DOMException('Поиск отменён', 'AbortError')
    }
    const limited = Number.isFinite(elo)
    const beginner = limited && elo < MIN_ELO && trainingLevels.reduce((best, level) =>
      Math.abs(level.elo - elo) < Math.abs(best.elo - elo) ? level : best)
    const count = Math.min(64, Math.max(1, Math.round(multiPv) || 1))
    const variations = beginner ? Math.max(count, beginner.variations) : count
    const duration = Math.max(20, Math.min(60000, Math.round(timeMs) || 500))
    const position = moves?.length ? 'startpos moves ' + moves.join(' ') : 'fen ' + fen
    const depth = beginner ? ' depth ' + beginner.depth : ''

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#release(new Error('Stockfish не ответил вовремя'))
      }, duration + 15000)
      this.#pending = { timer, reject }
      try {
        if (!this.#worker) this.#start()
        const worker = this.#worker
        const lines = []
        worker.onmessage = ({ data }) => {
          if (this.#worker !== worker) return
          if (data.startsWith('info depth ')) {
            const result = readLine(data)
            if (result) lines[result.index - 1] = result.line
          } else if (data.startsWith('bestmove ')) {
            clearTimeout(timer)
            this.#pending = null
            worker.onmessage = null
            const move = data.split(' ')[1]
            const candidates = lines.filter(Boolean)
            let best = move === '(none)' || move === '0000' ? null : move
            if (best && beginner && candidates.length) best = beginnerMove(candidates, beginner)
            resolve({ best, lines: candidates.slice(0, count) })
          }
        }
        const set = (name, value) => worker.postMessage('setoption name ' + name + ' value ' + value)
        set('MultiPV', variations)
        set('UCI_LimitStrength', limited && !beginner)
        if (limited && !beginner) set('UCI_Elo', Math.min(MAX_ELO, Math.round(elo)))
        worker.postMessage('position ' + position)
        worker.postMessage('go movetime ' + duration + depth)
      } catch (err) {
        this.#release(err)
      }
    })
  }
}
