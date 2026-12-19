import { accent } from './accents.js'
import {
  Settings, Play, Volume2, VolumeX, History, ChessKnight, Shuffle, Check, Clock3, Infinity as InfinityIcon,
  ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowDownUp, Lightbulb,
  Undo2, Flag, X, Download, RotateCcw, Heart, Sun, BookOpen, CakeSlice, CircleHelp, List,
  Sparkles, Snowflake, Flower2, Headphones, Music2, Glasses, MessagesSquare, Smile, Pencil, ImagePlus, ChartNoAxesColumn,
  User, Trophy, Crown, Award, Medal, Star, Flame, Target, Shield, ShieldCheck, Crosshair, Castle,
  ArrowUpCircle, Eye, Zap, GraduationCap, BookmarkCheck, ListChecks, Calendar, TrendingUp, Lock, Swords, Upload
} from 'lucide'
const icons = {
  Settings, Play, Volume2, VolumeX, History, ChessKnight, Shuffle, Check, Clock3, InfinityIcon,
  ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowDownUp, Lightbulb, Undo2,
  Flag, X, Download, RotateCcw, Heart, Sun, BookOpen, CakeSlice, CircleHelp, List,
  Sparkles, Snowflake, Flower2, Headphones, Music2, Glasses, MessagesSquare, Smile, Pencil, ImagePlus, ChartNoAxesColumn,
  User, Trophy, Crown, Award, Medal, Star, Flame, Target, Shield, ShieldCheck, Crosshair, Castle,
  ArrowUpCircle, Eye, Zap, GraduationCap, BookmarkCheck, ListChecks, Calendar, TrendingUp, Lock, Swords, Upload
}
export function icon(id, className='') {
  const shapes = icons[id].map(([name, attrs]) =>
    `<${name} ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`
  ).join('')
  return `<svg class="icon ${className}" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" fill="none">${shapes}</svg>`
}

export const cat = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M9 39Q2 15 7 10Q11 6 26 18Q32 17 38 18Q54 6 58 11Q62 14 56 38Q65 60 32 61Q0 60 9 39Z" fill="#fffaf5" stroke="#523d53" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M12 29 10 15 21 22M43 22 54 15 52 29" fill="#ffabc2"/>
  <path d="M20 36v4M44 36v4" stroke="#483649" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M26 44q2 5 6 0 4 5 6 0" stroke="#483649" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M13 44h5M46 44h5" stroke="#ffafc9" stroke-width="4.5" stroke-linecap="round"/>
</svg>`
export const stars = `<svg class="stars" viewBox="0 0 36 32" aria-hidden="true" fill="currentColor">
  <path d="M22 1q1 12 11 13-10 1-11 13-1-12-11-13Q21 13 22 1ZM7 16q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z"/>
</svg>`

export const trainers = {
  sayori: { name:'Сайори', elo:600, icon:'Sun' },
  masha: { name:'Маша', elo:800, icon:'Flower2' },
  natsuki: { name:'Нацуки', elo:1000, icon:'CakeSlice' },
  miku: { name:'Мику', elo:1200, icon:'Headphones' },
  yuri: { name:'Юри', elo:1500, icon:'BookOpen' },
  kafka: { name:'Кафка', elo:1600, icon:'Glasses' },
  teto: { name:'Тэто', elo:1750, icon:'Music2' },
  alya: { name:'Аля', elo:1950, icon:'Snowflake' },
  monika: { name:'Моника', elo:2200, icon:'Heart' },
}
export const formats = { 0:'Без времени', 3:'3 минуты', 5:'5 минут', 10:'10 минут', 15:'15 минут', 30:'30 минут' }
export const themes = { green:'Классика', purple:'Сирень', blue:'Океан', brown:'Орех' }
export const $ = sel => document.querySelector(sel)
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const modal = $('#modal')
export function showModal(title, html, extra='') {
  modal.className = extra
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2>
    <button class="tool" data-action="close" aria-label="Закрыть">${icon('X')}</button></div>${html}`
  if (!modal.open) modal.showModal()
}
export function closeModal() { modal.close() }

let toastTimeout
export function toast(message) {
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  clearTimeout(toastTimeout)
  toastTimeout = setTimeout(()=> el.hidden = true, 2600)
}
let audio
export function enableSound() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(()=>{})
  } catch {}
}
export function sound(type, id) {
  if (!audio) return
  if (accent(audio,id,type)) return
  if (type==='win' || type==='loss') type='end'
  if (type==='joke') type='choose'
  const t = audio.currentTime
  const tap = (hz, length, volume, offset=0, curve=0.82) => {
    const o = audio.createOscillator(), gain = audio.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(hz,t+offset)
    o.frequency.exponentialRampToValueAtTime(hz*curve,t+offset+length)
    gain.gain.setValueAtTime(0.0001,t+offset)
    gain.gain.exponentialRampToValueAtTime(volume,t+offset+0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001,t+offset+length)
    o.connect(gain).connect(audio.destination)
    o.start(t+offset)
    o.stop(t+offset+length)
  }
  if (type==='cut') {
    // A short sweep with a pair of ringing harmonics at the blade's edge.
    tap(1800,.18,.048,0,.08)
    tap(380,.15,.038,.025,4.8)
    tap(1760,.46,.021,.085,1)
    tap(2637,.33,.014,.11,1)
  } else if (type==='move' || type==='capture') {
    if (type==='capture') tap(360,0.075,0.25,0,0.28)
    const dt = type==='capture'? 0.056 : 0
    tap(510,0.086,0.16,dt,0.46)
    tap(920,0.036,0.06,dt)
    tap(180,0.1,0.095,dt)
  } else {
    const notes = {choose:[740], start:[523,784], end:[523,659,784], check:[698,554], glitch:[78,82,73]}[type] || [659]
    notes.forEach((n,i)=>tap(n,0.26,0.055,i*0.09,1))
  }
}
