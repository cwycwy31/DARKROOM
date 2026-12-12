// 照片素材：全部用 canvas 2D 程序化绘制，零外部文件。
// 坐标系：transform 到 「宽 1 单位、高 0.625 单位」，所以 x∈[0,1]、y∈[0,0.625]。
// 同一份轮廓分两种显影：drawn = 干净线稿（易认），real = 实拍质感带杂物虚焦（难认）。

const LINE_DRAWN = 0.0045
const LINE_REAL = 0.011

function tones(medium) {
  return medium === 'drawn'
    ? { bg: '#c0beb8', bg2: '#a9a7a1', base: '#8f8e8a', mid: '#6f6e6a', dark: '#46453f', hi: '#d6d4cd', line: '#2c2b28' }
    : { bg: '#6f6d68', bg2: '#514f4a', base: '#9a9892', mid: '#7c7a74', dark: '#3d3b37', hi: '#c3c1ba', line: '#24231f' }
}

function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath() }
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.closePath() }
function poly(c, pts) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1])
  c.closePath()
}
function smooth(c, pts, close = true) {
  const n = pts.length, P = i => pts[((i % n) + n) % n]
  c.beginPath()
  c.moveTo((P(0)[0] + P(1)[0]) / 2, (P(0)[1] + P(1)[1]) / 2)
  for (let i = 1; i <= n; i++) {
    const a = P(i), b = P(i + 1)
    c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  }
  if (close) c.closePath()
}

// 统一的「上色 + 描边」：drawn 画硬线，real 画软边
function makeInk(c, medium, t) {
  return function ink(fill, lw) {
    if (fill) { c.fillStyle = fill; c.fill() }
    if (lw === 0) return
    c.lineWidth = lw || (medium === 'drawn' ? LINE_DRAWN : LINE_REAL)
    c.strokeStyle = medium === 'drawn' ? t.line : 'rgba(28,26,23,0.42)'
    c.lineJoin = 'round'
    c.stroke()
  }
}

// ---------- 虚焦杂物背景（只给 real 用） ----------
function clutter(c, t, seed) {
  let s = seed * 9301 + 49297
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  try { c.filter = 'blur(14px)' } catch (e) { /* 老浏览器忽略 */ }
  for (let i = 0; i < 7; i++) {
    const x = rnd(), y = rnd() * 0.6
    const r = 0.05 + rnd() * 0.13
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    const tone = rnd() > 0.5 ? '255,252,244' : '20,18,16'
    g.addColorStop(0, `rgba(${tone},${0.10 + rnd() * 0.16})`)
    g.addColorStop(1, `rgba(${tone},0)`)
    c.fillStyle = g
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
  }
  try { c.filter = 'none' } catch (e) {}
}

// ---------- 主体 ----------

function renderCat(c, m, t) {
  const ink = makeInk(c, m, t)
  // 尾巴
  c.lineCap = 'round'
  c.beginPath(); c.moveTo(0.615, 0.505)
  c.bezierCurveTo(0.755, 0.50, 0.775, 0.40, 0.735, 0.315)
  c.strokeStyle = t.mid; c.lineWidth = 0.052; c.stroke()
  c.strokeStyle = t.hi; c.lineWidth = 0.014; c.stroke()
  // 身体
  smooth(c, [[0.43, 0.285], [0.365, 0.40], [0.335, 0.545], [0.44, 0.565], [0.565, 0.565], [0.635, 0.535], [0.60, 0.40], [0.535, 0.285]])
  ink(t.base)
  // 前胸亮
  smooth(c, [[0.47, 0.315], [0.425, 0.42], [0.425, 0.535], [0.53, 0.55], [0.545, 0.42], [0.525, 0.315]])
  ink(t.hi, 0)
  // 耳朵
  poly(c, [[0.395, 0.205], [0.408, 0.098], [0.472, 0.175]]); ink(t.base)
  poly(c, [[0.545, 0.175], [0.607, 0.10], [0.612, 0.205]]); ink(t.base)
  // 头
  smooth(c, [[0.50, 0.165], [0.575, 0.195], [0.585, 0.265], [0.50, 0.305], [0.415, 0.265], [0.425, 0.195]])
  ink(t.base)
  // 眼
  c.fillStyle = t.dark
  circ(c, 0.463, 0.232, 0.019); c.fill()
  circ(c, 0.543, 0.232, 0.019); c.fill()
  // 鼻
  poly(c, [[0.496, 0.258], [0.508, 0.258], [0.502, 0.268]]); c.fillStyle = t.dark; c.fill()
  // 前爪
  ell(c, 0.40, 0.556, 0.045, 0.02); ink(t.mid, 0)
  ell(c, 0.585, 0.553, 0.045, 0.02); ink(t.mid, 0)
}

function renderOctopus(c, m, t) {
  const ink = makeInk(c, m, t)
  c.lineCap = 'round'
  // 腕足
  const legs = [
    [0.40, 0.32, 0.28, 0.44, 0.245, 0.565],
    [0.43, 0.345, 0.36, 0.51, 0.34, 0.585],
    [0.47, 0.355, 0.45, 0.53, 0.44, 0.59],
    [0.505, 0.36, 0.52, 0.545, 0.545, 0.59],
    [0.535, 0.355, 0.60, 0.53, 0.625, 0.585],
    [0.565, 0.345, 0.68, 0.50, 0.70, 0.565],
    [0.60, 0.32, 0.755, 0.43, 0.755, 0.325],
    [0.395, 0.30, 0.245, 0.395, 0.255, 0.30]
  ]
  for (const L of legs) {
    c.beginPath(); c.moveTo(L[0], L[1])
    c.quadraticCurveTo(L[2], L[3], L[4], L[5])
    c.strokeStyle = t.base; c.lineWidth = 0.030; c.stroke()
    c.strokeStyle = t.hi; c.lineWidth = 0.008; c.stroke()
  }
  // 头
  smooth(c, [[0.50, 0.135], [0.585, 0.185], [0.60, 0.275], [0.55, 0.345], [0.45, 0.345], [0.40, 0.275], [0.415, 0.185]])
  ink(t.base)
  // 头高光
  ell(c, 0.462, 0.198, 0.030, 0.040, -0.3); ink(t.hi, 0)
  // 眼
  c.fillStyle = t.dark
  ell(c, 0.464, 0.288, 0.026, 0.020); c.fill()
  ell(c, 0.536, 0.288, 0.026, 0.020); c.fill()
  c.fillStyle = t.hi
  circ(c, 0.468, 0.284, 0.007); c.fill()
  circ(c, 0.540, 0.284, 0.007); c.fill()
}

function renderFox(c, m, t) {
  const ink = makeInk(c, m, t)
  // 大尾巴
  c.beginPath(); c.moveTo(0.585, 0.50)
  c.bezierCurveTo(0.72, 0.545, 0.855, 0.47, 0.80, 0.345)
  c.bezierCurveTo(0.775, 0.285, 0.70, 0.30, 0.70, 0.375)
  c.bezierCurveTo(0.70, 0.44, 0.64, 0.46, 0.585, 0.44)
  c.closePath(); ink(t.mid)
  // 尾巴尖亮
  c.beginPath(); c.moveTo(0.70, 0.375)
  c.bezierCurveTo(0.75, 0.325, 0.80, 0.35, 0.795, 0.395)
  c.bezierCurveTo(0.76, 0.40, 0.73, 0.40, 0.70, 0.375)
  c.closePath(); ink(t.hi, 0)
  // 身体
  smooth(c, [[0.435, 0.30], [0.375, 0.40], [0.355, 0.545], [0.45, 0.565], [0.565, 0.56], [0.60, 0.50], [0.575, 0.36], [0.515, 0.30]])
  ink(t.base)
  // 前腿亮
  smooth(c, [[0.44, 0.38], [0.415, 0.47], [0.415, 0.555], [0.49, 0.56], [0.50, 0.47], [0.49, 0.38]])
  ink(t.hi, 0)
  // 耳朵
  poly(c, [[0.395, 0.205], [0.372, 0.082], [0.462, 0.152]]); ink(t.base)
  poly(c, [[0.486, 0.148], [0.565, 0.078], [0.585, 0.198]]); ink(t.base)
  // 头（尖吻朝左）
  smooth(c, [[0.545, 0.168], [0.435, 0.168], [0.352, 0.245], [0.452, 0.302], [0.556, 0.288], [0.585, 0.225]])
  ink(t.base)
  // 吻部亮
  smooth(c, [[0.44, 0.245], [0.372, 0.248], [0.448, 0.288], [0.50, 0.28], [0.50, 0.248]])
  ink(t.hi, 0)
  // 眼 + 鼻
  c.fillStyle = t.dark
  ell(c, 0.487, 0.222, 0.018, 0.013, -0.2); c.fill()
  circ(c, 0.362, 0.246, 0.014); c.fill()
}

function renderMushroom(c, m, t) {
  const ink = makeInk(c, m, t)
  // 伞盖
  c.beginPath()
  c.moveTo(0.315, 0.29)
  c.bezierCurveTo(0.325, 0.12, 0.675, 0.12, 0.685, 0.29)
  c.quadraticCurveTo(0.5, 0.325, 0.315, 0.29)
  c.closePath(); ink(t.base)
  // 菌褶
  c.beginPath(); c.moveTo(0.34, 0.288)
  c.quadraticCurveTo(0.5, 0.322, 0.66, 0.288)
  c.strokeStyle = t.dark; c.lineWidth = 0.012; c.stroke()
  // 伞盖高光
  smooth(c, [[0.40, 0.185], [0.47, 0.152], [0.55, 0.163], [0.52, 0.20], [0.44, 0.215]])
  ink(t.hi, 0)
  // 斑点
  c.fillStyle = t.dark
  ell(c, 0.415, 0.213, 0.025, 0.014); c.fill()
  ell(c, 0.565, 0.20, 0.021, 0.012); c.fill()
  ell(c, 0.63, 0.253, 0.017, 0.010); c.fill()
  // 菌柄
  smooth(c, [[0.468, 0.30], [0.462, 0.42], [0.472, 0.505], [0.532, 0.505], [0.542, 0.42], [0.534, 0.30]])
  ink(t.hi)
  // 地面接触影
  ell(c, 0.5, 0.508, 0.095, 0.016); c.fillStyle = 'rgba(26,24,21,0.30)'; c.fill()
}

function renderFern(c, m, t) {
  const ink = makeInk(c, m, t)
  // 主轴
  c.beginPath(); c.moveTo(0.505, 0.56)
  c.quadraticCurveTo(0.47, 0.34, 0.455, 0.115)
  c.strokeStyle = t.mid; c.lineWidth = 0.014; c.stroke()
  // 羽片：沿主轴两侧
  const N = 9
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1)
    const y = 0.535 - k * 0.415
    const x = 0.505 - k * 0.045 - 0.005
    const len = 0.155 * (1 - k * 0.78) + 0.022
    const drop = 0.018 + k * 0.012
    for (const sgn of [-1, 1]) {
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + sgn * len * 0.6, y - drop * 1.6, x + sgn * len, y - drop * 0.2)
      c.quadraticCurveTo(x + sgn * len * 0.55, y + drop * 1.1, x, y + 0.008)
      c.closePath()
      ink(i % 2 === 0 ? t.base : t.mid, m === 'drawn' ? LINE_DRAWN : 0)
    }
  }
  // 顶芽
  ell(c, 0.455, 0.112, 0.014, 0.028); ink(t.base)
  // 茎影
  ell(c, 0.51, 0.562, 0.085, 0.014); c.fillStyle = 'rgba(26,24,21,0.28)'; c.fill()
}

function renderCactus(c, m, t) {
  const ink = makeInk(c, m, t)
  const rr = (x, y, w, h, r) => {
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r)
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r)
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y)
    c.closePath()
  }
  // 左臂
  rr(0.315, 0.315, 0.075, 0.055, 0.026); ink(t.mid)
  rr(0.315, 0.245, 0.055, 0.10, 0.026); ink(t.mid)
  // 右臂
  rr(0.605, 0.255, 0.075, 0.055, 0.026); ink(t.mid)
  rr(0.625, 0.185, 0.055, 0.10, 0.026); ink(t.mid)
  // 主干
  rr(0.432, 0.135, 0.136, 0.40, 0.062); ink(t.base)
  // 棱线
  c.strokeStyle = t.hi; c.lineWidth = 0.012
  c.beginPath(); c.moveTo(0.472, 0.175); c.lineTo(0.472, 0.51); c.stroke()
  c.beginPath(); c.moveTo(0.512, 0.16); c.lineTo(0.512, 0.52); c.stroke()
  c.strokeStyle = t.dark; c.lineWidth = 0.010
  c.beginPath(); c.moveTo(0.548, 0.17); c.lineTo(0.548, 0.515); c.stroke()
  // 刺
  c.strokeStyle = t.dark; c.lineWidth = 0.006
  for (let i = 0; i < 11; i++) {
    const y = 0.185 + i * 0.031
    c.beginPath(); c.moveTo(0.436, y); c.lineTo(0.418, y - 0.008); c.stroke()
    c.beginPath(); c.moveTo(0.564, y + 0.012); c.lineTo(0.582, y + 0.004); c.stroke()
  }
  // 花
  c.fillStyle = t.hi
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    ell(c, 0.50 + Math.cos(a) * 0.022, 0.135 + Math.sin(a) * 0.018, 0.016, 0.011, a); c.fill()
  }
  c.fillStyle = t.dark; circ(c, 0.50, 0.135, 0.011); c.fill()
  ell(c, 0.5, 0.537, 0.10, 0.015); c.fillStyle = 'rgba(26,24,21,0.30)'; c.fill()
}

function renderWatch(c, m, t) {
  const ink = makeInk(c, m, t)
  // 链子
  c.strokeStyle = t.mid; c.lineWidth = 0.016; c.lineCap = 'round'
  c.beginPath(); c.moveTo(0.645, 0.30)
  c.bezierCurveTo(0.78, 0.34, 0.83, 0.46, 0.755, 0.545); c.stroke()
  c.strokeStyle = t.hi; c.lineWidth = 0.005; c.stroke()
  for (let i = 0; i < 5; i++) {
    const k = i / 4
    const x = 0.655 + Math.sin(k * 2.1) * 0.10 + k * 0.02
    const y = 0.305 + k * 0.20
    ell(c, x, y, 0.018, 0.010, 0.7); ink(t.base, m === 'drawn' ? 0.003 : 0)
  }
  // 提环
  c.beginPath(); c.arc(0.50, 0.108, 0.032, 0, Math.PI * 2)
  c.strokeStyle = t.mid; c.lineWidth = 0.016; c.stroke()
  // 表冠
  rect: {
    c.fillStyle = t.mid; c.fillRect(0.478, 0.132, 0.044, 0.030)
    if (m === 'drawn') { c.strokeStyle = t.line; c.lineWidth = LINE_DRAWN; c.strokeRect(0.478, 0.132, 0.044, 0.030) }
  }
  // 表壳
  circ(c, 0.50, 0.325, 0.163); ink(t.base)
  circ(c, 0.50, 0.325, 0.132); ink(t.hi)
  // 刻度
  c.strokeStyle = t.mid; c.lineWidth = 0.008
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    c.beginPath()
    c.moveTo(0.50 + Math.cos(a) * 0.112, 0.325 + Math.sin(a) * 0.112)
    c.lineTo(0.50 + Math.cos(a) * (i % 3 === 0 ? 0.088 : 0.098), 0.325 + Math.sin(a) * (i % 3 === 0 ? 0.088 : 0.098))
    c.stroke()
  }
  // 指针
  c.strokeStyle = t.dark; c.lineCap = 'round'
  c.lineWidth = 0.014
  c.beginPath(); c.moveTo(0.50, 0.325); c.lineTo(0.50, 0.238); c.stroke()
  c.lineWidth = 0.011
  c.beginPath(); c.moveTo(0.50, 0.325); c.lineTo(0.567, 0.368); c.stroke()
  c.lineWidth = 0.005
  c.beginPath(); c.moveTo(0.50, 0.325); c.lineTo(0.445, 0.395); c.stroke()
  c.fillStyle = t.dark; circ(c, 0.50, 0.325, 0.013); c.fill()
  // 高光
  ell(c, 0.44, 0.245, 0.032, 0.016, -0.85); ink(t.hi, 0)
}

function renderCamera(c, m, t) {
  const ink = makeInk(c, m, t)
  // 取景器突起
  c.fillStyle = t.mid; c.fillRect(0.415, 0.185, 0.10, 0.055)
  if (m === 'drawn') { c.strokeStyle = t.line; c.lineWidth = LINE_DRAWN; c.strokeRect(0.415, 0.185, 0.10, 0.055) }
  // 卷片扳手
  c.fillStyle = t.mid; c.fillRect(0.635, 0.195, 0.075, 0.020)
  if (m === 'drawn') { c.strokeStyle = t.line; c.lineWidth = LINE_DRAWN; c.strokeRect(0.635, 0.195, 0.075, 0.020) }
  // 机身
  c.beginPath()
  c.moveTo(0.315, 0.255); c.lineTo(0.685, 0.255)
  c.quadraticCurveTo(0.705, 0.255, 0.705, 0.275)
  c.lineTo(0.705, 0.455); c.quadraticCurveTo(0.705, 0.475, 0.685, 0.475)
  c.lineTo(0.315, 0.475); c.quadraticCurveTo(0.295, 0.475, 0.295, 0.455)
  c.lineTo(0.295, 0.275); c.quadraticCurveTo(0.295, 0.255, 0.315, 0.255)
  c.closePath(); ink(t.base)
  // 皮革纹理段
  c.fillStyle = t.mid; c.fillRect(0.30, 0.29, 0.11, 0.165)
  c.fillRect(0.59, 0.29, 0.11, 0.165)
  if (m === 'real') {
    c.fillStyle = 'rgba(20,18,16,0.22)'
    for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) {
      c.fillRect(0.305 + i * 0.0155, 0.293 + j * 0.018, 0.006, 0.006)
      c.fillRect(0.595 + i * 0.0155, 0.293 + j * 0.018, 0.006, 0.006)
    }
  }
  // 镜头
  circ(c, 0.50, 0.368, 0.098); ink(t.dark)
  circ(c, 0.50, 0.368, 0.078); ink(m === 'drawn' ? t.hi : t.mid)
  circ(c, 0.50, 0.368, 0.048); ink(t.dark)
  const g = c.createRadialGradient(0.478, 0.345, 0.004, 0.50, 0.368, 0.048)
  g.addColorStop(0, 'rgba(232,228,218,0.75)'); g.addColorStop(0.5, 'rgba(140,138,132,0.35)'); g.addColorStop(1, 'rgba(18,16,14,0.7)')
  c.fillStyle = g; circ(c, 0.50, 0.368, 0.048); c.fill()
  // 快门钮
  c.fillStyle = t.hi; c.fillRect(0.335, 0.232, 0.055, 0.026)
  c.fillStyle = t.dark; circ(c, 0.62, 0.235, 0.016); c.fill()
}

function renderKey(c, m, t) {
  const ink = makeInk(c, m, t)
  // 柄环
  circ(c, 0.325, 0.315, 0.098); ink(t.base)
  circ(c, 0.325, 0.315, 0.050); ink(m === 'drawn' ? t.bg : t.bg2)
  // 环高光
  c.beginPath(); c.arc(0.325, 0.315, 0.082, -2.5, -1.2)
  c.strokeStyle = t.hi; c.lineWidth = 0.012; c.stroke()
  // 杆
  c.beginPath()
  c.moveTo(0.415, 0.297); c.lineTo(0.80, 0.297)
  c.lineTo(0.80, 0.333); c.lineTo(0.415, 0.333); c.closePath(); ink(t.base)
  // 齿
  for (const tx of [0.655, 0.735]) {
    c.beginPath()
    c.moveTo(tx, 0.333); c.lineTo(tx, 0.405); c.lineTo(tx + 0.036, 0.405)
    c.lineTo(tx + 0.036, 0.378); c.lineTo(tx + 0.052, 0.378)
    c.lineTo(tx + 0.052, 0.333); c.closePath(); ink(t.base)
  }
  // 杆高光
  c.fillStyle = t.hi; c.fillRect(0.43, 0.302, 0.35, 0.007)
  // 影
  c.fillStyle = 'rgba(26,24,21,0.22)'
  ell(c, 0.46, 0.44, 0.30, 0.026); c.fill()
}

function renderTeapot(c, m, t) {
  const ink = makeInk(c, m, t)
  // 壶嘴
  c.beginPath(); c.moveTo(0.335, 0.315)
  c.quadraticCurveTo(0.245, 0.28, 0.225, 0.205)
  c.lineTo(0.268, 0.195); c.quadraticCurveTo(0.285, 0.275, 0.365, 0.285)
  c.closePath(); ink(t.base)
  // 把手
  c.beginPath(); c.moveTo(0.665, 0.255)
  c.bezierCurveTo(0.795, 0.255, 0.815, 0.435, 0.665, 0.435)
  c.strokeStyle = t.base; c.lineWidth = 0.026; c.stroke()
  c.strokeStyle = t.dark; c.lineWidth = 0.008; c.stroke()
  // 壶身
  smooth(c, [[0.50, 0.205], [0.635, 0.255], [0.665, 0.365], [0.60, 0.492], [0.50, 0.512], [0.40, 0.492], [0.335, 0.365], [0.365, 0.255]])
  ink(t.base)
  // 壶身高光
  smooth(c, [[0.42, 0.245], [0.475, 0.225], [0.505, 0.245], [0.47, 0.42], [0.415, 0.40]])
  ink(t.hi, 0)
  // 盖
  ell(c, 0.50, 0.212, 0.115, 0.028); ink(t.mid)
  circ(c, 0.50, 0.178, 0.022); ink(t.hi)
  // 底影
  ell(c, 0.50, 0.512, 0.135, 0.020); c.fillStyle = 'rgba(26,24,21,0.30)'; c.fill()
}

function renderCompass(c, m, t) {
  const ink = makeInk(c, m, t)
  // 金属外圈
  circ(c, 0.50, 0.32, 0.175); ink(t.base)
  circ(c, 0.50, 0.32, 0.150); ink(t.hi)
  // 罗盘玫瑰
  c.fillStyle = t.dark
  poly(c, [[0.50, 0.155], [0.535, 0.305], [0.50, 0.345], [0.465, 0.305]]); c.fill()
  c.fillStyle = t.mid
  poly(c, [[0.50, 0.485], [0.465, 0.335], [0.50, 0.295], [0.535, 0.335]]); c.fill()
  poly(c, [[0.335, 0.32], [0.465, 0.285], [0.50, 0.32], [0.465, 0.355]]); c.fill()
  poly(c, [[0.665, 0.32], [0.535, 0.285], [0.50, 0.32], [0.535, 0.355]]); c.fill()
  // 刻度
  c.strokeStyle = t.dark; c.lineWidth = 0.007
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    c.beginPath()
    c.moveTo(0.50 + Math.cos(a) * 0.132, 0.32 + Math.sin(a) * 0.132)
    c.lineTo(0.50 + Math.cos(a) * 0.148, 0.32 + Math.sin(a) * 0.148)
    c.stroke()
  }
  circ(c, 0.50, 0.32, 0.014); c.fillStyle = t.dark; c.fill()
  // 高光
  c.beginPath(); c.arc(0.50, 0.32, 0.163, -2.7, -1.5)
  c.strokeStyle = t.hi; c.lineWidth = 0.014; c.stroke()
}

export const PHOTOS = [
  { id: 'cat', name: { en: 'CAT', zh: '猫' }, answer: { en: 'A cat', zh: '猫' }, category: 'animals', image: 'assets/photos/cat.webp', render: renderCat },
  { id: 'octopus', name: { en: 'OCTOPUS', zh: '章鱼' }, answer: { en: 'An octopus', zh: '章鱼' }, category: 'animals', image: 'assets/photos/octopus.webp', render: renderOctopus },
  { id: 'fox', name: { en: 'FOX', zh: '狐狸' }, answer: { en: 'A fox', zh: '狐狸' }, category: 'animals', image: 'assets/photos/fox.webp', render: renderFox },
  { id: 'owl', name: { en: 'OWL', zh: '猫头鹰' }, answer: { en: 'An owl', zh: '猫头鹰' }, category: 'animals', image: 'assets/photos/owl.webp', render: renderFox },
  { id: 'mushroom', name: { en: 'MUSHROOM', zh: '蘑菇' }, answer: { en: 'A mushroom', zh: '蘑菇' }, category: 'plants', image: 'assets/photos/mushroom.webp', render: renderMushroom },
  { id: 'fern', name: { en: 'FERN', zh: '蕨叶' }, answer: { en: 'A fern', zh: '蕨叶' }, category: 'plants', image: 'assets/photos/fern.webp', render: renderFern },
  { id: 'cactus', name: { en: 'CACTUS', zh: '仙人掌' }, answer: { en: 'A cactus', zh: '仙人掌' }, category: 'plants', image: 'assets/photos/cactus.webp', render: renderCactus },
  { id: 'pinecone', name: { en: 'PINE CONE', zh: '松果' }, answer: { en: 'A pine cone', zh: '松果' }, category: 'plants', image: 'assets/photos/pinecone.webp', render: renderMushroom },
  { id: 'watch', name: { en: 'WATCH', zh: '怀表' }, answer: { en: 'A watch', zh: '怀表' }, category: 'objects', image: 'assets/photos/watch.webp', render: renderWatch },
  { id: 'camera', name: { en: 'CAMERA', zh: '相机' }, answer: { en: 'A camera', zh: '相机' }, category: 'objects', image: 'assets/photos/camera.webp', render: renderCamera },
  { id: 'key', name: { en: 'KEY', zh: '钥匙' }, answer: { en: 'A key', zh: '钥匙' }, category: 'objects', image: 'assets/photos/key.webp', render: renderKey },
  { id: 'teapot', name: { en: 'TEAPOT', zh: '茶壶' }, answer: { en: 'A teapot', zh: '茶壶' }, category: 'objects', image: 'assets/photos/teapot.webp', render: renderTeapot },
  { id: 'compass', name: { en: 'COMPASS', zh: '罗盘' }, answer: { en: 'A compass', zh: '罗盘' }, category: 'objects', image: 'assets/photos/compass.webp', render: renderCompass },
  { id: 'sunflower', name: { en: 'SUNFLOWER', zh: '向日葵' }, answer: { en: 'A sunflower', zh: '向日葵' }, category: 'plants', image: 'assets/photos/sunflower.webp' },
  { id: 'telescope', name: { en: 'TELESCOPE', zh: '望远镜' }, answer: { en: 'A telescope', zh: '望远镜' }, category: 'objects', image: 'assets/photos/telescope.webp' },
  { id: 'rabbit', name: { en: 'RABBIT', zh: '兔' }, answer: { en: 'A rabbit', zh: '兔' }, category: 'animals', image: 'assets/photos/rabbit.webp' },
  { id: 'horse', name: { en: 'HORSE', zh: '马' }, answer: { en: 'A horse', zh: '马' }, category: 'animals', image: 'assets/photos/horse.webp' },
  { id: 'deer', name: { en: 'DEER', zh: '鹿' }, answer: { en: 'A deer', zh: '鹿' }, category: 'animals', image: 'assets/photos/deer.webp' },
  { id: 'squirrel', name: { en: 'SQUIRREL', zh: '松鼠' }, answer: { en: 'A squirrel', zh: '松鼠' }, category: 'animals', image: 'assets/photos/squirrel.webp' },
  { id: 'hedgehog', name: { en: 'HEDGEHOG', zh: '刺猬' }, answer: { en: 'A hedgehog', zh: '刺猬' }, category: 'animals', image: 'assets/photos/hedgehog.webp' },
  { id: 'raccoon', name: { en: 'RACCOON', zh: '浣熊' }, answer: { en: 'A raccoon', zh: '浣熊' }, category: 'animals', image: 'assets/photos/raccoon.webp' },
  { id: 'otter', name: { en: 'OTTER', zh: '水獭' }, answer: { en: 'An otter', zh: '水獭' }, category: 'animals', image: 'assets/photos/otter.webp' },
  { id: 'heron', name: { en: 'HERON', zh: '鹭' }, answer: { en: 'A heron', zh: '鹭' }, category: 'animals', image: 'assets/photos/heron.webp' },
  { id: 'duck', name: { en: 'DUCK', zh: '鸭子' }, answer: { en: 'A duck', zh: '鸭子' }, category: 'animals', image: 'assets/photos/duck.webp' },
  { id: 'frog', name: { en: 'FROG', zh: '青蛙' }, answer: { en: 'A frog', zh: '青蛙' }, category: 'animals', image: 'assets/photos/frog.webp' },
  { id: 'turtle', name: { en: 'TURTLE', zh: '乌龟' }, answer: { en: 'A turtle', zh: '乌龟' }, category: 'animals', image: 'assets/photos/turtle.webp' },
  { id: 'snail', name: { en: 'SNAIL', zh: '蜗牛' }, answer: { en: 'A snail', zh: '蜗牛' }, category: 'animals', image: 'assets/photos/snail.webp' },
  { id: 'mouse', name: { en: 'MOUSE', zh: '老鼠' }, answer: { en: 'A mouse', zh: '老鼠' }, category: 'animals', image: 'assets/photos/mouse.webp' },
  { id: 'sheep', name: { en: 'SHEEP', zh: '绵羊' }, answer: { en: 'A sheep', zh: '绵羊' }, category: 'animals', image: 'assets/photos/sheep.webp' },
  { id: 'goat', name: { en: 'GOAT', zh: '山羊' }, answer: { en: 'A goat', zh: '山羊' }, category: 'animals', image: 'assets/photos/goat.webp' },
  { id: 'pig', name: { en: 'PIG', zh: '猪' }, answer: { en: 'A pig', zh: '猪' }, category: 'animals', image: 'assets/photos/pig.webp' },
  { id: 'rose', name: { en: 'ROSE', zh: '玫瑰' }, answer: { en: 'A rose', zh: '玫瑰' }, category: 'plants', image: 'assets/photos/rose.webp' },
  { id: 'tulip', name: { en: 'TULIP', zh: '郁金香' }, answer: { en: 'A tulip', zh: '郁金香' }, category: 'plants', image: 'assets/photos/tulip.webp' },
  { id: 'ivy', name: { en: 'IVY', zh: '常春藤' }, answer: { en: 'Ivy', zh: '常春藤' }, category: 'plants', image: 'assets/photos/ivy.webp' },
  { id: 'moss', name: { en: 'MOSS', zh: '苔藓' }, answer: { en: 'Moss', zh: '苔藓' }, category: 'plants', image: 'assets/photos/moss.webp' },
  { id: 'acorn', name: { en: 'ACORN', zh: '橡子' }, answer: { en: 'An acorn', zh: '橡子' }, category: 'plants', image: 'assets/photos/acorn.webp' },
  { id: 'maple', name: { en: 'MAPLE LEAF', zh: '枫叶' }, answer: { en: 'A maple leaf', zh: '枫叶' }, category: 'plants', image: 'assets/photos/maple.webp' },
  { id: 'bamboo', name: { en: 'BAMBOO', zh: '竹子' }, answer: { en: 'Bamboo', zh: '竹子' }, category: 'plants', image: 'assets/photos/bamboo.webp' },
  { id: 'lily', name: { en: 'LILY', zh: '百合' }, answer: { en: 'A lily', zh: '百合' }, category: 'plants', image: 'assets/photos/lily.webp' },
  { id: 'berry', name: { en: 'BERRIES', zh: '浆果' }, answer: { en: 'Berries', zh: '浆果' }, category: 'plants', image: 'assets/photos/berry.webp' },
  { id: 'willow', name: { en: 'WILLOW', zh: '柳枝' }, answer: { en: 'A willow branch', zh: '柳枝' }, category: 'plants', image: 'assets/photos/willow.webp' },
  { id: 'orchid', name: { en: 'ORCHID', zh: '兰花' }, answer: { en: 'An orchid', zh: '兰花' }, category: 'plants', image: 'assets/photos/orchid.webp' },
  { id: 'thistle', name: { en: 'THISTLE', zh: '蓟花' }, answer: { en: 'A thistle', zh: '蓟花' }, category: 'plants', image: 'assets/photos/thistle.webp' },
  { id: 'lavender', name: { en: 'LAVENDER', zh: '薰衣草' }, answer: { en: 'Lavender', zh: '薰衣草' }, category: 'plants', image: 'assets/photos/lavender.webp' },
  { id: 'dandelion', name: { en: 'DANDELION', zh: '蒲公英' }, answer: { en: 'A dandelion', zh: '蒲公英' }, category: 'plants', image: 'assets/photos/dandelion.webp' },
  { id: 'clover', name: { en: 'CLOVER', zh: '三叶草' }, answer: { en: 'Clover', zh: '三叶草' }, category: 'plants', image: 'assets/photos/clover.webp' },
  { id: 'wheat', name: { en: 'WHEAT', zh: '麦穗' }, answer: { en: 'An ear of wheat', zh: '麦穗' }, category: 'plants', image: 'assets/photos/wheat.webp' },
  { id: 'violin', name: { en: 'VIOLIN', zh: '小提琴' }, answer: { en: 'A violin', zh: '小提琴' }, category: 'objects', image: 'assets/photos/violin.webp' },
  { id: 'scissors', name: { en: 'SCISSORS', zh: '剪刀' }, answer: { en: 'Scissors', zh: '剪刀' }, category: 'objects', image: 'assets/photos/scissors.webp' },
  { id: 'candle', name: { en: 'CANDLE', zh: '蜡烛' }, answer: { en: 'A candle', zh: '蜡烛' }, category: 'objects', image: 'assets/photos/candle.webp' },
  { id: 'clock', name: { en: 'ALARM CLOCK', zh: '闹钟' }, answer: { en: 'An alarm clock', zh: '闹钟' }, category: 'objects', image: 'assets/photos/clock.webp' },
  { id: 'radio', name: { en: 'RADIO', zh: '收音机' }, answer: { en: 'A radio', zh: '收音机' }, category: 'objects', image: 'assets/photos/radio.webp' },
  { id: 'bicycle', name: { en: 'BICYCLE', zh: '自行车' }, answer: { en: 'A bicycle', zh: '自行车' }, category: 'objects', image: 'assets/photos/bicycle.webp' },
  { id: 'hammer', name: { en: 'HAMMER', zh: '锤子' }, answer: { en: 'A hammer', zh: '锤子' }, category: 'objects', image: 'assets/photos/hammer.webp' },
  { id: 'boot', name: { en: 'BOOT', zh: '皮靴' }, answer: { en: 'A boot', zh: '皮靴' }, category: 'objects', image: 'assets/photos/boot.webp' },
  { id: 'hat', name: { en: 'HAT', zh: '礼帽' }, answer: { en: 'A hat', zh: '礼帽' }, category: 'objects', image: 'assets/photos/hat.webp' },
  { id: 'gloves', name: { en: 'GLOVES', zh: '手套' }, answer: { en: 'Gloves', zh: '手套' }, category: 'objects', image: 'assets/photos/gloves.webp' },
  { id: 'bottle', name: { en: 'BOTTLE', zh: '玻璃瓶' }, answer: { en: 'A bottle', zh: '玻璃瓶' }, category: 'objects', image: 'assets/photos/bottle.webp' },
  { id: 'spoon', name: { en: 'SPOON', zh: '汤匙' }, answer: { en: 'A spoon', zh: '汤匙' }, category: 'objects', image: 'assets/photos/spoon.webp' },
  { id: 'bell', name: { en: 'BELL', zh: '铜铃' }, answer: { en: 'A bell', zh: '铜铃' }, category: 'objects', image: 'assets/photos/bell.webp' },
  { id: 'lantern', name: { en: 'LANTERN', zh: '手提灯' }, answer: { en: 'A lantern', zh: '手提灯' }, category: 'objects', image: 'assets/photos/lantern.webp' },
  { id: 'umbrella', name: { en: 'UMBRELLA', zh: '雨伞' }, answer: { en: 'An umbrella', zh: '雨伞' }, category: 'objects', image: 'assets/photos/umbrella.webp' },
  { id: 'glasses', name: { en: 'GLASSES', zh: '眼镜' }, answer: { en: 'Glasses', zh: '眼镜' }, category: 'objects', image: 'assets/photos/glasses.webp' },
  { id: 'eagle', name: { en: 'EAGLE', zh: '雕' }, answer: { en: 'An eagle', zh: '雕' }, category: 'animals', image: 'assets/photos/eagle.webp' },
  { id: 'penguin', name: { en: 'PENGUIN', zh: '企鹅' }, answer: { en: 'A penguin', zh: '企鹅' }, category: 'animals', image: 'assets/photos/penguin.webp' },
  { id: 'seal', name: { en: 'SEAL', zh: '海豹' }, answer: { en: 'A seal', zh: '海豹' }, category: 'animals', image: 'assets/photos/seal.webp' },
  { id: 'wolf', name: { en: 'WOLF', zh: '狼' }, answer: { en: 'A wolf', zh: '狼' }, category: 'animals', image: 'assets/photos/wolf.webp' },
  { id: 'boar', name: { en: 'BOAR', zh: '野猪' }, answer: { en: 'A boar', zh: '野猪' }, category: 'animals', image: 'assets/photos/boar.webp' },
  { id: 'camel', name: { en: 'CAMEL', zh: '骆驼' }, answer: { en: 'A camel', zh: '骆驼' }, category: 'animals', image: 'assets/photos/camel.webp' },
  { id: 'bear', name: { en: 'BEAR', zh: '熊' }, answer: { en: 'A bear', zh: '熊' }, category: 'animals', image: 'assets/photos/bear.webp' },
  { id: 'peacock', name: { en: 'PEACOCK', zh: '孔雀' }, answer: { en: 'A peacock', zh: '孔雀' }, category: 'animals', image: 'assets/photos/peacock.webp' },
  { id: 'flamingo', name: { en: 'FLAMINGO', zh: '火烈鸟' }, answer: { en: 'A flamingo', zh: '火烈鸟' }, category: 'animals', image: 'assets/photos/flamingo.webp' },
  { id: 'swan', name: { en: 'SWAN', zh: '天鹅' }, answer: { en: 'A swan', zh: '天鹅' }, category: 'animals', image: 'assets/photos/swan.webp' },
  { id: 'pelican', name: { en: 'PELICAN', zh: '鹈鹕' }, answer: { en: 'A pelican', zh: '鹈鹕' }, category: 'animals', image: 'assets/photos/pelican.webp' },
  { id: 'lizard', name: { en: 'LIZARD', zh: '蜥蜴' }, answer: { en: 'A lizard', zh: '蜥蜴' }, category: 'animals', image: 'assets/photos/lizard.webp' },
  { id: 'beetle', name: { en: 'BEETLE', zh: '甲虫' }, answer: { en: 'A beetle', zh: '甲虫' }, category: 'animals', image: 'assets/photos/beetle.webp' },
  { id: 'moth', name: { en: 'MOTH', zh: '飞蛾' }, answer: { en: 'A moth', zh: '飞蛾' }, category: 'animals', image: 'assets/photos/moth.webp' },
  { id: 'crab', name: { en: 'CRAB', zh: '螃蟹' }, answer: { en: 'A crab', zh: '螃蟹' }, category: 'animals', image: 'assets/photos/crab.webp' },
  { id: 'typewriter', name: { en: 'TYPEWRITER', zh: '打字机' }, answer: { en: 'A typewriter', zh: '打字机' }, category: 'objects', image: 'assets/photos/typewriter.webp' },
  { id: 'phone', name: { en: 'OLD TELEPHONE', zh: '老电话' }, answer: { en: 'An old telephone', zh: '老电话' }, category: 'objects', image: 'assets/photos/phone.webp' },
  { id: 'binoculars', name: { en: 'BINOCULARS', zh: '双筒镜' }, answer: { en: 'Binoculars', zh: '双筒镜' }, category: 'objects', image: 'assets/photos/binoculars.webp' },
  { id: 'magnifier', name: { en: 'MAGNIFIER', zh: '放大镜' }, answer: { en: 'A magnifier', zh: '放大镜' }, category: 'objects', image: 'assets/photos/magnifier.webp' },
  { id: 'inkwell', name: { en: 'INKWELL', zh: '墨水瓶' }, answer: { en: 'An inkwell', zh: '墨水瓶' }, category: 'objects', image: 'assets/photos/inkwell.webp' },
  { id: 'brush', name: { en: 'BRUSH', zh: '画笔' }, answer: { en: 'A brush', zh: '画笔' }, category: 'objects', image: 'assets/photos/brush.webp' },
  { id: 'envelope', name: { en: 'ENVELOPE', zh: '信封' }, answer: { en: 'An envelope', zh: '信封' }, category: 'objects', image: 'assets/photos/envelope.webp' },
  { id: 'stamp', name: { en: 'STAMP', zh: '邮票' }, answer: { en: 'A stamp', zh: '邮票' }, category: 'objects', image: 'assets/photos/stamp.webp' },
  { id: 'coin', name: { en: 'COIN', zh: '硬币' }, answer: { en: 'A coin', zh: '硬币' }, category: 'objects', image: 'assets/photos/coin.webp' },
  { id: 'ring', name: { en: 'RING', zh: '戒指' }, answer: { en: 'A ring', zh: '戒指' }, category: 'objects', image: 'assets/photos/ring.webp' },
  { id: 'thimble', name: { en: 'THIMBLE', zh: '顶针' }, answer: { en: 'A thimble', zh: '顶针' }, category: 'objects', image: 'assets/photos/thimble.webp' },
  { id: 'needle', name: { en: 'NEEDLE AND THREAD', zh: '针线' }, answer: { en: 'A needle', zh: '针线' }, category: 'objects', image: 'assets/photos/needle.webp' },
  { id: 'button', name: { en: 'BUTTON', zh: '钮扣' }, answer: { en: 'A button', zh: '钮扣' }, category: 'objects', image: 'assets/photos/button.webp' },
  { id: 'spool', name: { en: 'THREAD SPOOL', zh: '线轴' }, answer: { en: 'A spool', zh: '线轴' }, category: 'objects', image: 'assets/photos/spool.webp' },
  { id: 'matches', name: { en: 'MATCHBOX', zh: '火柴盒' }, answer: { en: 'A matchbox', zh: '火柴盒' }, category: 'objects', image: 'assets/photos/matches.webp' },
  { id: 'knife', name: { en: 'POCKET KNIFE', zh: '小刀' }, answer: { en: 'A pocket knife', zh: '小刀' }, category: 'objects', image: 'assets/photos/knife.webp' },
  { id: 'apple', name: { en: 'APPLE', zh: '苹果' }, answer: { en: 'An apple', zh: '苹果' }, category: 'plants', image: 'assets/photos/apple.webp' },
  { id: 'pear', name: { en: 'PEAR', zh: '梨' }, answer: { en: 'A pear', zh: '梨' }, category: 'plants', image: 'assets/photos/pear.webp' },
  { id: 'lemon', name: { en: 'LEMON', zh: '柠檬' }, answer: { en: 'A lemon', zh: '柠檬' }, category: 'plants', image: 'assets/photos/lemon.webp' },
  { id: 'orange', name: { en: 'ORANGE', zh: '橙子' }, answer: { en: 'An orange', zh: '橙子' }, category: 'plants', image: 'assets/photos/orange.webp' },
  { id: 'grapes', name: { en: 'GRAPES', zh: '葡萄' }, answer: { en: 'Grapes', zh: '葡萄' }, category: 'plants', image: 'assets/photos/grapes.webp' },
  { id: 'cherry', name: { en: 'CHERRIES', zh: '樱桃' }, answer: { en: 'Cherries', zh: '樱桃' }, category: 'plants', image: 'assets/photos/cherry.webp' },
  { id: 'pumpkin', name: { en: 'PUMPKIN', zh: '南瓜' }, answer: { en: 'A pumpkin', zh: '南瓜' }, category: 'plants', image: 'assets/photos/pumpkin.webp' },
  { id: 'corn', name: { en: 'CORN', zh: '玉米' }, answer: { en: 'An ear of corn', zh: '玉米' }, category: 'plants', image: 'assets/photos/corn.webp' },
  { id: 'pepper', name: { en: 'CHILLI', zh: '辣椒' }, answer: { en: 'A chilli', zh: '辣椒' }, category: 'plants', image: 'assets/photos/pepper.webp' },
  { id: 'tomato', name: { en: 'TOMATO', zh: '番茄' }, answer: { en: 'A tomato', zh: '番茄' }, category: 'plants', image: 'assets/photos/tomato.webp' },
  { id: 'carrot', name: { en: 'CARROT', zh: '胡萝卜' }, answer: { en: 'A carrot', zh: '胡萝卜' }, category: 'plants', image: 'assets/photos/carrot.webp' },
  { id: 'onion', name: { en: 'ONION', zh: '洋葱' }, answer: { en: 'An onion', zh: '洋葱' }, category: 'plants', image: 'assets/photos/onion.webp' },
  { id: 'garlic', name: { en: 'GARLIC', zh: '大蒜' }, answer: { en: 'Garlic', zh: '大蒜' }, category: 'plants', image: 'assets/photos/garlic.webp' },
  { id: 'strawberry', name: { en: 'STRAWBERRY', zh: '草莓' }, answer: { en: 'A strawberry', zh: '草莓' }, category: 'plants', image: 'assets/photos/strawberry.webp' },
  { id: 'walnut', name: { en: 'WALNUT', zh: '核桃' }, answer: { en: 'A walnut', zh: '核桃' }, category: 'plants', image: 'assets/photos/walnut.webp' },
  { id: 'chestnut', name: { en: 'CHESTNUT', zh: '栗子' }, answer: { en: 'A chestnut', zh: '栗子' }, category: 'plants', image: 'assets/photos/chestnut.webp' },
  { id: 'lamp', name: { en: 'LAMP', zh: '台灯' }, answer: { en: 'A lamp', zh: '台灯' }, category: 'objects', image: 'assets/photos/lamp.webp' },
  { id: 'comb', name: { en: 'COMB', zh: '梳子' }, answer: { en: 'A comb', zh: '梳子' }, category: 'objects', image: 'assets/photos/comb.webp' },
  { id: 'soap', name: { en: 'SOAP', zh: '肥皂' }, answer: { en: 'A bar of soap', zh: '肥皂' }, category: 'objects', image: 'assets/photos/soap.webp' },
  { id: 'cards', name: { en: 'PLAYING CARDS', zh: '扑克牌' }, answer: { en: 'Playing cards', zh: '扑克牌' }, category: 'objects', image: 'assets/photos/cards.webp' },
  { id: 'dice', name: { en: 'DICE', zh: '骰子' }, answer: { en: 'A die', zh: '骰子' }, category: 'objects', image: 'assets/photos/dice.webp' },
  { id: 'map', name: { en: 'MAP', zh: '地图' }, answer: { en: 'A map', zh: '地图' }, category: 'objects', image: 'assets/photos/map.webp' },
  { id: 'pen', name: { en: 'FOUNTAIN PEN', zh: '钢笔' }, answer: { en: 'A pen', zh: '钢笔' }, category: 'objects', image: 'assets/photos/pen.webp' },
  { id: 'pencil', name: { en: 'PENCIL', zh: '铅笔' }, answer: { en: 'A pencil', zh: '铅笔' }, category: 'objects', image: 'assets/photos/pencil.webp' },
  { id: 'eraser', name: { en: 'ERASER', zh: '橡皮' }, answer: { en: 'An eraser', zh: '橡皮' }, category: 'objects', image: 'assets/photos/eraser.webp' },
  { id: 'ruler', name: { en: 'RULER', zh: '直尺' }, answer: { en: 'A ruler', zh: '直尺' }, category: 'objects', image: 'assets/photos/ruler.webp' },
  { id: 'hourglass', name: { en: 'HOURGLASS', zh: '沙漏' }, answer: { en: 'An hourglass', zh: '沙漏' }, category: 'objects', image: 'assets/photos/hourglass.webp' },
  { id: 'scale', name: { en: 'SCALES', zh: '天平' }, answer: { en: 'Scales', zh: '天平' }, category: 'objects', image: 'assets/photos/scale.webp' },
  { id: 'testtube', name: { en: 'TEST TUBE', zh: '试管' }, answer: { en: 'A test tube', zh: '试管' }, category: 'objects', image: 'assets/photos/testtube.webp' },
  { id: 'beaker', name: { en: 'BEAKER', zh: '烧杯' }, answer: { en: 'A beaker', zh: '烧杯' }, category: 'objects', image: 'assets/photos/beaker.webp' },
  { id: 'briefcase', name: { en: 'BRIEFCASE', zh: '小皮箱' }, answer: { en: 'A briefcase', zh: '小皮箱' }, category: 'objects', image: 'assets/photos/briefcase.webp' },
  { id: 'book', name: { en: 'OLD BOOK', zh: '书本' }, answer: { en: 'A book', zh: '书本' }, category: 'objects', image: 'assets/photos/book.webp' },
  { id: 'newspaper', name: { en: 'NEWSPAPER', zh: '报纸' }, answer: { en: 'A newspaper', zh: '报纸' }, category: 'objects', image: 'assets/photos/newspaper.webp' },
  { id: 'calendar', name: { en: 'CALENDAR', zh: '台历' }, answer: { en: 'A calendar', zh: '台历' }, category: 'objects', image: 'assets/photos/calendar.webp' },
  { id: 'pipe', name: { en: 'PIPE', zh: '烟斗' }, answer: { en: 'A pipe', zh: '烟斗' }, category: 'objects', image: 'assets/photos/pipe.webp' },
  { id: 'lighter', name: { en: 'LIGHTER', zh: '打火机' }, answer: { en: 'A lighter', zh: '打火机' }, category: 'objects', image: 'assets/photos/lighter.webp' },
  { id: 'tinbox', name: { en: 'TIN BOX', zh: '铁盒' }, answer: { en: 'A tin box', zh: '铁盒' }, category: 'objects', image: 'assets/photos/tinbox.webp' },
  { id: 'clothespin', name: { en: 'CLOTHESPIN', zh: '木夹' }, answer: { en: 'A clothespin', zh: '木夹' }, category: 'objects', image: 'assets/photos/clothespin.webp' },
  { id: 'tapemeasure', name: { en: 'TAPE MEASURE', zh: '卷尺' }, answer: { en: 'A tape measure', zh: '卷尺' }, category: 'objects', image: 'assets/photos/tapemeasure.webp' },
  { id: 'screwdriver', name: { en: 'SCREWDRIVER', zh: '螺丝刀' }, answer: { en: 'A screwdriver', zh: '螺丝刀' }, category: 'objects', image: 'assets/photos/screwdriver.webp' },
  { id: 'wrench', name: { en: 'WRENCH', zh: '扳手' }, answer: { en: 'A wrench', zh: '扳手' }, category: 'objects', image: 'assets/photos/wrench.webp' },
  { id: 'nails', name: { en: 'NAILS', zh: '钉子' }, answer: { en: 'Nails', zh: '钉子' }, category: 'objects', image: 'assets/photos/nails.webp' },
  { id: 'gear', name: { en: 'GEAR', zh: '齿轮' }, answer: { en: 'A gear', zh: '齿轮' }, category: 'objects', image: 'assets/photos/gear.webp' },
  { id: 'jar', name: { en: 'JAR', zh: '玻璃罐' }, answer: { en: 'A jar', zh: '玻璃罐' }, category: 'objects', image: 'assets/photos/jar.webp' },
  { id: 'basket', name: { en: 'BASKET', zh: '竹篮' }, answer: { en: 'A basket', zh: '竹篮' }, category: 'objects', image: 'assets/photos/basket.webp' },
  { id: 'padlock', name: { en: 'PADLOCK', zh: '锁头' }, answer: { en: 'A padlock', zh: '锁头' }, category: 'objects', image: 'assets/photos/padlock.webp' },
  { id: 'bulb', name: { en: 'LIGHT BULB', zh: '灯泡' }, answer: { en: 'A light bulb', zh: '灯泡' }, category: 'objects', image: 'assets/photos/bulb.webp' },
  { id: 'monkey', name: { en: 'MONKEY', zh: '猴子' }, answer: { en: 'A monkey', zh: '猴子' }, category: 'animals', image: 'assets/photos/monkey.webp' },
  { id: 'elephant', name: { en: 'ELEPHANT', zh: '大象' }, answer: { en: 'An elephant', zh: '大象' }, category: 'animals', image: 'assets/photos/elephant.webp' },
  { id: 'giraffe', name: { en: 'GIRAFFE', zh: '长颈鹿' }, answer: { en: 'A giraffe', zh: '长颈鹿' }, category: 'animals', image: 'assets/photos/giraffe.webp' },
  { id: 'zebra', name: { en: 'ZEBRA', zh: '斑马' }, answer: { en: 'A zebra', zh: '斑马' }, category: 'animals', image: 'assets/photos/zebra.webp' },
  { id: 'lion', name: { en: 'LION', zh: '狮子' }, answer: { en: 'A lion', zh: '狮子' }, category: 'animals', image: 'assets/photos/lion.webp' },
  { id: 'tiger', name: { en: 'TIGER', zh: '老虎' }, answer: { en: 'A tiger', zh: '老虎' }, category: 'animals', image: 'assets/photos/tiger.webp' },
  { id: 'panda', name: { en: 'PANDA', zh: '熊猫' }, answer: { en: 'A panda', zh: '熊猫' }, category: 'animals', image: 'assets/photos/panda.webp' },
  { id: 'kangaroo', name: { en: 'KANGAROO', zh: '袋鼠' }, answer: { en: 'A kangaroo', zh: '袋鼠' }, category: 'animals', image: 'assets/photos/kangaroo.webp' },
  { id: 'sloth', name: { en: 'SLOTH', zh: '树懒' }, answer: { en: 'A sloth', zh: '树懒' }, category: 'animals', image: 'assets/photos/sloth.webp' },
  { id: 'badger', name: { en: 'BADGER', zh: '獾' }, answer: { en: 'A badger', zh: '獾' }, category: 'animals', image: 'assets/photos/badger.webp' },
  { id: 'lobster', name: { en: 'LOBSTER', zh: '龙虾' }, answer: { en: 'A lobster', zh: '龙虾' }, category: 'animals', image: 'assets/photos/lobster.webp' },
  { id: 'jellyfish', name: { en: 'JELLYFISH', zh: '水母' }, answer: { en: 'A jellyfish', zh: '水母' }, category: 'animals', image: 'assets/photos/jellyfish.webp' },
  { id: 'starfish', name: { en: 'STARFISH', zh: '海星' }, answer: { en: 'A starfish', zh: '海星' }, category: 'animals', image: 'assets/photos/starfish.webp' },
  { id: 'seahorse', name: { en: 'SEAHORSE', zh: '海马' }, answer: { en: 'A seahorse', zh: '海马' }, category: 'animals', image: 'assets/photos/seahorse.webp' },
  { id: 'bat', name: { en: 'BAT', zh: '蝙蝠' }, answer: { en: 'A bat', zh: '蝙蝠' }, category: 'animals', image: 'assets/photos/bat.webp' },
  { id: 'raven', name: { en: 'RAVEN', zh: '乌鸦' }, answer: { en: 'A raven', zh: '乌鸦' }, category: 'animals', image: 'assets/photos/raven.webp' },
  { id: 'pinebranch', name: { en: 'PINE BRANCH', zh: '松枝' }, answer: { en: 'A pine branch', zh: '松枝' }, category: 'plants', image: 'assets/photos/pinebranch.webp' },
  { id: 'ginkgo', name: { en: 'GINKGO LEAF', zh: '银杏叶' }, answer: { en: 'A ginkgo leaf', zh: '银杏叶' }, category: 'plants', image: 'assets/photos/ginkgo.webp' },
  { id: 'lotus', name: { en: 'LOTUS', zh: '荷花' }, answer: { en: 'A lotus', zh: '荷花' }, category: 'plants', image: 'assets/photos/lotus.webp' },
  { id: 'aloe', name: { en: 'ALOE', zh: '芦荟' }, answer: { en: 'An aloe', zh: '芦荟' }, category: 'plants', image: 'assets/photos/aloe.webp' },
  { id: 'bolete', name: { en: 'BOLETE', zh: '牛肝菌' }, answer: { en: 'A bolete', zh: '牛肝菌' }, category: 'plants', image: 'assets/photos/bolete.webp' },
  { id: 'lichen', name: { en: 'LICHEN', zh: '地衣' }, answer: { en: 'Lichen', zh: '地衣' }, category: 'plants', image: 'assets/photos/lichen.webp' },
  { id: 'violet2', name: { en: 'VIOLET', zh: '紫罗兰' }, answer: { en: 'A violet', zh: '紫罗兰' }, category: 'plants', image: 'assets/photos/violet2.webp' },
  { id: 'daisy', name: { en: 'DAISY', zh: '雏菊' }, answer: { en: 'A daisy', zh: '雏菊' }, category: 'plants', image: 'assets/photos/daisy.webp' },
  { id: 'camellia', name: { en: 'CAMELLIA', zh: '山茶花' }, answer: { en: 'A camellia', zh: '山茶花' }, category: 'plants', image: 'assets/photos/camellia.webp' },
  { id: 'bambooshoot', name: { en: 'BAMBOO SHOOT', zh: '竹笋' }, answer: { en: 'A bamboo shoot', zh: '竹笋' }, category: 'plants', image: 'assets/photos/bambooshoot.webp' },
  { id: 'gourd', name: { en: 'GOURD', zh: '葫芦' }, answer: { en: 'A gourd', zh: '葫芦' }, category: 'plants', image: 'assets/photos/gourd.webp' },
  { id: 'olive', name: { en: 'OLIVE', zh: '橄榄' }, answer: { en: 'An olive', zh: '橄榄' }, category: 'plants', image: 'assets/photos/olive.webp' },
  { id: 'pomegranate', name: { en: 'POMEGRANATE', zh: '石榴' }, answer: { en: 'A pomegranate', zh: '石榴' }, category: 'plants', image: 'assets/photos/pomegranate.webp' },
  { id: 'fig', name: { en: 'FIG', zh: '无花果' }, answer: { en: 'A fig', zh: '无花果' }, category: 'plants', image: 'assets/photos/fig.webp' },
  { id: 'persimmon', name: { en: 'PERSIMMON', zh: '柿子' }, answer: { en: 'A persimmon', zh: '柿子' }, category: 'plants', image: 'assets/photos/persimmon.webp' },
  { id: 'shark', name: { en: 'SHARK', zh: '鲨鱼' }, answer: { en: 'A shark', zh: '鲨鱼' }, category: 'animals', image: 'assets/photos/shark.webp' },
  { id: 'dolphin', name: { en: 'DOLPHIN', zh: '海豚' }, answer: { en: 'A dolphin', zh: '海豚' }, category: 'animals', image: 'assets/photos/dolphin.webp' },
  { id: 'whale', name: { en: 'WHALE', zh: '鲸鱼' }, answer: { en: 'A whale', zh: '鲸鱼' }, category: 'animals', image: 'assets/photos/whale.webp' },
  { id: 'crocodile', name: { en: 'CROCODILE', zh: '鳄鱼' }, answer: { en: 'A crocodile', zh: '鳄鱼' }, category: 'animals', image: 'assets/photos/crocodile.webp' },
  { id: 'ostrich', name: { en: 'OSTRICH', zh: '鸵鸟' }, answer: { en: 'An ostrich', zh: '鸵鸟' }, category: 'animals', image: 'assets/photos/ostrich.webp' },
  { id: 'parrot', name: { en: 'PARROT', zh: '鹦鹉' }, answer: { en: 'A parrot', zh: '鹦鹉' }, category: 'animals', image: 'assets/photos/parrot.webp' },
  { id: 'hummingbird', name: { en: 'HUMMINGBIRD', zh: '蜂鸟' }, answer: { en: 'A hummingbird', zh: '蜂鸟' }, category: 'animals', image: 'assets/photos/hummingbird.webp' },
  { id: 'chameleon', name: { en: 'CHAMELEON', zh: '变色龙' }, answer: { en: 'A chameleon', zh: '变色龙' }, category: 'animals', image: 'assets/photos/chameleon.webp' },
  { id: 'scorpion', name: { en: 'SCORPION', zh: '蝎子' }, answer: { en: 'A scorpion', zh: '蝎子' }, category: 'animals', image: 'assets/photos/scorpion.webp' },
  { id: 'spider', name: { en: 'SPIDER', zh: '蜘蛛' }, answer: { en: 'A spider', zh: '蜘蛛' }, category: 'animals', image: 'assets/photos/spider.webp' },
  { id: 'butterfly', name: { en: 'BUTTERFLY', zh: '蝴蝶' }, answer: { en: 'A butterfly', zh: '蝴蝶' }, category: 'animals', image: 'assets/photos/butterfly.webp' },
  { id: 'dragonfly', name: { en: 'DRAGONFLY', zh: '蜻蜓' }, answer: { en: 'A dragonfly', zh: '蜻蜓' }, category: 'animals', image: 'assets/photos/dragonfly.webp' },
  { id: 'bee', name: { en: 'BEE', zh: '蜜蜂' }, answer: { en: 'A bee', zh: '蜜蜂' }, category: 'animals', image: 'assets/photos/bee.webp' },
  { id: 'ladybug', name: { en: 'LADYBUG', zh: '瓢虫' }, answer: { en: 'A ladybug', zh: '瓢虫' }, category: 'animals', image: 'assets/photos/ladybug.webp' },
  { id: 'goldfish', name: { en: 'GOLDFISH', zh: '金鱼' }, answer: { en: 'A goldfish', zh: '金鱼' }, category: 'animals', image: 'assets/photos/goldfish.webp' },
  { id: 'gorilla', name: { en: 'GORILLA', zh: '大猩猩' }, answer: { en: 'A gorilla', zh: '大猩猩' }, category: 'animals', image: 'assets/photos/gorilla.webp' },
  { id: 'rhino', name: { en: 'RHINOCEROS', zh: '犀牛' }, answer: { en: 'A rhinoceros', zh: '犀牛' }, category: 'animals', image: 'assets/photos/rhino.webp' },
  { id: 'hippo', name: { en: 'HIPPOPOTAMUS', zh: '河马' }, answer: { en: 'A hippopotamus', zh: '河马' }, category: 'animals', image: 'assets/photos/hippo.webp' },
  { id: 'leopard', name: { en: 'LEOPARD', zh: '豹' }, answer: { en: 'A leopard', zh: '豹' }, category: 'animals', image: 'assets/photos/leopard.webp' },
  { id: 'sealion', name: { en: 'SEA LION', zh: '海狮' }, answer: { en: 'A sea lion', zh: '海狮' }, category: 'animals', image: 'assets/photos/sealion.webp' },
  { id: 'alpaca', name: { en: 'ALPACA', zh: '羊驼' }, answer: { en: 'An alpaca', zh: '羊驼' }, category: 'animals', image: 'assets/photos/alpaca.webp' },
  { id: 'cow', name: { en: 'COW', zh: '奶牛' }, answer: { en: 'A cow', zh: '奶牛' }, category: 'animals', image: 'assets/photos/cow.webp' },
  { id: 'rooster', name: { en: 'ROOSTER', zh: '公鸡' }, answer: { en: 'A rooster', zh: '公鸡' }, category: 'animals', image: 'assets/photos/rooster.webp' },
  { id: 'turkey', name: { en: 'TURKEY', zh: '火鸡' }, answer: { en: 'A turkey', zh: '火鸡' }, category: 'animals', image: 'assets/photos/turkey.webp' },
  { id: 'sparrow', name: { en: 'SPARROW', zh: '麻雀' }, answer: { en: 'A sparrow', zh: '麻雀' }, category: 'animals', image: 'assets/photos/sparrow.webp' },
  { id: 'woodpecker', name: { en: 'WOODPECKER', zh: '啄木鸟' }, answer: { en: 'A woodpecker', zh: '啄木鸟' }, category: 'animals', image: 'assets/photos/woodpecker.webp' },
  { id: 'mole', name: { en: 'MOLE', zh: '鼹鼠' }, answer: { en: 'A mole', zh: '鼹鼠' }, category: 'animals', image: 'assets/photos/mole.webp' },
  { id: 'eel', name: { en: 'EEL', zh: '鳗鱼' }, answer: { en: 'An eel', zh: '鳗鱼' }, category: 'animals', image: 'assets/photos/eel.webp' },
  { id: 'pufferfish', name: { en: 'PUFFERFISH', zh: '河豚' }, answer: { en: 'A pufferfish', zh: '河豚' }, category: 'animals', image: 'assets/photos/pufferfish.webp' },
  { id: 'squid', name: { en: 'SQUID', zh: '鱿鱼' }, answer: { en: 'A squid', zh: '鱿鱼' }, category: 'animals', image: 'assets/photos/squid.webp' },
  { id: 'clam', name: { en: 'CLAM', zh: '蚌' }, answer: { en: 'A clam', zh: '蚌' }, category: 'animals', image: 'assets/photos/clam.webp' },
  { id: 'grasshopper', name: { en: 'GRASSHOPPER', zh: '蝗虫' }, answer: { en: 'A grasshopper', zh: '蝗虫' }, category: 'animals', image: 'assets/photos/grasshopper.webp' },
  { id: 'blueberry', name: { en: 'BLUEBERRY', zh: '蓝莓' }, answer: { en: 'A blueberry', zh: '蓝莓' }, category: 'plants', image: 'assets/photos/blueberry.webp' },
  { id: 'kiwi', name: { en: 'KIWI FRUIT', zh: '猕猴桃' }, answer: { en: 'A kiwi fruit', zh: '猕猴桃' }, category: 'plants', image: 'assets/photos/kiwi.webp' },
  { id: 'pineapple', name: { en: 'PINEAPPLE', zh: '菠萝' }, answer: { en: 'A pineapple', zh: '菠萝' }, category: 'plants', image: 'assets/photos/pineapple.webp' },
  { id: 'watermelon', name: { en: 'WATERMELON', zh: '西瓜' }, answer: { en: 'A watermelon', zh: '西瓜' }, category: 'plants', image: 'assets/photos/watermelon.webp' },
  { id: 'banana', name: { en: 'BANANA', zh: '香蕉' }, answer: { en: 'A banana', zh: '香蕉' }, category: 'plants', image: 'assets/photos/banana.webp' },
  { id: 'coconut', name: { en: 'COCONUT', zh: '椰子' }, answer: { en: 'A coconut', zh: '椰子' }, category: 'plants', image: 'assets/photos/coconut.webp' },
  { id: 'eggplant', name: { en: 'EGGPLANT', zh: '茄子' }, answer: { en: 'An eggplant', zh: '茄子' }, category: 'plants', image: 'assets/photos/eggplant.webp' },
  { id: 'cucumber', name: { en: 'CUCUMBER', zh: '黄瓜' }, answer: { en: 'A cucumber', zh: '黄瓜' }, category: 'plants', image: 'assets/photos/cucumber.webp' },
  { id: 'spinach', name: { en: 'SPINACH', zh: '菠菜' }, answer: { en: 'Spinach', zh: '菠菜' }, category: 'plants', image: 'assets/photos/spinach.webp' },
  { id: 'lettuce', name: { en: 'LETTUCE', zh: '生菜' }, answer: { en: 'Lettuce', zh: '生菜' }, category: 'plants', image: 'assets/photos/lettuce.webp' },
  { id: 'celery', name: { en: 'CELERY', zh: '芹菜' }, answer: { en: 'Celery', zh: '芹菜' }, category: 'plants', image: 'assets/photos/celery.webp' },
  { id: 'broccoli', name: { en: 'BROCCOLI', zh: '西兰花' }, answer: { en: 'Broccoli', zh: '西兰花' }, category: 'plants', image: 'assets/photos/broccoli.webp' },
  { id: 'sweetpotato', name: { en: 'SWEET POTATO', zh: '甘薯' }, answer: { en: 'A sweet potato', zh: '甘薯' }, category: 'plants', image: 'assets/photos/sweetpotato.webp' },
  { id: 'cattail', name: { en: 'CATTAIL', zh: '香蒲' }, answer: { en: 'A cattail', zh: '香蒲' }, category: 'plants', image: 'assets/photos/cattail.webp' },
  { id: 'reed', name: { en: 'REED', zh: '芦苇' }, answer: { en: 'Reeds', zh: '芦苇' }, category: 'plants', image: 'assets/photos/reed.webp' },
  { id: 'iris', name: { en: 'IRIS', zh: '鸢尾花' }, answer: { en: 'An iris', zh: '鸢尾花' }, category: 'plants', image: 'assets/photos/iris.webp' },
  { id: 'record', name: { en: 'VINYL RECORD', zh: '黑胶唱片' }, answer: { en: 'A vinyl record', zh: '黑胶唱片' }, category: 'objects', image: 'assets/photos/record.webp' },
  { id: 'gramophone', name: { en: 'GRAMOPHONE', zh: '留声机' }, answer: { en: 'A gramophone', zh: '留声机' }, category: 'objects', image: 'assets/photos/gramophone.webp' },
  { id: 'thermometer', name: { en: 'THERMOMETER', zh: '温度计' }, answer: { en: 'A thermometer', zh: '温度计' }, category: 'objects', image: 'assets/photos/thermometer.webp' },
  { id: 'syringe', name: { en: 'SYRINGE', zh: '注射器' }, answer: { en: 'A syringe', zh: '注射器' }, category: 'objects', image: 'assets/photos/syringe.webp' },
  { id: 'tweezers', name: { en: 'TWEEZERS', zh: '镊子' }, answer: { en: 'Tweezers', zh: '镊子' }, category: 'objects', image: 'assets/photos/tweezers.webp' },
  { id: 'filmcan', name: { en: 'FILM CANISTER', zh: '胶卷罐' }, answer: { en: 'A film canister', zh: '胶卷罐' }, category: 'objects', image: 'assets/photos/filmcan.webp' },
  { id: 'iron', name: { en: 'IRON', zh: '熨斗' }, answer: { en: 'An iron', zh: '熨斗' }, category: 'objects', image: 'assets/photos/iron.webp' },
  { id: 'pendulum', name: { en: 'PENDULUM', zh: '钟摆' }, answer: { en: 'A pendulum', zh: '钟摆' }, category: 'objects', image: 'assets/photos/pendulum.webp' },
  { id: 'foldingrule', name: { en: 'FOLDING RULE', zh: '折尺' }, answer: { en: 'A folding rule', zh: '折尺' }, category: 'objects', image: 'assets/photos/foldingrule.webp' },
  { id: 'cigarbox', name: { en: 'CIGAR BOX', zh: '雪茄盒' }, answer: { en: 'A cigar box', zh: '雪茄盒' }, category: 'objects', image: 'assets/photos/cigarbox.webp' },
  { id: 'pencilcase', name: { en: 'PENCIL CASE', zh: '铅笔盒' }, answer: { en: 'A pencil case', zh: '铅笔盒' }, category: 'objects', image: 'assets/photos/pencilcase.webp' },
  { id: 'rubberstamp', name: { en: 'RUBBER STAMP', zh: '印章' }, answer: { en: 'A rubber stamp', zh: '印章' }, category: 'objects', image: 'assets/photos/rubberstamp.webp' },
  { id: 'abacus', name: { en: 'ABACUS', zh: '算盘' }, answer: { en: 'An abacus', zh: '算盘' }, category: 'objects', image: 'assets/photos/abacus.webp' },
  { id: 'ashtray', name: { en: 'ASHTRAY', zh: '烟灰缸' }, answer: { en: 'An ashtray', zh: '烟灰缸' }, category: 'objects', image: 'assets/photos/ashtray.webp' },
  { id: 'scroll', name: { en: 'SCROLL', zh: '卷轴' }, answer: { en: 'A scroll', zh: '卷轴' }, category: 'objects', image: 'assets/photos/scroll.webp' },
  { id: 'candlestick', name: { en: 'CANDLESTICK', zh: '烛台' }, answer: { en: 'A candlestick', zh: '烛台' }, category: 'objects', image: 'assets/photos/candlestick.webp' },
  { id: 'memeshark', name: { en: 'SNEAKER SHARK', zh: '球鞋鲨鱼' }, answer: { en: 'A shark in sneakers', zh: '穿球鞋的鲨鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-shark.webp' },
  { id: 'woodman', name: { en: 'STICK MAN', zh: '木棍人' }, answer: { en: 'A walking stick', zh: '会走路的木棍' }, category: 'objects', meme: true, image: 'assets/photos/meme-woodman.webp' },
  { id: 'longcat', name: { en: 'LONG LEGS CAT', zh: '长腿猫' }, answer: { en: 'A cat with human legs', zh: '长着人腿的猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-longcat.webp' },
  { id: 'cowboyfish', name: { en: 'COWBOY FISH', zh: '牛仔金鱼' }, answer: { en: 'A goldfish in a hat', zh: '戴帽子的金鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-fish.webp' },
  { id: 'coolcat', name: { en: 'COOL CAT', zh: '墨镜猫' }, answer: { en: 'A cat in sunglasses', zh: '戴墨镜的猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-coolcat.webp' },
  { id: 'doge2', name: { en: 'OFFICE DOGE', zh: '上班柴犬' }, answer: { en: 'A dog in a suit', zh: '穿西装的狗' }, category: 'animals', meme: true, image: 'assets/photos/meme-doge.webp' },
  { id: 'penguin2', name: { en: 'DOWN JACKET PENGUIN', zh: '羽绒服企鹅' }, answer: { en: 'A penguin in a jacket', zh: '穿羽绒服的企鹅' }, category: 'animals', meme: true, image: 'assets/photos/meme-penguin.webp' },
  { id: 'crab2', name: { en: 'PHOTOGRAPHER CRAB', zh: '拍照螃蟹' }, answer: { en: 'A crab holding a camera', zh: '扛相机的螃蟹' }, category: 'animals', meme: true, image: 'assets/photos/meme-crab.webp' },
  { id: 'panda2', name: { en: 'TAI CHI PANDA', zh: '打太极的熊猫' }, answer: { en: 'A panda doing tai chi', zh: '打太极的熊猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-panda.webp' },
  { id: 'punchmonkey', name: { en: 'PUNCH MONKEY', zh: '一拳猴' }, answer: { en: 'A monkey throwing a punch', zh: '挥拳的猴子' }, category: 'animals', meme: true, image: 'assets/photos/meme-punchmonkey.webp' },
  { id: 'fruitlove', name: { en: 'FRUIT DATING SHOW', zh: '水果恋综' }, answer: { en: 'Fruits on a dating show', zh: '沙发上五个长脸的水果' }, category: 'plants', meme: true, image: 'assets/photos/meme-fruitlove.webp' },
  { id: 'jupiter', name: { en: 'JUPITER EVENT', zh: '木星压城' }, answer: { en: 'A giant planet above the street', zh: '天上压着一颗巨大行星' }, category: 'objects', meme: true, image: 'assets/photos/meme-jupiter.webp' },
  { id: 'chilldog', name: { en: 'CHILL DOG', zh: '冷静狗' }, answer: { en: 'A dog in a sweater on a bench', zh: '穿灰毛衣坐在长椅上的狗' }, category: 'animals', meme: true, image: 'assets/photos/meme-chilldog.webp' },
  { id: 'sideeye', name: { en: 'SIDE EYE DOG', zh: '侧眼狗' }, answer: { en: 'A dog giving a side eye at a laptop', zh: '在电脑前侧眼看人的黄狗' }, category: 'animals', meme: true, image: 'assets/photos/meme-sideeye.webp' },
  { id: 'ramencat', name: { en: 'RAMEN CAT', zh: '拉面猫' }, answer: { en: 'A cat in a ramen bowl', zh: '泡在拉面碗里的猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-ramencat.webp' },
  { id: 'subwaytrex', name: { en: 'SUBWAY REX', zh: '地铁恐龙' }, answer: { en: 'A dinosaur on the subway', zh: '挤地铁的霸王龙' }, category: 'objects', meme: true, image: 'assets/photos/meme-subwaytrex.webp' },
  { id: 'washpanda', name: { en: 'WASHING PANDA', zh: '洗衣机熊猫' }, answer: { en: 'A panda inside a washing machine', zh: '钻进洗衣机的熊猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-washpanda.webp' },
  { id: 'geesemeeting', name: { en: 'GOOSE BOARDROOM', zh: '鹅董会' }, answer: { en: 'Geese in a board meeting', zh: '开董事会的三只鹅' }, category: 'animals', meme: true, image: 'assets/photos/meme-geesemeeting.webp' },
  { id: 'hamster', name: { en: 'GYM HAMSTER', zh: '健身仓鼠' }, answer: { en: 'A hamster lifting weights', zh: '举铁的仓鼠' }, category: 'animals', meme: true, image: 'assets/photos/meme-hamster.webp' },
  { id: 'baguette', name: { en: 'ROCKET BAGUETTE', zh: '火箭法棍' }, answer: { en: 'A baguette flying like a rocket', zh: '像火箭一样飞的法棍' }, category: 'objects', meme: true, image: 'assets/photos/meme-floatingbaguette.webp' },
  { id: 'broccoli', name: { en: 'SCREAMING BROCCOLI', zh: '尖叫西兰花' }, answer: { en: 'A broccoli screaming', zh: '张开大嘴的西兰花' }, category: 'plants', meme: true, image: 'assets/photos/meme-broccoli.webp' },
  { id: 'watermelon2', name: { en: 'WATCHING WATERMELON', zh: '长眼睛的西瓜' }, answer: { en: 'A watermelon with eyes', zh: '长着人眼的西瓜' }, category: 'plants', meme: true, image: 'assets/photos/meme-watermelon.webp' },
  { id: 'cactuswalk', name: { en: 'WALKING CACTUS', zh: '走路的仙人掌' }, answer: { en: 'A cactus walking in sneakers', zh: '穿球鞋走路的仙人掌' }, category: 'plants', meme: true, image: 'assets/photos/meme-cactuswalk.webp' },
  { id: 'lampwalk', name: { en: 'WALKING LAMP', zh: '走路的台灯' }, answer: { en: 'A desk lamp walking on legs', zh: '长出人腿的台灯' }, category: 'objects', meme: true, image: 'assets/photos/meme-lampwalk.webp' },
  { id: 'teapotlegs', name: { en: 'TEAPOT WITH LEGS', zh: '长腿茶壶' }, answer: { en: 'A teapot standing on legs', zh: '站在桌上的长腿茶壶' }, category: 'objects', meme: true, image: 'assets/photos/meme-teapotlegs.webp' },
  { id: 'clockmelt', name: { en: 'MELTING CLOCK', zh: '融化的闹钟' }, answer: { en: 'A melting alarm clock', zh: '塌下来的闹钟' }, category: 'objects', meme: true, image: 'assets/photos/meme-clockmelt.webp' },
  { id: 'eggplantsuit', name: { en: 'OFFICE EGGPLANT', zh: '西装茄子' }, answer: { en: 'An eggplant in a suit at a laptop', zh: '穿西装上班的茄子' }, category: 'plants', meme: true, image: 'assets/photos/meme-eggplantsuit.webp' },
  { id: 'cornguitar', name: { en: 'GUITAR CORN', zh: '弹吉他玉米' }, answer: { en: 'A corn playing a guitar', zh: '弹吉他的玉米' }, category: 'plants', meme: true, image: 'assets/photos/meme-cornguitar.webp' },
  { id: 'mushroombrella', name: { en: 'UMBRELLA MUSHROOM', zh: '打伞蘑菇' }, answer: { en: 'A mushroom holding an umbrella', zh: '打伞的蘑菇' }, category: 'plants', meme: true, image: 'assets/photos/meme-mushroombrella.webp' },
  { id: 'stapler', name: { en: 'COFFEE STAPLER', zh: '喝咖啡的订书机' }, answer: { en: 'A stapler holding a coffee cup', zh: '端着咖啡的订书机' }, category: 'objects', meme: true, image: 'assets/photos/meme-stapler.webp' },
  { id: 'umbrella2', name: { en: 'MUSIC UMBRELLA', zh: '戴耳机雨伞' }, answer: { en: 'An umbrella wearing headphones', zh: '戴耳机的雨伞' }, category: 'objects', meme: true, image: 'assets/photos/meme-umbrella.webp' },
  { id: 'walkingbook', name: { en: 'WALKING BOOK', zh: '走路书本' }, answer: { en: 'A book walking on legs', zh: '长出人腿的书' }, category: 'objects', meme: true, image: 'assets/photos/meme-walkingbook.webp' },
  { id: 'crocbeanie', name: { en: 'CROC IN A BEANIE', zh: '戴帽鳄鱼' }, answer: { en: 'A crocodile in a knitted hat', zh: '戴毛线帽的鳄鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-crocbeanie.webp' },
  { id: 'giraffeumbrella', name: { en: 'UMBRELLA GIRAFFE', zh: '打伞长颈鹿' }, answer: { en: 'A giraffe holding an umbrella', zh: '打伞的长颈鹿' }, category: 'animals', meme: true, image: 'assets/photos/meme-giraffeumbrella.webp' },
  { id: 'duckboots', name: { en: 'DUCK IN BOOTS', zh: '雨靴鸭子' }, answer: { en: 'A rubber duck in rain boots', zh: '穿雨靴的橡皮鸭' }, category: 'animals', meme: true, image: 'assets/photos/meme-duckboots.webp' },
  { id: 'cabbagetie', name: { en: 'CABBAGE WITH TIE', zh: '打领带白菜' }, answer: { en: 'A cabbage wearing a necktie', zh: '打领带的白菜' }, category: 'plants', meme: true, image: 'assets/photos/meme-cabbagetie.webp' },
  { id: 'pineapple', name: { en: 'GLASSES PINEAPPLE', zh: '戴眼镜菠萝' }, answer: { en: 'A pineapple wearing glasses', zh: '戴黑框眼镜的菠萝' }, category: 'plants', meme: true, image: 'assets/photos/meme-pineapple.webp' },
  { id: 'penguinpassport', name: { en: 'PASSPORT PENGUIN', zh: '拿护照企鹅' }, answer: { en: 'A penguin holding a passport', zh: '拿护照的企鹅' }, category: 'animals', meme: true, image: 'assets/photos/meme-penguinpassport.webp' },
  { id: 'sharksweater', name: { en: 'SWEATER SHARK', zh: '毛衣鲨鱼' }, answer: { en: 'A shark in a sweater', zh: '穿毛衣的鲨鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-sharksweater.webp' },
  { id: 'doglegs', name: { en: 'LONG LEGS DOG', zh: '长腿狗' }, answer: { en: 'A dog with human legs', zh: '长着人腿的狗' }, category: 'animals', meme: true, image: 'assets/photos/meme-doglegs.webp' },
  { id: 'dogglasses', name: { en: 'COOL DOG', zh: '墨镜狗' }, answer: { en: 'A dog in sunglasses', zh: '戴墨镜的狗' }, category: 'animals', meme: true, image: 'assets/photos/meme-dogglasses.webp' },
  { id: 'catsuit', name: { en: 'OFFICE CAT', zh: '上班猫' }, answer: { en: 'A cat in a suit at a desk', zh: '穿西装上班的猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-catsuit.webp' },
  { id: 'penguinscarf', name: { en: 'SCARF PENGUIN', zh: '围巾企鹅' }, answer: { en: 'A penguin in a red scarf', zh: '戴红围巾的企鹅' }, category: 'animals', meme: true, image: 'assets/photos/meme-penguinscarf.webp' },
  { id: 'panda2hat', name: { en: 'HAT PANDA', zh: '草帽熊猫' }, answer: { en: 'A panda in a straw hat', zh: '戴草帽的熊猫' }, category: 'animals', meme: true, image: 'assets/photos/meme-panda2hat.webp' },
  { id: 'pajamacroc', name: { en: 'PAJAMA CROC', zh: '睡衣鳄鱼' }, answer: { en: 'A crocodile in pajamas', zh: '穿睡衣的鳄鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-pajamacroc.webp' },
  { id: 'hardhatkoala', name: { en: 'CONSTRUCTION KOALA', zh: '工地考拉' }, answer: { en: 'A koala in a hard hat', zh: '戴安全帽的考拉' }, category: 'animals', meme: true, image: 'assets/photos/meme-hardhatkoala.webp' },
  { id: 'octopusweights', name: { en: 'LIFTING OCTOPUS', zh: '举铁章鱼' }, answer: { en: 'An octopus lifting dumbbells', zh: '举哑铃的章鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-octopusweights.webp' },
  { id: 'cactusscarf', name: { en: 'SCARF CACTUS', zh: '围巾仙人掌' }, answer: { en: 'A cactus in a red scarf', zh: '戴红围巾的仙人掌' }, category: 'plants', meme: true, image: 'assets/photos/meme-cactusscarf.webp' },
  { id: 'mushroomboots', name: { en: 'MUSHROOM IN BOOTS', zh: '雨靴蘑菇' }, answer: { en: 'A mushroom in rain boots', zh: '穿雨靴的蘑菇' }, category: 'plants', meme: true, image: 'assets/photos/meme-mushroomboots.webp' },
  { id: 'lampheadphones', name: { en: 'MUSIC LAMP', zh: '戴耳机台灯' }, answer: { en: 'A desk lamp wearing headphones', zh: '戴耳机的台灯' }, category: 'objects', meme: true, image: 'assets/photos/meme-lampheadphones.webp' },
  { id: 'bowtiehorse', name: { en: 'BOW TIE HORSE', zh: '领结马' }, answer: { en: 'A horse wearing a bow tie', zh: '打领结的马' }, category: 'objects', meme: true, image: 'assets/photos/meme-bowtiehorse.webp' },
  { id: 'chefshark', name: { en: 'CHEF SHARK', zh: '厨师鲨鱼' }, answer: { en: 'A shark in a chef hat', zh: '戴厨师帽的鲨鱼' }, category: 'animals', meme: true, image: 'assets/photos/meme-chefshark.webp' },
  { id: 'venusflytrap', name: { en: 'SKIRT FLYTRAP', zh: '穿裙子捕蝇草' }, answer: { en: 'A flytrap wearing a skirt', zh: '穿裙子的捕蝇草' }, category: 'plants', meme: true, image: 'assets/photos/meme-venusflytrap.webp' },
  { id: 'pumpkinhat', name: { en: 'COWBOY PUMPKIN', zh: '牛仔南瓜' }, answer: { en: 'A pumpkin in a cowboy hat', zh: '戴牛仔帽的南瓜' }, category: 'plants', meme: true, image: 'assets/photos/meme-pumpkinhat.webp' },
  { id: 'blenderboots', name: { en: 'BLENDER IN BOOTS', zh: '雨靴搅拌机' }, answer: { en: 'A blender in rain boots', zh: '穿雨靴的搅拌机' }, category: 'objects', meme: true, image: 'assets/photos/meme-blenderboots.webp' },
  { id: 'tieguitar', name: { en: 'GUITAR TIE', zh: '弹吉他领带' }, answer: { en: 'A necktie playing a guitar', zh: '弹吉他的领带' }, category: 'objects', meme: true, image: 'assets/photos/meme-tieguitar.webp' },
  { id: 'gradgoat', name: { en: 'GRADUATE GOAT', zh: '毕业山羊' }, answer: { en: 'A goat in a graduation gown', zh: '穿学士服的山羊' }, category: 'animals', meme: true, image: 'assets/photos/meme-gradgoat.webp' },
  { id: 'boxchicken', name: { en: 'BOXING CHICKEN', zh: '拳击鸡' }, answer: { en: 'A chicken in boxing gloves', zh: '戴拳击手套的鸡' }, category: 'objects', meme: true, image: 'assets/photos/meme-boxchicken.webp' },
  { id: 'sleepbanana', name: { en: 'SLEEPING BANANA', zh: '睡袋香蕉' }, answer: { en: 'A banana in a sleeping bag', zh: '睡在睡袋里的香蕉' }, category: 'plants', meme: true, image: 'assets/photos/meme-sleepbanana.webp' },
  { id: 'strawberryphones', name: { en: 'MUSIC STRAWBERRY', zh: '戴耳机草莓' }, answer: { en: 'A strawberry wearing headphones', zh: '戴耳机的草莓' }, category: 'plants', meme: true, image: 'assets/photos/meme-strawberryphones.webp' },
  { id: 'flyingchair', name: { en: 'FLYING CHAIR', zh: '飞行办公椅' }, answer: { en: 'An office chair flying like a helicopter', zh: '像直升机一样飞的办公椅' }, category: 'objects', meme: true, image: 'assets/photos/meme-flyingchair.webp' },
  { id: 'tietypewriter', name: { en: 'TIE TYPEWRITER', zh: '打领带打字机' }, answer: { en: 'A typewriter wearing a tie', zh: '戴领带的打字机' }, category: 'objects', meme: true, image: 'assets/photos/meme-tietypewriter.webp' },
  { id: 'firebunny', name: { en: 'FIRE BUNNY', zh: '消防兔子' }, answer: { en: 'A rabbit in a fire helmet', zh: '戴消防帽的兔子' }, category: 'animals', meme: true, image: 'assets/photos/meme-firebunny.webp' },
  { id: 'glassesellie', name: { en: 'READING ELEPHANT', zh: '眼镜大象' }, answer: { en: 'An elephant in glasses', zh: '戴眼镜的大象' }, category: 'animals', meme: true, image: 'assets/photos/meme-glassesellie.webp' },
  { id: 'coolchilli', name: { en: 'COOL CHILLI', zh: '皮衣辣椒' }, answer: { en: 'A chilli in a leather jacket', zh: '穿皮衣的辣椒' }, category: 'plants', meme: true, image: 'assets/photos/meme-coolchilli.webp' },
  { id: 'crownlettuce', name: { en: 'CROWN LETTUCE', zh: '皇冠生菜' }, answer: { en: 'A lettuce wearing a crown', zh: '戴皇冠的生菜' }, category: 'plants', meme: true, image: 'assets/photos/meme-crownlettuce.webp' },
  { id: 'walkwatch', name: { en: 'WALKING WATCH', zh: '走路怀表' }, answer: { en: 'A pocket watch walking on legs', zh: '长出人腿的怀表' }, category: 'objects', meme: true, image: 'assets/photos/meme-walkwatch.webp' },
  { id: 'tophatviolin', name: { en: 'GENTLEMAN VIOLIN', zh: '礼帽小提琴' }, answer: { en: 'A violin in a top hat', zh: '戴礼帽的小提琴' }, category: 'objects', meme: true, image: 'assets/photos/meme-tophatviolin.webp' },
  { id: 'aviatorpig', name: { en: 'AVIATOR PIG', zh: '皮衣猪' }, answer: { en: 'A pig in aviator sunglasses', zh: '戴飞行墨镜的猪' }, category: 'animals', meme: true, image: 'assets/photos/meme-aviatorpig.webp' },
  { id: 'balletbear', name: { en: 'BALLET BEAR', zh: '芭蕾熊' }, answer: { en: 'A bear in a ballet tutu', zh: '穿芭蕾裙的熊' }, category: 'objects', meme: true, image: 'assets/photos/meme-balletbear.webp' },
  { id: 'sneakergrapes', name: { en: 'SNEAKER GRAPES', zh: '球鞋葡萄' }, answer: { en: 'Grapes wearing sneakers', zh: '穿球鞋的葡萄' }, category: 'plants', meme: true, image: 'assets/photos/meme-sneakergrapes.webp' },
  { id: 'hatsunflower', name: { en: 'HAT SUNFLOWER', zh: '草帽向日葵' }, answer: { en: 'A sunflower in a straw hat', zh: '戴草帽的向日葵' }, category: 'plants', meme: true, image: 'assets/photos/meme-hatsunflower.webp' },
  { id: 'swimclock', name: { en: 'SWIMMING CLOCK', zh: '泳帽闹钟' }, answer: { en: 'An alarm clock in swim goggles', zh: '戴泳镜的闹钟' }, category: 'objects', meme: true, image: 'assets/photos/meme-swimclock.webp' },
  { id: 'mittenscissors', name: { en: 'MITTEN SCISSORS', zh: '手套剪刀' }, answer: { en: 'Scissors wearing mittens', zh: '戴手套的剪刀' }, category: 'objects', meme: true, image: 'assets/photos/meme-mittenscissors.webp' },
  { id: 'readerwolf', name: { en: 'READING WOLF', zh: '开衫狼' }, answer: { en: 'A wolf in glasses and a cardigan', zh: '戴眼镜穿开衫的狼' }, category: 'animals', meme: true, image: 'assets/photos/meme-readerwolf.webp' },
  { id: 'paintatomato', name: { en: 'PAINTER TOMATO', zh: '画番茄' }, answer: { en: 'A tomato in a beret with a brush', zh: '戴贝雷帽拿画笔的番茄' }, category: 'plants', meme: true, image: 'assets/photos/meme-paintatomato.webp' },
  { id: 'joggingcarrot', name: { en: 'JOGGING CARROT', zh: '跑步胡萝卜' }, answer: { en: 'A carrot in headphones and shoes', zh: '戴耳机穿跑鞋的胡萝卜' }, category: 'plants', meme: true, image: 'assets/photos/meme-joggingcarrot.webp' },
  { id: 'gentlemanphone', name: { en: 'GENTLEMAN PHONE', zh: '绅士电话' }, answer: { en: 'An old phone in a top hat', zh: '戴礼帽的老电话' }, category: 'objects', meme: true, image: 'assets/photos/meme-gentlemanphone.webp' },
  { id: 'winterhammer', name: { en: 'WINTER HAMMER', zh: '冬装锤子' }, answer: { en: 'A hammer in a beanie and mittens', zh: '戴毛线帽和手套的锤子' }, category: 'objects', meme: true, image: 'assets/photos/meme-winterhammer.webp' },
  { id: 'briefcaserabbit', name: { en: 'BUSINESS RABBIT', zh: '公文包兔子' }, answer: { en: 'A rabbit in a suit with a briefcase', zh: '提公文包的西装兔子' }, category: 'animals', meme: true, image: 'assets/photos/meme-briefcaserabbit.webp' },
  { id: 'rainfrog', name: { en: 'RAIN FROG', zh: '打伞青蛙' }, answer: { en: 'A frog under a leaf umbrella', zh: '举着叶子伞的青蛙' }, category: 'animals', meme: true, image: 'assets/photos/meme-rainfrog.webp' },
  { id: 'sneakerlemon', name: { en: 'SNEAKER LEMON', zh: '球鞋柠檬' }, answer: { en: 'A lemon in big sneakers', zh: '穿大球鞋的柠檬' }, category: 'plants', meme: true, image: 'assets/photos/meme-sneakerlemon.webp' },
  { id: 'leathersheep', name: { en: 'LEATHER SHEEP', zh: '皮衣羊' }, answer: { en: 'A sheep in a leather jacket', zh: '穿皮夹克的羊' }, category: 'animals', meme: true, image: 'assets/photos/meme-leathersheep.webp' },
  { id: 'coolcompass', name: { en: 'COOL COMPASS', zh: '墨镜指南针' }, answer: { en: 'A compass in sunglasses', zh: '戴墨镜的指南针' }, category: 'objects', meme: true, image: 'assets/photos/meme-coolcompass.webp' },
  { id: 'chefeggplant', name: { en: 'CHEF EGGPLANT', zh: '厨师茄子' }, answer: { en: 'An eggplant in a chef hat', zh: '戴厨师帽的茄子' }, category: 'plants', meme: true, image: 'assets/photos/meme-chefeggplant.webp' },
  { id: 'tiestool', name: { en: 'TIE STOOL', zh: '领带凳子' }, answer: { en: 'A stool wearing a tie', zh: '打领带的凳子' }, category: 'objects', meme: true, image: 'assets/photos/meme-tiestool.webp' }
]

export function answerText(photo, lang) {
  const a = photo.answer
  if (typeof a === 'string') return a
  return (a && (a[lang] || a.en)) || ''
}
export function nameText(photo, lang) {
  const n = photo.name
  if (typeof n === 'string') return n
  return (n && (n[lang] || n.en)) || ''
}


// 图鉴里的「线索」：每条是一小段故事，按 PHOTOS 的顺序连起来是一条完整的叙述
export const CLUE_STORY = {
  cat: {
    zh: '第一卷我留在了柜子最下层。上面的东西，我不想再看见。',
    en: 'I left roll one at the bottom of the cabinet. I did not want to see what was above it again.'
  },
  octopus: {
    zh: '海边那几张是最后拍的。那天潮水退得很远，像有人在底下把水抽走。',
    en: 'The seaside frames came last. The tide went out unusually far, as if something below had pulled the water away.'
  },
  fox: {
    zh: '狐狸那张是偷拍的。它回头看了我一眼，我当成了一句警告。',
    en: 'The fox was shot without asking. It looked back once. I took it as a warning.'
  },
  owl: {
    zh: '猫头鹰在夜里叫了三声。当地人说，那是在替人报数。',
    en: 'The owl called three times that night. The locals say that is how it counts for someone.'
  },
  mushroom: {
    zh: '蘑菇长在旧地基上。往下挖三尺什么也没有，只有土的颜色不对。',
    en: 'The mushrooms grew on an old foundation. Three feet down there was nothing — only the colour of the soil was wrong.'
  },
  fern: {
    zh: '蕨菜压得太薄、太整齐了。做的人像在照标本，不像从野外采的。',
    en: 'The fern was pressed too thin, too neat. Whoever did it was copying a specimen, not gathering in the field.'
  },
  cactus: {
    zh: '仙人掌是在窗台上拍的。那窗台属于一间没人住的房子。',
    en: 'The cactus stood on a windowsill. The windowsill belonged to a house with nobody in it.'
  },
  pinecone: {
    zh: '松果底下粘着一小片纸，一碰就散。我只来得及看清一个字。',
    en: 'A scrap of paper was stuck under the pinecone. It came apart at a touch. I read one character before it went.'
  },
  watch: {
    zh: '表停在三点十七分。我查过那天的记录，没有停电。',
    en: 'The watch stopped at 3:17. I checked the records for that day. There was no power cut.'
  },
  camera: {
    zh: '相机不是我的。它在我包里待了一整卷，我一次也没用过它。',
    en: 'The camera is not mine. It sat in my bag for a whole roll. I never used it once.'
  },
  key: {
    zh: '这把钥匙对不上任何一扇门。我一扇一扇试过，十七扇。',
    en: 'This key fits none of the doors. I tried them one by one. Seventeen.'
  },
  teapot: {
    zh: '茶壶是干的，壶底却有一圈水痕，像刚被人倒空。',
    en: 'The teapot was dry, yet a ring of water marked the bottom, as if it had just been emptied.'
  },
  compass: {
    zh: '罗盘在这间屋子里指的方向，和屋外差了一百八十度。',
    en: 'Inside that room the compass pointed one hundred and eighty degrees from where it pointed outside.'
  },
  sunflower: {
    zh: '向日葵全都朝一个方向。可那天没有太阳。',
    en: 'Every sunflower faced the same way. There was no sun that day.'
  },
  telescope: {
    zh: '最后一夜我举着望远镜看了很久。那边也有人在看我。',
    en: 'On the last night I watched through the telescope for a long time. Someone over there was watching me too.'
  }
}

export const CATEGORIES = [
  { id: 'animals', label: 'ANIMALS' },
  { id: 'plants', label: 'PLANTS' },
  { id: 'objects', label: 'OBJECTS' }
]

// 题库配比：梗图（不合常理的图）进所有类别，正常照片只留极少
const MEMES = PHOTOS.filter(p => p.meme)
const NORMALS = PHOTOS.filter((p, i) => !p.meme && i % 14 === 0)

export function photosIn(category) {
  // 三类题目里都混入梗图，这样每张图第一眼都不合常理，擦一点认不出来
  if (category === 'meme') return MEMES
  if (category === 'all') return NORMALS.concat(MEMES)
  return NORMALS.filter(p => p.category === category).concat(MEMES)
}

// 让元素文件成为答案文案/分类的权威来源（用户在面板里改了就生效）
export function applyElementOverrides(els) {
  if (!els) return
  for (const p of PHOTOS) {
    const e = els[p.id]
    if (!e) continue
    if (typeof e.answer === 'string' && e.answer) {
      if (typeof p.answer === 'string') p.answer = e.answer
      else p.answer.en = e.answer
    }
    if (typeof e.answerZh === 'string' && e.answerZh && typeof p.answer === 'object') p.answer.zh = e.answerZh
    if (typeof e.label === 'string' && e.label) {
      if (typeof p.name === 'string') p.name = e.label
      else p.name.en = e.label
    }
    if (typeof e.labelZh === 'string' && e.labelZh && typeof p.name === 'object') p.name.zh = e.labelZh
    if (typeof e.category === 'string' && e.category) p.category = e.category
  }
}

// ---------- 实拍素材：加载 / 裁切 / 线稿化 ----------

const PHOTO_AR = 1 / 0.625 // 8:5

function coverRect(iw, ih, ar) {
  let sw = iw, sh = ih, sx = 0, sy = 0
  if (iw / ih > ar) { sw = ih * ar; sx = (iw - sw) / 2 }
  else { sh = iw / ar; sy = (ih - sh) / 2 }
  return { sx, sy, sw, sh }
}

// 并行加载所有照片；超时就放弃，落回程序化绘制
export function loadImages(timeoutMs = 15000, onProgress) {
  const list = PHOTOS.filter(p => p.image)
  let done = 0
  const jobs = list.map(p => new Promise(resolve => {
    const img = new Image()
    img.onload = () => { p.img = img; done++; if (onProgress) onProgress(done, list.length); resolve(true) }
    img.onerror = () => { done++; if (onProgress) onProgress(done, list.length); resolve(false) }
    img.src = p.image
  }))
  const all = Promise.all(jobs)
  const timer = new Promise(resolve => setTimeout(resolve, timeoutMs))
  return Promise.race([all, timer]).then(() => {
    return PHOTOS.filter(p => p.img).length
  })
}

// 同一张实拍照 → 「线稿」：用米色纸 + 墨色三阶海报化 + 边缘描线。
// 实拍照是彩色的，线稿版就做成印刷插图的感觉，两个表现一眼分得开。
const drawnCache = {}
const PAPER_RGB = [247, 236, 212]
const INK_RGB = [56, 44, 32]
function lerpRGB(a, b, k) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ]
}
function drawnFor(photo) {
  if (drawnCache[photo.id]) return drawnCache[photo.id]
  const img = photo.img
  if (!img) return null
  const W = 520, H = 325
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const c = cv.getContext('2d')
  drawFitted(c, img, 0, 0, W, H)
  let src
  try { src = c.getImageData(0, 0, W, H) } catch (e) { return null }
  const d = src.data
  const n = W * H
  const lum = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    lum[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255
  }
  // 3x3 均值模糊，压掉噪点，不然描线全是碎点
  const blur = new Float32Array(n)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, cnt = 0
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= H) continue
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          if (xx < 0 || xx >= W) continue
          s += lum[yy * W + xx]; cnt++
        }
      }
      blur[y * W + x] = s / cnt
    }
  }
  const out = c.createImageData(W, H)
  // 5 阶印刷网点：阶数太少（3 阶）会把主体糊成一团，认不出来
  const STEPS = 5
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const v0 = lum[i]
      const q = Math.min(STEPS - 1, Math.floor((1 - v0) * STEPS))
      let k = 0.04 + (q / (STEPS - 1)) * 0.86
      // 描线用模糊后的梯度，避免噪点变成碎线
      const gx = blur[y * W + Math.min(W - 1, x + 1)] - blur[y * W + Math.max(0, x - 1)]
      const gy = blur[Math.min(H - 1, y + 1) * W + x] - blur[Math.max(0, y - 1) * W + x]
      const mag = Math.abs(gx) + Math.abs(gy)
      if (mag > 0.07) k = 1.0
      else if (mag > 0.045) k = Math.max(k, 0.80)
      const rgb = lerpRGB(PAPER_RGB, INK_RGB, k)
      const o = i * 4
      out.data[o] = rgb[0]
      out.data[o + 1] = rgb[1]
      out.data[o + 2] = rgb[2]
      out.data[o + 3] = 255
    }
  }
  c.putImageData(out, 0, 0)
  drawnCache[photo.id] = cv
  return cv
}

// 把图片铺满 (x,y,w,h)。crop 可选：{ zoom, biasX, biasY }
// zoom > 1 表示往里裁（画面放大），bias -1..1 把主体推到偏一侧 —— 难度靠这个升。
function drawFitted(c, img, x, y, w, h, crop) {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const ar = iw / ih
  const target = w / h
  const zoom = Math.max(1, (crop && crop.zoom) || 1)
  const bx = crop ? Math.max(-1, Math.min(1, crop.biasX || 0)) : 0
  const by = crop ? Math.max(-1, Math.min(1, crop.biasY || 0)) : 0

  // 竖图且没放大：按高度放满，左右用模糊边缘拉伸补齐
  if (zoom === 1 && ar / target < 0.80) {
    const dw = ar * h
    const x0 = x + (w - dw) / 2
    const strip = Math.max(2, Math.round(iw * 0.012))
    const pad = w * 0.03
    c.save()
    try { c.filter = 'blur(8px)' } catch (e) { }
    c.drawImage(img, 0, 0, strip, ih, x - pad, y - h * 0.04, x0 - x + pad, h * 1.08)
    c.drawImage(img, iw - strip, 0, strip, ih, x0 + dw - pad, y - h * 0.04, (x + w) - (x0 + dw) + pad, h * 1.08)
    try { c.filter = 'none' } catch (e) { }
    c.restore()
    c.drawImage(img, 0, 0, iw, ih, x0, y, dw, h)
    return
  }

  // 常规：取最大的 8:5 内接窗口，再按 zoom 收小，然后用 bias 挪位置
  let sw, sh
  if (ar >= target) { sh = ih; sw = ih * target } else { sw = iw; sh = iw / target }
  sw /= zoom
  sh /= zoom
  const slackX = Math.max(0, iw - sw)
  const slackY = Math.max(0, ih - sh)
  const sx = Math.max(0, Math.min(slackX, slackX / 2 + bx * slackX / 2))
  const sy = Math.max(0, Math.min(slackY, slackY / 2 + by * slackY / 2))
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

// 把一张图片铺满整个单位空间（0..1 × 0..0.625）
function coverUnit(c, img, crop) {
  drawFitted(c, img, 0, 0, 1, 0.625, crop)
}

// 把一张照片画进 ctx（宽 W、高 H，H 应为 W*0.625）
export function drawPhoto(c, photo, W, H, medium, crop) {
  const hasImg = photo.img && (photo.img.naturalWidth || photo.img.width) > 0
  if (hasImg) {
    c.save()
    c.setTransform(W, 0, 0, W, 0, 0)
    if (medium === 'drawn') {
      const dv = drawnFor(photo)
      coverUnit(c, dv || photo.img, crop)
    } else {
      // 实拍：直接上彩色原图，只做很轻的提对比
      try { c.filter = 'contrast(1.06) saturate(1.04)' } catch (e) { }
      coverUnit(c, photo.img, crop)
      try { c.filter = 'none' } catch (e) { }
    }
    dust(c, photo)
    c.restore()
    c.setTransform(1, 0, 0, 1, 0, 0)
    return
  }
  if (!photo.render) {
    // 素材没到又没线稿兜底：画一块中性底
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#8a8782'
    c.fillRect(0, 0, W, H)
    return
  }

  const t = tones(medium)
  c.save()
  c.setTransform(W, 0, 0, W, 0, 0)
  const bg = c.createLinearGradient(0.1, 0, 0.85, 0.625)
  bg.addColorStop(0, medium === 'drawn' ? '#b4b1aa' : '#6a6863')
  bg.addColorStop(0.55, t.bg)
  bg.addColorStop(1, medium === 'drawn' ? '#908d86' : '#4b4945')
  c.fillStyle = bg
  c.fillRect(0, 0, 1, 0.625)
  if (medium === 'real') clutter(c, t, photo.id.length + photo.name.charCodeAt(0))
  // 落影
  c.save()
  try { c.filter = medium === 'real' ? 'blur(9px)' : 'blur(3px)' } catch (e) {}
  c.fillStyle = 'rgba(22,20,17,0.34)'
  ell(c, 0.51, 0.545, 0.24, 0.028); c.fill()
  c.restore()
  photo.render(c, medium, t)
  dust(c, photo)
  c.restore()
  c.setTransform(1, 0, 0, 1, 0, 0)
}

// 灰尘与划痕：烘进照片里，显影后依然在
function dust(c, photo) {
  let s2 = 7717 + photo.id.length * 131
  const rnd = () => { s2 = (s2 * 9301 + 49297) % 233280; return s2 / 233280 }
  for (let i = 0; i < 80; i++) {
    const x = rnd(), y = rnd() * 0.625, r = 0.0012 + rnd() * 0.0038
    c.fillStyle = rnd() > 0.45
      ? 'rgba(242,238,228,' + (0.08 + rnd() * 0.20).toFixed(3) + ')'
      : 'rgba(18,16,13,' + (0.10 + rnd() * 0.26).toFixed(3) + ')'
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill()
  }
  c.lineWidth = 0.0012
  for (let i = 0; i < 5; i++) {
    const x = rnd(), y = rnd() * 0.5, len = 0.02 + rnd() * 0.09
    c.strokeStyle = 'rgba(238,232,220,' + (0.05 + rnd() * 0.08).toFixed(3) + ')'
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + len * 0.05, y + len); c.stroke()
  }
}
