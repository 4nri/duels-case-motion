// The case is sampled on its original 25 fps exposure grid. The reel runs at display refresh.
export const FPS = 25
export const ENTRY = 23 * 1000 / FPS
export const SPIN = 2000
export const END = ENTRY + SPIN
export const STEP = 188
export const CARDS = [
  ['awp',11,12], ['vice',13,14], ['usp',15,16],
  ['coupon',2,3], ['jersey',0,1], ['freebet',4,5], ['blaze',6,7],
  ['tokens-15',8,9], ['tokens-2',8,10]
]
export const TARGET = CARDS.findIndex(([id]) => id === 'freebet')
export const words = [
  'Джерси','BETBOOM Team','Промокод','-20% BB Baza','Фрибет','5 000',
  'Desert Eagle','Blaze','Токены','15 000','2 000','AWP','Safari Mesh',
  '★Sport Gloves','Vice','USP-S','Business Class','Лента прогнозов',
  'Пропустить анимацию','Открыть кейс','Повторить'
]
export const clamp = (x, max = 1) => Math.min(Math.max(0, x), max)
export const frameAt = ms => Math.min(39, Math.floor(clamp(ms, END) * FPS / 1000))
const smooth = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x))

// Integral of a half-cosine velocity ramp, a constant-speed glide and a long brake.
// One continuous trajectory from below the sheet to the two fixed markers.
const launch = 180, brakeAt = 560, brake = SPIN - brakeAt
const distance = launch / 2 + brakeAt - launch + brake / 2
export function travel(ms) {
  const t = clamp(ms, SPIN)
  if (t <= 0) return 0
  if (t >= SPIN) return 1
  if (t < launch) return (t - launch * Math.sin(Math.PI * t / launch) / Math.PI) / (2 * distance)
  if (t < brakeAt) return (t - launch / 2) / distance
  const rest = SPIN - t
  return 1 - (rest - brake * Math.sin(Math.PI * rest / brake) / Math.PI) / (2 * distance)
}
// Web Animations interpolates plain CSS transforms between these motion points.
// The same timing curve applies to either screen height and never quantizes the UI to video frames.
export function reelPath(start, reduced) {
  const stop = -TARGET * STEP
  const move = y => 'translate3d(0,'+y+'px,0)'
  if(reduced) return [move(stop),move(stop)]
  return Array.from({length:101},(_,i)=>move(start + (stop-start)*travel(SPIN*i/100)))
}
export function sample(ms, reduced = false) {
  const t = ms - ENTRY
  return {
    frame: frameAt(ms),
    blur: smooth(t / 400),
    center: smooth((ms - 600) / 480),
    reel: smooth(t / (reduced ? 300 : 125)),
    pointers: smooth((t - (reduced ? 30 : 240)) / 200),
    state: ms <= 0 ? 'idle' : ms >= END ? 'finished' : 'active'
  }
}
