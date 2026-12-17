import {FPS, ENTRY, SPIN, END, CARDS, words, clamp, sample, reelPath} from './motion.js?v=16b'

const find = (q, root = document) => root.querySelector(q)
const all = (q, root = document) => [...root.querySelectorAll(q)]
const root = document.documentElement
const viewer = find('#viewer'), mount = find('#mount'), notice = find('#notice')
const result = find('#result')
const reset = find('#reset')
const narrow = matchMedia('(max-width:759px),(pointer:coarse) and (max-height:520px)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const nativeTheme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
const param = new URLSearchParams(location.search)
let single = ['dark','light'].includes(param.get('theme')) ? param.get('theme') : nativeTheme
let desktop = param.has('theme') ? single : 'both'
let zoom = 'fit', position = 0, playing = false, ready = false, request = 0
let origin = 0, previousState, currentImage = -1, atlas, sheets = []
let lastPath
const setWord = (el,i) => {
  el.textContent = words[i]
  el.style.setProperty('--row', (-24 * i) + 'px')
}
function makeScreen(theme) {
  const frame = find('#mobile-screen').content.firstElementChild.cloneNode(true)
  frame.classList.add(theme)
  frame.setAttribute('aria-label',theme === 'dark' ? 'Тёмная тема' : 'Светлая тема')
  const get = selector => find(selector,frame)
  for(const img of all('[data-asset]',frame)) img.src = 'assets/ui/'+theme+'-'+img.dataset.asset
  for(const el of all('[data-word]',frame)) setWord(el,+el.dataset.word)
  const strip = get('.strip')
  for(const [id,kind,value] of CARDS) {
    const card = document.createElement('div')
    card.className = 'prize '+id
    card.innerHTML = '<div class="picture"><img alt="" src="assets/prizes/'+id+'.webp"></div><span class="kind word"></span><span class="value word"></span>'
    if(id==='tokens-2') card.insertAdjacentHTML('beforeend','<img class="indicator" src="assets/ui/indicator.svg" alt="">')
    setWord(find('.kind',card),kind)
    setWord(find('.value',card),value)
    strip.append(card)
  }
  const gleams = get('.gleams')
  if(theme==='dark'){
    for(const n of [2,3,4]) {
      const img = new Image()
      img.src = 'assets/ui/glow-'+n+'.svg'
      img.alt = ''
      gleams.append(img)
    }
  }
  const action = get('.action'), hit = get('.hit')
  hit.onclick = begin
  action.onclick = () => {
    if(!ready) return
    if(playing) finish()
    else begin()
  }
  mount.append(frame)
  return {frame,phone:get('.phone'),strip,gleams,action,hit,actionText:get('.action .word'),
    ctx:get('canvas').getContext('2d'),art:get('.case-art'),reel:get('.reel'),pointers:get('.pointers')}
}
const screens = ['dark','light'].map(makeScreen)
reset.onclick = () => stopAt(0)
// Delegate the moving DOM strips to the browser. Only the case itself uses canvas.
// Both animations follow the same document timeline, also when a theme is hidden.
function syncReels() {
  for(const {spin} of screens) {
    if(!spin) continue
    if(playing) {
      spin.play()
      spin.startTime=origin
    } else {
      spin.pause()
      spin.currentTime=position
    }
  }
}
function setPath(start) {
  const key=start+'-'+reduced.matches
  if(key===lastPath)return
  lastPath=key
  const transform=reelPath(start,reduced.matches)
  for(const sp of screens) {
    sp.spin?.cancel()
    sp.spin=sp.strip.animate({transform},{duration:SPIN,delay:ENTRY,fill:'both',easing:'linear'})
  }
  syncReels()
}
function choose(selector, key, value) {
  for(const b of all(selector)) b.setAttribute('aria-pressed',String(b.dataset[key] === value))
}
function layout() {
  const mobile = narrow.matches
  const mode = mobile ? single : desktop
  root.dataset.view = mode
  choose('[data-theme]','theme',mode)
  choose('[data-zoom]','zoom',zoom)
  const width = viewer.clientWidth, height = viewer.clientHeight
  const count = mode==='both'?2:1, gap = mobile ? 0 : Math.round(clamp(width/35,48))
  const edge = mobile ? 0 : zoom==='fit' ? (height<670?16:24) : clamp((height-422*(+zoom))/2,16)
  const fit = Math.min((height-edge*2)/852,(width-edge*2-gap*(count-1))/(count*393),1)
  const scale = mobile ? Math.min(width/393,height/535,1.35) : zoom==='fit' ? fit : +zoom
  const s = Math.max(.1,scale)
  // Keep the action inside the enlarged viewport; only adjust the sheet's free space.
  const h = Math.max(422, Math.min(852, (height - 2*edge)/s))
  mount.style.cssText = '--edge:'+edge+'px;--gap:'+gap+'px;--s:'+s+';--h:'+h+'px'
  const compact = h<795
  for(const sp of screens) {
    sp.phone.classList.toggle('compact',compact)
    sp.phone.classList.toggle('closeup',h<474)
  }
  // Match the visible edge of the footer on both screens. At t=0 the first
  // prize is just behind it, even on a short phone with a collapsed status bar.
  const active = screens.find(sp=>sp.frame.offsetWidth)
  if(active){
    const first = active.reel.offsetTop + active.strip.offsetTop
    const buttonTop = active.action.parentElement.offsetTop + active.action.offsetTop
    setPath(buttonTop - first - (!compact && active.frame.classList.contains('dark') ? 8 : 0))
  }
  viewer.scrollLeft = Math.max(0,(viewer.scrollWidth-width)/2)
  viewer.scrollTop = Math.max(0,(viewer.scrollHeight-height)/2)
  paint()
}
for(const button of all('[data-theme]')) button.onclick=()=>{
  const mode=button.dataset.theme
  if(mode!=='both') single=mode
  if(!narrow.matches) desktop=mode
  layout()
}
for(const button of all('[data-zoom]')) button.onclick=()=>{zoom=button.dataset.zoom;layout()}
new ResizeObserver(layout).observe(viewer)
narrow.addEventListener('change',layout)
reduced.addEventListener('change',layout)
function drawCase(image) {
  if (image === currentImage) return
  const {size,columns,rows} = atlas
  const sheet = sheets[Math.floor(image/(columns*rows))]
  if(!sheet) return
  const x = (image % columns)*size, y = Math.floor(image/columns)%rows*size
  for(const {ctx} of screens) {
    ctx.clearRect(0,0,size,size)
    ctx.drawImage(sheet,x,y,size,size,0,0,size,size)
  }
  currentImage = image
}
function paint() {
  const point=sample(position,reduced.matches)
  if(playing) point.state="active"
  if(atlas) drawCase(atlas.ids[point.frame])
  const phaseChange=previousState!==point.state
  if(phaseChange) {
    root.dataset.state=point.state
    reset.disabled=point.state==='idle'
    previousState=point.state
  }
  for(const sp of screens){
    // Keep the CSS anchor fixed. The render already contains the jump and landing.
    sp.art.style.opacity=String(1-.30*point.blur)
    sp.art.style.filter=point.blur?'blur('+(3.5*point.blur)+'px)':'none'
    sp.gleams.style.opacity=String(point.blur)
    sp.reel.style.opacity=String(point.reel)
    sp.pointers.style.opacity=String(point.pointers)
    if(phaseChange){
      setWord(sp.actionText,point.state==='idle'?19:point.state==='active'?18:20)
      sp.action.setAttribute('aria-label',sp.actionText.textContent)
    }
  }
  if(phaseChange) result.textContent = point.state==='finished' ? 'Фрибет 5 000' : ''
}
function stopAt(time) {
  cancelAnimationFrame(request)
  playing=false
  position=time
  syncReels()
  paint()
}
function finish() {
  stopAt(END)
}
function tick(now) {
  if(!playing) return
  position=clamp(now-origin,END)
  if(position>=END){finish();return}
  paint()
  request=requestAnimationFrame(tick)
}
function begin(){
  if(!ready || playing) return
  position=0
  playing=true
  origin=document.timeline.currentTime ?? performance.now()
  syncReels()
  paint()
  request=requestAnimationFrame(tick)
}
async function load(path) {
  const img = new Image()
  img.src=path
  await img.decode()
  return img
}
async function initialize() {
  layout()
  const type=load('assets/ui/text.svg').then(()=>root.classList.add('lettering')).catch(()=>{})
  const response=await fetch('assets/case/index.json')
  if(!response.ok)throw Error('Missing frame index')
  atlas=await response.json()
  if(atlas.fps!==FPS||atlas.ids.length!==40)throw Error('Unexpected frame count')
  const count=Math.ceil((Math.max(...atlas.ids)+1)/(atlas.rows*atlas.columns))
  const jobs=Array.from({length:count},async(_,index)=>{
    sheets[index]=await load('assets/case/'+index+'.webp')
    if(index===0)drawCase(0)
  })
  const pics=all('img',mount).map(img=>img.decode())
  await Promise.all([...jobs,...pics,type])
  ready=true
  for (const control of all('.hit,.action')) control.disabled=false
  root.dataset.ready='true'
  paint()
}
initialize().catch(error=>{
  console.error(error)
  notice.textContent='Не удалось загрузить анимацию. '
  const retry=document.createElement('button')
  retry.textContent='Повторить'
  retry.onclick=()=>location.reload()
  notice.append(retry)
  notice.hidden=false
})
