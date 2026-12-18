// The case is sampled on its original 25 fps exposure grid. The reel runs at display refresh.
export const FPS = 25
export const CASE_FRAMES = 35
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
export const frameAt = ms => Math.min(CASE_FRAMES-1, Math.floor(clamp(ms, END) * FPS / 1000))
const smooth = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x))

// Ramp to speed, cruise, then brake to a stop. Hold the prize for the last 200 ms.
const launch = 120, brakeAt = 680, arrival = SPIN - 200
const brake = arrival - brakeAt
const distance = brakeAt - launch / 2 + brake / 2
export function travel(ms) {
  const t = clamp(ms, arrival)
  if (t < launch) return (t - launch * Math.sin(Math.PI * t / launch) / Math.PI) / (2 * distance)
  if (t < brakeAt) return (t - launch / 2) / distance
  return 1 - (arrival - t) ** 2 / (2 * brake * distance)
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
    blur: reduced ? smooth(t / 400) : smooth((t - 80) / 250),
    reel: smooth(t / (reduced ? 300 : 125)),
    pointers: reduced ? smooth((t - 30) / 200) : smooth((t - 80) / 160),
    state: ms <= 0 ? 'idle' : ms >= END ? 'finished' : 'active'
  }
}
