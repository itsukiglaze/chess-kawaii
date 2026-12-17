import { Chess } from 'chess.js'
import { say } from './dialogue.js'

const names = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' }
const take = { p: 'пешку', n: 'коня', b: 'слона', r: 'ладью', q: 'ферзя', k: 'короля' }
const using = { p: 'пешкой', n: 'конём', b: 'слоном', r: 'ладьёй', q: 'ферзём', k: 'королём' }
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const center = ['d4', 'e4', 'd5', 'e5']
const other = color => color === 'w' ? 'b' : 'w'
const pieces = game => game.board().flat().filter(Boolean)
const castle = move => move.isKingsideCastle() || move.isQueensideCastle()
const develops = move => 'nb'.includes(move.piece) && move.from[1] === (move.color === 'w' ? '1' : '8')
const route = move => move.from + (move.captured ? '×' : '–') + move.to

// Consider legal captures for both sides. A pinned piece can control a square
// without being able to take on it, so an attack map alone isn't enough.
function opposingCaptures(game) {
  const fen = game.fen().split(' ')
  fen[1] = other(game.turn())
  fen[3] = '-'
  return new Chess(fen.join(' ')).moves({ verbose: true }).filter(m => m.captured)
}

function tempting(game, moves) {
  const score = m => value[m.captured] - (game.isAttacked(m.to, other(m.color)) ? value[m.piece] : 0)
  return moves.filter(m => m.captured && score(m) > 0).sort((a, b) => score(b) - score(a))[0]
}

function passed(pawn, board) {
  const ahead = pawn.color === 'w' ? 1 : -1
  return !board.some(p => p.type === 'p' && p.color !== pawn.color
    && Math.abs(p.square.charCodeAt(0) - pawn.square.charCodeAt(0)) <= 1
    && (p.square[1] - pawn.square[1]) * ahead > 0)
}

function explain(before, move, after) {
  const { from, to, piece, color } = move
  const enemy = other(color)
  if (move.promotion) {
    const result = after.isCheckmate() ? ' Это мат!' : after.isDraw() ? ' Это ничья.' : ''
    return `Преврати пешку в ${take[move.promotion]}.${result}`
  }
  if (after.isCheckmate()) return 'Это мат в один ход!'
  if (after.isStalemate()) return 'У соперника не останется ходов. Это пат.'
  if (after.isDraw()) return 'Так партия закончится вничью.'
  if (move.isEnPassant()) return `Возьми пешку с ${to[0]}${from[1]} на проходе.`
  if (castle(move)) return `При рокировке ладья встанет на ${move.isKingsideCastle() ? 'f' : 'd'}${to[1]}.`
  if (before.isCheck()) {
    if (move.captured) return `Бери ${take[move.captured]} и выходи из-под шаха.`
    return piece === 'k' ? 'Выведи короля из-под шаха.' : `Закрой короля от шаха ${using[piece]}.`
  }
  if (after.isCheck()) {
    if (move.captured) return `Возьми ${take[move.captured]} с шахом.`
    if (after.moves().length === 1) return 'После шаха у меня останется один ответ.'
    return 'Это шах. Какие ответы у меня будут?'
  }
  if (move.captured) {
    if (!after.moves({ verbose: true }).some(m => m.to === to && m.captured))
      return `Бери ${take[move.captured]}! Сразу отбить на ${to} я не смогу.`
    if (value[move.captured] > value[piece]) return `Возьми ${take[move.captured]} менее ценной фигурой.`
    return `Бери ${take[move.captured]}. Просчитай ответное взятие.`
  }
  const attacks = opposingCaptures(after).filter(m => m.from === to)
  const target = tempting(after, attacks)
  if (target) return `С ${to} ты атакуешь ${take[target.captured]} на ${target.to}.`
  if (before.isAttacked(from, enemy) && !after.isAttacked(to, enemy)
    && opposingCaptures(before).some(m => m.to === from))
    return `Уведи ${take[piece]} из-под удара.`
  const board = pieces(after)
  const protectedPiece = board.find(p => p.color === color && p.square !== to
    && after.isAttacked(p.square, enemy) && after.attackers(p.square, color).includes(to))
  if (protectedPiece) return `С ${to} ты защитишь ${take[protectedPiece.type]} на ${protectedPiece.square}.`
  const held = center.find(sq => after.attackers(sq, color).includes(to))
  if (develops(move)) {
    if (attacks.length) return `Выведи ${take[piece]} с нападением на ${attacks[0].to}.`
    if (held) return `Выведи ${take[piece]} и возьми под контроль ${held}.`
    return `Введи в игру ${take[piece]} с ${from}.`
  }
  if (piece === 'p' && center.includes(to) && from[1] === (color === 'w' ? '2' : '7')) {
    const bishop = (from[0] === 'd' ? 'c' : 'f') + (color === 'w' ? '1' : '8')
    if (before.get(bishop)?.type === 'b' && before.get(bishop).color === color)
      return `Займи центр и открой диагональ слону с ${bishop}.`
  }
  if (center.includes(to)) return 'Займи одно из четырёх центральных полей.'
  if (held) return `Так ${names[piece]} будет контролировать поле ${held} в центре.`
  if (piece === 'p' && passed({ square: to, color }, board)) return 'Продвинь проходную пешку ближе к полю превращения.'
  if (piece === 'p') {
    const file = String.fromCharCode(to.charCodeAt(0) + (to[0] > 'd' ? -1 : 1))
    return `С ${to} пешка будет контролировать поле ${file}${Number(to[1]) + (color === 'w' ? 1 : -1)}.`
  }
  if (piece === 'r' && !board.some(p => p.type === 'p' && p.square[0] === to[0]))
    return `Ладья на открытой вертикали ${to[0]} может стать очень опасной.`
  if (attacks.length) return `С ${to} появится давление на ${attacks[0].to}.`
  return `Представь на ${to} ${take[piece]}. Чем я смогу ответить?`
}

export function hintText(game, uci, id) {
  const next = new Chess(game.fen())
  let move
  try {
    move = next.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return 'Не удалось подобрать ход. Попробуй запросить подсказку ещё раз.'
  }
  return `${say(id, 'bestLead')} ${route(move)}${id === 'sayori' ? '!' : '.'} ${explain(game, move, next)}`
}

// A direct tactical problem takes precedence over banter and the opening plan.
export function replyText(game, id, context={}) {
  const moves = game.moves({ verbose:true })
  if (!moves.length || game.isDraw()) return say(id,game.isCheckmate()?'loss':'draw')
  if (moves.some(m=>m.san.endsWith('#'))) return say(id,'mate')
  if (game.isCheck()) {
    const king = pieces(game).find(p=>p.type==='k' && p.color===game.turn())
    const [from,second]=game.attackers(king.square,other(game.turn()))
    if(second) return 'Двойной шах! Спасти короля можно только ходом самого короля.'
    return say(id,'check',{from})
  }
  const history=game.history({verbose:true})
  const last=history.at(-1), player=history.at(-2)
  if (moves.some(m=>m.isEnPassant())) return say(id,'ep')
  if (moves.some(m=>m.promotion)) return say(id,'promote')
  if (context.repeat) return say(id,'repeat')
  if (last?.captured==='q') return say(id,'queenLost')
  if (player?.captured==='q' && pieces(game).some(p=>p.type==='q' && p.color===game.turn()))
    return say(id,'queenTaken')
  if (last && castle(last)) return say(id,'castle')
  if (player && castle(player)) return say(id,'playerCastle')
  if (last && history.length===1 && last.color==='w') return say(id,'first')
  if (player?.piece==='q' && history.length<=8 && !player.captured &&
      history.filter(m=>m.color===player.color && m.piece==='q').length===1)
    return say(id,'earlyQueen')

  const opportunity=tempting(game,moves)
  const danger=tempting(game,opposingCaptures(game))
  const warning = (kind,move)=>say(id,kind,{from:move.from,to:move.to,victim:take[move.captured]})
  if (opportunity && (!danger || value[opportunity.captured]>=value[danger.captured]))
    return warning('chance',opportunity)
  if (danger && (danger.from===last?.to || danger.captured!=='p' || game.moveNumber()%2))
    return warning('danger',danger)
  if (last?.captured && moves.some(m=>m.captured && m.to===last.to)) return say(id,'trade')
  if (game.moveNumber()<12) {
    if (last && center.includes(last.to)) return say(id,'center')
    if (moves.some(develops) && game.moveNumber()%3!==0) return say(id,'develop')
  }
  return say(id,'quiet')
}
