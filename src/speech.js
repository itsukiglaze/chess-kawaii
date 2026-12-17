// Short, stepped mouth poses follow vowels, punctuation and spaces. A
// detached portrait cannot keep talking on top of the next reply.
export function animateSpeech(stage, message, ms=34) {
  const mouth=stage.querySelector('.syllable')
  if (!mouth || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const syllables=Array.from(message.toLowerCase().slice(0,110))
  const poses=[]
  let end=0
  for(let i=0;i<syllables.length;i++) {
    const vowel=syllables[i]
    const start=i*ms
    if(!'аеёиоуыэюя'.includes(vowel) || start<end+28) continue
    const round='оуюё'.includes(vowel)
    const wide='аяэ'.includes(vowel)
    end=start+Math.max(68,ms*2)
    poses.push({offset:start,opacity:1,transform:round?'scale(.72,1.1)':wide?'scale(1,1)':'scale(1,.57)'})
    poses.push({offset:end,opacity:0,transform:'scale(.9,.35)'})
  }
  if(!poses.length) return
  const duration=Math.max(end+1,syllables.length*ms)
  poses.unshift({offset:0,opacity:0,transform:'scale(.9,.35)'})
  const timing={duration,easing:'linear'}
  const keys=poses.map(k=>({...k,offset:k.offset/duration,easing:'steps(1,end)'}))
  // Guests have a painted mouth under the speaking layer. Reveal it
  // again when the last syllable finishes.
  stage.querySelector('.guest-speech')?.animate([{opacity:1},{opacity:1}],timing)
  mouth.animate(keys,timing)
  stage.querySelector('.lips').animate(keys.map(({offset,opacity,easing})=>({offset,opacity:1-opacity,easing})),timing)
}
