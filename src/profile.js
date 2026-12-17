// Guest profiles stay local. Only a browser-decoded raster thumbnail is stored.
import { $, trainers, showModal, closeModal, icon, toast } from './ui.js'
const originalNames=new Map()
const profiles=new Map()
const storageKey=id=>'Chess.kawaii.guest.'+id
const validName=s=>typeof s==='string' && /^[\p{L}\p{M}\d -]{1,10}$/u.test(s) && s.trim()
const validImage=s=>typeof s==='string' && /^data:image\/(?:png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s)
function setGuest(id,data={}) {
  trainers[id].name=validName(data.name)?data.name.trim():originalNames.get(id)
  profiles.set(id,{
    name:trainers[id].name,
    greeting:typeof data.greeting==='string'?data.greeting.slice(0,78):'',
    image:validImage(data.image)?data.image:'',
  })
}
for(const [id,t] of Object.entries(trainers)) {
  if(t.group!=='guests') continue
  originalNames.set(id,t.name)
  let stored
  try { stored=JSON.parse(localStorage.getItem(storageKey(id))) } catch {}
  setGuest(id,stored||{})
}

export function guestGreeting(id,text) {
  const profile=profiles.get(id)
  if(!profile) return text
  return profile.greeting || text.replace(originalNames.get(id),profile.name)
}
export function guestImage(id) { return profiles.get(id)?.image }

async function thumbnail(file) {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))
    throw new Error('Выберите файл PNG, JPEG или WebP.')
  const image=await createImageBitmap(file)
  const size=320, scale=size/Math.max(image.width,image.height)
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  const w=image.width*scale,h=image.height*scale
  ctx.drawImage(image,(size-w)/2,(size-h)/2,w,h)
  image.close()
  return c.toDataURL('image/webp',.96)
}
export function editProfile(id,renderDefault,greeting,onChange) {
  const current=profiles.get(id)
  if(!current) return
  const original=originalNames.get(id)
  let picture=current.image
  showModal('Карточка гостя',`
    <form id="profile">
      <div class="guest-row">
        <div id="guest-preview" class="${id}"></div>
        <label class="change-art">${icon('ImagePlus')}Выбрать портрет
          <input type="file" accept="image/png,image/jpeg,image/webp" id="guest-file">
        </label>
      </div>
      <label>Имя<input id="guest-name" type="text" required maxlength="10" autocomplete="off"></label>
      <label>Приветствие<textarea rows="3" id="guest-hello" maxlength="78"></textarea></label>
      <small>Изменения видны только в этом браузере. У своего портрета одно выражение лица. Чтобы вернуть эмоции, нажмите «Сбросить» и сохраните.</small>
      <span id="guest-error" role="alert"></span>
      <div class="confirm"><button id="guest-reset" type="button" class="secondary">Сбросить</button>
      <button id="guest-apply" class="primary">Сохранить</button></div>
    </form>`)
  const form=$('#profile'),input=$('#guest-file'),name=$('#guest-name'),hello=$('#guest-hello')
  const preview=$('#guest-preview'),error=$('#guest-error'),apply=$('#guest-apply')
  const draw=()=>{
    if(!picture) {preview.innerHTML=renderDefault(id);return}
    const img=new Image()
    img.src=picture
    img.alt=''
    preview.replaceChildren(img)
  }
  name.value=current.name
  hello.value=current.greeting
  hello.placeholder=greeting
  draw()
  input.onchange=async()=>{
    const file=input.files[0]
    if(!file) return
    apply.disabled=true
    input.disabled=true
    error.textContent=''
    try {
      picture=await thumbnail(file)
      draw()
    } catch(e) {
      error.textContent='Не удалось открыть портрет. Подойдут PNG, JPEG и WebP.'
    } finally {apply.disabled=false; input.disabled=false}
  }
  $('#guest-reset').onclick=()=>{
    name.value=original
    hello.value=picture=error.textContent=input.value=''
    draw()
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const next={name:name.value.trim(),greeting:hello.value.trim(),image:picture}
    if(!validName(next.name)){
      error.textContent='В имени можно использовать буквы, цифры, пробел и дефис.'
      return
    }
    setGuest(id,next)
    try {
      if(next.name===original && !next.image && !next.greeting) localStorage.removeItem(storageKey(id))
      else localStorage.setItem(storageKey(id),JSON.stringify(next))
    } catch {toast('Изменения доступны до закрытия страницы. Хранилище браузера недоступно.')}
    closeModal()
    onChange()
  }
}
