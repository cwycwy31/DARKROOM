import { PHOTOS, CATEGORIES, CLUE_STORY, photosIn, drawPhoto, applyElementOverrides, loadImages, answerText, nameText } from './photos.js'
import { Sfx } from './audio.js'
import { TEXT } from './text.js'
import { LEVELS, UNLOCK_STARS, STAR_T, starNeeds, accStars, perfectScore, scoreStars, starsFor, FUN_LEVEL } from './levels.js'
import { CHAPTERS, chapterOfLevel } from './story.js'
import { LEGAL, VERSION } from './legal.js'

const canvas = document.getElementById('c')
const ctx = canvas.getContext('2d', { alpha: false })
const sfx = new Sfx()

// ---------- 参数：基础分降下来、扣分曲线加陡 ----------
// 0% 显影满分 100；擦到 25% 只剩 61，50% 只剩 34，100% 就是 0 分。
const FALLBACK = {
  shotSeconds: 18, basePoints: 0, bonusPoints: 88, curve: 2.0,
  streakStep: 0.25, streakCap: 3, brushSize: 0.032
}
// 把 game.json 的四个计分参数打包给 levels.js
function pts() {
  return {
    base: param('basePoints'),
    bonus: param('bonusPoints'),
    step: param('streakStep'),
    cap: param('streakCap')
  }
}

function param(k) {
  const p = window.dshParams
  if (p && typeof p[k] === 'number') return p[k]
  return FALLBACK[k]
}

// ---------- 色板：暗房纸片剪贴 ----------
// 规范：纸面色 / 纸背阴影 / 墨线 / 主金（只给主按钮）/ 强调红 / 次要绿
// 禁止渐变、发光、玻璃、塑料高光；光源统一在左上，投影朝右下。
const P = {
  paper: '#F0E4C8',
  paperDeep: '#E1D0AC',
  paperShade: '#B99C74',
  ink: '#1E1A17',
  gold: '#D8A73C',
  goldDeep: '#A87B22',
  red: '#8E1F1F',
  redDark: '#5E1212',
  green: '#7E8C4A',
  greenDeep: '#5E6B36',
  bg: '#240808'
}
// 旧名字保留，全部映射到新 token
P.cream = P.paper
P.cream2 = P.paperDeep
P.cream3 = P.paperShade
P.brown = P.ink
P.brownD = P.ink
P.orange1 = P.gold
P.orange2 = P.gold
P.orangeD = P.goldDeep
P.orangeOL = P.ink
P.green1 = '#A8B47A'
P.green2 = P.green
P.greenD = P.greenDeep
P.greenOL = P.ink
P.red1 = '#C05A5A'
P.red2 = P.red
P.redD = P.redDark
P.redOL = P.ink
P.blue1 = P.paper
P.blue2 = P.green
P.blueD = P.greenDeep
P.blueOL = P.ink
P.ink02 = 'rgba(30,26,23,0.62)'
P.ink03 = 'rgba(30,26,23,0.35)'

const F_DISPLAY = '"Oswald", "Bahnschrift", "Arial Narrow", "Microsoft YaHei", sans-serif'
const F_UI = '"Microsoft YaHei", "Segoe UI", Bahnschrift, Arial, sans-serif'
const F_TITLE = '"Songti SC", "SimSun", "Noto Serif SC", Georgia, serif'

// ---------- 每日一图 ----------
// 每天固定一张照片（日期当种子，所以所有人同一天看到的是同一张）
function todayKey() {
  const d = new Date()
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
}
function dateSeed(k) {
  let h = 2166136261
  for (let i = 0; i < k.length; i++) {
    h ^= k.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}
function dailyPhoto() {
  const k = todayKey()
  // 每日一图专门挑「难猜」的：梗图优先，没有梗图才退回全库
  const memePool = PHOTOS.filter(p => p.category === 'meme')
  const pool = memePool.length ? memePool : PHOTOS
  return pool[dateSeed(k) % pool.length]
}
function dailyDone() {
  return !!(G.daily && G.daily.key === todayKey() && G.daily.done)
}

// 每日一图的记录：连续天数、最佳连续、最近 7 天
function dailyHistory() {
  const h = Array.isArray(G.daily && G.daily.history) ? G.daily.history : []
  return h
}
function dailyStreakNow() {
  const h = dailyHistory()
  if (!h.length) return 0
  const done = {}
  h.forEach(k => { done[k] = true })
  // 从今天（如果今天还没完成就从昨天）往前数
  let d = new Date()
  if (!done[todayKey()]) d.setDate(d.getDate() - 1)
  let n = 0
  for (;;) {
    const key = dateKeyOf(d)
    if (!done[key]) break
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}
function dailyBest() {
  const h = dailyHistory()
  if (!h.length) return 0
  const set = {}
  h.forEach(k => { set[k] = true })
  const days = Object.keys(set).sort()
  let best = 1; let run = 1
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1] + 'T00:00:00')
    prev.setDate(prev.getDate() + 1)
    if (dateKeyOf(prev) === days[i]) { run++; if (run > best) best = run }
    else run = 1
  }
  return best
}
function dateKeyOf(d) {
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
}
function startDaily() {
  if (dailyDone()) return false
  const photo = dailyPhoto()
  G.level = {
    idx: 0, cat: photo.category, medium: 'real', shots: 1,
    list: [photo], index: 0, correct: 0, score: 0, stars: 0, results: [],
    daily: true
  }
  G.tutorialRun = false
  G.tutor = { on: false, step: 0, mode: G.mode }
  G.streak = 0
  G.bestStreak = 0
  G.score = 0
  G.phase = 'play'
  G.shot = null
  G.pops = []
  G.pour = null
  nextShot()
  playTrack('game')
  return true
}

// 剪影模式：只给一个剪影，不用擦，直接猜；猜完才放真身
function startFun() {
  // 只用带真实剪影的那几张
  const pool = shuffle(photosIn('meme').filter(p => p.sil).slice())
  if (!pool.length) return false
  const list = []
  for (let i = 0; i < Math.min(4, pool.length); i++) list.push(pool[i])
  G.level = {
    idx: 0, cat: 'meme', medium: 'real',
    shots: list.length, choices: 4, pours: 0,
    shadow: true, fun: true,
    list, index: 0, correct: 0, score: 0, stars: 0, results: []
  }
  G.tutorialRun = false
  G.tutor = { on: false, step: 0, mode: G.mode }
  G.streak = 0
  G.bestStreak = 0
  G.score = 0
  G.phase = 'play'
  G.shot = null
  G.pops = []
  G.pour = null
  nextShot()
  playTrack('game')
  return true
}

// ---------- 新手教程：擦拭 / 倒液 各一套 ----------
const TUT_WIPE = [
  { id: 'wipe', zh: '按住照片拖动，把药雾擦开', en: 'Press and drag on the photo to wipe the fog' },
  { id: 'answer', zh: '看清了，就从下面选一个答案', en: 'Once you can tell, pick an answer below' },
  { id: 'score', zh: '答对得分 —— 擦得越少，这张的分越高', en: 'Correct answers score — the less you wipe, the more you get' },
  { id: 'stars', zh: '星星要「答对数」和「分数」都够，2 颗星才能进下一关', en: 'Stars need both hits and score' }
]
const TUT_POUR = [
  { id: 'pour', zh: '点一下照片，药水会自己溅开一小块', en: 'Tap the photo — the developer splashes a small patch' },
  { id: 'answer', zh: '看清了，就从下面选一个答案', en: 'Once you can tell, pick an answer below' },
  { id: 'score', zh: '答对得分 —— 药水倒得准，比倒得多值钱', en: 'Correct answers score — aim beats coverage' },
  { id: 'stars', zh: '星星要「答对数」和「分数」都够，2 颗星才能进下一关', en: 'Stars need both hits and score' }
]
const TUT_LOUPE = [
  { id: 'loupe', zh: '按住照片不放，看清手下那一圈', en: 'Press and hold the print to see the circle under your finger' },
  { id: 'answer', zh: '看清了，就从下面选一个答案', en: 'Once you can tell, pick an answer below' },
  { id: 'score', zh: '答对得分 —— 看过的范围越小，这张的分越高', en: 'Correct answers score — the less you scan, the more you get' },
  { id: 'stars', zh: '星星要「答对数」和「分数」都够，2 颗星才能进下一关', en: 'Stars need both hits and score' }
]
const TUT_SAFELIGHT = [
  { id: 'lamp', zh: '按住照片不放，亮起暗房红灯', en: 'Press and hold the print to switch on the safelight' },
  { id: 'answer', zh: '看清了，就从下面选一个答案', en: 'Once you can tell, pick an answer below' },
  { id: 'score', zh: '答对得分 —— 灯亮得越久，这张的分越低', en: 'Correct answers score — the longer the lamp burns, the less you get' },
  { id: 'stars', zh: '星星要「答对数」和「分数」都够，2 颗星才能进下一关', en: 'Stars need both hits and score' }
]
const TUT_PUZZLE = [
  { id: 'puzzle', zh: '点一块碎片，它会转 90 度', en: 'Tap a piece and it turns 90 degrees' },
  { id: 'answer', zh: '拼到能认出，就从下面选一个答案', en: 'Once you can tell, pick an answer below' },
  { id: 'score', zh: '答对得分 —— 换得越少，这张的分越高', en: 'Correct answers score — fewer swaps, more points' },
  { id: 'stars', zh: '星星要「答对数」和「分数」都够，2 颗星才能进下一关', en: 'Stars need both hits and score' }
]
function tutorialList() {
  if (G.mode === 'pour') return TUT_POUR
  if (G.mode === 'loupe') return TUT_LOUPE
  if (G.mode === 'safelight') return TUT_SAFELIGHT
  if (G.mode === 'puzzle') return TUT_PUZZLE
  return TUT_WIPE
}
function tutorialActive() {
  if (!(G.tutor && G.tutor.on)) return false
  // 提示全部走完就不再算「教程进行中」，否则倒计时永远被冻住
  const list = tutorialList()
  return (G.tutor.step || 0) < list.length
}
function tutorialStep() {
  if (!(G.tutor && G.tutor.on)) return null
  const list = tutorialList()
  if (G.tutor.step >= list.length) return null
  return list[G.tutor.step]
}
function tutorialAdvance() {
  if (!tutorialActive()) return
  G.tutor.step++
}

// 一关教程：独立的关卡，不走正式进度。single = 只教这一种模式，不串联
function startTutorialLevel(mode, single, resume) {
  if (resume !== undefined) G.tutorResume = resume
  G.mode = mode
  if (MODES.indexOf(G.mode) < 0) G.mode = 'wipe'
  const lv = LEVELS[0]
  const pool = shuffle(photosIn(lv.cat).slice())
  const shots = 3
  const list = []
  for (let i = 0; i < shots; i++) list.push(pool[i % pool.length])
  G.level = {
    idx: 0, cat: lv.cat, medium: 'real', shots,
    list, index: 0, correct: 0, score: 0, stars: 0, results: [],
    tutorial: true
  }
  G.tutorialRun = true
  G.streak = 0
  G.bestStreak = 0
  G.score = 0
  G.phase = 'play'
  G.shot = null
  G.pops = []
  G.pour = null
  G.tutor = { on: true, step: 0, mode: G.mode, single: !!single }
  nextShot()
  playTrack('game')
}

function markTutorialDone(mode) {
  if (!G.tutorialDone || typeof G.tutorialDone !== 'object') G.tutorialDone = { wipe: false, pour: false }
  G.tutorialDone[mode] = true
  saveSave()
}

// 教程关打完：擦拭打完接倒液（首次全套），倒液打完就退出
function resumeAfterTutorial() {
  const R = G.tutorResume
  G.tutorResume = null
  G.tutorialRun = false
  G.tutor = { on: false, step: 0, mode: G.mode }
  sfx.scrubStop()
  // 决定「继续正式关卡」要去哪一关
  let idx = 0
  for (let i = 0; i < LEVELS.length; i++) {
    if (isUnlocked(i) && (prog()[LEVELS[i].id] || 0) < 3) { idx = i; break }
  }
  if (R && (R.type === 'level' || R.type === 'play')) {
    const want = Math.max(0, Math.min(LEVELS.length - 1, R.idx | 0))
    if (R.mode) G.mode = R.mode
    if (isUnlocked(want)) idx = want
  }
  G.tutDone = { idx }
  G.resultT = 0
  setPhase('tutdone')
}

// 教程通关：告诉你学完了，再让你选去哪儿
function drawTutDone() {
  const W = cssW, H = cssH
  const cx = W / 2
  const zh = G.lang === 'zh'
  const pW = Math.min(W - L.pad * 2, 340)
  const pH = Math.min(H * 0.52, 300)
  const pX = (W - pW) / 2
  const pY = (H - pH) / 2

  ctx.save()
  ctx.fillStyle = 'rgba(6,3,2,0.72)'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  // 用纸卡（通关卡沿用普通纸面板，和教程便签纸区分开）
  panel(pX, pY, pW, pH, 20)

  txtO(t('tutCleared'), cx, pY + 70, {
    size: Math.min(24, pW * 0.072), display: true, align: 'center',
    color: P.greenDeep, outline: P.paper, lw: 5
  })
  txtO(zh ? '这一卷你已经会看了' : 'You know how to read this roll now', cx, pY + 100, {
    size: Math.min(12, pW * 0.036), color: 'rgba(30,26,23,0.65)', align: 'center', weight: 800
  })

  const bw = pW - 56
  const bx = cx - bw / 2
  const b1 = pY + pH - 132
  const b2 = pY + pH - 68

  chunky(bx, b1, bw, 50, 14, { asset: 'gold' })
  txtO(t('tutGo'), cx, b1 + 32, {
    size: fitSize(t('tutGo'), bw * 0.8, 16, 900), color: '#2B1A08', align: 'center', weight: 900
  })
  addHit({ x: bx, y: b1, w: bw, h: 50 }, 'tut:go')

  chunky(bx, b2, bw, 50, 14, { asset: 'secondary' })
  txtO(t('back'), cx, b2 + 32, {
    size: 16, color: P.ink, align: 'center', weight: 900
  })
  addHit({ x: bx, y: b2, w: bw, h: 50 }, 'tut:back')
}

function finishTutorialLevel() {
  const m = (G.tutor && G.tutor.mode) || G.mode
  const single = !!(G.tutor && G.tutor.single)
  markTutorialDone(m)
  if (!single) {
    const nx = nextTutorialMode(m)
    if (nx) { startTutorialLevel(nx, false); return }
  }
  resumeAfterTutorial()
}

function skipTutorial() {
  G.tutorialDone = { wipe: true, pour: true, loupe: true, safelight: true, puzzle: true }
  saveSave()
  resumeAfterTutorial()
}

function tutorialSeen(mode) {
  const td = G.tutorialDone
  if (!td) return false
  if (typeof td === 'boolean') return td
  return !!td[mode]
}
function shouldRunTutorial(levelIdx) {
  if (window.__GAMEDEV_TEST__) return false
  if (G.tutorialRun) return false
  // 教程只在第 1 关、且这一种模式还没学过时出现
  if (levelIdx !== undefined && levelIdx !== 0) return false
  return !tutorialSeen(G.mode)
}

// 一整套教程按 擦拭 → 倒液 → 放大镜 的顺序串下去
function nextTutorialMode(m) {
  const order = ['wipe', 'pour', 'loupe', 'safelight', 'puzzle']
  const i = Math.max(0, order.indexOf(m))
  for (let k = 1; k <= order.length; k++) {
    const mm = order[(i + k) % order.length]
    if (!tutorialSeen(mm)) return mm
  }
  return null
}
function replayTutorial(resume) {
  // 从设置里点开：只教当前模式的这一种，不串联
  startTutorialLevel(G.mode, true, resume || { type: 'none' })
}

// ---------- 道具：全部按次数算，不用倍率；次数在商店买 ----------
const ITEMS = [
  { id: 'evict', name: { en: 'Rule Out', zh: '排除一项' }, desc: { en: 'removes one wrong option', zh: '划掉一个错选项' }, price: 65 },
  { id: 'repour', name: { en: 'Re-pour', zh: '重新倒液' }, desc: { en: 'clears this print and refills pours', zh: '清空这张的显影并回满次数' }, price: 80 },
  { id: 'flood', name: { en: 'Force Develop', zh: '强制显影' }, desc: { en: 'reveals half the print', zh: '一次显影半个画面' }, price: 100 },
  { id: 'time', name: { en: 'Extra Time', zh: '延时' }, desc: { en: 'adds 8 seconds to this print', zh: '这张多给 8 秒' }, price: 55 }
]
const ITEM_IDS = ITEMS.map(i => i.id)

// ---------- 皮肤（相纸）----------
const SKINS = [
  { id: 'default', name: { en: 'Original Paper', zh: '原色相纸' }, price: 0, tint: null, grade: null },
  { id: 'amber', name: { en: 'Amber Bath', zh: '琥珀药浴' }, price: 150, tint: '#E8BE84', grade: 'rgba(255,178,96,0.10)' },
  { id: 'cyan', name: { en: 'Cold Fixer', zh: '冷定影' }, price: 220, tint: '#A8C8DC', grade: 'rgba(120,180,220,0.13)' },
  { id: 'noir', name: { en: 'Charcoal Paper', zh: '炭黑相纸' }, price: 300, tint: '#9E9A94', grade: 'rgba(14,14,16,0.18)' },
  { id: 'sepia', name: { en: 'Aged Sepia', zh: '陈年棕盐' }, price: 380, tint: '#C8A87A', grade: 'rgba(150,100,50,0.14)' },
  { id: 'ruby', name: { en: 'Rubylith Paper', zh: '红膜相纸' }, price: 460, tint: '#D89A94', grade: 'rgba(190,40,30,0.16)' }
]
const tintCache = {}
function skinNow() {
  return SKINS.find(s => s.id === G.skin) || SKINS[0]
}
// 把素材按当前皮肤染一层（保留 alpha）
function uiImg(key) {
  const img = UI[key]
  if (!img) return null
  const sk = skinNow()
  if (!sk.tint) return img
  const ck = key + '|' + sk.id
  if (tintCache[ck]) return tintCache[ck]
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return img
  const cv = document.createElement('canvas')
  cv.width = iw; cv.height = ih
  const c = cv.getContext('2d')
  c.drawImage(img, 0, 0)
  c.globalCompositeOperation = 'multiply'
  c.fillStyle = sk.tint
  c.fillRect(0, 0, iw, ih)
  c.globalCompositeOperation = 'destination-in'
  c.drawImage(img, 0, 0)
  tintCache[ck] = cv
  return cv
}

// ---------- UI 素材包（九宫格） ----------
const UI = {}
const UI_FILES = {
  panel: 'assets/ui/panel-paper.webp',
  gold: 'assets/ui/button-primary-gold.webp',
  secondary: 'assets/ui/button-secondary.webp',
  photoFrame: 'assets/ui/card-photo-frame.webp',
  option: 'assets/ui/card-option.webp',
  pill: 'assets/ui/button-pill.webp',
  medal: 'assets/ui/medal-star.webp',
  round: 'assets/ui/button-round-icon.webp',
  tab: 'assets/ui/tab-paper.webp',
  back: 'assets/ui/button-back.webp',
  bar: 'assets/ui/bar-progress.webp',
  star: 'assets/ui/icon-star.webp',
  hand: 'assets/ui/hand-tap.webp',
  narrative: 'assets/ui/narrative-bar.webp',
  polaroid: 'assets/ui/tutorial-card-polaroid.webp',
  lightCard: 'assets/ui/tutorial-light-card.webp',
  logoCollage: 'assets/ui/logo-collage.webp'
}

// 标题样式：素材包里的四个版本
const TITLE_STYLES = [
  { id: 'collage', key: 'logoCollage', zh: '报纸剪贴', en: 'COLLAGE' },
  { id: 'developing', key: 'logoDeveloping', zh: '显影中', en: 'DEVELOPING' },
  { id: 'film', key: 'logoFilm', zh: '胶片', en: 'FILM' },
  { id: 'ink', key: 'logoInk', zh: '墨线', en: 'INK' }
]
function titleStyleNow() {
  // 固定用报纸剪贴版
  return TITLE_STYLES[0]
}
const UI_INSETS = {
  panel: [55, 55, 55, 55],
  gold: [40, 40, 30, 30],
  secondary: [40, 40, 30, 30],
  photoFrame: [42, 42, 42, 42],
  option: [24, 24, 24, 24],
  pill: [40, 40, 30, 30],
  tab: [62, 62, 62, 62],
  back: [84, 84, 84, 84],
  bar: [30, 30, 59, 59],
  tutBox: [78, 78, 62, 62],
  narrative: [144, 144, 115, 115],
  polaroid: [120, 120, 90, 90],
  lightCard: [130, 130, 110, 110]
}
const SPLATS = []

// 素材加载进度：界面素材和背景没到位之前先显示「显影中」，避免先看到半成品
const ASSET_STAT = { done: 0, total: 0, ready: false }

function loadUI() {
  if (window.__GAMEDEV_TEST__) { ASSET_STAT.ready = true; return }
  for (const k in UI_FILES) {
    const im = new Image()
    ASSET_STAT.total++
    im.onload = () => { UI[k] = im; ASSET_STAT.done++ }
    im.onerror = () => { ASSET_STAT.done++ }
    im.src = UI_FILES[k]
  }
  for (let i = 0; i < 4; i++) {
    const im = new Image()
    ASSET_STAT.total++
    im.onload = () => { SPLATS.push(im); ASSET_STAT.done++ }
    im.onerror = () => { ASSET_STAT.done++ }
    im.src = 'assets/ui/splat-' + i + '.webp'
  }
}

// 九宫格：四角不拉伸，只拉中间。opts.hole = true 时中间不画（露出底下的照片）
function nineSlice(img, x, y, w, h, ins, opts) {
  const sw = img.naturalWidth || img.width
  const sh = img.naturalHeight || img.height
  if (!sw || !sh) return
  const hole = opts && opts.hole
  const k = Math.min(1, Math.max(0.12, Math.min(w / sw, h / sh)))
  const L = ins[0] * k, R = ins[1] * k, T = ins[2] * k, B = ins[3] * k
  const sL = ins[0], sR = sw - ins[1], sT = ins[2], sB = sh - ins[3]
  const mw = w - L - R, mh = h - T - B
  const scx = sw - ins[0] - ins[1], scy = sh - ins[2] - ins[3]
  ctx.drawImage(img, 0, 0, sL, sT, x, y, L, T)
  ctx.drawImage(img, sR, 0, ins[1], sT, x + w - R, y, R, T)
  ctx.drawImage(img, 0, sB, sL, ins[3], x, y + h - B, L, B)
  ctx.drawImage(img, sR, sB, ins[1], ins[3], x + w - R, y + h - B, R, B)
  if (mw > 0) {
    ctx.drawImage(img, sL, 0, scx, sT, x + L, y, mw, T)
    ctx.drawImage(img, sL, sB, scx, ins[3], x + L, y + h - B, mw, B)
  }
  if (mh > 0) {
    ctx.drawImage(img, 0, sT, sL, scy, x, y + T, L, mh)
    ctx.drawImage(img, sR, sT, ins[1], scy, x + w - R, y + T, R, mh)
  }
  if (mw > 0 && mh > 0 && !hole) ctx.drawImage(img, sL, sT, scx, scy, x + L, y + T, mw, mh)
}

// 整张图按尺寸画（图标类）
function uiIcon(key, x, y, w, h) {
  const img = UI[key]
  if (!img) return false
  ctx.drawImage(img, x, y, w, h)
  return true
}

// ---------- 本地化 ----------
function t(key) {
  const L = TEXT[G.lang] || TEXT.en
  return L[key] !== undefined ? L[key] : (TEXT.en[key] || key)
}

// ---------- 存档 ----------
const STORE = 'darkroom.v4'
function loadSave() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {} } catch (e) { return {} }
}
const SAVED = loadSave()

// ---------- 状态 ----------
const MODES = ['wipe', 'pour', 'loupe', 'safelight', 'puzzle']
const G = {
  phase: 'title',
  mode: SAVED.mode === 'pour' ? 'pour' : 'wipe',
  lang: SAVED.lang || ((typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')) ? 'zh' : 'en'),
  progress: (SAVED.progress && SAVED.progress.wipe) ? SAVED.progress : { wipe: {}, pour: {} },
  totalScore: SAVED.totalScore || 0,
  seen: SAVED.seen || {},
  sound: SAVED.sound !== false,
  music: SAVED.music !== false,
  reduceFlash: !!SAVED.reduceFlash,
  level: null,
  shot: null,
  strokes: [],
  lastNX: null, lastNY: null, lastScreen: null,
  flash: 0, time: 0, gainPop: 0, lastGain: 0,
  hits: [], hover: null,
  potDisplay: 0, potPrev: 0, potMax: 1, lastPop: -1,
  pops: [], ripples: [], lastStars: 0,
  drops: [], wet: [],
  score: 0, streak: 0, bestStreak: 0,
  lastLevel: typeof SAVED.lastLevel === 'number' ? SAVED.lastLevel : 0,
  hintDone: !!SAVED.hintDone,
  showHelp: false,
  showSettings: false,
  tutorialDone: (function () {
    const td = SAVED.tutorialDone
    if (td && typeof td === 'object') return { wipe: !!td.wipe, pour: !!td.pour }
    if (td === true) return { wipe: true, pour: true }
    return { wipe: false, pour: false }
  })(),
  tutor: { on: false, step: 0, mode: 'wipe' },
  titleStyle: SAVED.titleStyle || 'collage',
  storyTitles: SAVED.storyTitles || {},
  storyBodies: SAVED.storyBodies || {},
  tutorialRun: false,
  coinFly: [],
  loupe: { x: 0.5, y: 0.30, on: false },
  lamp: { on: false, charge: 1 },
  tutorResume: null,
  puzzle: { order: null, sel: -1, swaps: 0 },
  endFlash: 0,
  film: typeof SAVED.film === 'number' ? SAVED.film : 0,
  shopTab: 'skin',
  skin: SAVED.skin || 'default',
  owned: Array.isArray(SAVED.owned) && SAVED.owned.length ? SAVED.owned : ['default'],
  stamps: SAVED.stamps || {},
  caseShown: SAVED.caseShown || {},
  daily: SAVED.daily || { key: "", done: false },
  clues: SAVED.clues || {},
  items: (function () {
    const base = { evict: 1, repour: 1, flood: 1 }
    const sv = SAVED.items || {}
    for (const k of ITEM_IDS) if (typeof sv[k] === 'number') base[k] = Math.max(0, sv[k])
    return base
  })(),
  pour: null
}

function prog() {
  if (!G.progress) G.progress = {}
  for (const m of MODES) if (!G.progress[m]) G.progress[m] = {}
  if (!G.progress[G.mode]) G.progress[G.mode] = {}
  return G.progress[G.mode]
}

function saveSave() {
  try {
    localStorage.setItem(STORE, JSON.stringify({
      progress: G.progress, totalScore: G.totalScore, seen: G.seen, mode: G.mode,
      sound: G.sound, music: G.music, reduceFlash: G.reduceFlash, lang: G.lang,
      lastLevel: G.lastLevel, hintDone: G.hintDone,
      film: G.film, skin: G.skin, owned: G.owned, stamps: G.stamps,
      items: G.items, tutorialDone: G.tutorialDone, caseShown: G.caseShown, daily: G.daily, clues: G.clues,
      recent: G.recent || [],
      storyTitles: G.storyTitles, storyBodies: G.storyBodies,
      titleStyle: G.titleStyle
    }))
  } catch (e) { }
}

let viewW = 800, viewH = 600, dpr = 1
let cssW = 390, cssH = 800
const L = {}

// ---------- 音乐 ----------
const TRACKS = {
  menu: ['assets/music/menu.mp3', 'assets/music/darkroom-ambient.mp3'],
  game: ['assets/music/game.mp3', 'assets/music/darkroom-ambient.mp3']
}
const bgmBuffers = {}
const bgmNodes = {}
const bgmLoading = {}
let bgmBus = null
let desiredTrack = null
function ensureBus() {
  const ac = sfx.ensure()
  if (!ac) return null
  if (!bgmBus) {
    bgmBus = ac.createGain()
    bgmBus.gain.value = G.music ? 1 : 0
    bgmBus.connect(ac.destination)
  }
  return ac
}
function loadTrack(name) {
  const ac = ensureBus()
  if (!ac || !TRACKS[name]) return
  if (bgmBuffers[name]) { startTrack(name); return }
  if (bgmLoading[name]) return          // 同一首只下载一次，别并发
  bgmLoading[name] = true
  const urls = TRACKS[name]
  const tryNext = i => {
    if (i >= urls.length) { bgmLoading[name] = false; return }
    fetch(urls[i])
      .then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('http ' + r.status)))
      .then(buf => new Promise((res, rej) => ac.decodeAudioData(buf, res, rej)))
      .then(buff => { bgmBuffers[name] = buff; bgmLoading[name] = false; startTrack(name) })
      .catch(() => tryNext(i + 1))
  }
  tryNext(0)
}
function stopNode(name, fade) {
  const n = bgmNodes[name]
  if (!n) return
  delete bgmNodes[name]
  const ac = ensureBus()
  const t0 = ac ? ac.currentTime : 0
  try { n.gain.gain.cancelScheduledValues(t0) } catch (e) { }
  try { n.gain.gain.setTargetAtTime(0.0001, t0, fade) } catch (e) { }
  setTimeout(() => { try { n.src.stop() } catch (e) { } }, Math.max(80, fade * 3500))
}
function startTrack(name) {
  if (window.__GAMEDEV_TEST__) return
  const ac = ensureBus()
  if (!ac || !bgmBuffers[name]) return
  if (desiredTrack !== name) return     // 已经切走了，别把旧曲子又起起来
  if (bgmNodes[name]) return
  // 保险：先把其它曲子全部停了，绝不叠着放
  for (const k of Object.keys(bgmNodes)) if (k !== name) stopNode(k, 0.25)
  const g = ac.createGain()
  g.gain.value = 0
  g.connect(bgmBus)
  const src = ac.createBufferSource()
  src.buffer = bgmBuffers[name]
  src.loop = true
  src.connect(g)
  // 每次起曲子从不同位置切入，并轻微变调，避免每关听起来一模一样
  const dur = (bgmBuffers[name] && bgmBuffers[name].duration) || 0
  const off = dur > 12 ? Math.random() * (dur - 6) : 0
  try { src.playbackRate.value = 0.985 + Math.random() * 0.03 } catch (e) { }
  try { src.start(0, off) } catch (e) { try { src.start() } catch (e2) { } }
  g.gain.setTargetAtTime(1, ac.currentTime, 0.7)
  bgmNodes[name] = { src, gain: g }
}
function playTrack(name) {
  if (window.__GAMEDEV_TEST__) return
  const ac = ensureBus()
  if (!ac) return
  sfx.resume()
  desiredTrack = name
  for (const k of Object.keys(bgmNodes)) {
    if (k === name) continue
    stopNode(k, 0.3)
  }
  if (bgmNodes[name]) return
  loadTrack(name)
}
function setMusic(on) {
  G.music = on
  const ac = ensureBus()
  if (bgmBus && ac) bgmBus.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.3)
  if (on) playTrack(sceneTrack())
  saveSave()
}
function sceneTrack() {
  return (G.phase === 'play' || G.phase === 'levelresult') ? 'game' : 'menu'
}

// ---------- 尺寸：强制竖屏画面框 ----------
// 竖窗口铺满；横窗口就把画面收成 9:16 的竖列居中，两侧留黑 —— 不再跟着窗口变横。
function resize() {
  const r = canvas.getBoundingClientRect()
  viewW = Math.max(280, Math.round(r.width || window.innerWidth))
  viewH = Math.max(320, Math.round(r.height || window.innerHeight))
  dpr = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(viewW * dpr)
  canvas.height = Math.round(viewH * dpr)

  if (viewH >= viewW) {
    cssW = Math.min(viewW, 520)
    cssH = viewH
  } else {
    cssH = viewH
    cssW = Math.max(300, Math.min(viewH * 9 / 16, 520))
  }
  L.offsetX = Math.round((viewW - cssW) / 2)
  L.offsetY = Math.round((viewH - cssH) / 2)
  computeLayout()
  ensureSurfaces()
  bgArt = null
}

function computeLayout() {
  const W = cssW, H = cssH
  const pad = Math.round(Math.max(12, Math.min(22, W * 0.038)))
  const topH = Math.round(Math.min(50, Math.max(40, H * 0.052)))
  const meterH = Math.round(Math.min(32, Math.max(26, H * 0.038)))
  const heroH = Math.round(Math.min(66, Math.max(50, H * 0.072)))
  const optH = Math.round(Math.min(54, Math.max(46, H * 0.060)))
  const optGap = Math.round(Math.min(10, Math.max(7, H * 0.011)))
  const g = Math.round(Math.min(16, Math.max(9, H * 0.016)))

  L.pad = pad
  L.topH = topH
  const headY = pad
  const meterY = headY + topH + 10
  const heroY = meterY + meterH + 10
  const contentTop = heroY + heroH + g
  const optsH = optH * 3 + optGap * 2
  const optsY = H - pad - optsH - 30
  const qbarH = Math.round(Math.min(42, Math.max(32, H * 0.046)))
  const availH = Math.max(120, optsY - g * 2.2 - contentTop)
  const cardSpaceH = Math.max(100, availH - qbarH - g)

  // 留白：照片尽量大，选项让位
  let photoW = Math.min(W * 0.80, (cardSpaceH * 0.90) / 0.825)
  photoW = Math.max(110, photoW)
  const photoH = photoW * 0.625
  const padIn = photoW * 0.055
  const stripH = Math.max(40, photoW * 0.105)
  const cardW = photoW + padIn * 2
  const cardH = photoH + padIn * 2 + stripH
  const cardX = (W - cardW) / 2
  const cardBlockTop = contentTop + qbarH + g
  const cardY = cardBlockTop + Math.max(0, (cardSpaceH - cardH) * 0.5)
  L.qbar = { x: cardX, y: cardY - qbarH - 6, w: cardW, h: qbarH }

  L.exit = { x: pad, y: headY, w: topH, h: topH }
  L.restart = { x: pad + topH + 7, y: headY, w: topH, h: topH }
  L.setBtn = { x: W - pad - topH, y: headY, w: topH, h: topH }   // 设置放右上角
  const chipGap = 7
  const chipsLeft = pad + topH * 2 + 7 + chipGap
  const chipsRight = W - pad - topH - chipGap
  const chipW = Math.round((chipsRight - chipsLeft - chipGap) / 2)
  L.timeChip = { x: chipsLeft, y: headY, w: chipW, h: topH }
  L.scoreChip = { x: chipsRight - chipW, y: headY, w: chipW, h: topH }

  const heroW = Math.min(cardW, W - pad * 2)
  L.hero = { x: (W - heroW) / 2, y: heroY, w: heroW, h: heroH }
  L.meter = { x: pad, y: meterY, w: W - pad * 2, h: meterH }

  L.card = { x: cardX, y: cardY, w: cardW, h: cardH }
  L.photo = { x: cardX + padIn, y: cardY + padIn, w: photoW, h: photoH }
  L.strip = { x: cardX + padIn, y: cardY + padIn + photoH, w: photoW, h: stripH }

  L.optArea = { x: pad, y: optsY, w: W - pad * 2, h: optsH }
  L.optH = optH

  const hh = Math.max(26, Math.min(34, stripH * 0.66))
  const hgap = 6
  const hw = (photoW - hgap * (ITEM_IDS.length - 1)) / ITEM_IDS.length
  const hy = L.strip.y + (stripH - hh) / 2
  L.hints = ITEM_IDS.map((id, i) => ({
    x: L.strip.x + i * (hw + hgap), y: hy, w: hw, h: hh
  }))

  L.title = {
    btnRowY: H - pad - 56,
    btnH: 56
  }
  L.lvBack = { x: pad, y: pad, w: 46, h: 46 }
}

// 选项按数量自适应：3 个竖排，4–5 个两列
function optionRects(n) {
  const a = L.optArea
  const gap = Math.max(6, Math.min(12, a.h * 0.045))
  if (n <= 3) {
    const h = (a.h - gap * (n - 1)) / n
    return Array.from({ length: n }, (_, i) => ({ x: a.x, y: a.y + i * (h + gap), w: a.w, h }))
  }
  const rows = Math.ceil(n / 2)
  const h = (a.h - gap * (rows - 1)) / rows
  const cw = (a.w - gap) / 2
  const out = []
  for (let i = 0; i < n; i++) {
    const col = i % 2, row = Math.floor(i / 2)
    const lastAlone = (i === n - 1) && (n % 2 === 1)
    out.push({
      x: lastAlone ? a.x + (a.w - cw) / 2 : a.x + col * (cw + gap),
      y: a.y + row * (h + gap),
      w: cw, h
    })
  }
  return out
}

// ---------- 背景美术：按场景换图，没有就退回程序化底图 ----------
let bgArt = null
const BG_SRC = {
  menu: 'assets/bg/menu.webp',
  game: 'assets/bg/game.webp',
  wipe: 'assets/bg/wipe.webp',
  pour: 'assets/bg/pour.webp',
  loupe: 'assets/bg/loupe.webp',
  safelight: 'assets/bg/safelight.webp',
  puzzle: 'assets/bg/puzzle.webp'
}
const BG = {}
function loadBgs() {
  if (window.__GAMEDEV_TEST__) { ASSET_STAT.ready = true; return }
  for (const k in BG_SRC) {
    const img = new Image()
    ASSET_STAT.total++
    img.onload = () => { BG[k] = img; ASSET_STAT.done++ }
    img.onerror = () => { ASSET_STAT.done++ }
    img.src = BG_SRC[k]
  }
}
function bgKeyNow() {
  if (G.phase === 'play') return 'game'
  if (G.phase === 'title') return 'menu'
  // 每个模式一张自己的背景
  if (G.mode === 'pour') return 'pour'
  if (G.mode === 'loupe') return 'loupe'
  if (G.mode === 'safelight') return 'safelight'
  if (G.mode === 'puzzle') return 'puzzle'
  return 'wipe'
}
function drawImgCover(img, w, h) {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const ar = iw / ih, target = w / h
  let sw = iw, sh = ih, sx = 0, sy = 0
  if (ar > target) { sw = ih * target; sx = (iw - sw) / 2 }
  else { sh = iw / target; sy = (ih - sh) / 2 }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
}

function makeBgArt() {
  const w = Math.max(160, Math.round(cssW))
  const h = Math.max(200, Math.round(cssH))
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const c = cv.getContext('2d')
  const g = c.createLinearGradient(0, 0, w * 0.8, h)
  g.addColorStop(0, '#33200E')
  g.addColorStop(0.4, '#20120A')
  g.addColorStop(0.72, '#150C08')
  g.addColorStop(1, '#0A0503')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)

  let s = 20260411
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }

  // 大块柔光：琥珀 / 一点冷青（暗房安全灯 vs 显影液）
  for (let i = 0; i < 9; i++) {
    const x = rnd() * w, y = rnd() * h
    const rad = (0.30 + rnd() * 0.45) * Math.max(w, h)
    const warm = rnd() > 0.30
    const rg = c.createRadialGradient(x, y, 0, x, y, rad)
    if (warm) {
      rg.addColorStop(0, 'rgba(255,150,60,' + (0.26 + rnd() * 0.20).toFixed(3) + ')')
      rg.addColorStop(0.5, 'rgba(190,100,30,0.09)')
      rg.addColorStop(1, 'rgba(120,50,10,0)')
    } else {
      rg.addColorStop(0, 'rgba(90,170,190,' + (0.16 + rnd() * 0.14).toFixed(3) + ')')
      rg.addColorStop(0.5, 'rgba(40,90,110,0.06)')
      rg.addColorStop(1, 'rgba(10,30,40,0)')
    }
    c.fillStyle = rg
    c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill()
  }

  // 搅动的细纹
  c.globalCompositeOperation = 'screen'
  c.lineCap = 'round'
  for (let i = 0; i < 26; i++) {
    const warm = rnd() > 0.35
    c.strokeStyle = warm
      ? 'rgba(255,' + (160 + Math.floor(rnd() * 70)) + ',90,' + (0.09 + rnd() * 0.18).toFixed(3) + ')'
      : 'rgba(140,215,225,' + (0.06 + rnd() * 0.14).toFixed(3) + ')'
    c.lineWidth = (0.004 + rnd() * 0.018) * w
    const x0 = rnd() * w, y0 = rnd() * h
    const x1 = rnd() * w, y1 = rnd() * h
    c.beginPath()
    c.moveTo(x0, y0)
    c.bezierCurveTo(x0 + (rnd() - 0.5) * w * 0.7, y0 + (rnd() - 0.5) * h * 0.7,
      x1 + (rnd() - 0.5) * w * 0.7, y1 + (rnd() - 0.5) * h * 0.7, x1, y1)
    c.stroke()
  }
  c.globalCompositeOperation = 'source-over'

  const rg = c.createRadialGradient(w * 0.5, h * 0.34, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.72)
  rg.addColorStop(0, 'rgba(255,170,110,0.14)')
  rg.addColorStop(0.55, 'rgba(110,50,20,0.04)')
  rg.addColorStop(1, 'rgba(0,0,0,0.58)')
  c.fillStyle = rg
  c.fillRect(0, 0, w, h)
  return cv
}

// ---------- 离屏画布 ----------
let photoCanvas = null, photoCtx = null, fogCanvas = null, fogCtx = null, surfW = 0
const GRID_W = 40, GRID_H = 25

function ensureSurfaces() {
  const want = Math.max(240, Math.min(880, Math.round(L.photo.w * dpr)))
  if (surfW === want && photoCanvas) return
  surfW = want
  photoCanvas = document.createElement('canvas')
  photoCanvas.width = surfW
  photoCanvas.height = Math.round(surfW * 0.625)
  photoCtx = photoCanvas.getContext('2d', { alpha: false })
  fogCanvas = document.createElement('canvas')
  fogCanvas.width = photoCanvas.width
  fogCanvas.height = photoCanvas.height
  fogCtx = fogCanvas.getContext('2d')
  repaintPhoto()
  repaintFog()
}

function repaintPhoto() {
  if (!photoCanvas) return
  const W = photoCanvas.width, H = photoCanvas.height
  photoCtx.setTransform(1, 0, 0, 1, 0, 0)
  photoCtx.globalCompositeOperation = 'source-over'
  photoCtx.globalAlpha = 1
  try { photoCtx.filter = 'none' } catch (e) { }
  photoCtx.fillStyle = '#2a2622'
  photoCtx.fillRect(0, 0, W, H)
  if (!G.shot) return
  const photo = G.shot.photo
  const img = photo && photo.img
  const iw = img ? (img.naturalWidth || img.width) : 0
  const ih = img ? (img.naturalHeight || img.height) : 0

  // 线稿关先试程序化做旧，失败就退原图
  if (G.level && G.level.medium === 'drawn') {
    try {
      drawPhoto(photoCtx, photo, W, H, 'drawn', G.shot.crop)
      return
    } catch (e) { }
  }
  if (!iw || !ih) {
    // 这张图还没下完：补一张，下完自己重画，别留一片灰
    if (photo && photo.image && !photo._loading) {
      photo._loading = true
      const im2 = new Image()
      im2.onload = () => {
        photo.img = im2
        photo._loading = false
        try { repaintPhoto() } catch (e) { }
      }
      im2.onerror = () => {
        photo._loading = false
        // 失败再试一次，带个查询串绕开缓存
        if (photo._retried) return
        photo._retried = true
        const im3 = new Image()
        im3.onload = () => {
          photo.img = im3
          try { repaintPhoto() } catch (e) { }
        }
        im3.src = photo.image + '?r=1'
      }
      im2.src = photo.image
    }
    return
  }
  // 实拍：直接铺满（裁到 8:5）
  let sw = iw, sh = ih, sx = 0, sy = 0
  const ar = iw / ih, target = W / H
  if (ar > target) { sw = ih * target; sx = (iw - sw) / 2 }
  else { sh = iw / target; sy = (ih - sh) / 2 }
  photoCtx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
}

function fogBase() {
  const W = fogCanvas.width, H = fogCanvas.height
  fogCtx.setTransform(1, 0, 0, 1, 0, 0)
  fogCtx.globalCompositeOperation = 'source-over'
  fogCtx.clearRect(0, 0, W, H)
  const g = fogCtx.createLinearGradient(0, 0, W * 0.45, H)
  g.addColorStop(0, 'rgba(32,16,10,1)')
  g.addColorStop(0.5, 'rgba(14,6,4,1)')
  g.addColorStop(1, 'rgba(26,12,7,1)')
  fogCtx.fillStyle = g
  fogCtx.fillRect(0, 0, W, H)
  let s = 1337
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = rnd() * H, r = (0.03 + rnd() * 0.09) * W
    const rg = fogCtx.createRadialGradient(x, y, 0, x, y, r)
    const a = 0.03 + rnd() * 0.05
    rg.addColorStop(0, `rgba(70,34,20,${a})`)
    rg.addColorStop(1, 'rgba(70,34,20,0)')
    fogCtx.fillStyle = rg
    fogCtx.beginPath(); fogCtx.arc(x, y, r, 0, Math.PI * 2); fogCtx.fill()
  }
}

function paintStamp(nx, ny, r, soft) {
  const W = fogCanvas.width
  const px = nx * W, py = ny * W, pr = r * W
  fogCtx.globalCompositeOperation = 'destination-out'
  if (soft) {
    // 液体：两层同心圆，边缘平滑，没有毛刺
    fogCtx.fillStyle = 'rgba(0,0,0,0.55)'
    fogCtx.beginPath(); fogCtx.arc(px, py, pr * 1.22, 0, Math.PI * 2); fogCtx.fill()
    fogCtx.fillStyle = 'rgba(0,0,0,0.92)'
    fogCtx.beginPath(); fogCtx.arc(px, py, pr * 0.92, 0, Math.PI * 2); fogCtx.fill()
    fogCtx.globalCompositeOperation = 'source-over'
    return
  }
  let s = Math.round(nx * 9999 + ny * 7777 + 13)
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  fogCtx.fillStyle = 'rgba(0,0,0,0.92)'
  fogCtx.beginPath(); fogCtx.arc(px, py, pr, 0, Math.PI * 2); fogCtx.fill()
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2
    const d = pr * (0.55 + rnd() * 0.55)
    fogCtx.fillStyle = 'rgba(0,0,0,0.30)'
    fogCtx.beginPath()
    fogCtx.arc(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.9, pr * (0.32 + rnd() * 0.34), 0, Math.PI * 2)
    fogCtx.fill()
  }
  fogCtx.globalCompositeOperation = 'source-over'
}

function markCells(nx, ny, r) {
  const shot = G.shot
  const gx0 = Math.max(0, Math.floor((nx - r) * GRID_W))
  const gx1 = Math.min(GRID_W - 1, Math.floor((nx + r) * GRID_W))
  const gy0 = Math.max(0, Math.floor(((ny - r) / 0.625) * GRID_H))
  const gy1 = Math.min(GRID_H - 1, Math.floor(((ny + r) / 0.625) * GRID_H))
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const cx = (gx + 0.5) / GRID_W
      const cy = ((gy + 0.5) / GRID_H) * 0.625
      const dx = cx - nx, dy = cy - ny
      if (dx * dx + dy * dy <= r * r) {
        const idx = gy * GRID_W + gx
        if (!shot.grid[idx]) { shot.grid[idx] = 1; shot.cells++ }
      }
    }
  }
}

function repaintFog() {
  if (!fogCanvas) return
  fogBase()
  if (!G.shot) return
  for (const st of G.strokes) paintStamp(st.x, st.y, st.r, st.soft)
}

// ---------- 计分 ----------
function coverage() {
  if (!G.shot) return 0
  // 红光灯：耗掉的电量就是看过的量
  if (G.mode === 'safelight') return Math.min(1, 1 - (G.lamp ? G.lamp.charge : 1))
  // 拼底片：每换一次位置都掉一点分
  if (G.mode === 'puzzle') return Math.min(1, (G.puzzle ? G.puzzle.turns : 0) / 18)
  return Math.min(1, G.shot.cells / (GRID_W * GRID_H))
}
function streakMult() {
  return Math.min(param('streakCap'), 1 + param('streakStep') * (G.streak || 0))
}
function potential() {
  const cov = coverage()
  const raw = param('basePoints') + param('bonusPoints') * Math.pow(1 - cov, param('curve'))
  const med = G.level && G.level.medium === 'real' ? 1.5 : 1
  const hint = G.shot ? G.shot.factor : 1
  const qt = G.shot && G.shot.qFactor ? G.shot.qFactor : 1
  // 擦光了就是 0 分（界面上照样显示「0 分」，不会空）
  const v = Math.round(raw * streakMult() * med * hint * qt)
  return Number.isFinite(v) ? Math.max(0, v) : 0
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const x = a[i]; a[i] = a[j]; a[j] = x
  }
  return a
}

// ---------- 闯关 ----------
function isUnlocked(idx) {
  if (idx <= 0) return true
  return (prog()[LEVELS[idx - 1].id] || 0) >= UNLOCK_STARS
}

// 倒药水模式：次数按关卡配置，倒下去自己扩散成一块水渍
const POUR_TARGET = 0.035   // 一次倒下去大约显影 3.5%

// 越往后把主体推出画面中心：zoom 放大 + 随机偏移
function makeCrop(levelIdx) {
  const cfg = LEVELS[levelIdx] && LEVELS[levelIdx].crop
  if (!cfg) return null
  return {
    zoom: cfg.zoom,
    biasX: (Math.random() * 2 - 1) * cfg.spread,
    biasY: (Math.random() * 2 - 1) * cfg.spread * 0.55
  }
}

let stainCanvas = null, stainCtx = null
function ensureStain() {
  if (stainCanvas && stainCanvas.width === fogCanvas.width) return
  stainCanvas = document.createElement('canvas')
  stainCanvas.width = fogCanvas.width
  stainCanvas.height = fogCanvas.height
  stainCtx = stainCanvas.getContext('2d')
}

// 泼溅蒙版：把素材图缩成一张 56×56 的 alpha 表，用来判格子
const splatGridCache = new WeakMap()
function splatAlpha(img) {
  let g = splatGridCache.get(img)
  if (g) return g
  const N = 56
  const cv = document.createElement('canvas')
  cv.width = N; cv.height = N
  const c = cv.getContext('2d')
  c.drawImage(img, 0, 0, N, N)
  let d
  try { d = c.getImageData(0, 0, N, N).data } catch (e) { d = null }
  const a = new Float32Array(N * N)
  let solid = 0
  for (let i = 0; i < N * N; i++) {
    a[i] = d ? d[i * 4 + 3] / 255 : 1
    if (a[i] > 0.5) solid++
  }
  g = {
    a, N,
    w: img.naturalWidth || img.width,
    h: img.naturalHeight || img.height,
    frac: Math.max(0.02, solid / (N * N))
  }
  splatGridCache.set(img, g)
  return g
}

function startPour(nx, ny) {
  const shot = G.shot
  if (G.level && G.level.shadow) return
  if (G.mode !== 'pour' || !shot || shot.answered) return
  if (shot.poursLeft <= 0) return
  if (nx < 0 || nx > 1 || ny < 0 || ny > 0.625) return
  checkClue(nx, ny)
  // 上一次还在扩散：把这次记下来，等它漫完接着倒
  if (G.pour) { G.pourQueued = { nx, ny }; return }
  shot.poursLeft--

  const img = SPLATS.length ? SPLATS[Math.floor(Math.random() * SPLATS.length)] : null
  let pour
  if (img) {
    const g = splatAlpha(img)
    const targetArea = POUR_TARGET * 0.625
    // 让不透明部分的面积正好等于目标
    const wU = Math.sqrt(targetArea * g.w / (g.h * g.frac))
    pour = {
      img, grid: g, nx, ny,
      wU, hU: wU * g.h / g.w,
      rot: Math.random() * Math.PI * 2,
      t: 0, dur: 0.42
    }
  } else {
    pour = { nx, ny, t: 0, dur: 0.42, fallback: true }
  }
  G.pour = pour

  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = 0.5 + Math.random() * 1.1
    G.drops.push({
      x: nx, y: ny,
      vx: Math.cos(a) * sp * 0.055,
      vy: Math.sin(a) * sp * 0.055 - 0.045,
      life: 0.45 + Math.random() * 0.35, max: 0.8
    })
  }
  const rr = pour.wU ? pour.wU * 0.9 : 0.16
  G.wet.push({ x: nx, y: ny, r: rr, t: 0, max: 1.4 })
  const sx = L.photo.x + nx * L.photo.w
  const sy = L.photo.y + ny * L.photo.w
  G.ripples.push({ x: sx, y: sy, t: 0, max: 0.55 })
  G.ripples.push({ x: sx, y: sy, t: -0.14, max: 0.75 })
  sfx.pour()
  // 教程里倒了一次就往下走（只触发一次，不放在每帧里）
  if (tutorialActive()) {
    const T = tutorialStep()
    if (T && T.id === 'pour') tutorialAdvance()
  }
}

function stepPour(dt) {
  const pq = G.pour
  if (!pq || !G.shot) return
  const shot = G.shot
  pq.t += dt
  const k = Math.min(1, pq.t / pq.dur)
  const grow = 0.45 + 0.55 * (1 - Math.pow(1 - k, 2.2))
  const W = fogCanvas.width

  if (pq.img && pq.grid) {
    fogCtx.save()
    fogCtx.globalCompositeOperation = 'destination-out'
    fogCtx.translate(pq.nx * W, pq.ny * W)
    fogCtx.rotate(pq.rot)
    const dw = pq.wU * grow * W
    const dh = pq.hU * grow * W
    fogCtx.drawImage(pq.img, -dw / 2, -dh / 2, dw, dh)
    fogCtx.restore()

    const g = pq.grid
    const curW = pq.wU * grow
    const curH = pq.hU * grow
    const ca = Math.cos(-pq.rot), sa = Math.sin(-pq.rot)
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const idx = gy * GRID_W + gx
        if (shot.grid[idx]) continue
        const cx = (gx + 0.5) / GRID_W
        const cy = ((gy + 0.5) / GRID_H) * 0.625
        const dx = cx - pq.nx, dy = cy - pq.ny
        const rx = dx * ca - dy * sa
        const ry = dx * sa + dy * ca
        const u = rx / curW + 0.5
        const v = ry / curH + 0.5
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue
        const ai = Math.floor(v * g.N) * g.N + Math.floor(u * g.N)
        if (g.a[ai] > 0.5) { shot.grid[idx] = 1; shot.cells++ }
      }
    }
  } else if (pq.fallback) {
    const R = 0.16 * grow
    fogCtx.save()
    fogCtx.globalCompositeOperation = 'destination-out'
    fogCtx.beginPath()
    fogCtx.arc(pq.nx * W, pq.ny * W, R * W, 0, Math.PI * 2)
    fogCtx.fill()
    fogCtx.restore()
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const idx = gy * GRID_W + gx
        if (shot.grid[idx]) continue
        const cx = (gx + 0.5) / GRID_W
        const cy = ((gy + 0.5) / GRID_H) * 0.625
        const dx = cx - pq.nx, dy = cy - pq.ny
        if (dx * dx + dy * dy <= R * R) { shot.grid[idx] = 1; shot.cells++ }
      }
    }
  }

  if (k >= 1) {
    G.pour = null
    if (G.pourQueued) {
      const q = G.pourQueued
      G.pourQueued = null
      startPour(q.nx, q.ny)
    }
  }
}


// ---------- 模式解锁：先只能擦拭，擦拭通关到一定数量才开别的 ----------
const MODE_NEED = { wipe: 0, pour: 3, loupe: 8, safelight: 14, puzzle: 20 }
function wipeClearedCount() {
  const w = (G.progress && G.progress.wipe) || {}
  let n = 0
  for (const l of LEVELS) if ((w[l.id] || 0) >= UNLOCK_STARS) n++
  return n
}
function modeUnlocked(m) {
  const need = MODE_NEED[m] || 0
  if (need <= 0) return true
  return wipeClearedCount() >= need
}
function modeNeedText(m) {
  const need = MODE_NEED[m] || 0
  return t('unlockNeed').replace('{n}', String(need))
}
function toast(msg) {
  G.toast = { msg, until: G.time + 2.4 }
}

function startLevel(idx) {
  // 当前模式还没解锁就退回擦拭
  if (!modeUnlocked(G.mode)) G.mode = 'wipe'
  // 第一次正式开打之前，先走完两关教程
  if (shouldRunTutorial(idx)) { startTutorialLevel(G.mode, true, { type: 'level', idx }); return }
  const lv = LEVELS[idx]
  if (!lv) return
  // 同一关里的每张照片都不一样
  const pickDistinct = (pool, want) => {
    const seen = {}
    const out = []
    for (const ph of pool) {
      if (seen[ph.id]) continue
      seen[ph.id] = 1
      out.push(ph)
      if (out.length >= want) break
    }
    if (out.length < want) {
      for (const ph of shuffle(PHOTOS.slice())) {
        if (seen[ph.id]) continue
        seen[ph.id] = 1
        out.push(ph)
        if (out.length >= want) break
      }
    }
    return out
  }
  let pool
  if (lv.challenge) {
    // 考验关：从其它普通关里随便挑几关的图，抽出来用
    const src = []
    for (let k = 0; k < 4; k++) {
      const j = Math.floor(Math.random() * LEVELS.length)
      const cfg = LEVELS[j]
      if (!cfg || cfg.challenge) continue
      src.push(...photosIn(cfg.cat))
    }
    pool = shuffle(src.length ? src : photosIn('all').slice())
  } else {
    pool = shuffle(photosIn(lv.cat).slice())
  }
  // 最近用过的照片直接剔除（池子够大时），不够才退化成"排到后面"
  {
    const recent = Array.isArray(G.recent) ? G.recent : []
    if (recent.length) {
      const fresh = pool.filter(ph => recent.indexOf(ph.id) < 0)
      if (fresh.length >= lv.shots) {
        pool = fresh
      } else {
        const w = ph => (recent.indexOf(ph.id) >= 0 ? 1 : 0)
        pool.sort((a, b) => w(a) - w(b))
      }
    }
  }
  const list = pickDistinct(pool, lv.shots)
  while (list.length < lv.shots) list.push(pool[list.length % pool.length])
  // 这一关要用的照片优先补齐（照片是后台下的，刚进关时可能还差几张）
  list.forEach(ph => {
    if (!ph.img && ph.image) {
      const im3 = new Image()
      im3.onload = () => {
        ph.img = im3
        if (G.shot && G.shot.photo === ph) { try { repaintPhoto() } catch (e) { } }
      }
      im3.src = ph.image
    }
  })
  // 记住最近出现过的照片，下一关优先换新的
  {
    const recent = Array.isArray(G.recent) ? G.recent.slice() : []
    list.forEach(ph => { if (recent.indexOf(ph.id) < 0) recent.push(ph.id) })
    G.recent = recent.slice(-40)
  }
  G.level = {
    idx, cat: lv.cat, medium: lv.medium, shots: lv.shots,
    list, index: 0, correct: 0, score: 0, stars: 0, results: [],
    filtered: !!lv.challenge
  }
  G.streak = 0
  G.bestStreak = 0
  G.score = 0
  G.lastLevel = idx
  saveSave()
  G.phase = 'play'
  G.shot = null
  G.pops = []
  G.pour = null
  nextShot()
  playTrack('game')
}

// 一张照片出三种题：认物 / 分类 / 是非
function pickQuestionType(lv) {
  const q = LEVELS[lv.idx].q || { name: 1 }
  const keys = Object.keys(q)
  let r = Math.random(), acc = 0
  for (const k of keys) { acc += q[k]; if (r <= acc) return k }
  return keys[0]
}

function buildShot(photo, lv) {
  let type = pickQuestionType(lv)
  const pool = photosIn(lv.cat).filter(p => p.id !== photo.id)
  const others = shuffle(pool.slice())
  let prompt = ''
  let choices = []
  let qFactor = 1

  // 剪影模式：剪影是假的，选项里放「它看着像的东西」当诱饵
  if (lv.shadow) {
    prompt = t('qName')
    const real = { text: answerText(photo, G.lang), ok: true }
    const look = photo.looksLike
      ? [{ text: photo.looksLike[G.lang] || photo.looksLike.en, ok: false }]
      : []
    const more = shuffle(photosIn('meme')
      .filter(p => p.id !== photo.id)
      .map(p => ({ text: answerText(p, G.lang), ok: false })))
    choices = shuffle([real].concat(look).concat(more.slice(0, 2)))
    return { type: 'name', prompt, choices, qFactor: 1 }
  }

  if (type === 'cat') {
    prompt = t('qCat')
    choices = shuffle([
      { text: t('animals'), ok: photo.category === 'animals' },
      { text: t('plants'), ok: photo.category === 'plants' },
      { text: t('objects'), ok: photo.category === 'objects' }
    ])
    qFactor = 0.85
  } else if (type === 'yesno') {
    const same = Math.random() < 0.5
    let asked = photo
    if (!same) {
      const alt = photosIn(photo.category).filter(p => p.id !== photo.id)
      if (alt.length) asked = alt[Math.floor(Math.random() * alt.length)]
      else if (others.length) asked = PHOTOS.find(p => p.id === others[0].id) || photo
    }
    prompt = t('qYesNo') + ' ' + answerText(asked, G.lang) + ' ?'
    choices = shuffle([
      { text: t('yes'), ok: same },
      { text: t('no'), ok: !same }
    ])
    qFactor = 0.6
  } else {
    prompt = t('qName')
    const want = Math.max(2, Math.min((lv.choices || (LEVELS[lv.idx] && LEVELS[lv.idx].choices) || 3) - 1, others.length))
    const right = { text: answerText(photo, G.lang), ok: true }
    const wrong = []
    const pushWrong = s => {
      if (!s || s === right.text) return
      if (wrong.indexOf(s) >= 0) return
      if (wrong.length < want) wrong.push(s)
    }

    if (G.lang === 'zh') {
      // 1) 从梗图里收集「修饰 + 主体」，用来拼同形近义项
      const mods = [], subjs = []
      for (const p of photosIn('meme')) {
        const t2 = answerText(p, 'zh')
        const j = t2.indexOf('的')
        if (j > 0 && j < t2.length - 1) { mods.push(t2.slice(0, j + 1)); subjs.push(t2.slice(j + 1)) }
      }
      const selfZh = answerText(photo, 'zh')
      const si = selfZh.indexOf('的')
      if (si > 0 && si < selfZh.length - 1) {
        // 正确答案本身是「X 的 Y」：换修饰 / 换主体
        const mod = selfZh.slice(0, si + 1)
        const subj = selfZh.slice(si + 1)
        for (const m2 of shuffle(mods.slice())) {
          if (m2 === mod) continue
          pushWrong(m2 + subj)
          if (wrong.length >= 2) break
        }
        for (const s2 of shuffle(subjs.slice())) {
          if (s2 === subj) continue
          pushWrong(mod + s2)
          break
        }
      }
      // 2) 还差就拼「随机修饰 + 随机主体」——形状一样，看着就是同一类选项
      let guard = 0
      while (wrong.length < want && guard++ < 60 && mods.length && subjs.length) {
        const cand = mods[Math.floor(Math.random() * mods.length)] + subjs[Math.floor(Math.random() * subjs.length)]
        pushWrong(cand)
      }
      // 3) 再不够就补同类别的其他答案
      const sameCat = others.filter(o => o.category === photo.category)
      for (const o of shuffle(sameCat.map(o => answerText(o, 'zh')))) {
        pushWrong(o)
        if (wrong.length >= want) break
      }
    }

    // 4) 兜底：随便拿别的照片的答案
    for (const s of shuffle(others.map(o => answerText(o, G.lang)))) {
      pushWrong(s)
      if (wrong.length >= want) break
    }

    choices = shuffle([right].concat(wrong.map(s => ({ text: s, ok: false }))))
    qFactor = 1
  }
  return { type, prompt, choices, qFactor }
}

function nextShot() {
  const lv = G.level
  if (!lv) return
  if (lv.index >= lv.list.length) { endLevel(); return }
  const photo = lv.list[lv.index]
  // 剪影模式：把这张的剪影图懒加载进来
  if (photo && photo.sil && !photo.silImg) {
    const ims = new Image()
    ims.onload = () => { photo.silImg = ims }
    ims.src = photo.sil
  }
  const built = buildShot(photo, lv)
  // 当前这张如果还没下好就立刻开始下（教程关不走 startLevel，以前会漏掉）
  if (photo && !photo.img && photo.image) {
    const im5 = new Image()
    im5.onload = () => {
      photo.img = im5
      try { repaintPhoto() } catch (e) { }
    }
    im5.src = photo.image
  }
  // 提前把「下一张」的照片下好，免得下一张开头先看到「显影中…」
  const nxt = lv.list[lv.index + 1]
  if (nxt && !nxt.img && nxt.image) {
    const im4 = new Image()
    im4.onload = () => { nxt.img = im4 }
    im4.src = nxt.image
  }
  G.shot = {
    photo, choices: built.choices, qType: built.type, prompt: built.prompt,
    qFactor: built.qFactor, picked: -1, answered: false, finished: false,
    cells: 0, grid: new Uint8Array(GRID_W * GRID_H),
    holdTimer: 0, gain: 0, timeLeft: param('shotSeconds'), develop: 0,
    eliminated: -1, flooded: false, hintUsed: false, factor: 1,
    poursLeft: (lv.pours || (LEVELS[lv.idx] && LEVELS[lv.idx].pours) || 2),
    crop: makeCrop(lv.idx)
  }
  // 每张照片藏一枚「线索」印记：出现在四角附近，只有擦/倒到那儿才会发现
  {
    const corner = Math.floor(Math.random() * 4)
    const jx = 0.10 + Math.random() * 0.16
    const jy = 0.10 + Math.random() * 0.16
    G.shot.clue = {
      x: (corner % 2 === 0) ? jx : 1 - jx,
      y: (corner < 2) ? jy : 0.625 - jy,
      id: photo.id,
      found: false
    }
  }
  G.lamp = { on: false, charge: 1 }
  {
    // 拼底片：位置不动，每块随机旋转 0/90/180/270 度，全部转正才认得出
    const rot = []
    let allZero = true
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(Math.random() * 4)
      rot.push(r)
      if (r !== 0) allZero = false
    }
    if (allZero) rot[Math.floor(Math.random() * 9)] = 2
    // 最多 7 块歪着，留两块正好的当参照
    let tilted = rot.filter(r => r !== 0).length
    while (tilted > 7) {
      const i2 = rot.findIndex(r => r !== 0)
      rot[i2] = 0
      tilted--
    }
    G.puzzle = { rot, turns: 0 }
  }
  G.strokes = []
  G.lastNX = null
  G.lastNY = null
  G.lastScreen = null
  G.pops = []
  G.pour = null
  G.pourQueued = null
  G.drops = []
  G.wet = []
  G.seen[photo.id] = true
  G.potMax = Math.max(1, potential())
  G.potPrev = G.potMax
  G.potDisplay = G.potMax
  repaintPhoto()
  repaintFog()
}

function choiceLabel(ch) {
  return ch && ch.text !== undefined ? ch.text : ''
}

function answer(i) {
  const shot = G.shot
  const lv = G.level
  if (!shot || !lv || shot.answered || G.phase !== 'play') return
  if (i >= 0 && (i >= shot.choices.length || i === shot.eliminated)) return
  shot.answered = true
  shot.picked = i
  shot.finished = true
  G.cardPunch = 1   // 答题时照片轻微弹一下
  G.pour = null
  // 教程第二步：答了第一题就往下走
  if (tutorialActive()) {
    const T = tutorialStep()
    if (T && T.id === 'answer') tutorialAdvance()
  }
  if (i >= 0 && shot.choices[i].ok) {
    const pts = potential()
    shot.gain = pts
    G.score += pts
    lv.score += pts
    lv.correct++
    lv.results.push(1)
    G.streak++
    G.bestStreak = Math.max(G.bestStreak || 0, G.streak)
    G.lastGain = pts
    G.gainPop = 1
    // 档案柜印记：bit0 认出 / bit1 省着认出 / bit2 没用提示
    const pid = shot.photo.id
    let bits = G.stamps[pid] || 0
    bits |= 1
    if (coverage() <= 0.35) bits |= 2
    if (!shot.hintUsed) bits |= 4
    G.stamps[pid] = bits
    sfx.correct(G.streak)
    sfx.shutter()
    shot.develop = 1
    spawnCoins()
    shot.holdTimer = 1.0
    if (G.streak % 3 === 0 && !G.reduceFlash) { G.flash = 0.26; sfx.flash() }
  } else {
    shot.gain = 0
    lv.results.push(0)
    G.streak = 0
    sfx.wrong()
    shot.holdTimer = i < 0 ? 1.3 : 1.6
    // 考验关：错一次这张图就直接结束本关
    const cfg = LEVELS[lv.idx]
    if (cfg && cfg.challenge && !lv.daily && !lv.tutorial) {
      lv.failed = true
      shot.holdTimer = 1.8
    }
  }
  saveSave()
}

// 用一个道具：扣次数，不再扣分数倍率
function useItem(id) {
  const shot = G.shot
  if (!shot || shot.answered || G.phase !== 'play') return false
  if (ITEM_IDS.indexOf(id) < 0) return false
  if ((G.items[id] || 0) <= 0) return false
  shot.used = shot.used || {}
  if (shot.used[id]) return false          // 同一张同一种道具只能用一次

  if (id === 'evict') {
    if (shot.eliminated >= 0) return false
    const wrong = shot.choices.map((c, i) => (c.ok ? -1 : i)).filter(i => i >= 0)
    if (!wrong.length) return false
    shot.eliminated = wrong[Math.floor(Math.random() * wrong.length)]
    sfx.thud(300)
  } else if (id === 'flood') {
    shot.flooded = true
    shot.eliminated = -1
    const target = 0.55
    const r0 = Math.max(0.018, param('brushSize'))
    G.lastNX = null
    G.lastNY = null
    for (let row = 0; row < 15 && coverage() < target; row++) {
      const y = 0.015 + row * 0.043
      for (let x = 0.03; x <= 0.97 && coverage() < target; x += 0.044) {
        const r = r0 * (0.9 + Math.random() * 0.2)
        G.strokes.push({ x, y, r })
        paintStamp(x, y, r)
        markCells(x, y, r)
      }
    }
    sfx.scrub(0.9)
    setTimeout(() => sfx.scrubStop(), 140)
  } else if (id === 'repour') {
    // 把这张冲掉重来：显影清零、倒液次数回满
    G.strokes = []
    G.pour = null
    G.pourQueued = null
    G.drops = []
    G.wet = []
    shot.cells = 0
    shot.grid = new Uint8Array(GRID_W * GRID_H)
    shot.eliminated = -1
    shot.flooded = false
    shot.poursLeft = (LEVELS[G.level.idx].pours || 2)
    G.lastNX = null
    G.lastNY = null
    G.potPrev = 0
    repaintFog()
    sfx.pour()
  } else if (id === 'time') {
    // 延时：这张多给 8 秒
    shot.timeLeft = Math.min(param('shotSeconds') + 20, shot.timeLeft + 8)
    sfx.correct(1)
  }

  shot.used[id] = true
  shot.hintUsed = true
  G.items[id]--
  saveSave()
  return true
}

// 教程推进：擦到一定程度就进入下一步

// ---------- 新手教程的显示 ----------
// 手：直接用素材图（指尖锚在图内 66% x、4% y 的位置）
function drawHand(x, y, h, alpha) {
  const img = UI.hand
  if (!img) return
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const w = h * iw / ih
  ctx.save()
  ctx.globalAlpha = alpha
  // 指尖落在 (x, y)：这只手的食指在图的左上方
  ctx.drawImage(img, x - w * 0.26, y - h * 0.03, w, h)
  ctx.restore()
}

// 演示动画：擦拭＝手来回擦；倒液＝手指点一下
function drawTutorialDemo(stepId) {
  const p = L.photo
  if (!p) return
  const known = stepId === 'wipe' || stepId === 'pour' || stepId === 'loupe' ||
    stepId === 'lamp' || stepId === 'puzzle'
  if (!known) return
  if (stepId === 'wipe') {
    const t = G.time
    const cx = p.x + p.w * (0.5 + 0.20 * Math.sin(t * 1.9))
    const cy = p.y + p.h * (0.56 + 0.05 * Math.cos(t * 1.9))
    // 擦拭轨迹
    ctx.save()
    for (let i = 0; i < 5; i++) {
      const tt = t - i * 0.09
      const hx = p.x + p.w * (0.5 + 0.20 * Math.sin(tt * 1.9))
      const hy = p.y + p.h * (0.56 + 0.05 * Math.cos(tt * 1.9))
      ctx.globalAlpha = 0.28 * (1 - i / 5)
      ctx.fillStyle = '#FFF6E4'
      ctx.beginPath(); ctx.arc(hx, hy, p.w * 0.055, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
    const hs = Math.max(34, p.w * 0.19)
    drawHand(cx, cy, hs, 0.95)
  } else if (stepId === 'pour') {
    // 手指点按 + 扩散圈
    const cycle = (G.time % 1.6) / 1.6
    const cx = p.x + p.w * 0.5
    const cy = p.y + p.h * 0.5
    const k = 1 - cycle
    ctx.save()
    ctx.strokeStyle = `rgba(216,167,60,${(0.7 * k).toFixed(3)})`
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(cx, cy, p.w * (0.03 + 0.11 * (1 - k)), 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
    const press = Math.sin(G.time * 4) * 0.5 + 0.5
    const hs2 = Math.max(34, p.w * 0.19)
    drawHand(cx + p.w * 0.03, cy - press * p.w * 0.02, hs2, 0.95)
  } else if (stepId === 'loupe') {
    // 按住镜柄拖着走：镜心在手指左上方，镜圈里才是清楚的
    const t = G.time
    const fx = p.x + p.w * (0.62 + 0.16 * Math.sin(t * 0.9))
    const fy = p.y + p.h * (0.58 + 0.10 * Math.cos(t * 0.9))
    const off = p.w * 0.16
    const lx = fx - off * 0.7
    const ly = fy - off * 0.7
    const pulse = 0.5 + 0.5 * Math.sin(t * 3)
    ctx.save()
    // 镜圈
    ctx.strokeStyle = `rgba(216,167,60,${(0.55 + pulse * 0.4).toFixed(3)})`
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(lx, ly, p.w * 0.13, 0, Math.PI * 2); ctx.stroke()
    // 镜柄：从镜圈连到手指
    ctx.strokeStyle = 'rgba(140,90,46,0.95)'
    ctx.lineWidth = p.w * 0.045
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(lx + p.w * 0.085, ly + p.w * 0.085); ctx.lineTo(fx, fy); ctx.stroke()
    // 圈里亮一点，圈外暗一点，示意「只有这一圈清楚」
    const g3 = ctx.createRadialGradient(lx, ly, p.w * 0.02, lx, ly, p.w * 0.13)
    g3.addColorStop(0, 'rgba(255,246,228,0.30)')
    g3.addColorStop(1, 'rgba(255,246,228,0)')
    ctx.fillStyle = g3
    ctx.beginPath(); ctx.arc(lx, ly, p.w * 0.13, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    const hs3 = Math.max(34, p.w * 0.19)
    drawHand(fx, fy, hs3, 0.95)
  } else if (stepId === 'lamp') {
    // 按住亮灯：指尖下泛红光
    const t = G.time
    const cx = p.x + p.w * 0.5
    const cy = p.y + p.h * 0.5
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2)
    const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.w * 0.30)
    g2.addColorStop(0, `rgba(220,50,35,${(0.45 + pulse * 0.35).toFixed(3)})`)
    g2.addColorStop(1, 'rgba(220,50,35,0)')
    ctx.save()
    ctx.fillStyle = g2
    ctx.beginPath(); ctx.arc(cx, cy, p.w * 0.30, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    const hs4 = Math.max(34, p.w * 0.19)
    drawHand(cx, cy, hs4, 0.95)
  } else if (stepId === 'puzzle') {
    // 3x3，点一块它就转 90 度：这里演示中间那块的旋转方向
    const cycle = (G.time % 2.2) / 2.2
    const tileW = p.w / 3, tileH = p.h / 3
    const tx = p.x + tileW, ty = p.y + tileH
    const slotCx = tx + tileW / 2, slotCy = ty + tileH / 2
    ctx.save()
    // 九宫格线
    ctx.strokeStyle = 'rgba(240,228,200,0.35)'
    ctx.lineWidth = 1.5
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(p.x + tileW * i, p.y); ctx.lineTo(p.x + tileW * i, p.y + p.h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(p.x, p.y + tileH * i); ctx.lineTo(p.x + p.w, p.y + tileH * i); ctx.stroke()
    }
    // 被点的那一块高亮 + 旋转箭头
    ctx.fillStyle = `rgba(255,233,184,${(0.30 * (0.5 + 0.5 * Math.sin(cycle * Math.PI * 2))).toFixed(3)})`
    ctx.fillRect(tx, ty, tileW, tileH)
    const ang = cycle * Math.PI * 2
    const rr = Math.min(tileW, tileH) * 0.30
    ctx.strokeStyle = 'rgba(255,236,190,0.95)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(slotCx, slotCy, rr, ang, ang + Math.PI * 1.35)
    ctx.stroke()
    // 箭头尖
    const ex = slotCx + Math.cos(ang + Math.PI * 1.35) * rr
    const ey = slotCy + Math.sin(ang + Math.PI * 1.35) * rr
    ctx.beginPath()
    ctx.moveTo(ex, ey)
    ctx.lineTo(ex - Math.cos(ang + Math.PI * 1.0) * rr * 0.42, ey - Math.sin(ang + Math.PI * 1.0) * rr * 0.42)
    ctx.stroke()
    ctx.restore()
    const hs5 = Math.max(34, p.w * 0.19)
    drawHand(slotCx + tileW * 0.18, slotCy, hs5, 0.95)
  }
}

function wrapTutor(s, maxW, size, maxLines) {
  const cjk = /[\u3400-\u9fff]/.test(s)
  const units = cjk ? s.split('') : s.split(' ')
  const lines = []
  let cur = ''
  for (const u of units) {
    const test = cur ? (cjk ? cur + u : cur + ' ' + u) : u
    if (measure(test, size, 900) > maxW && cur) {
      lines.push(cur)
      cur = u
      if (lines.length >= maxLines) return lines
    } else cur = test
  }
  if (cur) lines.push(cur)
  return lines.slice(0, maxLines)
}

// 演示动画在照片上画，所以单独出来
function drawTutorialHand() {
  if (!tutorialActive()) return
  const T = tutorialStep()
  if (!T) return
  // 五种玩法都配手势演示：擦拭、倒液、放大镜、红光、拼图
  const withHand = T.id === 'wipe' || T.id === 'pour' || T.id === 'loupe' ||
    T.id === 'lamp' || T.id === 'puzzle'
  if (!withHand) return
  ctx.save()
  rrect(L.photo.x, L.photo.y, L.photo.w, L.photo.h, 4)
  ctx.clip()
  drawTutorialDemo(T.id)
  ctx.restore()
}

function drawTutorial() {
  if (!tutorialActive()) return
  const T = tutorialStep()
  if (!T) return
  const W = cssW
  const pad = L.pad
  const list = tutorialList()
  const actionStep = (T.id === 'wipe' || T.id === 'pour')
  const cw = W - pad * 2
  const ch = 140
  const cx = pad
  const cy = actionStep ? L.meter.y - 6 : L.optArea.y - ch - 6
  const zh = G.lang === 'zh'
  const text = zh ? T.zh : T.en

  // 目标高亮环
  let target = null
  if (T.id === 'wipe' || T.id === 'pour') target = L.photo
  else if (T.id === 'answer') target = { x: L.optArea.x, y: L.optArea.y, w: L.optArea.w, h: L.optArea.h }
  if (target) {
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 3)
    ctx.save()
    ctx.strokeStyle = `rgba(216,167,60,${(0.55 + pulse * 0.45).toFixed(3)})`
    ctx.lineWidth = 3.5
    ctx.setLineDash([10, 7])
    ctx.lineDashOffset = -G.time * 26
    rrect(target.x - 6, target.y - 6, target.w + 12, target.h + 12, 12)
    ctx.stroke()
    ctx.restore()
  }

  // 浅色便签纸教程框：和纸卡同一套质感
  const boxImg = uiImg('lightCard')
  ctx.save()
  if (boxImg) {
    ctx.fillStyle = 'rgba(6,3,2,0.50)'
    rrect(cx + 4, cy + 6, cw, ch, 12); ctx.fill()
    ctx.drawImage(boxImg, cx, cy, cw, ch)
  } else {
    ctx.fillStyle = 'rgba(6,3,2,0.62)'
    rrect(cx + 4, cy + 5, cw, ch, 14); ctx.fill()
    ctx.fillStyle = P.paper
    rrect(cx, cy, cw, ch, 14); ctx.fill()
    ctx.strokeStyle = P.ink
    ctx.lineWidth = 3
    rrect(cx, cy, cw, ch, 14); ctx.stroke()
  }
  ctx.restore()

  // 教程框外面一圈会转的虚线，比便签纸本身更抓眼
  {
    ctx.save()
    ctx.strokeStyle = 'rgba(198,46,36,0.95)'
    ctx.lineWidth = 2.6
    ctx.setLineDash([9, 7])
    ctx.lineDashOffset = -G.time * 30
    rrect(cx - 5, cy - 5, cw + 10, ch + 10, 15)
    ctx.stroke()
    ctx.restore()
  }

  const bodySize = Math.min(15, cw * 0.037)
  const insetX = 36
  const modeLabel = G.tutor.mode === 'pour' ? t('helpPour')
    : G.tutor.mode === 'loupe' ? t('helpLoupe')
      : G.tutor.mode === 'safelight' ? t('helpSafelight')
        : G.tutor.mode === 'puzzle' ? t('helpPuzzle') : t('helpWipe')
  txtO(modeLabel, cx + insetX, cy + 34, {
    size: 11.5, color: P.red, weight: 900
  })
  // 模式名后面跟「游戏教程」，这四个字底下加双横线，一眼看出这是说明
  {
    const lw = measure(modeLabel, 11.5, 900)
    const tagX = cx + insetX + lw + 9
    const tagTxt = zh ? '游戏教程' : 'TUTORIAL'
    txtO(tagTxt, tagX, cy + 34, {
      size: 11.5, color: P.red, weight: 900
    })
    const tw = measure(tagTxt, 11.5, 900)
    ctx.save()
    ctx.strokeStyle = P.red
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(tagX, cy + 38.5); ctx.lineTo(tagX + tw, cy + 38.5)
    ctx.moveTo(tagX, cy + 42.5); ctx.lineTo(tagX + tw, cy + 42.5)
    ctx.stroke()
    ctx.restore()
  }
  txtO(zh ? '教程不计时' : 'NO TIMER IN TUTORIAL', cx + cw - insetX, cy + 34, {
    size: 10.5, color: 'rgba(30,26,23,0.55)', align: 'right', weight: 900
  })
  const lines = wrapTutor(text, cw - insetX * 2, bodySize, 2)
  lines.forEach((ln, i) => {
    txtO(ln, cx + insetX, cy + 64 + i * (bodySize + 7), {
      size: bodySize, color: P.ink, weight: 900
    })
  })
  txtO((G.tutor.step + 1) + ' / ' + list.length, cx + insetX, cy + ch - 28, {
    size: 11, color: 'rgba(30,26,23,0.55)', weight: 900, display: true
  })

  // 跳过（左下角小字）
  const sx = cx + insetX + 44
  ctx.strokeStyle = 'rgba(30,26,23,0.45)'
  ctx.lineWidth = 1.2
  txtO(zh ? '跳过' : 'SKIP', sx, cy + ch - 28, {
    size: 11.5, color: 'rgba(30,26,23,0.62)', weight: 900
  })
  const sw2 = measure(zh ? '跳过' : 'SKIP', 11.5, 900)
  ctx.beginPath(); ctx.moveTo(sx, cy + ch - 24); ctx.lineTo(sx + sw2, cy + ch - 24); ctx.stroke()
  addHit({ x: sx - 8, y: cy + ch - 46, w: sw2 + 16, h: 30 }, 'tutor:skip')

  // 下一步（右下角金色按钮）
  const nbw = Math.min(92, cw * 0.26)
  const nbh = 34
  const nbx = cx + cw - nbw - insetX
  const nby = cy + ch - nbh - 20
  chunky(nbx, nby, nbw, nbh, 10, { asset: 'gold' })
  txtO(zh ? '下一步' : 'NEXT', nbx + nbw / 2, nby + nbh / 2 + 5, {
    size: 14, color: '#2B1A08', align: 'center', weight: 900
  })
  addHit({ x: nbx, y: nby, w: nbw, h: nbh }, 'tutor:next')
}

function endLevel() {
  const lv = G.level
  if (!lv) { setPhase('title'); return }
  // 教程关：不算星、不给金币和道具、不碰正式进度
  if (lv.tutorial) { finishTutorialLevel(); return }
  // 梗图模式：图一乐，不记星、不给底片、不碰正式进度
  if (lv.fun) {
    lv.rewardFilm = 0
    lv.rewardItems = []
    // 星级只看答对比例（这里没有分数线）
    const total = Math.max(1, lv.list.length)
    const acc = lv.correct / total
    G.lastStars = acc >= 1 ? 3 : acc >= 0.66 ? 2 : acc >= 0.34 ? 1 : 0
    G.score = lv.score
    G.endFlash = 1
    G.coinFly.length = 0
    setPhase('levelresult')
    sfx.scrubStop()
    return
  }
  // 每日一图：金币翻倍，不记星、不碰正式进度
  if (lv.daily) {
    const gain = (lv.correct > 0 ? 10 : 0) + Math.round(lv.score / 20)
    const doubled = gain * 2
    G.film = (G.film || 0) + doubled
    lv.rewardFilm = doubled
    lv.rewardItems = []
    const hist = dailyHistory().slice()
    const tk = todayKey()
    if (hist.indexOf(tk) < 0) hist.push(tk)
    G.daily = { key: tk, done: true, history: hist.slice(-120) }
    G.lastStars = lv.correct > 0 ? 1 : 0
    G.score = lv.score
    G.endFlash = 1
    G.coinFly.length = 0
    setPhase('levelresult')
    sfx.scrubStop()
    saveSave()
    return
  }
  // 考验关：只要错一次就是 0 星
  const cfgLv = LEVELS[lv.idx]
  const stars = (cfgLv.challenge && lv.failed)
    ? 0
    : starsFor(cfgLv, lv.correct, lv.score, pts())
  lv.stars = stars
  G.lastStars = stars
  const p = prog()
  if ((p[LEVELS[lv.idx].id] || 0) < stars) p[LEVELS[lv.idx].id] = stars
  G.totalScore = (G.totalScore || 0) + lv.score
  G.score = lv.score
  // 暗房经营：按星级和得分给底片（金币更紧了，得靠考验关和每日）
  const gainFilm = stars * 2 + Math.round(lv.score / 70)
  G.film = (G.film || 0) + gainFilm
  lv.rewardFilm = gainFilm
  grantRewards(lv, stars)
  // 每一卷第一次达标通关时弹一次案卷卡
  const lvId = LEVELS[lv.idx].id
  if (!G.caseShown) G.caseShown = {}
  const caseKey = G.mode + ':' + lvId
  const firstCase = !G.caseShown[caseKey] && stars >= UNLOCK_STARS
  if (firstCase) {
    G.caseShown[caseKey] = true
    // 通关会解锁故事里的一章「标题」
    if (!G.storyTitles) G.storyTitles = {}
    const ch = chapterOfLevel(lv.idx)
    if (ch !== undefined) G.storyTitles[ch] = true
  }
  G.caseFirst = firstCase
  G.endFlash = 1
  G.coinFly.length = 0
  setPhase(firstCase ? 'casefile' : 'levelresult')
  sfx.scrubStop()
  saveSave()
}

// ---------- 刷显影 ----------
// 隐藏线索：指针经过印记附近就算找到
function checkClue(nx, ny) {
  const shot = G.shot
  if (!shot || !shot.clue || shot.clue.found) return
  const c = shot.clue
  const dx = nx - c.x
  const dy = (ny - c.y) * 0.72
  if (Math.sqrt(dx * dx + dy * dy) > 0.085) return
  c.found = true
  if (!G.clues) G.clues = {}
  G.clues[c.id] = true
  // 线索会解锁故事里的一章「正文」：第 N 条线索对应第 N 章
  if (!G.storyBodies) G.storyBodies = {}
  {
    const found = Object.keys(G.clues).filter(k => G.clues[k]).length
    const ch = Math.min(CHAPTERS.length - 1, found - 1)
    if (ch >= 0) G.storyBodies[ch] = true
  }
  sfx.found ? sfx.found() : sfx.correct(1)
  // 线索也像分数一样飞向顶部计数
  {
    const tgt = clueTarget()
    if (G.coinFly && tgt) {
      G.coinFly.push({
        kind: 'clue',
        x: L.photo.x + c.x * L.photo.w,
        y: L.photo.y + c.y * L.photo.h,
        tx: tgt.x, ty: tgt.y,
        t: 0, life: 0.75, r: 8, arc: 0.5
      })
    }
  }
  saveSave()
}

// 线索计数的落点：分数块左上角那枚小徽章
function clueTarget() {
  const sc = L.scoreChip
  if (!sc) return null
  return { x: sc.x + 14, y: sc.y + 4 }
}

function scrubTo(nx, ny) {
  const shot = G.shot
  if (G.level && G.level.shadow) return
  if (G.mode !== 'wipe') return
  if (!shot || shot.answered || G.phase !== 'play') return
  if (nx < -0.1 || nx > 1.1 || ny < -0.1 || ny > 0.725) return
  checkClue(nx, ny)
  const r = Math.max(0.018, param('brushSize'))
  const lx = G.lastNX, ly = G.lastNY
  let moved = 0
  if (lx != null) {
    const d = Math.hypot(nx - lx, ny - ly)
    moved = d
    const stepLen = Math.max(r * 0.34, 0.004)
    const n = Math.min(40, Math.max(1, Math.round(d / stepLen)))
    for (let i = 1; i <= n; i++) {
      const px = lx + (nx - lx) * (i / n)
      const py = ly + (ny - ly) * (i / n)
      const rr = r * (0.86 + Math.random() * 0.28)
      G.strokes.push({ x: px, y: py, r: rr })
      paintStamp(px, py, rr)
      markCells(px, py, r)
    }
  } else {
    G.strokes.push({ x: nx, y: ny, r })
    paintStamp(nx, ny, r)
    markCells(nx, ny, r)
  }
  G.lastNX = nx
  G.lastNY = ny
  G.lastScreen = { x: L.photo.x + nx * L.photo.w, y: L.photo.y + ny * L.photo.w }
  sfx.scrub(Math.min(1, moved / 0.06 + 0.25))
}
// 放大镜：照过的区域会留在画面上；按住时那一圈额外放大
const LOUPE_R = 0.13
const LOUPE_HANDLE = 1.15   // 手柄长度（相对镜半径）

// 已经照亮的区域（离手不消失）
let loupeMask = null
let loupeMaskCtx = null
let loupeScratch = null
let loupeStampShot = null
function ensureLoupeMask(w, h) {
  if (!loupeMask || loupeMask.width !== w || loupeMask.height !== h) {
    loupeMask = document.createElement('canvas')
    loupeMask.width = w
    loupeMask.height = h
    loupeMaskCtx = loupeMask.getContext('2d')
    try { loupeMaskCtx.fillStyle = '#fff' } catch (e) { }
  }
  return loupeMask
}
function ensureLoupeScratch(w, h) {
  if (!loupeScratch || loupeScratch.width !== w || loupeScratch.height !== h) {
    loupeScratch = document.createElement('canvas')
    loupeScratch.width = w
    loupeScratch.height = h
  }
  return loupeScratch
}
function loupeLens(nx, ny) {
  const ph = L.photo ? L.photo.w : 1
  const lr = LOUPE_R * ph
  const off = lr * (1 + LOUPE_HANDLE) * 0.707 / ph
  // 镜心可以一直贴到边角，这样四个角也能照到（画面本身有裁剪，不会露到框外）
  return {
    x: Math.max(0, Math.min(1, nx - off)),
    y: Math.max(0, Math.min(0.625, ny - off))
  }
}
function loupeAt(nx, ny) {
  const shot = G.shot
  if (G.mode !== 'loupe' || !shot || shot.answered || G.phase !== 'play') return
  // 手指允许压到照片外面一圈，否则镜心被手柄拉着，永远够不到右下角
  if (nx < -0.35 || nx > 1.35 || ny < -0.35 || ny > 1.0) return
  const L2 = loupeLens(nx, ny)
  G.loupe.x = L2.x
  G.loupe.y = L2.y
  G.loupe.on = true
  markCells(L2.x, L2.y, LOUPE_R)
  checkClue(L2.x, L2.y)
  if (tutorialActive()) {
    const T = tutorialStep()
    if (T && T.id === 'loupe') tutorialAdvance()
  }
}
function loupeOff() {
  G.loupe.on = false
}

function scrubStop() {
  G.lastNX = null
  G.lastNY = null
  sfx.scrubStop()
}

// ---------- 主循环 ----------
// 答对时从照片中心撒几枚金币，飞向右上角的分数袋
function spawnCoins() {
  // 从「答对可得」那块分数面板飞出，而不是照片
  const src = L.hero
  if (!src || !L.scoreChip || !G.coinFly) return
  const tx = L.scoreChip.x + L.scoreChip.w * 0.5
  const ty = L.scoreChip.y + L.scoreChip.h * 0.5
  const cnt = 6
  for (let i = 0; i < cnt; i++) {
    G.coinFly.push({
      x: src.x + src.w * (0.16 + Math.random() * 0.26),
      y: src.y + src.h * (0.34 + Math.random() * 0.34),
      tx, ty,
      t: -i * 0.045,
      life: 0.66 + Math.random() * 0.10,
      r: 5 + Math.random() * 3,
      arc: 0.25 + Math.random() * 0.35
    })
  }
}

function drawCoinFly() {
  if (!G.coinFly || !G.coinFly.length) return
  for (const c of G.coinFly) {
    if (c.t < 0) continue
    const k = Math.min(1, c.t / c.life)
    const e = k * k * (3 - 2 * k)
    const x = c.x + (c.tx - c.x) * e
    const y = c.y + (c.ty - c.y) * e - Math.sin(k * Math.PI) * 40 * c.arc
    const r = c.r * 1.25 * (1 - k * 0.40)
    ctx.save()
    ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1
    if (c.kind === 'clue') {
      // 线索：红色小星，飞向分数旁边的计数徽章
      ctx.fillStyle = P.red
      ctx.strokeStyle = P.paper
      ctx.lineWidth = Math.max(1.2, r * 0.22)
    } else {
      ctx.fillStyle = '#FFF8E6'
      ctx.strokeStyle = P.ink
      ctx.lineWidth = Math.max(1.2, r * 0.30)
    }
    starPath(x, y, r)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}

function update(dt) {
  G.time += dt
  if (G.cardPunch > 0) G.cardPunch = Math.max(0, G.cardPunch - dt * 2.2)
  // 素材加载完（或等太久）就放行，别一直卡在「显影中」
  if (!ASSET_STAT.ready) {
    // 背景、界面素材、照片都要到位，否则主界面会先空着
    const bgReady = !!BG.menu
    const uiReady = ASSET_STAT.total > 0 && ASSET_STAT.done >= ASSET_STAT.total
    // 照片只要下够几张就能进（主界面只用已下载的那几张）
    const phReady = ASSET_STAT.photoTotal > 0 &&
      ASSET_STAT.photoDone >= Math.min(20, ASSET_STAT.photoTotal)
    if (bgReady && uiReady && phReady) ASSET_STAT.ready = true
    else if (G.time > 30) ASSET_STAT.ready = true   // 兜底，别无限等
  }
  // 结算面板淡入
  if (G.phase === 'levelresult') G.resultT = Math.min(1, (G.resultT || 0) + dt * 3.4)
  // 答对后照片"显影成像"
  if (G.shot && G.shot.develop > 0) G.shot.develop = Math.max(0, G.shot.develop - dt * 3.0)
  // 教程第一关：擦开一点就往下走（倒液的推进写在 startPour 里）
  if (tutorialActive() && G.phase === 'play') {
    const T = tutorialStep()
    if (T && T.id === 'wipe' && coverage() >= 0.08) tutorialAdvance()
  }
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt)
  if (G.mode === 'safelight' && G.lamp && G.lamp.on && G.shot && !G.shot.answered) {
    G.lamp.charge = Math.max(0, G.lamp.charge - dt / 2.4)
    if (G.lamp.charge <= 0) G.lamp.on = false
  }
  if (G.gainPop > 0) G.gainPop = Math.max(0, G.gainPop - dt * 1.4)
  for (let i = G.coinFly.length - 1; i >= 0; i--) {
    const c = G.coinFly[i]
    c.t += dt
    if (c.t > c.life) G.coinFly.splice(i, 1)
  }
  if (G.endFlash > 0) G.endFlash = Math.max(0, G.endFlash - dt * 2.6)
  for (let i = G.pops.length - 1; i >= 0; i--) {
    const p = G.pops[i]
    p.life -= dt
    p.y -= dt * 62
    if (p.life <= 0) G.pops.splice(i, 1)
  }
  for (let i = G.ripples.length - 1; i >= 0; i--) {
    G.ripples[i].t += dt
    if (G.ripples[i].t >= G.ripples[i].max) G.ripples.splice(i, 1)
  }
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i]
    d.life -= dt
    d.vy += dt * 0.42
    d.x += d.vx * dt * 3
    d.y += d.vy * dt * 3
    if (d.life <= 0 || d.x < -0.1 || d.x > 1.1) G.drops.splice(i, 1)
  }
  for (let i = G.wet.length - 1; i >= 0; i--) {
    G.wet[i].t += dt
    if (G.wet[i].t >= G.wet[i].max) G.wet.splice(i, 1)
  }
  if (G.phase === 'play' && G.shot && G.level) {
    const shot = G.shot
    if (G.pour) stepPour(dt)
    if (!shot.answered) {
      // 教程期间不计时；照片还没下完也不计时（不让玩家干等）
      const photoReady = !!(shot.photo && shot.photo.img)
      if (!tutorialActive() && photoReady) {
        shot.timeLeft -= dt
        if (shot.timeLeft <= 0) { shot.timeLeft = 0; answer(-1); return }
      } else if (!photoReady && !tutorialActive()) {
        shot.timeLeft = param('shotSeconds')
      } else {
        shot.timeLeft = param('shotSeconds')
      }
      const want = potential()
      G.potDisplay += (want - G.potDisplay) * Math.min(1, dt * 16)
      if (want > G.potPrev) G.potPrev = want
      const drop = G.potPrev - want
      if (drop >= 1 && G.time - G.lastPop > 0.09) {
        const base = G.lastScreen || { x: L.photo.x + L.photo.w / 2, y: L.photo.y + L.photo.h / 2 }
        G.pops.push({
          kind: 'drain',
          x: base.x + (Math.random() - 0.5) * 30,
          y: base.y - 6, v: Math.round(drop), life: 0.85, max: 0.85
        })
        G.lastPop = G.time
        G.potPrev = want
        sfx.drain(G.potMax > 1 ? want / G.potMax : 0)
      }
    } else {
      shot.holdTimer -= dt
      if (shot.holdTimer <= 0) {
        // 考验关答错：不再往下走，直接结算
        if (G.level.failed) { endLevel(); return }
        G.level.index++
        if (G.level.index >= G.level.list.length) endLevel()
        else nextShot()
      }
    }
  }
}

// ---------- 画图工具 ----------
function rrect(x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}
function vgrad(y, h, stops) {
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  for (const s of stops) g.addColorStop(s[0], s[1])
  return g
}

// 手裁/撕纸边：沿每条边只做法向抖动，角保持，看起来是手裁的直线而不是锯齿
function tornPath(x, y, w, h, seed, amp) {
  const a = Math.max(0.5, amp === undefined ? 1.4 : amp)
  let s = Math.abs(Math.floor((seed || 1) * 7919)) % 233280
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  const pts = []
  const edgePts = (ax, ay, bx, by, nx, ny) => {
    const len = Math.hypot(bx - ax, by - ay)
    const n = Math.max(2, Math.round(len / 28))
    for (let i = 0; i < n; i++) {
      const k = i / n
      const j = (rnd() - 0.5) * a * 2
      pts.push([ax + (bx - ax) * k + nx * j, ay + (by - ay) * k + ny * j])
    }
  }
  edgePts(x, y, x + w, y, 0, 1)
  edgePts(x + w, y, x + w, y + h, 1, 0)
  edgePts(x + w, y + h, x, y + h, 0, 1)
  edgePts(x, y + h, x, y, 1, 0)
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
}

// 平涂纸片：有素材就用素材（素材自带墨线+投影），没有就退化成程序化撕纸
function paper(x, y, w, h, o = {}) {
  const key = o.asset === undefined ? 'panel' : o.asset
  const img = key && uiImg(key)
  if (img) {
    if (o.fill) {
      ctx.fillStyle = o.fill
      tornPath(x, y, w, h, o.seed || (x * 1.7 + y * 3.1), 1.4)
      ctx.fill()
    }
    if (key === 'medal' || key === 'round' || key === 'star') {
      ctx.drawImage(img, x, y, w, h)
    } else {
      nineSlice(img, x, y, w, h, UI_INSETS[key])
      if (o.overlay) {
        ctx.save()
        ctx.globalCompositeOperation = 'source-atop'
        ctx.fillStyle = o.overlay
        tornPath(x, y, w, h, o.seed || (x * 1.7 + y * 3.1), 1.4)
        ctx.fill()
        ctx.restore()
      }
    }
    return
  }
  const seed = o.seed || (x * 1.7 + y * 3.1 + w * 0.7)
  const amp = o.amp === undefined ? 1.6 : o.amp
  const sh = o.sh === undefined ? 4 : o.sh
  if (sh > 0) {
    ctx.fillStyle = o.shadow || 'rgba(18,10,6,0.62)'
    tornPath(x + sh, y + sh, w, h, seed, amp)
    ctx.fill()
  }
  ctx.fillStyle = o.fill || P.paper
  tornPath(x, y, w, h, seed, amp)
  ctx.fill()
  if (o.lw !== 0) {
    ctx.strokeStyle = o.outline || P.ink
    ctx.lineWidth = o.lw || 3
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}

function chunky(x, y, w, h, r, o = {}) {
  paper(x, y, w, h, {
    asset: o.asset === undefined ? 'secondary' : o.asset,
    fill: o.fill,
    overlay: o.overlay,
    outline: o.outline || P.ink,
    lw: o.lw || 3,
    sh: 4,
    seed: o.seed || (x * 1.7 + y * 3.1 + w * 0.7),
    amp: o.amp
  })
}

function panel(x, y, w, h, r, o = {}) {
  paper(x, y, w, h, {
    asset: o.asset === undefined ? 'panel' : o.asset,
    fill: o.fill,
    overlay: o.overlay,
    outline: o.outline || P.ink,
    lw: o.lw || 3,
    sh: 4,
    seed: o.seed || (x * 2.3 + y * 1.1 + h * 0.9),
    amp: o.amp
  })
}
function txtO(s, x, y, o = {}) {
  const size = o.size || 14
  const weight = o.weight || 800
  const cjk = /[\u3400-\u9fff]/.test(s)
  const fam = o.display ? F_DISPLAY : ((cjk || o.serif) ? F_TITLE : F_UI)
  ctx.font = `${weight} ${size}px ${fam}`
  ctx.textAlign = o.align || 'left'
  ctx.textBaseline = o.baseline || 'alphabetic'
  if ('letterSpacing' in ctx) ctx.letterSpacing = (o.spacing || 0) + 'px'
  if (o.shadow) {
    ctx.fillStyle = o.shadow
    ctx.fillText(s, x + (o.sdx || 2), y + (o.sdy || 3))
  }
  if (o.outline) {
    ctx.strokeStyle = o.outline
    ctx.lineWidth = o.lw || Math.max(2, size * 0.16)
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
    ctx.strokeText(s, x, y)
  }
  ctx.fillStyle = o.grad || o.color || P.ink
  ctx.fillText(s, x, y)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
}
function measure(s, size, weight = 800, spacing = 0, display = false) {  ctx.font = `${weight} ${size}px ${display ? F_DISPLAY : F_UI}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px'
  const w = ctx.measureText(s).width
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  return w
}
function fitSize(s, maxW, startSize, weight = 800, display = false) {
  let size = startSize
  while (size > 7 && measure(s, size, weight, 0, display) > maxW) size -= 0.5
  return size
}
function addHit(r, action) { G.hits.push({ x: r.x, y: r.y, w: r.w, h: r.h, action }) }

// ---------- 图标 ----------
function starPath(cx, cy, r) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 === 0 ? r : r * 0.44
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  }
  ctx.closePath()
}
function star(cx, cy, r, color, outline) {
  starPath(cx, cy, r)
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = Math.max(1.6, r * 0.22); ctx.lineJoin = 'round'; ctx.stroke() }
  ctx.fillStyle = color || P.gold
  ctx.fill()
}
// 用素材包的金星（没有就用程序画的）
function goldStar(cx, cy, r) {
  const img = UI.star
  if (img) {
    ctx.drawImage(img, cx - r, cy - r * 0.93, r * 2, r * 1.86)
    return
  }
  star(cx, cy, r, P.gold, P.ink)
}

// 金币图标（代替「底片」两个字）
function drawCoin(cx, cy, r) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = P.gold; ctx.fill()
  ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(1.5, r * 0.24); ctx.stroke()
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(30,26,23,0.42)'
  ctx.lineWidth = Math.max(1, r * 0.16)
  ctx.stroke()
}
// 金币 + 数字（onDark = 画在暗色背景上，用奶油色 + 墨边保证看得清）
function coinAmount(x, cy, value, size, onDark) {
  const r = size * 0.62
  drawCoin(x + r, cy, r)
  const w = measure(String(value), size, 900, 0, true)
  txtO(String(value), x + r * 2 + 5, cy + size * 0.36, {
    size,
    color: onDark ? '#FFF6E4' : P.ink,
    weight: 900,
    display: true,
    outline: onDark ? P.ink : null,
    lw: onDark ? Math.max(2.5, size * 0.30) : 0
  })
  return r * 2 + 5 + w
}
function coinAmountWidth(value, size) {
  const r = size * 0.62
  return r * 2 + 5 + measure(String(value), size, 900, 0, true)
}
function icon(name, cx, cy, s, color) {
  const lw = Math.max(1.8, s * 0.15)
  ctx.save()
  ctx.strokeStyle = color || P.ink
  ctx.fillStyle = color || P.ink
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const h = s / 2
  switch (name) {
    case 'chevron':
      ctx.beginPath()
      ctx.moveTo(cx + h * 0.28, cy - h * 0.55); ctx.lineTo(cx - h * 0.32, cy); ctx.lineTo(cx + h * 0.28, cy + h * 0.55)
      ctx.stroke(); break
    case 'clock':
      ctx.beginPath(); ctx.arc(cx, cy, h * 0.74, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx, cy - h * 0.40); ctx.lineTo(cx, cy); ctx.lineTo(cx + h * 0.34, cy + h * 0.22); ctx.stroke(); break
    case 'star': star(cx, cy, h * 0.92, color); break
    case 'paw':
      ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.24, h * 0.52, h * 0.42, 0, 0, Math.PI * 2); ctx.fill()
      for (const [dx, dy, r] of [[-0.58, -0.30, 0.22], [0, -0.52, 0.23], [0.58, -0.30, 0.22]]) {
        ctx.beginPath(); ctx.arc(cx + h * dx, cy + h * dy, h * r, 0, Math.PI * 2); ctx.fill()
      }
      break
    case 'leaf':
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.62, cy + h * 0.52)
      ctx.quadraticCurveTo(cx - h * 0.72, cy - h * 0.72, cx + h * 0.62, cy - h * 0.62)
      ctx.quadraticCurveTo(cx + h * 0.42, cy + h * 0.62, cx - h * 0.62, cy + h * 0.52)
      ctx.closePath(); ctx.fill(); break
    case 'key':
      ctx.beginPath(); ctx.arc(cx - h * 0.42, cy, h * 0.34, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.08, cy); ctx.lineTo(cx + h * 0.68, cy)
      ctx.moveTo(cx + h * 0.38, cy); ctx.lineTo(cx + h * 0.38, cy + h * 0.40)
      ctx.moveTo(cx + h * 0.64, cy); ctx.lineTo(cx + h * 0.64, cy + h * 0.30)
      ctx.stroke(); break
    case 'camera':
      ctx.beginPath(); rrect(cx - h * 0.82, cy - h * 0.40, h * 1.64, h * 1.02, h * 0.24); ctx.fill()
      ctx.fillStyle = P.cream
      ctx.beginPath(); ctx.arc(cx, cy + h * 0.12, h * 0.33, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = color || P.ink
      ctx.beginPath(); rrect(cx - h * 0.34, cy - h * 0.70, h * 0.68, h * 0.34, h * 0.1); ctx.fill(); break
    case 'note':
      ctx.beginPath(); ctx.ellipse(cx - h * 0.30, cy + h * 0.46, h * 0.30, h * 0.22, -0.3, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.04, cy + h * 0.46); ctx.lineTo(cx - h * 0.04, cy - h * 0.55)
      ctx.lineTo(cx + h * 0.54, cy - h * 0.68); ctx.lineTo(cx + h * 0.54, cy + h * 0.30)
      ctx.stroke(); break
    case 'speaker':
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.72, cy - h * 0.28); ctx.lineTo(cx - h * 0.34, cy - h * 0.28)
      ctx.lineTo(cx + h * 0.06, cy - h * 0.68); ctx.lineTo(cx + h * 0.06, cy + h * 0.68)
      ctx.lineTo(cx - h * 0.34, cy + h * 0.28); ctx.lineTo(cx - h * 0.72, cy + h * 0.28)
      ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.arc(cx + h * 0.16, cy, h * 0.48, -0.9, 0.9); ctx.stroke(); break
    case 'check':
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.52, cy); ctx.lineTo(cx - h * 0.10, cy + h * 0.44); ctx.lineTo(cx + h * 0.56, cy - h * 0.46)
      ctx.stroke(); break
    case 'cross':
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.42, cy - h * 0.42); ctx.lineTo(cx + h * 0.42, cy + h * 0.42)
      ctx.moveTo(cx + h * 0.42, cy - h * 0.42); ctx.lineTo(cx - h * 0.42, cy + h * 0.42)
      ctx.stroke(); break
    case 'lock':
      ctx.beginPath(); rrect(cx - h * 0.5, cy - h * 0.1, h * 1.0, h * 0.8, h * 0.16); ctx.fill()
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.22, h * 0.34, Math.PI, 0); ctx.stroke(); break
    case 'drop':
      ctx.beginPath()
      ctx.moveTo(cx, cy - h * 0.80)
      ctx.bezierCurveTo(cx + h * 0.58, cy - h * 0.10, cx + h * 0.52, cy + h * 0.62, cx, cy + h * 0.62)
      ctx.bezierCurveTo(cx - h * 0.52, cy + h * 0.62, cx - h * 0.58, cy - h * 0.10, cx, cy - h * 0.80)
      ctx.closePath(); ctx.fill(); break
    case 'folder':
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.88, cy - h * 0.46)
      ctx.lineTo(cx - h * 0.18, cy - h * 0.46)
      ctx.lineTo(cx + h * 0.04, cy - h * 0.22)
      ctx.lineTo(cx + h * 0.88, cy - h * 0.22)
      ctx.lineTo(cx + h * 0.88, cy + h * 0.68)
      ctx.lineTo(cx - h * 0.88, cy + h * 0.68)
      ctx.closePath(); ctx.fill(); break
    case 'bag':
      ctx.beginPath(); rrect(cx - h * 0.72, cy - h * 0.22, h * 1.44, h * 0.95, h * 0.16); ctx.fill()
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.30, h * 0.40, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke()
      break
    case 'calendar':
      rrect(cx - h * 0.86, cy - h * 0.62, h * 1.72, h * 1.44, h * 0.16); ctx.stroke()
      ctx.lineWidth = Math.max(2, s * 0.13)
      ctx.beginPath()
      ctx.moveTo(cx - h * 0.86, cy - h * 0.22); ctx.lineTo(cx + h * 0.86, cy - h * 0.22)
      ctx.moveTo(cx - h * 0.42, cy - h * 0.92); ctx.lineTo(cx - h * 0.42, cy - h * 0.52)
      ctx.moveTo(cx + h * 0.42, cy - h * 0.92); ctx.lineTo(cx + h * 0.42, cy - h * 0.52)
      ctx.stroke()
      ctx.beginPath(); ctx.arc(cx, cy + h * 0.28, h * 0.20, 0, Math.PI * 2); ctx.fill()
      break
    case 'restart': {
      // 圆弧 + 箭头的循环图标
      const rr = h * 0.62
      const a1 = Math.PI * 2.02
      ctx.lineWidth = Math.max(2.6, h * 0.17)
      ctx.beginPath()
      ctx.arc(cx, cy, rr, Math.PI * 0.32, a1)
      ctx.stroke()
      const ex = cx + Math.cos(a1) * rr
      const ey = cy + Math.sin(a1) * rr
      const tx = -Math.sin(a1), ty = Math.cos(a1)
      const nx = Math.cos(a1), ny = Math.sin(a1)
      const s2 = h * 0.42
      ctx.beginPath()
      ctx.moveTo(ex + tx * s2, ey + ty * s2)
      ctx.lineTo(ex + nx * s2 * 0.78, ey + ny * s2 * 0.78)
      ctx.lineTo(ex - nx * s2 * 0.78, ey - ny * s2 * 0.78)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'gear':
      for (let i = 0; i < 8; i++) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate((i / 8) * Math.PI * 2)
        ctx.fillRect(-h * 0.12, -h * 0.95, h * 0.24, h * 0.32)
        ctx.restore()
      }
      ctx.beginPath(); ctx.arc(cx, cy, h * 0.62, 0, Math.PI * 2); ctx.fill()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.beginPath(); ctx.arc(cx, cy, h * 0.26, 0, Math.PI * 2); ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      break
    case 'bulb':
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.16, h * 0.50, 0, Math.PI * 2); ctx.fill()
      ctx.fillRect(cx - h * 0.20, cy + h * 0.30, h * 0.40, h * 0.20)
      ctx.fillRect(cx - h * 0.13, cy + h * 0.55, h * 0.26, h * 0.14)
      ctx.lineWidth = Math.max(1.6, s * 0.10)
      for (const a of [-2.4, -1.9, -1.24, -0.74]) {
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * h * 0.70, cy - h * 0.16 + Math.sin(a) * h * 0.70)
        ctx.lineTo(cx + Math.cos(a) * h * 0.94, cy - h * 0.16 + Math.sin(a) * h * 0.94)
        ctx.stroke()
      }
      break
  }
  ctx.restore()
}

// ---------- 颗粒 ----------
let grainTile = null
function makeGrain() {
  const s = 200
  const cv = document.createElement('canvas')
  cv.width = s; cv.height = s
  const g = cv.getContext('2d')
  const img = g.createImageData(s, s)
  for (let i = 0; i < s * s; i++) {
    const v = 110 + Math.random() * 90
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  grainTile = cv
}

// ---------- 背景 ----------
function drawBackground(dim) {
  const key = bgKeyNow()
  const img = BG[key] || BG.menu
  if (img) {
    drawImgCover(img, cssW, cssH)
  } else {
    if (!bgArt) bgArt = makeBgArt()
    ctx.drawImage(bgArt, 0, 0, cssW, cssH)
  }
  const dark = dim === undefined ? 0.25 : dim
  if (dark > 0) {
    ctx.fillStyle = `rgba(8,3,2,${dark})`
    ctx.fillRect(0, 0, cssW, cssH)
  }
  const rg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.42, 0, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.75)
  rg.addColorStop(0, 'rgba(255,150,90,0.05)')
  rg.addColorStop(1, 'rgba(0,0,0,0.34)')
  ctx.fillStyle = rg
  ctx.fillRect(0, 0, cssW, cssH)
}

function drawPost() {
  if (grainTile) {
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.08
    const pat = ctx.createPattern(grainTile, 'repeat')
    if (pat) {
      ctx.translate(-Math.floor((G.time * 47) % 200), -Math.floor((G.time * 83) % 200))
      ctx.fillStyle = pat
      ctx.fillRect(0, 0, cssW + 200, cssH + 200)
    }
    ctx.restore()
  }
  const g = ctx.createRadialGradient(cssW * 0.5, cssH * 0.46, Math.min(cssW, cssH) * 0.40, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.80)
  g.addColorStop(0, 'rgba(4,1,1,0)')
  g.addColorStop(0.75, 'rgba(4,1,1,0.20)')
  g.addColorStop(1, 'rgba(3,1,1,0.55)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, cssW, cssH)
  // 皮肤的整体色调
  const sk = skinNow()
  if (sk.grade) {
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.fillStyle = sk.grade
    ctx.fillRect(0, 0, cssW, cssH)
    ctx.restore()
  }
}

// ---------- 顶部：退出 / 时间 / 得分 ----------
function drawBackBtn(b) {
  const img = uiImg('back')
  if (img) {
    ctx.save()
    ctx.fillStyle = 'rgba(6,3,2,0.45)'
    rrect(b.x + 3, b.y + 4, b.w, b.h, 10); ctx.fill()
    ctx.restore()
    nineSlice(img, b.x, b.y, b.w, b.h, UI_INSETS.back)
  } else {
    chunky(b.x, b.y, b.w, b.h, 13, { asset: 'secondary' })
    icon('chevron', b.x + b.w * 0.46, b.y + b.h * 0.48, b.h * 0.40, P.ink)
  }
}

function drawTopBar() {
  const lv = G.level
  const e = L.exit
  drawBackBtn(e)
  addHit(e, 'exit')

  const rb = L.restart
  chunky(rb.x, rb.y, rb.w, rb.h, 13, { asset: 'secondary' })
  icon('restart', rb.x + rb.w * 0.5, rb.y + rb.h * 0.5, rb.h * 0.66, P.ink)
  addHit(rb, 'restart')

  const sb = L.setBtn
  chunky(sb.x, sb.y, sb.w, sb.h, 13, { asset: 'secondary' })
  icon('gear', sb.x + sb.w * 0.5, sb.y + sb.h * 0.48, sb.h * 0.44, P.ink)
  addHit(sb, 'settings')

  const tc = L.timeChip
  const tsec = Math.max(0, G.shot ? G.shot.timeLeft : param('shotSeconds'))
  const low = tsec < 6
  chunky(tc.x, tc.y, tc.w, tc.h, 13, {
    c1: low ? P.red1 : P.cream, c2: low ? P.red2 : P.cream2,
    deep: low ? P.redD : P.cream3, outline: low ? P.redOL : P.brown, depth: 4
  })
  icon('clock', tc.x + tc.h * 0.42, tc.y + tc.h * 0.48, tc.h * 0.48, low ? '#FFFFFF' : P.brownD)
  const tstr = String(Math.ceil(tsec))
  txtO(tstr, tc.x + tc.h * 0.78, tc.y + tc.h * 0.68, {
    size: fitSize(tstr, tc.w - tc.h * 1.0, Math.min(22, tc.h * 0.52), 900, true),
    color: low ? '#FFFFFF' : P.ink, display: true, outline: low ? P.redOL : null, lw: 3
  })

  const sc = L.scoreChip
  chunky(sc.x, sc.y, sc.w, sc.h, 13, { c1: P.green1, c2: P.green2, deep: P.greenD, outline: P.greenOL, depth: 4 })
  // 用「分」当单位，不再放金色星星（太像金币）
  const unitTxt = G.lang === 'zh' ? '分' : 'PTS'
  txtO(unitTxt, sc.x + sc.h * 0.46, sc.y + sc.h * 0.60, {
    size: Math.min(G.lang === 'zh' ? 15 : 11, sc.h * 0.40),
    color: '#FFF6E4', display: true, align: 'center', weight: 900, outline: P.greenOL, lw: 2.5
  })
  txtO(String(G.score || 0), sc.x + sc.w - 10, sc.y + sc.h * 0.68, {
    size: fitSize(String(G.score || 0), sc.w * 0.60, Math.min(20, sc.h * 0.50), 900, true),
    color: '#FFFFFF', display: true, align: 'right', outline: P.greenOL, lw: 3
  })

  // 线索总数徽章（跨关卡累计），挂在分数块左上角
  {
    const n = Object.keys(G.clues || {}).filter(k => G.clues[k]).length
    const br = Math.max(9, sc.h * 0.24)
    const bx = sc.x + br + 4
    const by = sc.y + 2
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2)
    ctx.fillStyle = P.red; ctx.fill()
    ctx.strokeStyle = P.paper; ctx.lineWidth = 2; ctx.stroke()
    txtO(String(n), bx, by + br * 0.34, {
      size: br * 1.05, color: '#FFF6E4', display: true, align: 'center', weight: 900
    })
  }

  // 张数进度已经由刻度条显示，这里不再挤一个 1/N
}

// 通关奖励道具
function grantRewards(lv, stars) {
  // 只有考验关给一件随机道具，普通关不给
  const got = []
  const cfg = LEVELS[lv.idx]
  if (cfg && cfg.challenge && stars >= UNLOCK_STARS) {
    const id = ITEM_IDS[Math.floor(Math.random() * ITEM_IDS.length)]
    G.items[id] = (G.items[id] || 0) + 1
    got.push(id)
  }
  lv.rewardItems = got
  return got
}

// 倒液的视觉效果：湿光 + 液滴（画在照片区里，和擦拭的毛边完全两种手感）
function drawPourFx() {
  const p = L.photo
  if (!G.shot || G.shot.finished) return
  if (!G.wet.length && !G.drops.length) return
  ctx.save()
  rrect(p.x, p.y, p.w, p.h, 4)
  ctx.clip()

  for (const w of G.wet) {
    const k = Math.min(1, Math.max(0, w.t / w.max))
    const cx = p.x + w.x * p.w
    const cy = p.y + w.y * p.w
    const r = w.r * p.w * (0.85 + k * 0.55)
    ctx.globalCompositeOperation = 'screen'
    const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r)
    g.addColorStop(0, `rgba(255,244,226,${(0.20 * (1 - k)).toFixed(3)})`)
    g.addColorStop(0.7, `rgba(255,205,150,${(0.10 * (1 - k)).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255,180,120,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = `rgba(255,246,232,${(0.30 * (1 - k)).toFixed(3)})`
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2); ctx.stroke()
  }

  for (const d of G.drops) {
    const a = Math.max(0, d.life / d.max)
    const cx = p.x + d.x * p.w
    const cy = p.y + d.y * p.w
    const rr = Math.max(1.6, p.w * 0.0065)
    ctx.fillStyle = `rgba(255,214,160,${(0.8 * a).toFixed(3)})`
    ctx.beginPath(); ctx.arc(cx, cy, rr * (0.6 + a * 0.5), 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = `rgba(255,252,244,${(0.6 * a).toFixed(3)})`
    ctx.beginPath(); ctx.arc(cx - rr * 0.3, cy - rr * 0.35, rr * 0.36, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

// 剪影骗局：雾里先放一个「看着像别的」的黑影，擦开才发现不是
function decoyShape(kind, cx, cy, s) {
  // 雾是黑的，影子要「亮一点」才看得见 —— 看起来像雾里浮出的形
  ctx.fillStyle = 'rgba(246,234,212,0.30)'
  if (kind === 0) {
    // 卡通猪头
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.10, s * 0.58, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(cx - s * 0.34, cy - s * 0.50, s * 0.15, s * 0.26, -0.45, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(cx + s * 0.34, cy - s * 0.50, s * 0.15, s * 0.26, 0.45, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.06, s * 0.23, s * 0.17, 0, 0, Math.PI * 2); ctx.fill()
  } else if (kind === 1) {
    // 猫头
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.08, s * 0.50, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(cx - s * 0.46, cy - s * 0.28); ctx.lineTo(cx - s * 0.20, cy - s * 0.74); ctx.lineTo(cx - s * 0.04, cy - s * 0.34); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(cx + s * 0.46, cy - s * 0.28); ctx.lineTo(cx + s * 0.20, cy - s * 0.74); ctx.lineTo(cx + s * 0.04, cy - s * 0.34); ctx.closePath(); ctx.fill()
  } else {
    // 鱼
    ctx.beginPath(); ctx.ellipse(cx - s * 0.10, cy, s * 0.52, s * 0.34, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx + s * 0.36, cy)
    ctx.lineTo(cx + s * 0.72, cy - s * 0.28)
    ctx.lineTo(cx + s * 0.72, cy + s * 0.28)
    ctx.closePath(); ctx.fill()
  }
}

function drawSilhouette() {
  const shot = G.shot
  if (!shot || !G.level || shot.answered) return
  const on = G.level.silhouette || (LEVELS[G.level.idx] && LEVELS[G.level.idx].silhouette)
  if (!on) return
  const cov = coverage()
  const fade = 1 - Math.min(1, cov / 0.12)
  if (fade <= 0.02) return
  const p = L.photo
  const s = Math.min(p.w, p.h) * 0.70
  ctx.save()
  rrect(p.x, p.y, p.w, p.h, 4)
  ctx.clip()
  ctx.globalAlpha = fade
  decoyShape((G.level.index + G.level.idx) % 3, p.x + p.w / 2, p.y + p.h / 2, s)

  // 标签：告诉玩家这是剪影，不是真身
  const label = t('silhouette')
  const lsz = Math.max(9.5, Math.min(12, p.w * 0.036))
  const tw = measure(label, lsz, 900) + 26
  const ty = p.y + p.h - 34
  ctx.globalAlpha = fade
  chunky(p.x + p.w / 2 - tw / 2, ty, tw, 24, 12, { asset: 'pill' })
  txtO(label, p.x + p.w / 2, ty + 16, { size: lsz, color: '#2B1A08', align: 'center', weight: 900 })
  ctx.restore()
}

// 倒液模式：照片左上角显示还剩几次倒液
function drawPours() {
  const shot = G.shot
  if (!shot || G.mode !== 'pour' || shot.answered) return
  const n = LEVELS[G.level ? G.level.idx : 0].pours || 2
  const size = Math.min(12, L.photo.w * 0.032)
  const h = Math.max(24, size * 2.2)
  const w = size * 2.6 * n + 14
  const x = L.photo.x + 8
  const y = L.photo.y + 8
  chunky(x, y, w, h, h / 2, {
    c1: P.cream, c2: P.cream2, deep: P.cream3, outline: P.brown, depth: 3, gloss: false
  })
  for (let i = 0; i < n; i++) {
    const cx = x + 8 + size * 1.1 + i * size * 2.6
    const on = i < shot.poursLeft
    icon('drop', cx, y + h / 2, size * 1.5, on ? P.orange2 : 'rgba(107,86,59,0.26)')
  }
}

// ---------- 关卡进度：第几张（pips）+ 星星门槛 ----------
function drawStarMeter() {
  const lv = G.level
  if (!lv) return
  const m = L.meter
  // 每日一图 / 整活模式是临时关卡，张数按它自己来
  const lvl = (lv.daily || lv.fun || lv.tutorial) ? lv : LEVELS[lv.idx]
  const need = starNeeds(lvl)
  const n = lvl.shots
  const results = lv.results || []

  panel(m.x, m.y, m.w, m.h, m.h / 2, {
    c1: 'rgba(255,249,234,0.95)', c2: 'rgba(245,228,194,0.95)', stitch: false
  })

  // 左边：先标「第几关」，再是 1..N 的数字刻度条
  const tagW = Math.min(58, m.w * 0.15)
  const isChal = !!(LEVELS[lv.idx] && LEVELS[lv.idx].challenge) && !lv.daily && !lv.tutorial
  const tagTxt = lv.daily
    ? t('daily')
    : (isChal
      ? t('challenge')
      : (G.lang === 'zh'
        ? t('lvlShort') + (lv.idx + 1) + t('lvlSuffix')
        : t('lvlShort') + ' ' + (lv.idx + 1)))
  txtO(tagTxt, m.x + 12, m.y + m.h / 2 + 0.5, {
    size: Math.min(13, m.h * 0.42), color: isChal ? P.red : P.ink, weight: 900, baseline: 'middle'
  })
  const stripX = m.x + 12 + tagW
  const stripW = Math.max(60, m.w * 0.50 - tagW - 14)
  const stripH = Math.min(24, m.h * 0.62)
  const segW = stripW / n
  const sy0 = m.y + (m.h - stripH) / 2
  ctx.fillStyle = 'rgba(30,26,23,0.10)'
  rrect(stripX, sy0, stripW, stripH, stripH / 2); ctx.fill()
  ctx.strokeStyle = P.ink
  ctx.lineWidth = 2
  rrect(stripX, sy0, stripW, stripH, stripH / 2); ctx.stroke()
  for (let i = 0; i < n; i++) {
    const x = stripX + i * segW
    const res = results[i]
    const cur = i === lv.index && G.phase === 'play'
    if (cur) {
      ctx.fillStyle = P.gold
      rrect(x + 1.5, sy0 + 1.5, Math.max(4, segW - 3), stripH - 3, stripH / 2); ctx.fill()
    } else if (res === 1) {
      ctx.fillStyle = 'rgba(126,140,74,0.50)'
      rrect(x + 1.5, sy0 + 1.5, Math.max(4, segW - 3), stripH - 3, stripH / 2); ctx.fill()
    } else if (res === 0) {
      ctx.fillStyle = 'rgba(142,31,31,0.42)'
      rrect(x + 1.5, sy0 + 1.5, Math.max(4, segW - 3), stripH - 3, stripH / 2); ctx.fill()
    }
    if (i > 0) {
      ctx.strokeStyle = 'rgba(30,26,23,0.28)'
      ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(x, sy0 + 3); ctx.lineTo(x, sy0 + stripH - 3); ctx.stroke()
    }
    txtO(String(i + 1), x + segW / 2, sy0 + stripH / 2 + 0.5, {
      size: Math.min(13, stripH * 0.62), color: P.ink, align: 'center',
      baseline: 'middle', weight: 900, display: true
    })
  }

  // 右边：分数线（扣多少分直接影响几星）
  const innerX = m.x + m.w * 0.54
  const innerW = m.w * 0.44
  const barH = Math.max(8, m.h * 0.28)
  const barY = m.y + (m.h - barH) / 2
  const perfect = perfectScore(lvl, pts())
  const ratio = Math.max(0, Math.min(1, lv.score / perfect))
  const isChalNow = !!(LEVELS[lv.idx] && LEVELS[lv.idx].challenge) && !lv.daily && !lv.tutorial
  const curStars = (isChalNow && lv.failed)
    ? 0
    : Math.min(accStars(lvl, lv.correct), scoreStars(lvl, lv.score, pts()))

  ctx.fillStyle = 'rgba(107,86,59,0.20)'
  rrect(innerX, barY, innerW, barH, barH / 2); ctx.fill()
  if (ratio > 0) {
    ctx.fillStyle = vgrad(barY, barH, [[0, P.green1], [1, P.green2]])
    rrect(innerX, barY, Math.max(barH, innerW * ratio), barH, barH / 2)
    ctx.fill()
  }
  ctx.strokeStyle = 'rgba(107,86,59,0.30)'
  ctx.lineWidth = 1.5
  rrect(innerX, barY, innerW, barH, barH / 2); ctx.stroke()

  const sr = Math.max(6, m.h * 0.26)
  for (let i = 0; i < 3; i++) {
    const sx = innerX + innerW * Math.min(1, STAR_T[i])
    const sy = barY + barH / 2
    if (i < curStars) star(sx, sy, sr, P.gold, P.orangeOL)
    else {
      ctx.beginPath(); ctx.arc(sx, sy, sr * 0.86, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,249,234,0.95)'; ctx.fill()
      ctx.strokeStyle = 'rgba(107,86,59,0.45)'; ctx.lineWidth = 2
      starPath(sx, sy, sr * 0.68); ctx.stroke()
    }
  }
}

// ---------- 核心反馈 ----------
function drawHero() {
  const shot = G.shot
  const r = L.hero
  if (!shot || !G.level) return
  const lvl = LEVELS[G.level.idx]
  const answered = shot.answered
  const ok = answered && shot.gain > 0
  const cov = coverage()
  const potShown = Number.isFinite(G.potDisplay) ? G.potDisplay : 0
  let shown = answered ? shot.gain : Math.max(0, Math.round(potShown))
  if (!Number.isFinite(shown)) shown = 0

  // 颜色只影响「左边那条提示」和文字颜色，面板本身始终是纸色
  // （原来想整块换色，但 paper() 的 fill 会被上面那张纸盖住，导致文字和面板同色看不见）
  let accent = P.green
  let warn = false
  if (answered) {
    accent = ok ? P.green : P.red
  } else if (G.level && (G.level.tutorial || G.level.daily)) {
    accent = P.gold
  } else {
    const remain = Math.max(1, lvl.shots - G.level.index)
    const pj = Math.min(
      accStars(lvl, G.level.correct + remain),
      scoreStars(lvl, G.level.score + potential() * remain, pts())
    )
    if (pj >= 3) accent = P.green
    else if (pj >= 2) accent = P.gold
    else { accent = P.red; warn = true }
  }
  const fill = null
  const textCol = P.ink

  paper(r.x, r.y, r.w, r.h, { sh: 4, lw: 3 })
  // 左侧色条：绿=稳过、金=勉强、红=过不了
  ctx.save()
  ctx.fillStyle = accent
  rrect(r.x + 7, r.y + r.h * 0.20, 6, r.h * 0.60, 3); ctx.fill()
  ctx.restore()

  // 擦光了就没分可得：标题直接说明，数字照样画 0
  const zeroNow = !answered && shown <= 0
  txtO(answered ? (ok ? t('identified') : t('timeout'))
    : (zeroNow ? t('noPoints') : t('potential')),
    r.x + r.w * 0.06, r.y + r.h * 0.33, {
      size: Math.min(11, r.h * 0.18), color: textCol, weight: 800, spacing: 0.6
    })

  const numStr = (ok ? '+' : '') + shown
  const nSize = Math.min(38, r.h * 0.58)
  // 分数放在最后画，保证不会被别的东西盖住
  const drawPts = () => {
    txtO(numStr, r.x + r.w * 0.06, r.y + r.h * 0.88, {
      size: nSize, display: true, color: textCol
    })
    if (G.lang === 'zh' && nSize > 14) {
      const nw = measure(numStr, nSize, 800, 0, true)
      txtO(t('pts'), r.x + r.w * 0.06 + nw + 4, r.y + r.h * 0.88, {
        size: nSize * 0.42, color: textCol, weight: 900
      })
    }
  }

  if (!answered) {
    const barW = r.w * 0.32
    const barX = r.x + r.w - barW - r.w * 0.055
    const barY = r.y + r.h * 0.62
    const barH = Math.max(9, r.h * 0.17)
    txtO(t('developed'), barX, r.y + r.h * 0.30, {
      size: Math.min(10, r.h * 0.17), color: textCol, weight: 800
    })
    ctx.fillStyle = 'rgba(30,26,23,0.22)'
    rrect(barX, barY, barW, barH, barH / 2); ctx.fill()
    ctx.fillStyle = P.red
    rrect(barX, barY, Math.max(barH, barW * cov), barH, barH / 2); ctx.fill()
    ctx.strokeStyle = P.ink
    ctx.lineWidth = 2
    rrect(barX, barY, barW, barH, barH / 2); ctx.stroke()
    txtO(Math.round(cov * 100) + '%', barX + barW, r.y + r.h * 0.30, {
      size: Math.min(13, r.h * 0.22), color: textCol, align: 'right', weight: 900, display: true
    })
  } else {
    icon(ok ? 'check' : 'cross', r.x + r.w - r.h * 0.55, r.y + r.h * 0.5, r.h * 0.40, textCol)
  }

  for (const p of G.pops) {
    const a = Math.max(0, p.life / p.max)
    ctx.save()
    ctx.globalAlpha = a
    if (p.kind === 'clue') {
      // 线索是好事：金色 +1
      txtO(p.txt, p.x, p.y, {
        size: 17, color: P.gold, display: true, outline: P.ink, lw: 5, align: 'center'
      })
    } else {
      txtO('-' + p.v, p.x, p.y, {
        size: 20, color: P.red, display: true, outline: P.paper, lw: 4, align: 'center'
      })
    }
    ctx.restore()
  }

  // 最后再画一次分数：无论前面画了什么，这个数字一定在最上层
  drawPts()
}
// 题目条：照片正上方，一眼就能看到要问什么
function drawQBar() {
  const shot = G.shot
  const r = L.qbar
  if (!shot || !r) return
  const lv = G.level
  const chal = !!(lv && LEVELS[lv.idx] && LEVELS[lv.idx].challenge && !lv.daily && !lv.tutorial)
  const dead = chal && lv.failed
  let text = shot.prompt || t('subjectUnknown')
  if (dead) text = (G.lang === 'zh' ? '挑战失败 · ' : 'TEST FAILED · ') + text
  paper(r.x, r.y, r.w, r.h, { asset: 'pill' })
  const size = fitSize(text, r.w - 28, Math.min(17, r.h * 0.50), 900)
  txtO(text, r.x + r.w / 2, r.y + r.h / 2 + 0.5, {
    size, color: dead ? P.red : P.ink, align: 'center', baseline: 'middle', weight: 900
  })
}

function drawCard() {
  const c = L.card
  paper(c.x, c.y, c.w, c.h, { asset: 'panel' })
}
// 相框盖在照片上（素材中间是透明的）
function drawCardFrame() {
  const c = L.card
  const img = uiImg('photoFrame')
  if (img) {
    nineSlice(img, c.x, c.y, c.w, c.h, UI_INSETS.photoFrame, { hole: true })
  } else {
    const p = L.photo
    ctx.strokeStyle = P.ink
    ctx.lineWidth = 8
    rrect(p.x, p.y, p.w, p.h, 4); ctx.stroke()
  }
}
function drawPhotoArea() {
  const p = L.photo
  const shot = G.shot
  if (!shot) return
  // 剪影模式：还没答之前只给剪影；答完在原位换成真身，尺寸位置完全一致
  if (G.level && G.level.shadow) {
    const showSil = !shot.answered
    const photo = shot.photo
    if (!showSil) {
      if (photo.cut && !photo.cutImg) {
        const imc = new Image()
        imc.onload = () => { photo.cutImg = imc }
        imc.src = photo.cut
      }
    } else if (photo.sil && !photo.silImg) {
      const ims = new Image()
      ims.onload = () => { photo.silImg = ims }
      ims.src = photo.sil
    }
    const src = showSil ? photo.silImg : (photo.cutImg || photo.img)
    ctx.save()
    rrect(p.x, p.y, p.w, p.h, 4)
    ctx.clip()
    ctx.fillStyle = '#F3E8CE'
    ctx.fillRect(p.x, p.y, p.w, p.h)
    const sw = src ? (src.naturalWidth || src.width) : 0
    const sh = src ? (src.naturalHeight || src.height) : 0
    if (sw && sh) {
      // 剪影和真身用同一套「等比装框」算法，所以叠在一起严丝合缝
      const k = Math.min(p.w / sw, p.h / sh) * 0.88
      const dw = sw * k, dh = sh * k
      ctx.drawImage(src, p.x + (p.w - dw) / 2, p.y + (p.h - dh) / 2, dw, dh)
    } else if (showSil) {
      decoyShape((G.level.index + 1) % 3, p.x + p.w / 2, p.y + p.h / 2, Math.min(p.w, p.h) * 0.7)
    }
    ctx.restore()
    ctx.strokeStyle = 'rgba(74,58,40,0.38)'
    ctx.lineWidth = 2
    rrect(p.x, p.y, p.w, p.h, 4); ctx.stroke()
    return
  }
  ctx.save()
  rrect(p.x, p.y, p.w, p.h, 4)
  ctx.clip()
  const fx = (G.level && G.level.filtered && !shot.finished)
    ? 'contrast(1.35) saturate(0.30) brightness(0.94)'
    : null
  if (G.mode === 'safelight' && !shot.finished) {
    // 红光灯：不亮的时候几乎全黑，按住才看到一片暗红
    const lit = G.lamp.on && G.lamp.charge > 0
    ctx.fillStyle = lit ? '#2A0C08' : '#0E0605'
    ctx.fillRect(p.x, p.y, p.w, p.h)
    if (lit && photoCanvas) {
      ctx.save()
      ctx.globalAlpha = 0.92
      ctx.drawImage(photoCanvas, p.x, p.y, p.w, p.h)
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = '#C8301E'
      ctx.fillRect(p.x, p.y, p.w, p.h)
      ctx.restore()
      // 灯芯的光晕
      const g2 = ctx.createRadialGradient(p.x + p.w / 2, p.y + p.h / 2, p.w * 0.2, p.x + p.w / 2, p.y + p.h / 2, p.w * 0.8)
      g2.addColorStop(0, 'rgba(255,80,50,0.14)')
      g2.addColorStop(1, 'rgba(0,0,0,0.55)')
      ctx.fillStyle = g2
      ctx.fillRect(p.x, p.y, p.w, p.h)
    }
    // 电量条
    const bw2 = p.w * 0.42
    const bh2 = Math.max(7, p.w * 0.026)
    const bx2 = p.x + p.w / 2 - bw2 / 2
    const by2 = p.y + p.h * 0.055
    ctx.save()
    ctx.fillStyle = 'rgba(10,5,4,0.72)'
    rrect(bx2, by2, bw2, bh2, bh2 / 2); ctx.fill()
    const ch = Math.max(0, G.lamp.charge)
    if (ch > 0) {
      ctx.fillStyle = ch > 0.35 ? '#E0563C' : '#8E1F1F'
      rrect(bx2 + 1.5, by2 + 1.5, (bw2 - 3) * ch, bh2 - 3, (bh2 - 3) / 2); ctx.fill()
    }
    ctx.strokeStyle = 'rgba(255,224,190,0.55)'
    ctx.lineWidth = 1.5
    rrect(bx2, by2, bw2, bh2, bh2 / 2); ctx.stroke()
    ctx.restore()
  } else if (G.mode === 'puzzle' && !shot.finished) {
    // 拼底片：3x3 打乱，点两块交换位置
    const P2 = G.puzzle
    const pw3 = p.w / 3
    const ph3 = p.h / 3
    for (let slot = 0; slot < 9; slot++) {
      const dx = p.x + (slot % 3) * pw3
      const dy = p.y + Math.floor(slot / 3) * ph3
      const r = P2.rot ? P2.rot[slot] : 0
      ctx.save()
      if (fx) { try { ctx.filter = fx } catch (e) { } }
      ctx.restore()
      if (photoCanvas) {
        const sw = photoCanvas.width / 3
        const sh = photoCanvas.height / 3
        const sx0 = (slot % 3) * sw
        const sy0 = Math.floor(slot / 3) * sh
        ctx.save()
        // 只在本格里画，转歪的那块放大铺满，不留透明缝
        ctx.beginPath(); ctx.rect(dx, dy, pw3, ph3); ctx.clip()
        ctx.translate(dx + pw3 / 2, dy + ph3 / 2)
        ctx.rotate(r * Math.PI / 2)
        if (r === 0) {
          ctx.drawImage(photoCanvas, sx0, sy0, sw, sh, -pw3 / 2, -ph3 / 2, pw3 + 0.5, ph3 + 0.5)
        } else {
          // 歪着的块照样看得见内容（放大一点铺满，不留缝），只是方向不对
          const S = Math.max(pw3, ph3)
          const side = Math.min(sw, sh)
          ctx.drawImage(photoCanvas,
            sx0 + (sw - side) / 2, sy0 + (sh - side) / 2, side, side,
            -S / 2, -S / 2, S, S)
          ctx.fillStyle = 'rgba(24,14,10,0.18)'
          ctx.fillRect(-S / 2, -S / 2, S, S)
        }
        ctx.restore()
      }
      ctx.strokeStyle = 'rgba(20,14,10,0.55)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(dx, dy, pw3, ph3)
      // 还没转正的那块角上点一个小点，方便找

    }
  } else if (G.mode === 'loupe' && !shot.finished) {
    // 放大镜：整张糊着，按住那一圈才清楚（离手就没了，和擦除区分开）
    const blurPx = Math.max(6, p.w * 0.075)
    ctx.save()
    // 答题时整个画面轻微弹一下
    const punch = G.cardPunch || 0
    if (punch > 0) {
      const kk = 1 + Math.sin(punch * Math.PI) * 0.045
      const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2
      ctx.translate(pcx, pcy); ctx.scale(kk, kk); ctx.translate(-pcx, -pcy)
    }
    try { ctx.filter = 'blur(' + blurPx.toFixed(1) + 'px)' } catch (e) { }
    if (photoCanvas) ctx.drawImage(photoCanvas, p.x, p.y, p.w, p.h)
    ctx.restore()
    if (G.loupe && G.loupe.on) {
      const lx = p.x + G.loupe.x * p.w
      const ly = p.y + G.loupe.y * p.w
      const lr = LOUPE_R * p.w
      ctx.save()
      ctx.beginPath()
      ctx.arc(lx, ly, lr, 0, Math.PI * 2)
      ctx.clip()
      if (photoCanvas) ctx.drawImage(photoCanvas, p.x, p.y, p.w, p.h)
      ctx.restore()
      // 手柄：从镜圈右下角斜下来，手指就握在这头
      const ang = Math.PI * 0.25
      const hx0 = lx + Math.cos(ang) * lr * 0.92
      const hy0 = ly + Math.sin(ang) * lr * 0.92
      const hx1 = lx + Math.cos(ang) * lr * (1 + LOUPE_HANDLE)
      const hy1 = ly + Math.sin(ang) * lr * (1 + LOUPE_HANDLE)
      ctx.save()
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(hx1, hy1)
      ctx.strokeStyle = P.ink
      ctx.lineWidth = lr * 0.54
      ctx.stroke()
      ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(hx1, hy1)
      ctx.strokeStyle = '#8C5A2E'
      ctx.lineWidth = lr * 0.38
      ctx.stroke()
      ctx.restore()
      // 镜圈
      ctx.save()
      ctx.beginPath()
      ctx.arc(lx, ly, lr, 0, Math.PI * 2)
      ctx.strokeStyle = P.ink
      ctx.lineWidth = lr * 0.26
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(lx, ly, lr, 0, Math.PI * 2)
      ctx.strokeStyle = '#D9A94A'
      ctx.lineWidth = lr * 0.16
      ctx.stroke()
      // 玻璃高光
      ctx.beginPath()
      ctx.arc(lx, ly, lr * 0.86, Math.PI * 1.05, Math.PI * 1.45)
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = lr * 0.14
      ctx.stroke()
      ctx.restore()
    }
  } else {
    ctx.save()
    if (fx) { try { ctx.filter = fx } catch (e) { } }
    if (photoCanvas) ctx.drawImage(photoCanvas, p.x, p.y, p.w, p.h)
    ctx.restore()
    // 图还没到：直接写「显影中」，别让人看一片灰
    const imgMissing = !(shot.photo && shot.photo.img)
    if (imgMissing) {
      ctx.save()
      ctx.fillStyle = 'rgba(233,223,203,0.94)'
      ctx.fillRect(p.x, p.y, p.w, p.h)
      txtO(t('photoLoading'), p.x + p.w / 2, p.y + p.h / 2, {
        size: Math.max(12, p.w * 0.045), color: 'rgba(40,30,24,0.75)',
        align: 'center', weight: 900
      })
      ctx.globalAlpha = 0.5
      txtO('···', p.x + p.w / 2, p.y + p.h / 2 + p.w * 0.06, {
        size: Math.max(10, p.w * 0.035), color: 'rgba(40,30,24,0.55)',
        align: 'center', weight: 900
      })
      ctx.restore()
    }
    if (!shot.finished && fogCanvas) ctx.drawImage(fogCanvas, p.x, p.y, p.w, p.h)
  }
  // 找到的线索：一枚红色火漆奖章（大小、颜色和原来的圆点一致）
  if (shot.clue && shot.clue.found) {
    const cxp = p.x + shot.clue.x * p.w
    const cyp = p.y + shot.clue.y * p.h
    const R = p.w * 0.045
    ctx.save()
    ctx.translate(cxp, cyp)
    ctx.rotate(-0.18)
    ctx.globalAlpha = 0.92

    // 锯齿边（印章感）
    ctx.fillStyle = 'rgba(142,31,31,0.92)'
    const teeth = 12
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, R * 0.26, 0, Math.PI * 2)
      ctx.fill()
    }
    // 主体
    ctx.beginPath(); ctx.arc(0, 0, R * 0.70, 0, Math.PI * 2); ctx.fill()

    // 内圈
    ctx.strokeStyle = 'rgba(255,240,220,0.88)'
    ctx.lineWidth = Math.max(1.1, p.w * 0.005)
    ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, Math.PI * 2); ctx.stroke()

    // 中间一颗小星
    ctx.fillStyle = 'rgba(255,240,220,0.95)'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = (i % 2 === 0 ? R * 0.42 : R * 0.17)
      const fx = Math.cos(a) * rr
      const fy = Math.sin(a) * rr
      if (i === 0) ctx.moveTo(fx, fy)
      else ctx.lineTo(fx, fy)
    }
    ctx.closePath(); ctx.fill()
    ctx.restore()
  }

  ctx.restore()
  ctx.strokeStyle = 'rgba(74,58,40,0.38)'
  ctx.lineWidth = 2
  rrect(p.x, p.y, p.w, p.h, 4); ctx.stroke()
}
function drawStrip() {
  const s = L.strip
  const shot = G.shot
  const capSize = Math.max(12, Math.min(16, s.w * 0.034))
  const label = shot && shot.answered ? nameText(shot.photo, G.lang) : ''
  if (label) {
    txtO(label, s.x + s.w * 0.012, s.y + s.h * 0.62, {
      size: capSize, color: P.brownD, weight: 800
    })
  }
  if (shot && !shot.answered) drawHintBtns()
}
function drawHintBtns() {
  const shot = G.shot
  if (!shot || !L.hints) return
  ITEM_IDS.forEach((id, i) => {
    const it = ITEMS[i]
    const r = L.hints[i]
    if (!r) return
    const left = G.items[id] || 0
    const usedThisShot = !!(shot.used && shot.used[id])
    const usable = left > 0 && !usedThisShot && !shot.answered
    paper(r.x, r.y, r.w, r.h, { asset: 'pill' })
    ctx.save()
    if (!usable) ctx.globalAlpha = 0.42
    const lbl = it.name[G.lang] || it.name.en
    const num = left + (G.lang === 'zh' ? '个' : '')
    const size = fitSize(lbl + '  ' + num, r.w - 14, Math.min(10.5, r.h * 0.44), 900)
    const lw = measure(lbl, size, 900)
    const nw = measure(num, size, 900)
    const total = lw + 6 + nw
    const sx = r.x + (r.w - total) / 2
    const cy = r.y + r.h / 2 + 0.5
    txtO(lbl, sx, cy, { size, color: P.ink, align: 'left', baseline: 'middle', weight: 900 })
    txtO(num, sx + lw + 6, cy, {
      size, color: P.red, align: 'left', baseline: 'middle', weight: 900, display: true
    })
    ctx.restore()
    if (usable) addHit(r, 'item:' + id)
  })
}

// ---------- 选项：竖屏改成三行大按钮 ----------
function drawOptions() {
  const shot = G.shot
  if (!shot) return
  const rects = optionRects(shot.choices.length)
  for (let i = 0; i < shot.choices.length; i++) {
    const r = rects[i]
    const ch = shot.choices[i]
    const gone = !shot.answered && i === shot.eliminated
    const right = shot.answered && ch.ok
    const wrong = shot.answered && i === shot.picked && !ch.ok
    const alpha = gone ? 0.35 : (shot.answered && !right && !wrong) ? 0.32 : 1
    ctx.save()
    ctx.globalAlpha = alpha

    paper(r.x, r.y, r.w, r.h, { asset: 'secondary' })
    if (right || wrong) {
      ctx.fillStyle = right ? 'rgba(126,140,74,0.62)' : 'rgba(142,31,31,0.62)'
      tornPath(r.x + 3, r.y + 3, r.w - 6, r.h - 6, r.x + r.y, 1.1)
      ctx.fill()
    }

    // 金色圆章：永远是正圆，数字居中
    const rad = Math.max(9, Math.min(r.h * 0.34, r.w * 0.10))
    const bx = r.x + rad + Math.max(9, r.h * 0.16)
    const by = r.y + r.h / 2
    ctx.beginPath(); ctx.arc(bx, by, rad, 0, Math.PI * 2)
    ctx.fillStyle = P.gold; ctx.fill()
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.5; ctx.stroke()
    ctx.beginPath(); ctx.arc(bx, by, rad * 0.76, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(30,26,23,0.30)'; ctx.lineWidth = 1.5; ctx.stroke()
    txtO(String(i + 1), bx, by, {
      size: rad * 1.12, color: P.ink, align: 'center', baseline: 'middle', weight: 900, display: true
    })

    const label = choiceLabel(ch)
    const leftEdge = bx + rad + 10
    const rightEdge = r.x + r.w - 12
    const size = fitSize(label, Math.max(40, rightEdge - leftEdge), Math.min(17, r.h * 0.40), 900)
    txtO(label, (leftEdge + rightEdge) / 2, by, {
      size, color: (right || wrong) ? '#FFF6E2' : P.ink,
      align: 'center', baseline: 'middle', weight: 900
    })

    if (gone) {
      ctx.strokeStyle = P.ink
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      const tw = measure(label, size, 900)
      ctx.beginPath()
      ctx.moveTo((leftEdge + rightEdge) / 2 - tw / 2, by)
      ctx.lineTo((leftEdge + rightEdge) / 2 + tw / 2, by)
      ctx.stroke()
    }
    ctx.restore()
    if (!shot.answered && !gone) addHit(r, 'opt:' + i)
  }
}

function drawStreak() {
  if (!G.streak || G.streak <= 0) return
  // 答完之后左边要显示照片名字，连对徽章就让位
  if (G.shot && G.shot.answered) return
  const m = streakMult()
  const label = '×' + (m % 1 === 0 ? m.toFixed(1) : m.toFixed(2).replace(/0$/, ''))
  const text = `${G.streak} ${t('streak')} ${label}`
  const size = Math.min(11, L.photo.w * 0.030)
  const w = measure(text, size, 900) + 24
  const h = Math.max(24, size * 2.2)
  // 放在问题条右端，完全离开照片画面
  const bar = L.qbar || { x: L.card.x, y: L.card.y - 40, w: L.card.w, h: 34 }
  const x = bar.x + bar.w - w - 4
  const y = bar.y + (bar.h - h) / 2
  const pop = 1 + Math.min(0.12, G.gainPop * 0.12)
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.scale(pop, pop)
  ctx.translate(-(x + w / 2), -(y + h / 2))
  chunky(x, y, w, h, h / 2, { c1: '#FFE08A', c2: P.gold, deep: '#D99A12', outline: '#8A5E08', depth: 3, gloss: false })
  txtO(text, x + w / 2, y + h / 2 + size * 0.36, { size, color: '#4A3208', align: 'center', weight: 900 })
  ctx.restore()
}

function drawGainPop() {
  if (G.gainPop <= 0 || G.lastGain <= 0) return
  const h = L.hero
  if (!h) return
  const a = G.gainPop
  const t2 = 1 - a
  const s = 0.92 + t2 * 0.10
  ctx.save()
  ctx.globalAlpha = a > 0.72 ? Math.min(1, (1 - a) / 0.28) : Math.min(1, a * 1.4)
  ctx.translate(h.x + h.w * 0.26, h.y + h.h * 0.36 - t2 * 18)
  ctx.scale(s, s)
  txtO('+' + G.lastGain, 0, 0, {
    size: 25, color: '#F4F8E6', display: true, align: 'center', outline: P.greenOL, lw: 6
  })
  ctx.restore()
}

// ---------- 标题：全屏美术 + 巨型标题 + 底部彩色按钮 ----------
function drawLogo(cx, cy, maxW) {
  const text = 'DARKROOM'
  const size = fitSize(text, maxW, 200, 900, true)
  const spacing = size * 0.02
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `900 ${size}px ${F_DISPLAY}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px'
  ctx.lineJoin = 'round'
  // 投影
  ctx.fillStyle = 'rgba(6,1,2,0.55)'
  ctx.fillText(text, cx + size * 0.02, cy + size * 0.10)
  // 外层深色描边
  ctx.strokeStyle = '#170708'
  ctx.lineWidth = size * 0.20
  ctx.strokeText(text, cx, cy)
  // 内层奶油描边
  ctx.strokeStyle = '#F7E9CE'
  ctx.lineWidth = size * 0.085
  ctx.strokeText(text, cx, cy)
  // 面：白到暖金的渐变
  const g = ctx.createLinearGradient(0, cy - size * 0.52, 0, cy + size * 0.52)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.5, '#FFF1D6')
  g.addColorStop(1, '#F2C583')
  ctx.fillStyle = g
  ctx.fillText(text, cx, cy)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  ctx.restore()
  return size
}

function drawTitle() {
  const W = cssW, H = cssH
  const cx = W / 2
  const pad = L.pad

  // 顶栏：总星数 / 音乐音效
  let totStars = 0
  {
    const pr = prog()
    for (const k in pr) totStars += pr[k]
  }
  goldStar(pad + 10, pad + 15, 10)
  txtO(totStars + '/' + (LEVELS.length * 3), pad + 24, pad + 20, {
    size: 13, color: 'rgba(255,240,214,0.92)', weight: 900, display: true,
    outline: 'rgba(18,8,2,0.8)', lw: 3
  })

  const r2 = 38
  let bx = W - pad
  const mkTop = (act, painter) => {
    const x = bx - r2
    chunky(x, pad, r2, r2, r2 / 2, { asset: 'round' })
    painter(x, pad, r2)
    addHit({ x, y: pad, w: r2, h: r2 }, act)
    bx = x - 8
  }
  mkTop('settings', (x, y, w) => {
    icon('gear', x + w / 2, y + w / 2, w * 0.44, P.ink)
  })
  mkTop('help', (x, y, w) => {
    txtO('?', x + w / 2, y + w * 0.66, {
      size: w * 0.62, color: P.ink, align: 'center', weight: 900, display: true
    })
  })

  // 标题：用素材包里的标志（报纸剪贴版）
  const logoY = Math.max(pad + r2 + 52, H * 0.185)
  const logoImg = uiImg(titleStyleNow().key)
  let logoW = W - pad * 2.2
  let logoH = logoW * 0.19
  if (logoImg) {
    const iw = logoImg.naturalWidth || logoImg.width
    const ih = logoImg.naturalHeight || logoImg.height
    logoW = W - pad * 1.9
    logoH = logoW * (ih / iw)
    const lx = cx - logoW / 2
    const ly = logoY - logoH * 0.5
    ctx.drawImage(logoImg, lx, ly, logoW, logoH)
  } else {
    const size = fitSize('DARKROOM', W - pad * 2.2 - 78, 128, 900, true)
    txtO('DARKROOM', cx, logoY, {
      size, display: true, align: 'center',
      color: '#FFF6E4', outline: '#26110A', lw: size * 0.17,
      shadow: 'rgba(0,0,0,0.50)', sdx: 0, sdy: size * 0.075,
      spacing: size * 0.03
    })
  }
  const tagSize = Math.max(9.5, Math.min(12.5, W * 0.028))
  txtO(t('tagline'), cx, logoY + logoH * 0.5 + tagSize * 1.6, {
    size: tagSize, color: 'rgba(255,214,160,0.88)', align: 'center', weight: 800, spacing: 1.4
  })

  // 中间：一张贴在墙上的照片
  const printW = Math.min(W * 0.66, 300)
  const primY = H - pad - 36 - 12 - 56 - 26
  const secY = primY - 44 - 66
  const printCy = Math.min(H * 0.50, (logoY + logoH * 0.75 + secY) / 2 + 18)
  const printRect = drawHeroPrint(cx, printCy, printW)

  // 点这张照片直接回到上次的关卡；提示常驻
  {
    addHit(printRect, 'continue')
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 3)
    ctx.save()
    ctx.strokeStyle = `rgba(30,26,23,${(0.35 + pulse * 0.45).toFixed(3)})`
    ctx.lineWidth = 2.5
    ctx.setLineDash([7, 6])
    tornPath(printRect.x - 6, printRect.y - 6, printRect.w + 12, printRect.h + 12, 77, 2)
    ctx.stroke()
    ctx.restore()

    const label = t('tapContinue')
    const lsz = 11.5
    const tw = measure(label, lsz, 900) + 40
    const ty = printRect.y + printRect.h - 16
    chunky(cx - tw / 2, ty, tw, 34, 17, { asset: 'pill' })
    txtO(label, cx, ty + 22, { size: lsz, color: '#2B1A08', align: 'center', weight: 900 })
  }

  // 三个方块按钮：图鉴 / 商店
  const secGap = 8
  const secW = (W - pad * 2 - secGap * 2) / 3
  const secH = 66
  const secs = [
    { act: 'collection', icon: 'folder', label: t('collection') },
    { act: 'shop', icon: 'bag', label: t('shopShort') },
    { act: 'daily', icon: 'calendar', label: t('daily'), badge: !dailyDone() }
  ]
  secs.forEach((s, i) => {
    const x = pad + i * (secW + secGap)
    chunky(x, secY, secW, secH, 12, { asset: 'secondary' })
    icon(s.icon, x + secW / 2, secY + secH * 0.36, 24, P.ink)
    const fs = fitSize(s.label, secW - 20, Math.min(14, 15), 900)
    txtO(s.label, x + secW / 2, secY + secH * 0.76, {
      size: fs, color: P.ink, weight: 900, align: 'center'
    })
    if (s.badge) {
      // 今天还没看的每日一图：右上角点个红点
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 3)
      ctx.beginPath()
      ctx.arc(x + secW - 12, secY + 12, 5 + pulse * 1.5, 0, Math.PI * 2)
      ctx.fillStyle = P.red; ctx.fill()
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.stroke()
    }
    addHit({ x, y: secY, w: secW, h: secH + 6 }, s.act)
  })

  // 主按钮
  const bw = W - pad * 2
  const by = primY
  chunky(pad, by, bw, 56, 16, { asset: 'gold' })
  const ds = fitSize(t('play'), bw * 0.7, Math.min(20, 22), 900)
  txtO(t('play'), cx, by + 28 + ds * 0.36, {
    size: ds, color: '#2B1A08', align: 'center', weight: 900, spacing: 2
  })
  addHit({ x: pad, y: by, w: bw, h: 56 + 10 }, 'levels')

  txtO('v1.0', cx, H - 14, {
    size: 9, color: 'rgba(255,235,205,0.32)', align: 'center', weight: 800
  })

}

// 玩法说明：擦拭 / 倒液 分开讲
function drawHelp() {
  const W = cssW, H = cssH
  const zh = G.lang === 'zh'
  const blocks = zh
    ? [
      { h: t('helpWipe'), lines: ['按住照片拖动，把药雾擦开', '擦得越多，这张得分越低', '认出就松手，按选项作答'] },
      { h: t('helpPour'), lines: ['点一下照片，药水随机溅开一块', '每张只有 2~3 次，倒完就没了', '倒在主体上比多倒更重要'] },
      { h: t('helpLoupe'), lines: ['照片整张是糊的', '按住不放才看清手下那一圈', '看过的范围越大，这张得分越低'] },
      { h: t('helpSafelight'), lines: ['不亮灯的时候照片几乎全黑', '按住才亮起暗房红灯，只见红色一片', '灯有电量，亮得越久这张得分越低'] },
      { h: t('helpPuzzle'), lines: ['照片被切成九块，每块都歪着', '点一块，它就转 90 度', '转到能认出就行，转得越少分越高'] },
      { h: t('helpBoth'), lines: ['答对才得分，答错断连击', '星星要「答对数」和「分数」都够 2 颗才过关', '带红章「挑战」的关：答错一次本关就结束'] }
    ]
    : [
      { h: t('helpWipe'), lines: ['Press and drag to wipe the fog', 'More wiping = lower score', 'Stop when you can tell, then answer'] },
      { h: t('helpPour'), lines: ['Tap once to splash a small patch', 'Only 2-3 pours per photo', 'Where you pour matters more than how much'] },
      { h: t('helpLoupe'), lines: ['The whole print is blurred', 'Hold to see only the circle under your finger', 'The more you scan, the lower the score'] },
      { h: t('helpSafelight'), lines: ['Without the lamp the print is almost black', 'Hold to switch on the safelight — everything turns red', 'The lamp has a charge; longer light, lower score'] },
      { h: t('helpPuzzle'), lines: ['The print is cut into nine tilted pieces', 'Tap a piece to turn it 90 degrees', 'Stop when you can tell — fewer turns, more points'] },
      { h: t('helpBoth'), lines: ['Correct answers score; wrong ones break the streak', 'Stars need both hits and score — 2 to pass', 'Levels marked TEST end on your first wrong answer'] }
    ]
  const lineH = 24
  const headH = 26
  let bodyH = 0
  blocks.forEach(b => { bodyH += headH + b.lines.length * lineH + 8 })
  const pw = Math.min(W - L.pad * 2, 348)
  const ph = 64 + bodyH + 70
  const px = (W - pw) / 2
  const py = Math.max(20, (H - ph) / 2)
  ctx.save()
  ctx.fillStyle = 'rgba(8,4,2,0.70)'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
  panel(px, py, pw, ph, 16)
  txtO(t('helpTitle'), W / 2, py + 40, {
    size: Math.min(21, pw * 0.060), color: P.ink, align: 'center', weight: 900
  })
  let y = py + 66
  const bodySize = Math.min(12.5, pw * 0.036)
  blocks.forEach(b => {
    // 小节标题
    ctx.fillStyle = P.red
    rrect(px + 20, y - headH * 0.62 + 2, 3, headH * 0.62, 1.5); ctx.fill()
    txtO(b.h, px + 30, y, { size: Math.min(13, pw * 0.040), color: P.ink, weight: 900 })
    y += headH
    b.lines.forEach(s => {
      txtO(s, px + 30, y, { size: bodySize, color: 'rgba(30,26,23,0.86)', weight: 800 })
      y += lineH
    })
    y += 8
  })
  const bw = pw - 44
  chunky(px + 22, py + ph - 62, bw, 44, 12, { asset: 'gold' })
  txtO(t('gotIt'), W / 2, py + ph - 62 + 28, {
    size: 15, color: '#2B1A08', align: 'center', weight: 900
  })
}

// 设置：音乐 / 音效 / 语言
function drawSettings() {
  const W = cssW, H = cssH
  const pw = Math.min(W - L.pad * 2, 330)
  const rowH = 50
  const rows = [
    { act: 'set:music', label: t('music'), on: G.music },
    { act: 'set:sound', label: t('sound'), on: G.sound },
    { act: 'set:lang', label: t('langName'), on: null, value: G.lang === 'zh' ? '中文' : 'EN' },
    { act: 'set:legal', label: t('aboutTerms'), on: null, value: '>' },
    { act: 'set:tutorial', label: t('tutorialName'), on: null, value: '>' }
  ]
  const ph = 58 + rowH * rows.length + 66
  const px = (W - pw) / 2
  const py = Math.max(16, (H - ph) / 2)
  ctx.save()
  ctx.fillStyle = 'rgba(8,4,2,0.72)'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
  panel(px, py, pw, ph, 16)
  txtO(t('settings'), W / 2, py + 40, {
    size: Math.min(21, pw * 0.062), color: P.ink, align: 'center', weight: 900
  })
  rows.forEach((rw, i) => {
    const y = py + 54 + i * rowH
    paper(px + 16, y, pw - 32, rowH - 8, { asset: 'pill' })
    txtO(rw.label, px + 34, y + (rowH - 8) / 2 + 5, {
      size: 14, color: P.ink, weight: 900
    })
    const bx = px + pw - 96
    const bw = 62
    const bh = 26
    const by = y + (rowH - 8 - bh) / 2
    if (rw.on === null) {
      txtO(rw.value || '', bx + bw, by + bh / 2 + 5, {
        size: rw.value === '>' ? 18 : 13, color: P.red, align: 'right', weight: 900
      })
    } else {
      ctx.fillStyle = rw.on ? P.green : 'rgba(30,26,23,0.22)'
      rrect(bx, by, bw, bh, bh / 2); ctx.fill()
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4
      rrect(bx, by, bw, bh, bh / 2); ctx.stroke()
      const kx = rw.on ? bx + bw - bh / 2 - 3 : bx + bh / 2 + 3
      ctx.beginPath(); ctx.arc(kx, by + bh / 2, bh / 2 - 4, 0, Math.PI * 2)
      ctx.fillStyle = P.paper; ctx.fill()
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.stroke()
    }
    addHit({ x: px + 16, y, w: pw - 32, h: rowH - 8 }, rw.act)
  })
  const bw2 = pw - 44
  chunky(px + 22, py + ph - 62, bw2, 44, 12, { asset: 'gold' })
  txtO(t('done'), W / 2, py + ph - 62 + 28, {
    size: 15, color: '#2B1A08', align: 'center', weight: 900
  })
  addHit({ x: px + 22, y: py + ph - 62, w: bw2, h: 44 }, 'set:close')
}

// 贴墙上的那张照片：歪一点、贴着胶带、下面手写标签。用的是上次玩的关卡的照片。
function drawHeroPrint(cx, cy, w) {
  const lv = LEVELS[G.lastLevel] || LEVELS[0]
  // 只用已经下载完的照片，避免主界面先空一块
  const loaded = photosIn(lv.cat).filter(p => p.img)
  const pool = loaded.length ? loaded : PHOTOS.filter(p => p.img)
  const photo = pool.length ? pool[Math.floor(G.time / 2.8) % pool.length] : PHOTOS[0]
  const h = w * 0.66
  const capH = 30
  const totalH = h + capH
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.035)

  ctx.fillStyle = 'rgba(0,0,0,0.52)'
  rrect(-w / 2 + 4, -totalH / 2 + 10, w, totalH, 10); ctx.fill()

  ctx.fillStyle = vgrad(-totalH / 2, totalH, [[0, '#FFFBF0'], [1, '#EADCC0']])
  rrect(-w / 2, -totalH / 2, w, totalH, 10); ctx.fill()
  ctx.strokeStyle = P.brown; ctx.lineWidth = 4; ctx.lineJoin = 'round'
  rrect(-w / 2, -totalH / 2, w, totalH, 10); ctx.stroke()

  const px = -w / 2 + 11
  const py = -totalH / 2 + 11
  const pw = w - 22
  const ph = h - 8
  ctx.save()
  rrect(px, py, pw, ph, 4); ctx.clip()
  try { ctx.drawImage(thumbFor(photo), px, py, pw, ph) } catch (e) { }
  ctx.restore()
  ctx.strokeStyle = 'rgba(74,58,40,0.30)'; ctx.lineWidth = 1.5
  rrect(px, py, pw, ph, 4); ctx.stroke()

  txtO(nameText(photo, G.lang), 0, py + ph + capH * 0.62, {
    size: Math.max(11, Math.min(15, w * 0.052)), color: 'rgba(58,44,30,0.75)',
    align: 'center', weight: 800
  })

  ctx.fillStyle = 'rgba(255,240,200,0.55)'
  ctx.strokeStyle = 'rgba(190,170,130,0.5)'
  ctx.lineWidth = 1
  for (const dx of [-w * 0.30, w * 0.30]) {
    ctx.save()
    ctx.translate(dx, -totalH / 2 + 2)
    ctx.rotate(dx < 0 ? -0.12 : 0.12)
    ctx.fillRect(-w * 0.13, -9, w * 0.26, 18)
    ctx.strokeRect(-w * 0.13, -9, w * 0.26, 18)
    ctx.restore()
  }
  ctx.restore()
  // 旋转后取一个够用的包围盒当点击区
  const pad2 = 10
  return { x: cx - w / 2 - pad2, y: cy - totalH / 2 - pad2, w: w + pad2 * 2, h: totalH + pad2 * 2 }
}

// 标题页的关卡路径预览（竖排折线）
function drawPathStrip(top) {
  const W = cssW
  const n = LEVELS.length
  const cx = W / 2
  const spanX = Math.min(W * 0.30, 120)
  const rowH = Math.min(30, (cssH * 0.16) / n)
  const r = 9
  let prev = null
  for (let i = 0; i < n; i++) {
    const x = cx + (i % 2 === 0 ? -spanX : spanX) * 0.6
    const y = top + i * rowH
    if (prev) {
      ctx.save()
      ctx.setLineDash([4, 5])
      ctx.strokeStyle = 'rgba(255,215,160,0.30)'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(x, y); ctx.stroke()
      ctx.restore()
    }
    const open = isUnlocked(i)
    const st = G.progress[LEVELS[i].id] || 0
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = open ? P.orange2 : 'rgba(90,73,54,0.85)'
    ctx.fill()
    ctx.strokeStyle = open ? P.orangeOL : 'rgba(30,20,10,0.9)'
    ctx.lineWidth = 2
    ctx.stroke()
    if (!open) icon('lock', x, y, r * 1.3, 'rgba(255,235,205,0.55)')
    else if (st > 0) star(x, y, r * 0.72, P.gold)
    else txtO(String(i + 1), x, y + r * 0.44, {
      size: r * 1.0, color: '#FFFFFF', display: true, align: 'center', outline: P.orangeOL, lw: 2
    })
    prev = { x, y }
  }
}

// ---------- 选关：胶片带 + 奖章节点 ----------
// 把节点之间的二次曲线采样成折线，才能沿着它铺齿孔
function samplePath(pts, step) {
  const out = []
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const cxp = a.x
    const cyp = (a.y + b.y) / 2
    const n = Math.max(10, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 0; k < n; k++) {
      const t = k / n
      const u = 1 - t
      out.push({
        x: u * u * a.x + 2 * u * t * cxp + t * t * b.x,
        y: u * u * a.y + 2 * u * t * cyp + t * t * b.y
      })
    }
  }
  if (pts.length) out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y })
  return out
}

function strokePoly(poly) {
  ctx.beginPath()
  ctx.moveTo(poly[0].x, poly[0].y)
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y)
}

function drawFilmPath(pts, width) {
  if (pts.length < 2) return
  const poly = samplePath(pts, 8)
  if (poly.length < 2) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // 墨边 → 纸带
  strokePoly(poly); ctx.strokeStyle = P.ink; ctx.lineWidth = width + 5; ctx.stroke()
  strokePoly(poly); ctx.strokeStyle = P.paper; ctx.lineWidth = width; ctx.stroke()
  // 齿孔：沿路径每隔一段，在两侧各打一个小方块
  const stepLen = 22
  let acc = 0
  const pr = width * 0.15
  const off = width * 0.30
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    acc += d
    if (acc < stepLen || d < 0.0001) continue
    acc = 0
    const nx = -(b.y - a.y) / d
    const ny = (b.x - a.x) / d
    for (const s of [-1, 1]) {
      ctx.fillStyle = P.ink
      const cxp = b.x + nx * off * s
      const cyp = b.y + ny * off * s
      ctx.save()
      ctx.translate(cxp, cyp)
      ctx.rotate(Math.atan2(ny, nx))
      rrect(-pr, -pr * 0.72, pr * 2, pr * 1.44, pr * 0.4)
      ctx.fill()
      ctx.restore()
    }
  }
  // 中间虚线缝线
  strokePoly(poly)
  ctx.setLineDash([2, 10])
  ctx.strokeStyle = 'rgba(30,26,23,0.35)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}
// 选关：一长条往下滑，不分页
const ROW_H = 76
const LV_TOP = 216
function levelContentH() { return LV_TOP + (LEVELS.length - 1) * ROW_H + 130 }
function levelNodes() {
  const W = cssW
  const dx = Math.min(W * 0.24, 92)
  const cx = W / 2
  return LEVELS.map((_, i) => ({
    x: cx + (i % 2 === 0 ? -dx : dx),
    y: LV_TOP + i * ROW_H,
    idx: i
  }))
}
function lvViewRect() {
  const H = cssH
  const top = 152
  const bot = H - L.pad - 58
  return { top, h: Math.max(120, bot - top) }
}
function clampLvScroll() {
  const v = lvViewRect()
  const max = Math.max(0, levelContentH() - v.h)
  G.lvScroll = Math.max(0, Math.min(max, G.lvScroll || 0))
  return max
}
function nodeRadius() { return Math.min(30, Math.max(20, cssW * 0.060)) }

function drawLevelNode(p, i, open, stars, current) {
  const R = nodeRadius()
  const isChal = !!LEVELS[i].challenge
  const img = UI.medal
  if (img) {
    ctx.save()
    if (!open) ctx.globalAlpha = 0.5
    ctx.drawImage(img, p.x - R * 1.10, p.y - R * 1.04, R * 2.20, R * 2.12)
    // 考验关：把金圈压成红圈
    if (isChal) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.beginPath()
      ctx.arc(p.x, p.y, R * 0.84, 0, Math.PI * 2)
      ctx.strokeStyle = '#C23A2C'
      ctx.lineWidth = R * 0.40
      ctx.stroke()
    }
    ctx.restore()
  } else {
    ctx.fillStyle = 'rgba(8,3,2,0.5)'
    ctx.beginPath(); ctx.ellipse(p.x, p.y + R * 0.52 + 6, R * 0.98, R * 0.44, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2)
    ctx.fillStyle = open ? (isChal ? '#C23A2C' : P.gold) : '#9C8A72'; ctx.fill()
    ctx.strokeStyle = P.ink; ctx.lineWidth = 3; ctx.stroke()
  }

  // 中间盖一块纸：开了显示关卡号，没开显示锁
  ctx.beginPath()
  ctx.arc(p.x, p.y, R * 0.60, 0, Math.PI * 2)
  ctx.fillStyle = open ? P.paper : '#B9A98C'
  ctx.fill()
  ctx.strokeStyle = P.ink
  ctx.lineWidth = 2.5
  ctx.stroke()
  if (!open) icon('lock', p.x, p.y - R * 0.02, R * 0.80, P.ink)
  else txtO(String(i + 1), p.x, p.y + R * 0.30, {
    size: R * 1.00, color: P.ink, display: true, align: 'center'
  })

  if (current) {
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 3)
    ctx.save()
    // 外圈金色柔光
    ctx.beginPath()
    ctx.arc(p.x, p.y, R + 15 + pulse * 3, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(216,167,60,${(0.20 + pulse * 0.26).toFixed(3)})`
    ctx.lineWidth = 12
    ctx.stroke()
    // 旋转的虚线环
    ctx.beginPath()
    ctx.arc(p.x, p.y, R + 10 + pulse * 2.5, 0, Math.PI * 2)
    ctx.setLineDash([11, 7])
    ctx.lineDashOffset = -((G.time * 42) % 36)
    ctx.strokeStyle = `rgba(255,216,130,${(0.78 + pulse * 0.22).toFixed(3)})`
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.restore()
  }

  const sr = Math.max(5.5, R * 0.22)
  for (let s = 0; s < 3; s++) {
    const sx = p.x + (s - 1) * sr * 2.4
    const sy = p.y - R * 1.06 - sr * 0.6
    if (s < stars) star(sx, sy, sr, P.gold, P.ink)
    else { ctx.strokeStyle = 'rgba(240,228,200,0.55)'; ctx.lineWidth = 2; starPath(sx, sy, sr); ctx.stroke() }
  }
  txtO(nameOfLevel(i), p.x, p.y - R - sr * 3.1, {
    size: Math.max(10, Math.min(12.5, R * 0.38)), color: P.paper,
    align: 'center', weight: 900, outline: P.ink, lw: 3.6
  })
}
function nameOfLevel(i) {
  const lv = LEVELS[i]
  return lv.name[G.lang] || lv.name.en
}

function drawLevels() {
  const W = cssW, H = cssH
  const b = L.lvBack
  drawBackBtn(b)
  addHit(b, 'title')

  const titleSize = Math.min(22, W * 0.058)
  txtO(t('levels'), W / 2, 44, {
    size: titleSize, color: '#FFE9C4', display: true, align: 'center',
    outline: 'rgba(24,10,3,0.75)', lw: 5, spacing: titleSize * 0.04
  })
  let totStars = 0
  const pr = prog()
  for (const k in pr) totStars += pr[k]
  star(W / 2 - 30, 64, 8, P.gold, P.orangeOL)
  txtO(totStars + '/' + (LEVELS.length * 3), W / 2 - 16, 68, {
    size: 13, color: 'rgba(255,238,210,0.9)', weight: 900, display: true
  })

  // 模式切换：擦拭 / 倒液
  const tabH = 30
  const tabY = 78
  const modeList = [
    { id: 'wipe', label: t('modeWipe') },
    { id: 'pour', label: t('modePour') },
    { id: 'loupe', label: t('modeLoupe') },
    { id: 'safelight', label: t('modeSafelight') },
    { id: 'puzzle', label: t('modePuzzle') }
  ]
  const tabGap2 = 6
  const tabW = Math.min(108, (W - L.pad * 2 - 46 - tabGap2 * 2) / 3)
  const rowY = [tabY, tabY + tabH + 7]
  const rowLayout = [[0, 1, 2], [3, 4]]
  rowLayout.forEach((row, ri) => {
    const rw = row.length * tabW + (row.length - 1) * tabGap2
    const rx0 = (W - 44) / 2 - rw / 2
    row.forEach((mi, ci) => {
      const tb = modeList[mi]
      if (!tb) return
      const x = rx0 + ci * (tabW + tabGap2)
      const y = rowY[ri]
      const on = G.mode === tb.id
      const open = modeUnlocked(tb.id)
      if (open) {
        chunky(x, y, tabW, tabH, tabH / 2, on ? { asset: 'tab', fill: P.gold } : { asset: 'tab' })
      } else {
        ctx.save()
        ctx.globalAlpha = 0.55
        chunky(x, y, tabW, tabH, tabH / 2, { asset: 'tab' })
        ctx.restore()
      }
      const fs = fitSize(tb.label, tabW * 0.82, 13, 900)
      txtO(tb.label, x + tabW / 2, y + tabH / 2 + fs * 0.36, {
        size: fs, color: open ? P.ink : 'rgba(30,26,23,0.55)', align: 'center', weight: 900
      })
      if (!open) {
        // 锁
        const lx = x + tabW - 12
        const ly = y + tabH / 2
        const lr = tabH * 0.19
        ctx.save()
        ctx.fillStyle = 'rgba(142,31,31,0.92)'
        rrect(lx - lr * 1.15, ly - lr * 0.15, lr * 2.3, lr * 1.9, lr * 0.45); ctx.fill()
        ctx.strokeStyle = 'rgba(255,240,220,0.85)'
        ctx.lineWidth = Math.max(1.4, lr * 0.42)
        ctx.beginPath()
        ctx.arc(lx, ly - lr * 0.15, lr * 0.72, Math.PI, 0)
        ctx.stroke()
        ctx.restore()
      }
      addHit({ x, y, w: tabW, h: tabH }, 'mode:' + tb.id)
    })
  })

  // 模式旁边的玩法说明
  const qb = 32
  const qx = W - L.pad - qb
  const qy = rowY[1] + (tabH - qb) / 2
  chunky(qx, qy, qb, qb, qb / 2, { asset: 'round' })
  txtO('?', qx + qb / 2, qy + qb * 0.68, {
    size: qb * 0.66, color: P.ink, align: 'center', weight: 900, display: true
  })
  addHit({ x: qx, y: qy, w: qb, h: qb }, 'help')

  // 案卷记录：当前这关的一行剧情
  let curLv = LEVELS.length - 1
  for (let i = 0; i < LEVELS.length; i++) {
    if (isUnlocked(i) && (prog()[LEVELS[i].id] || 0) < 3) { curLv = i; break }
  }
  {
    const lv0 = LEVELS[curLv]
    const st = lv0.story ? (lv0.story[G.lang] || lv0.story.en) : ''
    const sx0 = L.pad
    const sw0 = W - L.pad * 2
    const sy0 = H - L.pad - 48
    const sh0 = 48
    // 案卷条：素材里的奶油色撕纸横条
    const narImg = uiImg('narrative')
    if (narImg) {
      ctx.save()
      ctx.fillStyle = 'rgba(6,3,2,0.45)'
      rrect(sx0 + 3, sy0 + 4, sw0, sh0, 8); ctx.fill()
      ctx.restore()
      nineSlice(narImg, sx0, sy0, sw0, sh0, UI_INSETS.narrative)
    } else {
      paper(sx0, sy0, sw0, sh0, { asset: 'pill' })
    }
    const capSize = Math.min(11.5, sh0 * 0.26)
    txtO((G.lang === 'zh' ? t('lvlShort') + (curLv + 1) + t('lvlSuffix') : 'LV ' + (curLv + 1)) +
      ' · ' + (lv0.name[G.lang] || lv0.name.en),
      sx0 + 14, sy0 + sh0 * 0.40, {
        size: capSize, color: P.ink, weight: 900
      })
    if (st) {
      txtO(st, sx0 + 14, sy0 + sh0 * 0.76, {
        size: fitSize(st, sw0 - 28, Math.min(10.5, sh0 * 0.24), 800),
        color: 'rgba(30,26,23,0.72)', weight: 800
      })
    }
  }

  // 滑动区域：页签下面到案卷条上面
  const vr = lvViewRect()
  const maxScroll = clampLvScroll()
  const sc = G.lvScroll || 0
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, vr.top, W, vr.h)
  ctx.clip()
  const pts = levelNodes().map(p => ({ x: p.x, y: p.y - sc, idx: p.idx }))
  // 胶片带
  drawFilmPath(pts, Math.max(26, nodeRadius() * 0.86))

  const curIdx = currentLevelIdx()

  pts.forEach((p) => {
    const i = p.idx
    const lv = LEVELS[i]
    if (!lv) return
    if (p.y < vr.top - 120 || p.y > vr.top + vr.h + 120) return
    drawLevelNode(p, i, isUnlocked(i), prog()[lv.id] || 0, i === curIdx)
    const R = nodeRadius()
    if (isUnlocked(i)) {
      addHit({ x: p.x - R - 10, y: p.y - R - 12, w: (R + 10) * 2, h: (R + 10) * 2 + 30 }, 'level:' + i)
    }
  })
  ctx.restore()

  // 滚动条
  if (maxScroll > 0) {
    const trackX = W - 7
    const trackH = vr.h - 16
    const trackY = vr.top + 8
    ctx.save()
    ctx.fillStyle = 'rgba(20,12,8,0.45)'
    rrect(trackX - 2, trackY, 4, trackH, 2); ctx.fill()
    const thumbH = Math.max(30, trackH * (vr.h / levelContentH()))
    const thumbY = trackY + (trackH - thumbH) * (sc / maxScroll)
    ctx.fillStyle = 'rgba(255,225,190,0.62)'
    rrect(trackX - 2.5, thumbY, 5, thumbH, 2.5); ctx.fill()
    ctx.restore()
  }

  // 提示条（点锁定模式时冒一句）
  if (G.toast && G.time < G.toast.until) {
    const a2 = Math.min(1, (G.toast.until - G.time) / 0.4)
    ctx.save()
    ctx.globalAlpha = a2
    const tw = Math.min(W - L.pad * 2, measure(G.toast.msg, 12, 900) + 36)
    const tx = W / 2 - tw / 2
    const ty = vr.top + 6
    paper(tx, ty, tw, 34, { asset: 'pill', sh: 3 })
    txtO(G.toast.msg, W / 2, ty + 22, {
      size: 12, color: P.red, align: 'center', weight: 900
    })
    ctx.restore()
  }
}

// ---------- 结算 ----------
// 案卷卡：第一次达标通关时弹，用拍立得白框
function drawCasefile() {
  const W = cssW, H = cssH
  const lv = G.level
  if (!lv) { setPhase('levelresult'); return }
  const meta = LEVELS[lv.idx]
  const zh = G.lang === 'zh'
  const story = meta.story ? (meta.story[G.lang] || meta.story.en) : ''
  const pW = Math.min(W - L.pad * 2, 360)
  const pH = Math.min(H * 0.62, 330)
  const pX = (W - pW) / 2
  const pY = (H - pH) / 2

  ctx.save()
  ctx.fillStyle = 'rgba(6,3,2,0.68)'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  const img = uiImg('polaroid')
  if (img) {
    ctx.save()
    ctx.fillStyle = 'rgba(4,2,1,0.55)'
    rrect(pX + 6, pY + 8, pW, pH, 14); ctx.fill()
    ctx.restore()
    nineSlice(img, pX, pY, pW, pH, UI_INSETS.polaroid)
  } else {
    panel(pX, pY, pW, pH, 18)
  }

  // 内圈深色板的范围（避开白纸边和胶带）
  const ix = pX + pW * 0.20
  const iw = pW * 0.60
  const iy = pY + pH * 0.17

  // 标题压在内侧深色板左上
  txtO(t('caseFile'), ix + 16, iy + 26, {
    size: Math.min(19, pW * 0.055), color: P.gold, weight: 900, spacing: 1.5
  })
  const vol = (zh ? '第 ' : 'VOL. ') + (lv.idx + 1) + (zh ? ' 卷' : '')
  txtO(vol + ' · ' + (meta.name[G.lang] || meta.name.en), ix + 16, iy + 48, {
    size: Math.min(12.5, pW * 0.036), color: 'rgba(255,246,228,0.80)', weight: 900
  })
  ctx.strokeStyle = 'rgba(216,167,60,0.55)'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(ix + 16, iy + 60); ctx.lineTo(ix + iw - 16, iy + 60); ctx.stroke()

  // 正文
  const bodySize = Math.min(14, pW * 0.041)
  const lines = wrapTutor(story, iw - 32, bodySize, 5)
  lines.forEach((ln, k) => {
    txtO(ln, ix + 16, iy + 90 + k * (bodySize + 9), {
      size: bodySize, color: '#FFF6E4', weight: 800
    })
  })

  // 归档信息 + 印章
  const infoY = pY + pH - 96
  txtO((zh ? '归档 ' : 'FILED ') + lv.shots + (zh ? ' 张 · 编号 INV-' : ' prints · NO. INV-') +
    String(lv.idx + 1).padStart(2, '0'), ix + 16, infoY, {
    size: Math.min(10.5, pW * 0.031), color: 'rgba(255,246,228,0.55)', weight: 800
  })
  ctx.save()
  ctx.translate(ix + iw - 46, infoY - 8)
  ctx.rotate(-0.20)
  ctx.strokeStyle = 'rgba(214,80,70,0.85)'
  ctx.lineWidth = 2.5
  rrect(-40, -15, 80, 30, 5); ctx.stroke()
  txtO(zh ? '已归档' : 'FILED', 0, 5, {
    size: 12.5, color: 'rgba(226,96,84,0.95)', align: 'center', weight: 900
  })
  ctx.restore()

  const bw = iw - 32
  const bx = ix + 16
  const by = pY + pH - 78
  chunky(bx, by, bw, 48, 13, { asset: 'gold' })
  txtO(t('cont'), bx + bw / 2, by + 30, {
    size: 16, color: '#2B1A08', align: 'center', weight: 900
  })
  addHit({ x: bx, y: by, w: bw, h: 48 }, 'case:next')
}

function drawLevelResult() {
  const W = cssW, H = cssH
  const cx = W / 2
  const lv = G.level
  const stars = G.lastStars
  const passed = stars >= UNLOCK_STARS
  // 淡入 + 金币数字滚动
  const rt = G.resultT === undefined ? 1 : G.resultT
  const easeOut = 1 - Math.pow(1 - rt, 3)
  ctx.save()
  ctx.globalAlpha = Math.min(1, 0.25 + easeOut * 0.75)

  const pW = Math.min(W - L.pad * 2, 400)
  const pH = Math.min(H * 0.76, 400)
  const pX = (W - pW) / 2
  const pY = (H - pH) / 2
  // 竖直节奏：全部按面板内偏移算，避免元素互相压住
  const yTitle = pY + 40
  const yStars = pY + 112
  const yScore = pY + 178
  const yCoin = pY + 214
  const yStatL = pY + 248
  const yStatV = pY + 278
  const yItems = pY + 310
  const btnY = pY + pH - 78
  panel(pX, pY, pW, pH, 24)

  const headSize = Math.min(22, W * 0.056)
  txtO(passed ? t('cleared') : t('failed'), cx, yTitle, {
    size: headSize, display: true, align: 'center',
    color: passed ? P.greenDeep : P.redDark
  })

  const sr = Math.min(26, pW * 0.075)
  for (let s2 = 0; s2 < 3; s2++) {
    const sx = cx + (s2 - 1) * sr * 2.6
    const on = s2 < stars
    const pop = on ? 1 + Math.max(0, 0.35 - Math.abs((G.time % 1.2) - 0.2 - s2 * 0.18)) : 1
    ctx.save()
    ctx.translate(sx, yStars)
    ctx.scale(pop, pop)
    if (on) goldStar(0, 0, sr)
    else { ctx.strokeStyle = 'rgba(30,26,23,0.30)'; ctx.lineWidth = 3; starPath(0, 0, sr); ctx.stroke() }
    ctx.restore()
  }

  const bigS = Math.min(52, W * 0.13, pH * 0.16)
  txtO(String(G.score || 0), cx, yScore, {
    size: bigS, display: true, align: 'center', color: '#FFFFFF', outline: P.ink, lw: Math.max(4, bigS * 0.14)
  })

  // 拿到的金币（放大 + 加纸片底衬，更显眼）
  if (lv.rewardFilm) {
    const cs = Math.min(22, pW * 0.062)
    // 金币数字从 0 滚上去
    const shown3 = Math.round(lv.rewardFilm * Math.min(1, Math.max(0, (rt - 0.25) / 0.55)))
    const txt = '+' + shown3
    const cwid = coinAmountWidth('+' + lv.rewardFilm, cs)
    const lblSize = Math.min(15, pW * 0.045)
    const lw2 = measure(t('reward'), lblSize, 900)
    const gap2 = 10
    const total = lw2 + gap2 + cwid
    const sx2 = cx - total / 2
    const chipH = cs * 2.0
    const chipCy = yCoin - cs * 0.34
    paper(sx2 - 16, chipCy - chipH / 2, total + 32, chipH, { asset: 'pill', sh: 3 })
    txtO(t('reward'), sx2, chipCy + lblSize * 0.36, {
      size: lblSize, color: P.red, weight: 900
    })
    coinAmount(sx2 + lw2 + gap2, chipCy, txt, cs)
    // 收到金币时往上飞的小金币
    if (rt > 0.25 && rt < 0.95) {
      const k = (rt - 0.25) / 0.7
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.34
        const d = 26 + k * 46
        ctx.save()
        ctx.globalAlpha = (1 - k) * 0.9
        drawCoin(cx + Math.cos(a) * d, chipCy + Math.sin(a) * d * 0.9, cs * 0.30)
        ctx.restore()
      }
    }
  }

  const statSize = Math.min(10, pW * 0.030)
  const valSize = Math.min(20, pW * 0.058)
  const stats = [
    [t('correct'), lv.correct + '/' + lv.shots],
    [t('total'), String(G.totalScore || 0)]
  ]
  stats.forEach((st, k) => {
    const x = cx + (k === 0 ? -1 : 1) * pW * 0.22
    txtO(st[0], x, yStatL, { size: statSize, color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900 })
    txtO(st[1], x, yStatV, { size: valSize, color: P.ink, align: 'center', display: true })
  })

  // 道具奖励（同样的合并成 ×N）
  if (lv.rewardItems && lv.rewardItems.length) {
    const counts = {}
    for (const id of lv.rewardItems) counts[id] = (counts[id] || 0) + 1
    const parts = Object.keys(counts).map(id => {
      const it = ITEMS.find(x => x.id === id)
      const nm = it ? (it.name[G.lang] || it.name.en) : id
      return nm + '×' + counts[id]
    })
    txtO(t('reward') + ' ' + parts.join('  '), cx, yItems, {
      size: Math.min(12.5, pW * 0.038), color: P.red, align: 'center', weight: 900
    })
  }

  // 返回在左，主按钮在右
  const bw = Math.min((pW * 0.86 - 10) / 2, 152)
  const bxBack = cx - bw - 5
  const bxMain = cx + 5

  chunky(bxBack, btnY, bw, 54, 16, { asset: 'secondary' })
  const bs2 = fitSize(t('back'), bw * 0.8, Math.min(18, 22), 900)
  txtO(t('back'), bxBack + bw / 2, btnY + 54 / 2 + bs2 * 0.36, {
    size: bs2, color: P.ink, align: 'center', weight: 900
  })
  addHit({ x: bxBack, y: btnY, w: bw, h: 54 }, 'levels')

  const btnLabel = passed ? t('next') : t('retry')
  chunky(bxMain, btnY, bw, 54, 16, { asset: passed ? 'gold' : 'secondary' })
  const as = fitSize(btnLabel, bw * 0.8, Math.min(18, 22), 900)
  txtO(btnLabel, bxMain + bw / 2, btnY + 54 / 2 + as * 0.36, {
    size: as, color: P.ink, align: 'center', weight: 900
  })
  addHit({ x: bxMain, y: btnY, w: bw, h: 54 }, passed ? 'nextlevel' : 'retry')
  ctx.restore()
}

// ---------- 暗房小铺：相纸皮肤 + 道具次数 ----------
function drawShop() {
  const W = cssW, H = cssH
  const pad = L.pad
  const b = L.lvBack
  drawBackBtn(b)
  addHit(b, 'title')

  const titleSize = Math.min(20, W * 0.052)
  txtO(t('shop'), W / 2, 44, {
    size: titleSize, color: P.paper, align: 'center', weight: 900, outline: P.ink, lw: 4.5
  })
  // 金币图标 + 数量（代替「底片」两个字）
  {
    const cs = 15
    const cwid = coinAmountWidth(G.film || 0, cs)
    coinAmount((W - cwid) / 2, 62, G.film || 0, cs, true)
  }

  const rowW = W - pad * 2
  const gap = 8

  // 分类页签：相纸 / 道具
  const tabH = 36
  const tabY = 74
  const tabW = (rowW - 10) / 2
  const tabs = [
    { id: 'skin', label: t('tabSkins') },
    { id: 'item', label: t('tabItems') }
  ]
  tabs.forEach((tb, k) => {
    const x = pad + k * (tabW + 10)
    const on = G.shopTab === tb.id
    chunky(x, tabY, tabW, tabH, tabH / 2, on
      ? { asset: 'tab', fill: P.gold }
      : { asset: 'tab' })
    const fs2 = fitSize(tb.label, tabW * 0.8, 14, 900)
    txtO(tb.label, x + tabW / 2, tabY + tabH / 2 + fs2 * 0.36, {
      size: fs2, color: P.ink, align: 'center', weight: 900
    })
    addHit({ x, y: tabY, w: tabW, h: tabH }, 'shoptab:' + tb.id)
  })

  const top = tabY + tabH + 14
  const avail = H - top - 34
  let y = top

  if (G.shopTab === 'item') {
    const itemH = Math.min(84, Math.max(52, avail / ITEMS.length - gap))
    ITEMS.forEach(it => {
      const have = G.items[it.id] || 0
      paper(pad, y, rowW, itemH, { asset: 'panel' })
      const nm = it.name[G.lang] || it.name.en
      const ds = it.desc[G.lang] || it.desc.en
      const nx = pad + 18
      const nameSize = Math.min(14, itemH * 0.24)
      txtO(nm, nx, y + itemH * 0.40, {
        size: nameSize, color: P.ink, weight: 900
      })
      // 数量跟在名字后面
      const nw = measure(nm, nameSize, 900)
      txtO(have + (G.lang === 'zh' ? ' 个' : ' pcs'), nx + nw + 8, y + itemH * 0.40, {
        size: nameSize * 0.92, color: P.red, weight: 900
      })
      txtO(ds, nx, y + itemH * 0.70, {
        size: Math.min(11, itemH * 0.18), color: 'rgba(30,26,23,0.62)', weight: 800
      })
      const bw = Math.min(84, rowW * 0.24)
      const bh = Math.min(38, itemH * 0.46)
      const bx = pad + rowW - bw - 12
      const by = y + (itemH - bh) / 2
      const can = (G.film || 0) >= it.price
      chunky(bx, by, bw, bh, 9, { asset: can ? 'gold' : 'secondary' })
      const ics = Math.min(13, bh * 0.44)
      const itw = coinAmountWidth(it.price, ics)
      coinAmount(bx + (bw - itw) / 2, by + bh / 2 - 1, it.price, ics)
      // 只有右边的价格按钮能点
      addHit({ x: bx, y: by, w: bw, h: bh }, 'buyitem:' + it.id)
      y += itemH + gap
    })
  } else {
    const skinH = Math.min(96, Math.max(56, avail / SKINS.length - gap))
    SKINS.forEach(sk => {
      const owned = (G.owned || []).indexOf(sk.id) >= 0
      const active = G.skin === sk.id
      paper(pad, y, rowW, skinH, { asset: 'panel' })
      const sw = skinH - 18
      const sx = pad + 10, sy = y + 9
      ctx.fillStyle = P.paper
      rrect(sx, sy, sw, sw, 8); ctx.fill()
      ctx.fillStyle = sk.tint || P.paper
      rrect(sx, sy, sw, sw, 8); ctx.fill()
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.5
      rrect(sx, sy, sw, sw, 8); ctx.stroke()
      ctx.save()
      ctx.beginPath(); rrect(sx, sy, sw, sw, 8); ctx.clip()
      ctx.fillStyle = 'rgba(30,26,23,0.10)'
      ctx.fillRect(sx, sy, sw / 2, sw)
      ctx.restore()

      const nm = sk.name[G.lang] || sk.name.en
      txtO(nm, pad + 22 + sw, y + skinH * 0.44, {
        size: Math.min(15, skinH * 0.24), color: P.ink, weight: 900
      })
      if (active || owned) {
        txtO(active ? t('inUse') : t('owned'), pad + 22 + sw, y + skinH * 0.76, {
          size: Math.min(12, skinH * 0.18),
          color: active ? P.red : 'rgba(30,26,23,0.62)', weight: 800
        })
      } else {
        coinAmount(pad + 22 + sw, y + skinH * 0.76 - Math.min(12, skinH * 0.19) * 0.34,
          sk.price, Math.min(13, skinH * 0.19))
      }

      const bw = Math.min(86, rowW * 0.24)
      const bh = Math.min(38, skinH * 0.46)
      const bx = pad + rowW - bw - 10
      const by = y + (skinH - bh) / 2
      if (active) {
        chunky(bx, by, bw, bh, 10, { asset: 'gold' })
        txtO('✓', bx + bw / 2, by + bh / 2 + 7, { size: 17, color: '#2B1A08', align: 'center', weight: 900 })
      } else if (owned) {
        chunky(bx, by, bw, bh, 10, { asset: 'secondary' })
        txtO(t('equip'), bx + bw / 2, by + bh / 2 + 5, { size: 12, color: P.ink, align: 'center', weight: 900 })
      } else {
        const can = (G.film || 0) >= sk.price
        chunky(bx, by, bw, bh, 10, { asset: can ? 'gold' : 'secondary' })
        const cs2 = Math.min(13, bh * 0.44)
        const cw2 = coinAmountWidth(sk.price, cs2)
        coinAmount(bx + (bw - cw2) / 2, by + bh / 2 - 1, sk.price, cs2)
      }
      // 只有右边的按钮能点，点卡片本身不会买
      addHit({ x: bx, y: by, w: bw, h: bh }, 'skin:' + sk.id)
      y += skinH + gap
    })
  }

  txtO(G.lang === 'zh' ? '通关拿金币：可以换相纸，也可以买道具' : 'Clear levels for coins: spend them on paper or items',
    W / 2, H - L.pad - 2, {
      size: 10.5, color: 'rgba(255,235,205,0.60)', align: 'center', weight: 800
    })
}

const thumbCache = {}
function thumbFor(photo) {
  if (thumbCache[photo.id]) return thumbCache[photo.id]
  const cw = 260, ch = 163
  const cv = document.createElement('canvas')
  cv.width = cw; cv.height = ch
  const c = cv.getContext('2d')
  try { drawPhoto(c, photo, cw, ch, 'real') } catch (e) { }
  thumbCache[photo.id] = cv
  return cv
}
// ---------- 关于与条款 ----------
function legalLines() {
  const W = cssW
  const zh = G.lang === 'zh'
  const maxW = W - L.pad * 2 - 36
  const out = []
  out.push({ type: 'title', text: zh ? '关于与条款' : 'ABOUT & TERMS', size: Math.min(19, W * 0.05) })
  out.push({ type: 'meta', text: 'Darkroom · ' + VERSION, size: 11.5 })
  LEGAL.forEach((sec) => {
    out.push({ type: 'gap', h: 12 })
    out.push({ type: 'head', text: sec.h[G.lang] || sec.h.en, size: Math.min(14.5, W * 0.040) })
    const body = sec.b[G.lang] || sec.b.en
    const bs = Math.min(12.5, W * 0.034)
    wrapTutor(body, maxW, bs, 24).forEach(ln => out.push({ type: 'body', text: ln, size: bs }))
  })
  return out
}

function drawLegal() {
  const W = cssW, H = cssH
  const b = L.lvBack
  drawBackBtn(b)
  addHit(b, 'title')

  const top = 74
  const bottom = H - L.pad - 18
  const viewH = Math.max(120, bottom - top)
  const x0 = L.pad + 10
  const lines = legalLines()

  let contentH = 0
  const measured = lines.map(ln => {
    const h = ln.type === 'gap' ? ln.h : ln.size * 1.55
    contentH += h
    return { ln, h }
  })
  const maxScroll = Math.max(0, contentH - viewH)
  if (!G.legalScroll) G.legalScroll = 0
  G.legalScroll = Math.max(0, Math.min(maxScroll, G.legalScroll))
  G.legalViewRect = { top, h: viewH, max: maxScroll }
  const sc = G.legalScroll

  ctx.save()
  ctx.beginPath(); ctx.rect(0, top, W, viewH); ctx.clip()
  let y = top - sc
  measured.forEach(({ ln, h }) => {
    if (ln.type !== 'gap' && y > top - 40 && y < top + viewH + 20) {
      if (ln.type === 'title') {
        txtO(ln.text, W / 2, y + ln.size, {
          size: ln.size, color: P.paper, align: 'center', weight: 900, outline: P.ink, lw: 4.5
        })
      } else if (ln.type === 'meta') {
        txtO(ln.text, W / 2, y + ln.size, {
          size: ln.size, color: 'rgba(255,225,190,0.62)', align: 'center', weight: 800
        })
      } else if (ln.type === 'head') {
        txtO(ln.text, x0, y + ln.size, { size: ln.size, color: P.gold, weight: 900 })
      } else {
        txtO(ln.text, x0, y + ln.size, {
          size: ln.size, color: 'rgba(255,240,222,0.88)', weight: 800
        })
      }
    }
    y += h
  })
  ctx.restore()

  if (maxScroll > 0) {
    const trackX = W - 7
    const trackH = viewH - 16
    const trackY = top + 8
    ctx.fillStyle = 'rgba(20,12,8,0.45)'
    rrect(trackX - 2, trackY, 4, trackH, 2); ctx.fill()
    const thumbH = Math.max(30, trackH * (viewH / contentH))
    const thumbY = trackY + (trackH - thumbH) * (sc / maxScroll)
    ctx.fillStyle = 'rgba(255,225,190,0.62)'
    rrect(trackX - 2.5, thumbY, 5, thumbH, 2.5); ctx.fill()
  }
}

// ---------- 每日一图 ----------
function drawDaily() {
  const W = cssW, H = cssH
  const cx = W / 2
  const zh = G.lang === 'zh'
  const b = L.lvBack
  drawBackBtn(b)
  addHit(b, 'title')

  txtO(t('daily'), cx, 46, {
    size: Math.min(20, W * 0.052), color: P.paper, align: 'center', weight: 900, outline: P.ink, lw: 4.5
  })

  const done = dailyDone()
  const streak = dailyStreakNow()
  const best = dailyBest()

  const pw = Math.min(W - L.pad * 2, 340)
  const px = cx - pw / 2
  const py = 80
  const ph = 150
  paper(px, py, pw, ph, { sh: 4 })

  const statSize = Math.min(11, pw * 0.033)
  const valSize = Math.min(30, pw * 0.088)
  txtO(zh ? '连续完成' : 'STREAK', px + pw * 0.26, py + 40, {
    size: statSize, color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900
  })
  txtO(String(streak), px + pw * 0.26, py + 84, {
    size: valSize, color: P.red, align: 'center', display: true
  })
  txtO(zh ? '天' : 'DAYS', px + pw * 0.26, py + 106, {
    size: statSize, color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900
  })
  txtO(zh ? '最长记录' : 'BEST', px + pw * 0.74, py + 40, {
    size: statSize, color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900
  })
  txtO(String(best), px + pw * 0.74, py + 84, {
    size: valSize, color: P.ink, align: 'center', display: true
  })
  txtO(zh ? '天' : 'DAYS', px + pw * 0.74, py + 106, {
    size: statSize, color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900
  })

  const dy = py + ph + 26
  txtO(zh ? '最近 7 天' : 'LAST 7 DAYS', px + 4, dy, {
    size: 11.5, color: 'rgba(255,225,190,0.75)', weight: 900
  })
  const hist = dailyHistory()
  const dotR = Math.min(15, pw * 0.045)
  const gapX = (pw - dotR * 2) / 6
  for (let i = 0; i < 7; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = dateKeyOf(d)
    const on = hist.indexOf(key) >= 0
    const x = px + dotR + i * gapX
    const y = dy + 34
    ctx.beginPath(); ctx.arc(x, y, dotR, 0, Math.PI * 2)
    ctx.fillStyle = on ? P.red : 'rgba(255,225,190,0.14)'
    ctx.fill()
    ctx.strokeStyle = on ? 'rgba(255,240,220,0.85)' : 'rgba(255,225,190,0.30)'
    ctx.lineWidth = 2
    ctx.stroke()
    if (on) {
      ctx.fillStyle = 'rgba(255,240,220,0.95)'
      ctx.beginPath()
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5
        const rr = k % 2 === 0 ? dotR * 0.52 : dotR * 0.22
        const fx = x + Math.cos(a) * rr
        const fy = y + Math.sin(a) * rr
        if (k === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy)
      }
      ctx.closePath(); ctx.fill()
    }
    txtO(String(d.getDate()), x, y + dotR + 16, {
      size: 10.5, color: 'rgba(255,225,190,0.65)', align: 'center', weight: 900
    })
  }

  const btnY = H - L.pad - 92
  const bw = Math.min(pw, 300)
  const bx = cx - bw / 2
  const label = done ? (zh ? '今天已完成' : 'DONE TODAY') : (zh ? '开始今日一张' : 'START TODAY')
  chunky(bx, btnY, bw, 54, 16, { asset: done ? 'secondary' : 'gold' })
  const ls = fitSize(label, bw * 0.8, 19, 900)
  txtO(label, cx, btnY + 54 / 2 + ls * 0.36, {
    size: ls, color: done ? P.ink : '#2B1A08', align: 'center', weight: 900
  })
  if (!done) addHit({ x: bx, y: btnY, w: bw, h: 54 }, 'daily:start')

  txtO(done
    ? (zh ? '每天零点换一张，明天再来' : 'A new print every midnight')
    : (zh ? '每天固定一张，所有人同一张' : 'One print a day, same for everyone'),
    cx, btnY + 80, {
      size: 11.5, color: 'rgba(255,225,190,0.65)', align: 'center', weight: 800
    })
}

// 结局页：12 章全解开后出现的一张「归档」卡
function drawStoryEnding() {
  const W = cssW, H = cssH
  const zh = G.lang === 'zh'
  const cx = W / 2
  const pw = Math.min(W - L.pad * 2, 360)
  const ph = Math.min(H * 0.66, 460)
  const px = cx - pw / 2
  const py = (H - ph) / 2 - 10

  ctx.save()
  ctx.fillStyle = 'rgba(4,2,1,0.55)'
  rrect(px + 5, py + 8, pw, ph, 14); ctx.fill()
  ctx.restore()
  paper(px, py, pw, ph, { sh: 5 })

  txtO(zh ? '归档' : 'FILED', cx, py + 62, {
    size: Math.min(30, pw * 0.11), display: true, align: 'center',
    color: P.greenDeep, outline: P.paper, lw: 6
  })
  txtO(zh ? '四十卷全部洗完，案子归档了' : 'All forty rolls developed. The case is filed.',
    cx, py + 92, {
      size: Math.min(12, pw * 0.036), color: 'rgba(30,26,23,0.62)', align: 'center', weight: 800
    })

  // 分隔线
  ctx.strokeStyle = 'rgba(30,26,23,0.22)'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(px + 40, py + 112); ctx.lineTo(px + pw - 40, py + 112); ctx.stroke()

  const body = zh
    ? '你接手的时候，这里只有一股药水味和四十卷黑到底的底片。现在每一卷都有编号，每一章都有人读过。案子没有结，但它不再是没人看的东西了。'
    : 'When you took over there was only the smell of fixer and forty rolls black to the core. Now every roll has a number and every chapter has a reader. The case is not closed, but it is no longer unseen.'
  const bs = Math.min(12.5, pw * 0.036)
  const lines = wrapTutor(body, pw - 72, bs, 8)
  lines.forEach((ln, i2) => {
    txtO(ln, px + 36, py + 150 + i2 * (bs + 7), {
      size: bs, color: 'rgba(30,26,23,0.86)', weight: 800
    })
  })

  // 统计
  const cases = Object.keys(G.caseShown || {}).length
  const cluesGot = Object.keys(G.clues || {}).filter(k => G.clues[k]).length
  const seen = Object.keys(G.seen || {}).length
  const statY = py + ph - 96
  const stats = [
    [zh ? '案卷' : 'FILES', String(cases)],
    [zh ? '线索' : 'CLUES', cluesGot + '/' + PHOTOS.length],
    [zh ? '照片' : 'PHOTOS', seen + '/' + PHOTOS.length]
  ]
  stats.forEach((st, k) => {
    const x = px + pw * (0.22 + k * 0.28)
    txtO(st[1], x, statY, {
      size: Math.min(24, pw * 0.075), display: true, color: P.red, align: 'center'
    })
    txtO(st[0], x, statY + 20, {
      size: Math.min(10.5, pw * 0.032), color: 'rgba(30,26,23,0.55)', align: 'center', weight: 900
    })
  })

  txtO(zh ? '全部 12 章已读完' : 'All 12 chapters read', cx, py + ph - 24, {
    size: Math.min(11.5, pw * 0.034), color: 'rgba(30,26,23,0.45)', align: 'center', weight: 800
  })
}

// 故事页：12 章。通关解锁章节标题，找到线索解锁章节正文
function drawCollectionStory() {
  const W = cssW, H = cssH
  const zh = G.lang === 'zh'
  const total = CHAPTERS.length
  const complete = CHAPTERS.every((_, i2) => G.storyTitles && G.storyTitles[i2] && G.storyBodies && G.storyBodies[i2])

  const top = 108
  const bottom = H - L.pad - 14
  const gapY = 10
  const viewH = Math.max(120, bottom - top)
  const rowH = Math.min(210, Math.max(120, (viewH - gapY) / 2))
  // 全部解锁后，最后再多一条「归档」结局
  const rows = total + (complete ? 1 : 0)
  const sc = colScrollFor('storyScroll', rows, rowH, gapY, top, viewH)
  const x0 = L.pad
  const w0 = W - L.pad * 2

  ctx.save()
  ctx.beginPath(); ctx.rect(0, top, W, viewH); ctx.clip()
  for (let idx = 0; idx < rows; idx++) {
    const y = top + idx * (rowH + gapY) - sc
    if (y < top - rowH - 20 || y > top + viewH + 20) continue
    if (idx >= total) {
      g_drawEndingCard(x0, y, w0, rowH)
      continue
    }
    const ch = CHAPTERS[idx]
    const hasTitle = !!(G.storyTitles && G.storyTitles[idx])
    const hasBody = !!(G.storyBodies && G.storyBodies[idx])
    paper(x0, y, w0, rowH, { asset: 'panel', sh: 3 })

    const titleSize = Math.min(15, w0 * 0.042)
    txtO(hasTitle ? (ch.title[G.lang] || ch.title.en)
      : (zh ? '第 ' + (idx + 1) + ' 章 · 未解锁' : 'CHAPTER ' + (idx + 1) + ' · LOCKED'),
      x0 + 26, y + 34, {
        size: titleSize, color: hasTitle ? P.ink : 'rgba(30,26,23,0.38)', weight: 900
      })
    if (hasTitle && !hasBody) {
      txtO(zh ? '正文要找到一枚线索才会显出来' : 'Find a clue to reveal this chapter',
        x0 + 26, y + 60, {
          size: Math.min(10.5, w0 * 0.030), color: 'rgba(30,26,23,0.45)', weight: 800
        })
    }
    if (hasBody) {
      const body = ch.body[G.lang] || ch.body.en
      const bs = Math.min(12, w0 * 0.034)
      const lines = wrapTutor(body, w0 - 96, bs, 6)
      lines.forEach((ln, i2) => {
        txtO(ln, x0 + 26, y + rowH * 0.36 + i2 * (bs + 6), {
          size: bs, color: 'rgba(30,26,23,0.86)', weight: 800
        })
      })
    }
  }
  ctx.restore()
  drawColScrollbar(top, viewH, G.colViewRect.max, sc)
}

// 归档结局：放进滚动列表的最后一块，不再单独占一页
function g_drawEndingCard(x0, y, w0, rowH) {
  const zh = G.lang === 'zh'
  paper(x0, y, w0, rowH, { asset: 'panel', sh: 3 })
  txtO(zh ? '归档 · 全部读完' : 'FILED · ALL READ', x0 + 26, y + 34, {
    size: Math.min(16, w0 * 0.044), color: P.red, weight: 900
  })
  const lines = zh
    ? ['所有的卷宗都归档了。', '案子的最后一页，是空的。', '——这一次，由你来写。']
    : ['Every file is closed.', 'The last page is blank.', 'This time, you write it.']
  const bs = Math.min(12, w0 * 0.034)
  lines.forEach((ln, i2) => {
    txtO(ln, x0 + 26, y + rowH * 0.36 + i2 * (bs + 8), {
      size: bs, color: 'rgba(30,26,23,0.86)', weight: 800
    })
  })
}

// 案卷页：九卷档案，通关过的才能读
function drawCollectionCases(isSeen) {
  const W = cssW, H = cssH
  const zh = G.lang === 'zh'
  const total = LEVELS.length

  const top = 112
  const bottom = H - L.pad - 14
  const gapY = 10
  const viewH = Math.max(120, bottom - top)
  const rowH = Math.min(128, Math.max(74, (viewH - gapY * 2) / 3))
  const sc = colScrollFor('caseScroll', total, rowH, gapY, top, viewH)
  const x0 = L.pad
  const w0 = W - L.pad * 2

  ctx.save()
  ctx.beginPath(); ctx.rect(0, top, W, viewH); ctx.clip()
  for (let idx = 0; idx < total; idx++) {
    const y = top + idx * (rowH + gapY) - sc
    if (y < top - rowH - 20 || y > top + viewH + 20) continue
    const lv = LEVELS[idx]
    const seen = isSeen(lv.id)
    paper(x0, y, w0, rowH, { asset: 'panel', sh: 3 })
    // 卷号
    txtO((zh ? '第 ' : 'VOL. ') + (idx + 1) + (zh ? ' 卷' : ''), x0 + 18, y + 26, {
      size: Math.min(12.5, rowH * 0.12), color: P.red, weight: 900
    })
    txtO(lv.name[G.lang] || lv.name.en, x0 + 18, y + 46, {
      size: Math.min(15, rowH * 0.14), color: P.ink, weight: 900
    })
    if (seen) {
      const story = lv.story ? (lv.story[G.lang] || lv.story.en) : ''
      const bs = Math.min(11.5, rowH * 0.10)
      const lines = wrapTutor(story, w0 - 36, bs, 3)
      lines.forEach((ln, i2) => {
        txtO(ln, x0 + 18, y + rowH * 0.52 + i2 * (bs + 6), {
          size: bs, color: 'rgba(30,26,23,0.85)', weight: 800
        })
      })
      // 小印章
      ctx.save()
      ctx.translate(x0 + w0 - 46, y + 30)
      ctx.rotate(-0.18)
      ctx.strokeStyle = 'rgba(142,31,31,0.55)'
      ctx.lineWidth = 2
      rrect(-30, -12, 60, 24, 4); ctx.stroke()
      txtO(zh ? '已归档' : 'FILED', 0, 5, {
        size: 10, color: 'rgba(142,31,31,0.75)', align: 'center', weight: 900
      })
      ctx.restore()
    } else {
      txtO(zh ? '还没归档 —— 这一卷拿到 2 星以上就会录进来' : 'Not filed yet — clear this level with 2+ stars', x0 + 18, y + rowH * 0.62, {
        size: Math.min(10.5, rowH * 0.09), color: 'rgba(30,26,23,0.40)', weight: 800
      })
    }
  }
  ctx.restore()
  drawColScrollbar(top, viewH, G.colViewRect.max, sc)
}

// 线索页：每条线索一小段故事，按顺序拼成一整条叙述
// 图鉴里的三个页签都用上下滑动，不再翻页
function colScrollFor(key, total, rowH, gapY, top, viewH) {
  const contentH = total * (rowH + gapY) - gapY
  const max = Math.max(0, contentH - viewH)
  if (typeof G[key] !== 'number') G[key] = 0
  G[key] = Math.max(0, Math.min(max, G[key]))
  G.colViewRect = { key, top, h: viewH, max }
  return G[key]
}
function drawColScrollbar(top, viewH, max, sc) {
  if (max <= 0) return
  const W = cssW
  const trackX = W - 7
  ctx.fillStyle = 'rgba(255,235,205,0.14)'
  rrect(trackX, top, 4, viewH, 2); ctx.fill()
  const th = Math.max(22, viewH * viewH / (viewH + max))
  const ty = top + (viewH - th) * (sc / max)
  ctx.fillStyle = 'rgba(255,235,205,0.55)'
  rrect(trackX, ty, 4, th, 2); ctx.fill()
}

function drawCollectionClues() {
  const W = cssW, H = cssH
  const zh = G.lang === 'zh'
  const total = PHOTOS.length

  const top = 112
  const bottom = H - L.pad - 14
  const gapY = 8
  const viewH = Math.max(120, bottom - top)
  const rowH = Math.min(78, Math.max(44, (viewH - gapY * 4) / 5))
  const sc = colScrollFor('clueScroll', total, rowH, gapY, top, viewH)
  const x0 = L.pad
  const w0 = W - L.pad * 2

  ctx.save()
  ctx.beginPath(); ctx.rect(0, top, W, viewH); ctx.clip()
  for (let idx = 0; idx < total; idx++) {
    const y = top + idx * (rowH + gapY) - sc
    if (y < top - rowH - 20 || y > top + viewH + 20) continue
    const photo = PHOTOS[idx]
    const found = !!(G.clues && G.clues[photo.id])
    paper(x0, y, w0, rowH, { asset: 'panel', sh: 2 })
    // 编号
    const numSize = Math.min(15, rowH * 0.24)
    txtO(String(idx + 1).padStart(2, '0'), x0 + 16, y + rowH * 0.42, {
      size: numSize, color: found ? P.red : 'rgba(30,26,23,0.32)', weight: 900, display: true
    })
    if (found) {
      const story = CLUE_STORY[photo.id]
      const txt = story ? (story[G.lang] || story.en) : ''
      const bs = Math.min(11, rowH * 0.19)
      const lines = wrapTutor(txt, w0 - 74, bs, 3)
      lines.forEach((ln, i2) => {
        txtO(ln, x0 + 52, y + rowH * 0.36 + i2 * (bs + 5), {
          size: bs, color: 'rgba(30,26,23,0.86)', weight: 800
        })
      })
    } else {
      txtO('???', x0 + 52, y + rowH * 0.56, {
        size: Math.min(13, rowH * 0.22), color: 'rgba(30,26,23,0.35)', weight: 900
      })
      txtO(zh ? '擦一擦照片的角落，也许会翻到' : 'Wipe the corners of the photo', x0 + 104, y + rowH * 0.56, {
        size: Math.min(9, rowH * 0.155), color: 'rgba(30,26,23,0.32)', weight: 800
      })
    }
  }
  ctx.restore()
  drawColScrollbar(top, viewH, G.colViewRect.max, sc)
}

function drawCollection() {
  const W = cssW, H = cssH
  const total = PHOTOS.length
  const got = PHOTOS.filter(p => G.seen[p.id]).length

  const b = L.lvBack
  drawBackBtn(b)
  addHit(b, 'title')

  const titleSize = Math.min(20, W * 0.052)
  txtO(t('collection'), W / 2, 46, {
    size: titleSize, color: '#FFE9C4', display: true, align: 'center',
    outline: 'rgba(24,10,3,0.7)', lw: 4.5
  })
  let stampSum = 0
  for (const p of PHOTOS) {
    let b = G.stamps[p.id] || 0
    for (let k = 0; k < 3; k++) if (b & (1 << k)) stampSum++
  }
  const clueSum = PHOTOS.filter(p => G.clues && G.clues[p.id]).length
  // 页签：照片 / 线索
  const caseSeen = (id) => LEVELS.some((l2) => {
    if (l2.id !== id) return false
    for (const m of MODES) if (G.caseShown && G.caseShown[m + ':' + id]) return true
    return false
  })
  const caseSum = LEVELS.filter(l2 => caseSeen(l2.id)).length
  const storySum = Object.keys(G.storyTitles || {}).length
  const tabs = [
    { id: 'photos', label: t('tabPhotos') + ' ' + got },
    { id: 'clues', label: t('clues') + ' ' + clueSum },
    { id: 'cases', label: t('tabCases') + ' ' + caseSum },
    { id: 'story', label: t('tabStory') + ' ' + storySum }
  ]
  const tabGap = 5
  const tabW = Math.min((W - L.pad * 2 - 20 - tabGap * 3) / 4, 96)
  const tabH = 30
  const tabY = 64
  const tabX0 = W / 2 - (tabW * 4 + tabGap * 3) / 2
  if (!G.colTab) G.colTab = 'photos'
  tabs.forEach((tb, i) => {
    const x = tabX0 + i * (tabW + tabGap)
    const act = G.colTab === tb.id
    ctx.save()
    ctx.fillStyle = act ? 'rgba(216,167,60,0.92)' : 'rgba(245,232,206,0.85)'
    rrect(x, tabY, tabW, tabH, tabH / 2); ctx.fill()
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.4
    rrect(x, tabY, tabW, tabH, tabH / 2); ctx.stroke()
    ctx.restore()
    txtO(tb.label, x + tabW / 2, tabY + tabH / 2 + 5, {
      size: Math.min(12.5, tabH * 0.38), color: P.ink, align: 'center', weight: 900
    })
    addHit({ x, y: tabY, w: tabW, h: tabH + 4 }, 'col:' + tb.id)
  })
  if (G.colTab === 'clues') { drawCollectionClues(); return }
  if (G.colTab === 'cases') { drawCollectionCases(caseSeen); return }
  if (G.colTab === 'story') { drawCollectionStory(); return }

  const cols = 3
  const gap = 10
  const gridW = W - L.pad * 2
  const cw = (gridW - gap * (cols - 1)) / cols
  const thumbH = cw * 0.62
  const labelH = Math.min(24, cw * 0.20)
  const cellH = thumbH + labelH + 14
  // 照片墙改成上下滑动（和选关一致，不再翻页）
  const top = 108
  const bottom = H - L.pad - 30
  const viewH = Math.max(120, bottom - top)
  const cw2 = cw, cellH2 = cellH, thumbH2 = thumbH, labelH2 = labelH, gap2 = gap
  const gridW2 = cw2 * cols + gap2 * (cols - 1)
  const x0 = (W - gridW2) / 2
  const totalRows = Math.ceil(PHOTOS.length / cols)
  const contentH = totalRows * (cellH2 + gap2) - gap2
  const maxScroll = Math.max(0, contentH - viewH)
  if (!G.phScroll) G.phScroll = 0
  G.phScroll = Math.max(0, Math.min(maxScroll, G.phScroll))
  G.phViewRect = { top, h: viewH, max: maxScroll, contentH }

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, W, viewH)
  ctx.clip()
  const sc = G.phScroll
  PHOTOS.forEach((p, i) => {
    const col = i % cols, row = Math.floor(i / cols)
    const x = x0 + col * (cw2 + gap2)
    const y = top + row * (cellH2 + gap2) - sc
    if (y < top - cellH2 - 20 || y > top + viewH + 20) return
    const unlocked = !!G.seen[p.id]
    panel(x, y, cw2, cellH2, 12, { stitch: false })
    const tx = x + 6, ty = y + 6, tw = cw2 - 12, th = thumbH2
    ctx.save()
    rrect(tx, ty, tw, th, 6)
    ctx.clip()
    try { ctx.drawImage(thumbFor(p), tx, ty, tw, th) } catch (e) { }
    if (!unlocked) {
      ctx.fillStyle = 'rgba(12,5,3,0.94)'
      ctx.fillRect(tx, ty, tw, th)
      const cr = Math.min(th * 0.28, 22)
      ctx.strokeStyle = 'rgba(255,190,130,0.26)'
      ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.arc(x + cw2 / 2, ty + th / 2, cr, 0, Math.PI * 2); ctx.stroke()
      txtO('?', x + cw2 / 2, ty + th / 2 + cr * 0.46, {
        size: cr * 1.2, color: 'rgba(255,190,130,0.60)', display: true, align: 'center'
      })
    }
    ctx.restore()
    if (unlocked) {
      const bits = G.stamps[p.id] || 0
      const mr = Math.max(2.4, cw2 * 0.026)
      const mg = mr * 2.8
      const my = ty + th - mr * 2.2
      for (let k = 0; k < 3; k++) {
        const mx = x + cw2 - 8 - (2 - k) * mg
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2)
        ctx.fillStyle = (bits & (1 << k)) ? P.gold : 'rgba(20,14,10,0.55)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(240,228,200,0.75)'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      txtO(nameText(p, G.lang), x + cw2 / 2, ty + th + labelH2 * 0.72, {
        size: Math.min(11, cw2 * 0.11), color: P.brownD, align: 'center', weight: 900
      })
    }
  })
  ctx.restore()

  // 滚动条
  if (maxScroll > 0) {
    const trackX = W - 7
    const trackH = viewH - 16
    const trackY = top + 8
    ctx.fillStyle = 'rgba(20,12,8,0.45)'
    rrect(trackX - 2, trackY, 4, trackH, 2); ctx.fill()
    const thumbH = Math.max(30, trackH * (viewH / contentH))
    const thumbY = trackY + (trackH - thumbH) * (sc / maxScroll)
    ctx.fillStyle = 'rgba(255,225,190,0.62)'
    rrect(trackX - 2.5, thumbY, 5, thumbH, 2.5); ctx.fill()
  }
}

// ---------- 渲染 ----------
// 加载中的画面：一张正在显影的相纸 + 进度
function drawLoading() {
  const W = cssW, H = cssH
  const cx = W / 2
  const cy = H / 2
  const allTotal = ASSET_STAT.total + (ASSET_STAT.photoTotal || 0)
  const allDone = ASSET_STAT.done + (ASSET_STAT.photoDone || 0)
  const k = allTotal > 0 ? Math.min(1, allDone / allTotal) : 0

  ctx.save()
  ctx.fillStyle = 'rgba(6,3,2,0.72)'
  ctx.fillRect(0, 0, W, H)

  const pw = Math.min(W * 0.62, 260)
  const ph = pw * 0.68
  const px = cx - pw / 2
  const py = cy - ph * 0.75

  // 相纸
  ctx.fillStyle = P.paper
  rrect(px, py, pw, ph, 8); ctx.fill()
  ctx.strokeStyle = 'rgba(30,26,23,0.35)'
  ctx.lineWidth = 2
  rrect(px, py, pw, ph, 8); ctx.stroke()

  // 慢慢显影的墨块
  ctx.save()
  rrect(px + 10, py + 10, pw - 20, ph - 40, 5)
  ctx.clip()
  ctx.fillStyle = 'rgba(36,24,18,1)'
  const fillH = (ph - 40) * (1 - k * 0.75)
  ctx.fillRect(px + 10, py + 10, pw - 20, fillH)
  ctx.restore()

  txtO(G.lang === 'zh' ? '显影中' : 'DEVELOPING', cx, cy + 22, {
    size: Math.min(18, W * 0.05), color: '#FFF6E4', align: 'center',
    weight: 900, outline: P.ink, lw: 4
  })
  const bw = pw
  const bx = cx - bw / 2
  const by = cy + 40
  ctx.fillStyle = 'rgba(10,6,4,0.7)'
  rrect(bx, by, bw, 10, 5); ctx.fill()
  ctx.fillStyle = P.gold
  rrect(bx, by, Math.max(6, bw * k), 10, 5); ctx.fill()
  txtO(Math.round(k * 100) + '%', cx, by + 28, {
    size: 11, color: 'rgba(255,225,190,0.8)', align: 'center', weight: 900
  })
  ctx.restore()
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  G.hits = []
  // 竖列外面压黑，让它明显是个竖屏画面
  ctx.fillStyle = '#060201'
  ctx.fillRect(0, 0, viewW, viewH)

  ctx.save()
  ctx.translate(L.offsetX, L.offsetY)

  const dim = G.phase === 'play' ? 0.55 : G.phase === 'levelresult' ? 0.45 : G.phase === 'title' ? 0.12 : 0.32
  drawBackground(dim)

  // 素材还没到位：先显示「显影中」，别让玩家看到半成品界面
  if (!ASSET_STAT.ready) {
    drawLoading()
    ctx.restore()
    return
  }

  try {
    if (G.phase === 'title') drawTitle()
    else if (G.phase === 'levels') drawLevels()
    else if (G.phase === 'play') {
      drawQBar()
      drawCard()
      drawPhotoArea()
      drawPourFx()
      drawCardFrame()
      drawPours()
      drawStrip()
      drawOptions()
      drawTopBar()
      drawStarMeter()
      drawHero()
      drawStreak()
      drawGainPop()
      drawCoinFly()
      drawTutorialHand()
      drawTutorial()
    } else if (G.phase === 'casefile') drawCasefile()
    else if (G.phase === 'tutdone') drawTutDone()
    else if (G.phase === 'levelresult') drawLevelResult()
    else if (G.phase === 'collection') drawCollection()
    else if (G.phase === 'shop') drawShop()
    else if (G.phase === 'daily') drawDaily()
    else if (G.phase === 'legal') drawLegal()
  } catch (err) {
    // 单个界面画崩了也不要整屏变空
    if (window.console && console.warn) console.warn('draw error', err)
  }
  if (G.showSettings) {
    G.hits.length = 0
    drawSettings()
  } else if (G.showHelp) {
    G.hits.length = 0
    drawHelp()
  }

  if (G.flash > 0) {
    const a = Math.min(1, G.flash / 0.26)
    // 连击时只让画面四周泛一圈金光，不再整屏闪白
    const g = ctx.createRadialGradient(
      cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.40,
      cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.78
    )
    g.addColorStop(0, 'rgba(216,167,60,0)')
    g.addColorStop(1, `rgba(216,167,60,${(a * 0.40).toFixed(3)})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, cssW, cssH)
  }

  drawPost()

  for (const rp of G.ripples) {
    const k = rp.t / rp.max
    ctx.strokeStyle = `rgba(255,245,220,${(1 - k) * 0.55})`
    ctx.lineWidth = 1 + 3 * (1 - k)
    ctx.beginPath(); ctx.arc(rp.x, rp.y, 8 + k * 38, 0, Math.PI * 2); ctx.stroke()
  }
  if (G.phase === 'play' && G.hover && G.shot && !G.shot.answered && inPhoto(G.hover.x, G.hover.y)) {
    const hx = G.hover.x, hy = G.hover.y
    ctx.save()
    if (G.mode === 'pour') {
      // 水滴指针 + 一块「大概会湿多大」的虚线圈
      const base = Math.sqrt((POUR_TARGET * 0.625) / Math.PI)
      const rr = base * 1.9 * L.photo.w
      ctx.strokeStyle = 'rgba(255,214,150,0.42)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([4, 6])
      ctx.beginPath(); ctx.arc(hx, hy, rr, 0, Math.PI * 2); ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = 'rgba(255,236,200,0.95)'
      ctx.strokeStyle = 'rgba(80,40,12,0.85)'
      ctx.lineWidth = 2
      const dr = Math.max(7, L.photo.w * 0.022)
      ctx.beginPath()
      ctx.moveTo(hx, hy - dr * 1.7)
      ctx.bezierCurveTo(hx + dr, hy - dr * 0.2, hx + dr * 0.9, hy + dr, hx, hy + dr)
      ctx.bezierCurveTo(hx - dr * 0.9, hy + dr, hx - dr, hy - dr * 0.2, hx, hy - dr * 1.7)
      ctx.closePath(); ctx.fill(); ctx.stroke()
    } else {
      const r = Math.max(8, param('brushSize') * L.photo.w * 0.5)
      ctx.strokeStyle = 'rgba(255,235,200,0.65)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 5])
      ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}

// ---------- 交互 ----------
function toPhotoNorm(x, y) {
  return { nx: (x - L.photo.x) / L.photo.w, ny: (y - L.photo.y) / L.photo.w }
}
function inPhoto(x, y) {
  const p = L.photo
  // 放大镜的镜心被手柄拉开一段，手指得能压到照片外面，四个角才照得到
  const m = G.mode === 'loupe' ? p.w * 0.40 : p.w * 0.03
  return x >= p.x - m && x <= p.x + p.w + m && y >= p.y - m && y <= p.y + p.h + m
}
function hitAt(x, y) {
  // 1) 只用按钮自己的精确范围，不再上下各撑一圈（那样相邻按钮会重叠，容易误触）
  const inside = []
  for (let i = 0; i < G.hits.length; i++) {
    const h = G.hits[i]
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) inside.push({ h, i })
  }
  if (inside.length === 1) return inside[0].h.action
  if (inside.length > 1) {
    // 2) 几个按钮叠在一起时：优先面积小的（里面那个），面积接近就取离手指最近的
    let best = inside[0]
    let bestA = best.h.w * best.h.h
    let bestD = Infinity
    for (const e of inside) {
      const area = e.h.w * e.h.h
      const cx = e.h.x + e.h.w / 2
      const cy = e.h.y + e.h.h / 2
      const d = (cx - x) * (cx - x) + (cy - y) * (cy - y)
      if (area < bestA * 0.85) { best = e; bestA = area; bestD = d }
      else if (area <= bestA * 1.15 && d < bestD) { best = e; bestA = Math.min(bestA, area); bestD = d }
    }
    return best.h.action
  }
  // 3) 都没命中，留 2px 容差照顾特别小的按钮
  for (let i = G.hits.length - 1; i >= 0; i--) {
    const h = G.hits[i]
    if (x >= h.x - 2 && x <= h.x + h.w + 2 && y >= h.y - 2 && y <= h.y + h.h + 2) return h.action
  }
  return null
}

let scrubbing = false

// 当前该打的那一关：优先用「上次玩到的那关」，没有就找第一个还没三星的
function currentLevelIdx() {
  const last = Math.max(0, Math.min(LEVELS.length - 1, G.lastLevel | 0))
  if (isUnlocked(last)) return last
  for (let i = 0; i < LEVELS.length; i++) {
    if (isUnlocked(i) && (prog()[LEVELS[i].id] || 0) < 3) return i
  }
  return LEVELS.length - 1
}

function focusLevelPage() {
  // 进选关时把滚动条对到当前该打的那一关
  const idx = currentLevelIdx()
  const vr = lvViewRect()
  G.lvScroll = Math.max(0, LV_TOP + idx * ROW_H - vr.h / 2)
  clampLvScroll()
}

function setPhase(p) {
  if (G.phase === p) return
  // 离开关卡时教程必须关掉，否则下一关倒计时会被冻住
  if (p !== 'play' && G.tutor) G.tutor = { on: false, step: 0, mode: G.mode }
  G.phase = p
  if (p === 'levelresult') G.resultT = 0
  if (p === 'levels') focusLevelPage()
  playTrack(sceneTrack())
}

function onDown(x, y) {
  sfx.ensure(); sfx.resume()
  playTrack(sceneTrack())
  if (!G.sound) sfx.setEnabled(false)
  if (G.showSettings) {
    const a2 = hitAt(x, y)
    if (a2 === 'set:close') G.showSettings = false
    else if (a2 === 'set:music') setMusic(!G.music)
    else if (a2 === 'set:sound') { G.sound = !G.sound; sfx.setEnabled(G.sound); saveSave() }
    else if (a2 === 'set:lang') { G.lang = G.lang === 'zh' ? 'en' : 'zh'; saveSave() }
    else if (a2 === 'set:legal') {
      G.showSettings = false
      G.legalScroll = 0
      setPhase('legal')
    }
    else if (a2 === 'set:tutorial') {
      G.showSettings = false
      if (G.phase === 'play' && G.level) {
        // 关卡里打开的：教程结束后回到这一关
        replayTutorial({ type: 'play', idx: G.level.idx, mode: G.mode })
      } else {
        replayTutorial({ type: 'none' })
      }
      return
    }
    if (a2) sfx.thud(260)
    return
  }
  if (G.showHelp) {
    G.showHelp = false
    sfx.thud(220)
    return
  }
  const act = hitAt(x, y)
  // 选关页：按住空白处可以上下拖动列表
  if (G.phase === 'levels' && !act) {
    const vr = lvViewRect()
    if (y > vr.top && y < vr.top + vr.h) G.lvDrag = { y0: y, sc0: G.lvScroll || 0 }
  } else if (G.phase === 'levels' && act && act.startsWith('level:')) {
    const vr = lvViewRect()
    if (y > vr.top && y < vr.top + vr.h) G.lvDrag = { y0: y, sc0: G.lvScroll || 0 }
  }
  // 图鉴照片墙也可以上下拖
  if (G.phase === 'collection' && G.colTab === 'photos' && !act) {
    const vr = G.phViewRect
    if (vr && y > vr.top && y < vr.top + vr.h) G.phDrag = { y0: y, sc0: G.phScroll || 0 }
  }
  // 图鉴其它页签（线索/案卷/故事）同样上下拖
  if (G.phase === 'collection' && G.colTab !== 'photos' && !act) {
    const vr = G.colViewRect
    if (vr && y > vr.top && y < vr.top + vr.h) {
      G.colDrag = { y0: y, sc0: G[vr.key] || 0, key: vr.key }
    }
  }
  // 条款页也可以上下拖
  if (G.phase === 'legal' && !act) {
    const vr = G.legalViewRect
    if (vr && y > vr.top && y < vr.top + vr.h) G.legalDrag = { y0: y, sc0: G.legalScroll || 0 }
  }
  if (act) {
    sfx.thud(act.startsWith('opt') ? 330 : 240)
    G.ripples.push({ x, y, t: 0, max: 0.42 })
    if (act.startsWith('opt:')) answer(parseInt(act.slice(4), 10))
    else if (act.startsWith('level:')) {
      const idx = parseInt(act.slice(6), 10)
      if (isUnlocked(idx)) startLevel(idx)
    }
    else if (act.startsWith('item:')) useItem(act.slice(5))
    else if (act === 'levels') setPhase('levels')
    else if (act === 'title') setPhase('title')
    else if (act.startsWith('buyitem:')) {
      const id = act.slice(8)
      const it = ITEMS.find(x => x.id === id)
      if (it && (G.film || 0) >= it.price) {
        G.film -= it.price
        G.items[id] = (G.items[id] || 0) + 1
        sfx.correct(1)
        saveSave()
      }
    }
    else if (act === 'exit') {
      sfx.scrubStop()
      setPhase(G.phase === 'play' ? 'levels' : 'title')
    } else if (act === 'restart') {
      if (G.level) { sfx.scrubStop(); startLevel(G.level.idx) }
    } else if (act === 'retry') {
      if (false) {}
      else if (G.level) startLevel(G.level.idx)
    }
    else if (act === 'nextlevel') {
      if (G.level && G.level.daily) { startFun(); return }
      const next = G.level ? G.level.idx + 1 : 0
      if (next < LEVELS.length && isUnlocked(next)) startLevel(next)
      else setPhase('levels')
    }
    else if (act.startsWith('lvpage:')) {
      const d = parseInt(act.slice(7), 10)
      G.lvPage = Math.max(0, Math.min(pageCount() - 1, (G.lvPage || 0) + (d || 0)))
    }
    else if (act === 'collection') setPhase('collection')
    else if (act === 'col:photos') { G.colTab = 'photos' }
    else if (act === 'col:clues') { G.colTab = 'clues' }
    else if (act === 'col:cases') { G.colTab = 'cases' }
    else if (act === 'col:story') { G.colTab = 'story' }
    else if (act.startsWith('story:page:')) {
      const dd = parseInt(act.slice(11), 10)
      G.storyPage = Math.max(0, (G.storyPage || 0) + (dd || 0))
    }
    else if (act.startsWith('case:page:')) {
      const d = parseInt(act.slice(10), 10)
      G.casePage = Math.max(0, (G.casePage || 0) + (d || 0))
    }
    else if (act.startsWith('photo:page:')) {
      const dd = parseInt(act.slice(11), 10)
      G.phPage = Math.max(0, (G.phPage || 0) + (dd || 0))
    }
    else if (act.startsWith('clue:page:')) {
      const d = parseInt(act.slice(10), 10)
      G.cluePage = Math.max(0, (G.cluePage || 0) + (d || 0))
    }
    else if (act === 'shop') setPhase('shop')
    else if (act === 'daily') { setPhase('daily') }
    else if (act === 'daily:start') {
      if (!dailyDone()) startDaily()
    }
    else if (act.startsWith('skin:')) {
      const id = act.slice(5)
      const sk = SKINS.find(s => s.id === id)
      if (sk) {
        if ((G.owned || []).indexOf(id) >= 0) {
          G.skin = id
          sfx.thud(300)
        } else if ((G.film || 0) >= sk.price) {
          G.film -= sk.price
          G.owned = (G.owned || []).concat([id])
          G.skin = id
          sfx.correct(1)
        }
        saveSave()
      }
    }
    else if (act === 'tut:go') {
      const idx = (G.tutDone && G.tutDone.idx) | 0
      G.tutDone = null
      startLevel(Math.max(0, Math.min(LEVELS.length - 1, idx)))
    }
    else if (act === 'tut:back') { G.tutDone = null; setPhase('levels') }
    else if (act === 'help') G.showHelp = true
    else if (act === 'settings') G.showSettings = true
    else if (act === 'tutor:skip') skipTutorial()
    else if (act === 'tutor:next') tutorialAdvance()
    else if (act === 'case:next') setPhase('levelresult')
    else if (act.startsWith('shoptab:')) {
      const tb = act.slice(8)
      if (tb === 'skin' || tb === 'item') G.shopTab = tb
    }
    else if (act === 'continue') {
      G.hintDone = true
      saveSave()
      // 上次那关可能已经不在解锁范围内（关卡表变过），退到当前该打的那关
      let idx = Math.max(0, Math.min(LEVELS.length - 1, G.lastLevel | 0))
      if (!isUnlocked(idx)) {
        idx = 0
        for (let i = 0; i < LEVELS.length; i++) {
          if (isUnlocked(i) && (prog()[LEVELS[i].id] || 0) < 3) { idx = i; break }
        }
      }
      startLevel(idx)
    }
    else if (act.startsWith('mode:')) {
      const m = act.slice(5)
      if (MODES.indexOf(m) >= 0) {
        if (modeUnlocked(m)) { G.mode = m; saveSave() }
        else toast(modeNeedText(m))
      }
    }
    else if (act === 'lang') { G.lang = G.lang === 'zh' ? 'en' : 'zh'; saveSave() }
    else if (act === 'music') setMusic(!G.music)
    else if (act === 'sound') { G.sound = !G.sound; sfx.setEnabled(G.sound); saveSave() }
    return
  }
  if (G.phase === 'play' && inPhoto(x, y) && G.shot && !G.shot.answered) {
    if (G.mode === 'safelight') {
      if (G.lamp.charge > 0) {
        G.lamp.on = true
        if (tutorialActive()) {
          const T = tutorialStep()
          if (T && T.id === 'lamp') tutorialAdvance()
        }
      }
    } else if (G.mode === 'puzzle') {
      const { nx, ny } = toPhotoNorm(x, y)
      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 0.625) {
        const col = Math.min(2, Math.floor(nx * 3))
        const row = Math.min(2, Math.floor((ny / 0.625) * 3))
        const tile = row * 3 + col
        if (G.puzzle && G.puzzle.rot) {
          G.puzzle.rot[tile] = (G.puzzle.rot[tile] + 1) % 4
          G.puzzle.turns++
          if (sfx.thud) sfx.thud(300)
          if (tutorialActive()) {
            const T = tutorialStep()
            if (T && T.id === 'puzzle') tutorialAdvance()
          }
        }
      }
    } else if (G.mode === 'pour') {
      const { nx, ny } = toPhotoNorm(x, y)
      startPour(nx, ny)
    } else if (G.mode === 'loupe') {
      scrubbing = true
      const { nx, ny } = toPhotoNorm(x, y)
      loupeAt(nx, ny)
    } else {
      scrubbing = true
      const { nx, ny } = toPhotoNorm(x, y)
      G.lastNX = null
      scrubTo(nx, ny)
    }
  }
}

function onMove(x, y) {
  G.hover = { x, y }
  if (G.phase === 'levels' && G.lvDrag) {
    G.lvScroll = Math.max(0, G.lvDrag.sc0 - (y - G.lvDrag.y0))
    clampLvScroll()
    updateCursor(x, y)
    return
  }
  if (G.phase === 'collection' && G.phDrag) {
    const vr = G.phViewRect || { max: 0 }
    G.phScroll = Math.max(0, Math.min(vr.max || 0, G.phDrag.sc0 - (y - G.phDrag.y0)))
    updateCursor(x, y)
    return
  }
  if (G.phase === 'collection' && G.colDrag) {
    const vr = G.colViewRect || { max: 0 }
    G[G.colDrag.key] = Math.max(0, Math.min(vr.max || 0, G.colDrag.sc0 - (y - G.colDrag.y0)))
    updateCursor(x, y)
    return
  }
  if (G.phase === 'legal' && G.legalDrag) {
    const vr = G.legalViewRect || { max: 0 }
    G.legalScroll = Math.max(0, Math.min(vr.max || 0, G.legalDrag.sc0 - (y - G.legalDrag.y0)))
    updateCursor(x, y)
    return
  }
  updateCursor(x, y)
  if (scrubbing && G.mode === 'wipe') {
    const { nx, ny } = toPhotoNorm(x, y)
    scrubTo(nx, ny)
  } else if (scrubbing && G.mode === 'loupe') {
    const { nx, ny } = toPhotoNorm(x, y)
    loupeAt(nx, ny)
  } else if (G.phase === 'play' && !inPhoto(x, y)) {
    scrubStop()
    loupeOff()
  }
}

// 鼠标样式跟着界面走：按钮上是手型，照片上是自绘的笔刷/水滴，其余默认
function updateCursor(x, y) {
  let c = 'default'
  if (hitAt(x, y)) c = 'pointer'
  else if (G.phase === 'play' && G.shot && !G.shot.answered && inPhoto(x, y)) c = 'none'
  if (canvas.style.cursor !== c) canvas.style.cursor = c
}
function onUp() {
  scrubbing = false
  scrubStop()
  loupeOff()
  if (G.lamp) G.lamp.on = false
  G.lvDrag = null
  G.phDrag = null
  G.colDrag = null
  G.legalDrag = null
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect()
  return [e.clientX - r.left - L.offsetX, e.clientY - r.top - (L.offsetY || 0)]
}
canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId) } catch (err) { }
  const p = canvasPos(e)
  onDown(p[0], p[1])
})
canvas.addEventListener('pointermove', e => {
  const p = canvasPos(e)
  onMove(p[0], p[1])
})
canvas.addEventListener('pointerup', onUp)
canvas.addEventListener('pointercancel', onUp)
canvas.addEventListener('pointerleave', () => { G.hover = null; scrubStop() })
window.addEventListener('resize', resize)
window.addEventListener('orientationchange', () => setTimeout(resize, 120))

// ---------- 键盘 ----------
function onKey(key, down) {
  if (!down) return
  if (G.phase === 'play') {
    if (key >= '1' && key <= '5') answer(parseInt(key, 10) - 1)
    if (key === 'Escape') setPhase('levels')
  } else if (G.phase === 'title') {
    if (key === 'Enter' || key === ' ') setPhase('levels')
  } else if (G.phase === 'levels') {
    if (key === 'Escape') setPhase('title')
  } else if (G.phase === 'casefile') {
    if (key === 'Enter' || key === ' ' || key === 'Escape') setPhase('levelresult')
  } else if (G.phase === 'levelresult') {
    if (key === 'Enter' || key === ' ') {
      if (G.lastStars >= UNLOCK_STARS && G.level && G.level.idx + 1 < LEVELS.length && isUnlocked(G.level.idx + 1)) startLevel(G.level.idx + 1)
      else if (G.level) startLevel(G.level.idx)
    }
    if (key === 'Escape') setPhase('levels')
  } else if (G.phase === 'collection') {
    if (key === 'Escape' || key === 'Enter') setPhase('title')
  } else if (G.phase === 'shop') {
    if (key === 'Escape' || key === 'Enter') setPhase('title')
  }
}
window.addEventListener('keydown', e => {
  if (['1', '2', '3', '4', '5', 'Enter', ' ', 'Escape'].includes(e.key)) {
    if (e.key === ' ') e.preventDefault()
    sfx.ensure(); sfx.resume(); playTrack(sceneTrack())
    onKey(e.key, true)
  }
})

// ---------- dshGame ----------
function step(dt) {
  if (!(dt > 0)) return
  update(Math.min(0.1, dt))
}

window.dshGame = {
  ready: false,
  loading: true,
  step,
  input(key, down) { onKey(key, down !== false) },
  state() {
    const shot = G.shot
    const lv = G.level
    return {
      phase: G.phase,
      lang: G.lang,
      levelIndex: lv ? lv.idx : -1,
      levelCount: LEVELS.length,
      shotIndex: lv ? lv.index : -1,
      levelShots: lv ? lv.list.length : 0,
      category: lv ? lv.cat : null,
      medium: lv ? lv.medium : null,
      score: G.score || 0,
      totalScore: G.totalScore || 0,
      stars: prog(),
      mode: G.mode,
      poursLeft: shot ? shot.poursLeft : 0,
      lastStars: G.lastStars,
      shotTimeLeft: shot ? Math.round(shot.timeLeft * 100) / 100 : 0,
      streak: G.streak || 0,
      levelCorrect: lv ? lv.correct : 0,
      revealed: shot ? Math.round(coverage() * 1000) / 1000 : 0,
      potential: shot && !shot.answered ? potential() : 0,
      potentialShown: Math.round(G.potDisplay),
      potMax: G.potMax,
      pops: G.pops.length,
      answered: shot ? shot.answered : false,
      choiceCount: shot ? shot.choices.length : 0,
      choices: shot ? shot.choices.map(c => choiceLabel(c)) : [],
      correctIndex: shot ? shot.choices.findIndex(c => c.ok) : -1,
      photoId: shot ? shot.photo.id : null,
      qType: shot ? shot.qType : null,
      prompt: shot ? shot.prompt : '',
      qFactor: shot ? shot.qFactor : 1,
      hintUsed: shot ? shot.hintUsed : false,
      eliminated: shot ? shot.eliminated : -1,
      flooded: shot ? shot.flooded : false,
      music: G.music,
      film: G.film || 0,
      skin: G.skin,
      owned: (G.owned || []).slice(),
      stamps: G.stamps,
      items: Object.assign({}, G.items),
      unlocked: LEVELS.map((_, i) => isUnlocked(i)),
      seen: Object.keys(G.seen).length,
      clues: Object.keys(G.clues || {}).filter(k => G.clues[k]).length,
      clueFound: !!(shot && shot.clue && shot.clue.found),
      dailyDone: dailyDone(),
      challenge: !!(lv && LEVELS[lv.idx] && LEVELS[lv.idx].challenge && !lv.daily && !lv.tutorial)
    }
  },
  scrub(nx, ny) {
    if (G.phase !== 'play') return false
    scrubTo(nx, ny)
    return true
  },
  useHint(which) {
    return useItem(which)
  },
  setLang(lang) { if (lang === 'zh' || lang === 'en') { G.lang = lang; saveSave(); return true } return false },
  setMode(m) { if (MODES.indexOf(m) >= 0) { G.mode = m; saveSave(); return true } return false },
  setItems(obj) {
    if (obj && typeof obj === 'object') {
      for (const k of ITEM_IDS) if (typeof obj[k] === 'number') G.items[k] = Math.max(0, Math.round(obj[k]))
      saveSave()
    }
    return Object.assign({}, G.items)
  },
  buyItem(id) {
    const it = ITEMS.find(x => x.id === id)
    if (!it) return false
    if ((G.film || 0) < it.price) return false
    G.film -= it.price
    G.items[id] = (G.items[id] || 0) + 1
    saveSave()
    return true
  },
  setFilm(n) { G.film = Math.max(0, Math.round(n)); saveSave(); return G.film },
  setSkin(id) { if (SKINS.find(s => s.id === id)) { G.skin = id; saveSave(); return true } return false },
  buySkin(id) {
    const sk = SKINS.find(s => s.id === id)
    if (!sk) return false
    if ((G.owned || []).indexOf(id) >= 0) { G.skin = id; saveSave(); return true }
    if ((G.film || 0) < sk.price) return false
    G.film -= sk.price
    G.owned = (G.owned || []).concat([id])
    G.skin = id
    saveSave()
    return true
  },
  pour(nx, ny) { startPour(nx, ny); return !!G.pour },
  startLevel(i) { if (i >= 0 && i < LEVELS.length && isUnlocked(i)) { startLevel(i); return true } return false },
  unlockAll() {
    for (const m of MODES) {
      if (!G.progress[m]) G.progress[m] = {}
      for (const l of LEVELS) G.progress[m][l.id] = 3
    }
    saveSave(); return true
  },
  goto(phase) { if (phase) setPhase(phase); return G.phase },
  fogAlphaAt(nx, ny) {
    if (!fogCanvas || !fogCtx) return -1
    try {
      const x = Math.max(0, Math.min(fogCanvas.width - 1, Math.round(nx * fogCanvas.width)))
      const y = Math.max(0, Math.min(fogCanvas.height - 1, Math.round(ny * fogCanvas.width)))
      return fogCtx.getImageData(x, y, 1, 1).data[3]
    } catch (e) { return -1 }
  },
  pick() { return null }
}

// ---------- 启动 ----------
makeGrain()
applyElementOverrides(window.dshElements)
loadUI()
resize()
loadBgs()
sfx.setEnabled(G.sound)

if (!window.__GAMEDEV_TEST__) {
  let last = performance.now()
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    step(dt)
    render()
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
} else {
  render()
}

// 照片也算进加载进度：不然主界面先空着等图
ASSET_STAT.photoTotal = PHOTOS.length
ASSET_STAT.photoDone = 0
loadImages(30000, (done) => { ASSET_STAT.photoDone = done }).then(() => {
  ASSET_STAT.photoDone = PHOTOS.length
  for (const k of Object.keys(thumbCache)) delete thumbCache[k]
  try { repaintPhoto() } catch (e) { }
  if (window.__GAMEDEV_TEST__) { try { render() } catch (e) { } }
  window.dshGame.loading = false
  window.dshGame.ready = true
})
