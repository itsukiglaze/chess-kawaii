// Local units are thousandths of a board. Rotate the drawing space so the
// sword travels along y=0. Each silk thread parts when the blade reaches it.
const cutAt=1110, sweep=175, duration=2860
const clamp=x=>Math.min(1,Math.max(0,x))
const ramp=(t,a,b)=>clamp((t-a)/(b-a))
const smooth=x=>x*x*(3-2*x)
const out=x=>1-(1-x)**3
const across=(x,a,b)=>smooth(ramp(x,a,b))
const bladeTime=x=>cutAt+sweep*x/1260

// Intersection on the cut, slope, launch delay and silk weight.
const strands=[
  [-543,.34,225,2],[-461,-1.27,380,4],[-426,-1.26,415,1.6],
  [-314,1.44,205,5],[-267,-.32,515,2.6],[-168,.12,310,2],
  [-86,-1.65,255,3.5],[-35,.91,450,2.2],[48,.88,525,4.5],
  [122,-.57,340,5],[231,1.73,250,2],[257,-1.26,230,2.8],
  [330,.18,475,2.2],[402,-.48,260,4],[435,-.50,315,1.6],[548,1.1,400,3]
]

function splitBoard(board,slope,angle,won){
  const stage=document.createElement('div')
  stage.className='cut-stage'
  stage.inert=true
  stage.setAttribute('aria-hidden','true')
  stage.style.setProperty('--glow',won?'#ffb641bd':'#ff125cc9')
  stage.style.setProperty('--normal',angle+'rad')
  const top=document.createElement('div')
  top.className='cut-half'
  for(const tile of board.querySelectorAll('.square')){
    const cell=document.createElement('div')
    cell.className='cut-cell '+(tile.classList.contains('light')?'light':'dark')
    cell.innerHTML=tile.innerHTML
    if(tile.classList.contains('last'))cell.style.boxShadow=getComputedStyle(tile).boxShadow
    if(tile.classList.contains('check'))cell.style.backgroundImage=getComputedStyle(tile).backgroundImage
    top.append(cell)
  }
  const bottom=top.cloneNode(true)
  const seam=`0 ${50-50*slope}%,100% ${50+50*slope}%`
  top.style.clipPath=`polygon(0 0,100% 0,${seam.split(',').reverse().join(',')})`
  bottom.style.clipPath=`polygon(${seam},100% 100%,0 100%)`
  stage.append(top,bottom)
  stage.hidden=true
  board.append(stage)
  return stage
}

function separate(stage,angle,open,hit,t){
  if(!open){stage.hidden=true;return}
  stage.hidden=false
  const shake=hit*5*Math.sin(t*.09)
  const gap=73*open
  const slide=gap*.28*Math.sign(angle)
  const dx=slide*Math.cos(angle)-gap*Math.sin(angle)
  const dy=slide*Math.sin(angle)+gap*Math.cos(angle)
  stage.style.setProperty('--edge',Math.min(1,open*.8+hit))
  for(const [i,sign] of [-1,1].entries()){
    stage.children[i].style.transform=`translate(${(sign*dx+shake)/10}%,${(sign*dy-shake)/10}%) rotate(${sign*open*1.3}deg) scale(${1-open*.148})`
  }
}

function flare(ctx,x,y,r,color){
  if(r<.1)return
  const halo=ctx.createRadialGradient(x,y,0,x,y,r)
  halo.addColorStop(0,color)
  halo.addColorStop(.26,color+'66')
  halo.addColorStop(1,color+'00')
  ctx.fillStyle=halo
  ctx.fillRect(x-r,y-r,r*2,r*2)
}
function star(ctx,x,y,r,color){
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.moveTo(x-r,y)
  ctx.quadraticCurveTo(x,y-r*.1,x,y-r*1.4)
  ctx.quadraticCurveTo(x+r*.1,y,x+r,y)
  ctx.quadraticCurveTo(x,y+r*.1,x,y+r*1.4)
  ctx.quadraticCurveTo(x-r*.1,y,x-r,y)
  ctx.fill()
}
function stroke(ctx,color,width){
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.stroke()
}

function silk(ctx,t,reach){
  ctx.lineCap='round'
  for(const [i,[x,k,start,w]] of strands.entries()){
    const travel=out(ramp(t,start,start+470))
    const dt=t-bladeTime(x)
    if(!travel || dt>480) continue
    const direction=i%2?1:-1
    const norm=Math.hypot(1,k)
    const path=(a,b,curve)=>{
      ctx.moveTo(x+k*a,a)
      const mid=(a+b)/2
      ctx.quadraticCurveTo(x+k*mid+curve,mid-k*curve,x+k*b,b)
    }
    ctx.beginPath()
    if(dt<=0){
      const slack=direction*120*(1-across(t,start,start+585))/norm
      // Pass the whole screen, even when the board is off-centre.
      const from=direction*reach/norm, tip=from*(1-2*travel)
      path(from,tip,slack)
      ctx.globalAlpha=1
    }else{
      // Once cut, the two ends kick in opposite directions and curl
      // toward the anchors. The bend decays as tension is released.
      const recoil=ramp(dt,0,480)
      const tip=reach*recoil**1.65/norm
      const kick=direction*220*Math.sin(8*recoil)*Math.exp(-3*recoil)/norm
      path(tip,reach/norm,kick)
      path(-tip,-reach/norm,-kick)
      ctx.globalAlpha=1-smooth(recoil)
    }
    stroke(ctx,'#ff004629',w*6)
    stroke(ctx,'#fd004e95',w*2.45)
    stroke(ctx,'#ff3c70',w*1.12)
    stroke(ctx,'#ffcede',w*.38)
    if(dt<0 && travel>.97){
      const y=direction*(.84-(t-start)/770)*1080/norm
      const pulse=Math.max(0,Math.sin(i+(.014*t)))
      flare(ctx,x+k*y,y,21+w*pulse*6,'#ff3d78')
      star(ctx,x+k*y,y,4+w*pulse*3,'#fff0db')
    }
  }
  ctx.globalAlpha=1
}

function slash(ctx,t,accent,hit){
  const front=(t-cutAt)*1260/sweep
  if(front< -900 || !hit)return
  ctx.globalAlpha=hit
  ctx.beginPath()
  ctx.moveTo(-1600,0)
  ctx.lineTo(front,0)
  stroke(ctx,accent+'30',90)
  stroke(ctx,accent+'66',36)
  stroke(ctx,accent,15)
  stroke(ctx,'#fff9e9',7)
  const head=Math.min(front,1300)
  if(front<1200){
    flare(ctx,head,0,248,accent)
    star(ctx,head,0,85,'#fffde9')
    ctx.fillStyle='#fff9f4'
    ctx.beginPath()
    ctx.moveTo(head-1060,-31)
    ctx.lineTo(head,0)
    ctx.lineTo(head-260,-3)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha=1
}

function sparks(ctx,t,accent,won){
  for(const [i,[x]] of strands.entries()){
    const age=(t-bladeTime(x))/1000
    if(age<0||age>1.22)continue
    for(let j=0;j<6;j++){
      const n=i*17+j*37
      const life=age/(.48+.72*(n%23)/23)
      if(life>1)continue
      const side=j%2?1:-1
      const vx=330*Math.sin(n)+100
      const vy=side*(240+305*(n%19)/19)
      const px=x+vx*age, py=vy*age+(won?-1:1)*168*age*age
      ctx.globalAlpha=(1-life)**1.35
      const color=j%3?accent:'#fff3d5'
      if(j===2||j===5){
        flare(ctx,px,py,32*(1-life),accent)
        star(ctx,px,py,12*(1-life),color)
      }else{
        ctx.beginPath()
        ctx.moveTo(px,py)
        ctx.lineTo(px-vx*.046,py-vy*.046)
        stroke(ctx,color,3.5*(1-life))
      }
    }
  }
  ctx.globalAlpha=1
}

function verdict(ctx,t,won,accent){
  const show=across(t,1300,1550)*(1-across(t,2210,2460))
  if(!show)return
  const label=won?'ПОБЕДА':'ПОРАЖЕНИЕ'
  const span=label.length*29+34
  ctx.globalAlpha=show
  ctx.fillStyle=won?'#ffe8ac':'#ffd2e3'
  ctx.font='1000 57px Nunito, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(let i=0;i<label.length;i++)ctx.fillText(label[i],(i-(label.length-1)/2)*58,4)
  for(const side of [-1,1]){
    const x=side*span
    star(ctx,x,0,15,accent)
    ctx.beginPath()
    ctx.moveTo(x+side*28,0)
    ctx.lineTo(x+side*(28+110*show),0)
    stroke(ctx,accent,2)
  }
  ctx.globalAlpha=1
}

let active
export function stopFinale(){active?.abort()}

export function kafkaFinale(board,won,onCut){
  stopFinale()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(reduced.matches||document.hidden)return
  const canvas=document.createElement('canvas')
  canvas.className='kafka-finale'
  canvas.dataset.outcome=won?'win':'loss'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const slope=won?-.62:.62, angle=Math.atan(slope)
  const accent=won?'#ffc451':'#ff2667'
  const stage=splitBoard(board,slope,angle,won)
  const rect=board.getBoundingClientRect()
  if(rect.top<0||rect.bottom>innerHeight)board.scrollIntoView({block:'nearest',behavior:'instant'})
  document.body.append(canvas)
  const {clientWidth:w,clientHeight:h}=canvas
  const density=Math.min(2,devicePixelRatio,Math.sqrt(2100000/(w*h)))
  canvas.width=Math.round(w*density)
  canvas.height=Math.round(h*density)
  const controller=active=new AbortController()
  const {signal}=controller
  let raf,played=false
  const start=performance.now()
  const stop=()=>controller.abort()
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(raf)
    canvas.remove()
    stage.remove()
    active=null
  },{once:true})
  for(const event of ['pointerdown','keydown','resize','pagehide']){
    window.addEventListener(event,stop,{capture:true,signal})
  }
  document.addEventListener('visibilitychange',stop,{signal})
  reduced.addEventListener('change',stop,{signal})

  function frame(now){
    const t=now-start
    if(t>=duration)return stop()
    raf=requestAnimationFrame(frame)
    if(t<175)return // let the final move land
    const {left,top,width}=board.getBoundingClientRect()
    if(!width)return stop()
    if(!played&&t>=cutAt){
      played=true
      onCut()
    }
    const open=out(ramp(t,cutAt,1530))*(1-across(t,2370,2780))
    const hit=across(t,980,1060)*(1-across(t,1210,1450))
    separate(stage,angle,open,hit,t)
    ctx.setTransform(density,0,0,density,0,0)
    ctx.clearRect(0,0,w,h)
    const dim=across(t,180,910)*(1-across(t,1780,duration))
    ctx.fillStyle=`rgba(18,4,24,${dim*(.59-.32*open)})`
    ctx.fillRect(0,0,w,h)
    ctx.translate(left+width/2,top+width/2)
    ctx.rotate(angle)
    ctx.scale(width/1000,width/1000)
    silk(ctx,t,1000*Math.hypot(w,h)/width+620)
    slash(ctx,t,accent,hit)
    sparks(ctx,t,accent,won)
    verdict(ctx,t,won,accent)
  }
  raf=requestAnimationFrame(frame)
}
