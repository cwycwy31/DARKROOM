// 关卡表 + 星级规则 + 案卷文本。
// 40 关由下面的名字/案卷表生成，难度按序号爬坡；每 5 关一个考验关。

const NAMES = [
  ['初次显影', 'First Prints'], ['野外笔记', 'Field Notes'], ['证物间', 'Evidence Room'],
  ['线稿册', 'Ink Studies'], ['压花册', 'Pressed Leaves'], ['档案总卷', 'The Archive'],
  ['混合试片', 'Mixed Proofs'], ['混合底片', 'Mixed Negatives'], ['档案终卷', 'Final File'],
  ['第二只眼', 'Second Eye'], ['冲洗单', 'Wash Sheet'], ['干燥架', 'Drying Rack'],
  ['暗格', 'Hidden Drawer'], ['双曝光', 'Double Exposure'], ['夜班', 'Night Shift'],
  ['借出的底片', 'Loaned Roll'], ['曝光表', 'Exposure Chart'], ['夹子与编号', 'Clips and Numbers'],
  ['暗房灰尘', 'Darkroom Dust'], ['第三次显影', 'Third Development'], ['底片边缘', 'Film Edge'],
  ['观片灯', 'Light Table'], ['定影不全', 'Underfixed'], ['灰阶', 'Gray Scale'],
  ['倒放的相纸', 'Reversed Paper'], ['无人签收', 'Unclaimed'], ['一卷空白', 'A Blank Roll'],
  ['药水配方', 'Chemistry'], ['反光板', 'Reflector'], ['沉底的底片', 'Sunken Film'],
  ['破格', 'Torn Frame'], ['显影过度', 'Overdeveloped'], ['影子自拍', 'Self Portrait'],
  ['第七卷', 'Roll Seven'], ['柜子深处', 'Deep Cabinet'], ['存档室', 'Basement Store'],
  ['同一双手', 'Same Hands'], ['最后一次冲洗', 'Last Wash'], ['灯灭', 'Lights Out'],
  ['归档', 'Closing File']
]

const STORIES = [
  ['第一卷只有动物。委托人说，先练手。', 'Roll one: animals only. The client said, warm up first.'],
  ['第二卷是野外采的，边角还沾着泥。', 'Roll two came from the field. Still muddy at the corners.'],
  ['第三卷从证物间调出来，编号被人撕掉了。', 'Roll three was signed out of evidence. The number was torn off.'],
  ['这些不是照片，是有人照着照片画的。', 'These are not photographs. Someone drew them from photographs.'],
  ['压花册里夹着一张字条：别相信第一卷。', 'A note slipped out of the album: do not trust roll one.'],
  ['总卷的扉页上，是同一双手的指纹。', 'The front page of the master file carries the same thumbprint.'],
  ['试片里混了三种底片，洗的人很赶。', 'Three different stocks in one tray. Whoever developed these was in a hurry.'],
  ['底片边缘磨得发白，被翻过很多次。', 'The edges are scratched thin — handled many times.'],
  ['终卷只有一张照片，背面写着：谢谢你看清它。', 'One photograph, and on the back: thank you for seeing it clearly.'],
  ['这一卷有两只眼睛在看同一处。', 'In this roll, two eyes were watching the same spot.'],
  ['冲洗单上少了一个名字。', 'One name is missing from the wash sheet.'],
  ['相纸挂在架子上，一夜没干。', 'The prints hung on the rack all night and never dried.'],
  ['抽屉底板下面还有一个夹层。', 'There is a second layer under the drawer bottom.'],
  ['同一个人被拍了两次，位置分毫不差。', 'The same person, twice, in exactly the same spot.'],
  ['夜班记录写着：九点到，十点已经走了。', 'The night log says: arrived at nine, gone by ten.'],
  ['借出的那一卷，从来没还回来过。', 'The roll that was loaned out never came back.'],
  ['曝光表上的数字，比当天该有的多两档。', 'The exposure chart reads two stops above what that day allowed.'],
  ['每一张背后都夹着同一个编号。', 'Every frame is clipped to the same number.'],
  ['暗房的灰落进药水里，没人在意。', 'Dust fell into the developer. Nobody minded.'],
  ['同一张底片，第三次洗出了不同的东西。', 'The third time this negative was developed, it held something else.'],
  ['底片边缘有一道手写的划痕。', 'A hand-drawn scratch runs along the film edge.'],
  ['观片灯亮着，可桌上没有人。', 'The light table was on. Nobody was at the desk.'],
  ['定影液换得太早，画面开始发灰。', 'The fixer was changed too early. The image is beginning to grey.'],
  ['从黑到白，一共十七级，少了一级。', 'Seventeen steps from black to white. One is missing.'],
  ['相纸是倒着放进显影盘的。', 'The paper went into the tray face down.'],
  ['一直没人来取这些照片。', 'Nobody ever came to collect these prints.'],
  ['整卷都是空白，边缘却有一圈影。', 'The whole roll is blank, yet a ring of shadow marks the edge.'],
  ['配方被人改过，多了一味。', 'Someone altered the recipe. One ingredient too many.'],
  ['反光板的位置，正好对着窗口。', 'The reflector was angled straight at the window.'],
  ['夹子松了，底片沉到了盘底。', 'The clip came loose. The film sank to the bottom of the tray.'],
  ['相框被撕开一个角，露出下面一层。', 'A corner of the frame is torn, showing another layer beneath.'],
  ['显影过了头，白的地方全糊了。', 'Overdeveloped — every highlight has bled out.'],
  ['这张是影子自己按的快门。', 'In this one, the shadow pressed the shutter itself.'],
  ['第七卷的编号重复了三次。', 'The number on roll seven appears three times.'],
  ['柜子深处还有一格，锁着。', 'There is one more compartment deep in the cabinet. Locked.'],
  ['存档室在地下二层，灯早就不亮了。', 'The store room is two floors down. Its light went out years ago.'],
  ['每一卷上，都是同一双手。', 'Every roll carries the same pair of hands.'],
  ['最后一次冲洗，水一直是凉的。', 'On the last wash, the water never warmed up.'],
  ['灯灭之后，照片自己显了出来。', 'After the lights died, the print developed on its own.'],
  ['这一卷归档了。案子没有。', 'This file is closed. The case is not.']
]

// 每 5 关一个考验关（5/10/.../40）
function isChallenge(i) {
  return (i + 1) % 5 === 0
}

export const LEVELS = NAMES.map((nm, i) => {
  const n = i + 1
  const shots = Math.min(7, 3 + Math.floor(i / 8))
  const choices = Math.min(6, 3 + Math.floor(i / 12))
  const pours = Math.max(1, 4 - Math.floor(i / 10))
  const cats = ['animals', 'plants', 'objects', 'all']
  const cat = cats[i % cats.length]
  const medium = i < 6 ? 'real' : (i % 2 === 0 ? 'real' : 'drawn')
  // 题型：后面越来越杂
  const q = { name: 1 }
  if (i >= 8) { q.name = 0.7; q.cat = 0.3 }
  if (i >= 16) { q.name = 0.6; q.cat = 0.3; q.yesno = 0.1 }
  if (i >= 26) { q.name = 0.48; q.cat = 0.32; q.yesno = 0.2 }
  const zoom = Math.min(1.34, 1.05 + i * 0.0075)
  return {
    id: 'l' + n,
    cat, medium, shots, choices, pours, q,
    crop: { zoom, spread: Math.min(1, 0.6 + i * 0.012) },
    challenge: isChallenge(i),
    name: { zh: nm[0], en: nm[1] },
    story: { zh: STORIES[i][0], en: STORIES[i][1] }
  }
})

// 梗图模式：不进正式关卡表，从主界面的按钮单独进
export const FUN_LEVEL = {
  id: 'fun',
  cat: 'meme',
  medium: 'real',
  shots: 4,
  choices: 4,
  pours: 2,
  q: { name: 1 },
  silhouette: true,
  fun: true,
  name: { zh: '梗图模式', en: 'MEME MODE' },
  story: { zh: '不算成绩，图一乐。', en: 'No score, no stars. Just for laughs.' }
}

// 至少要 2 星才放行下一关
export const UNLOCK_STARS = 2
// 得分星级门槛（满分的百分之几）
export const STAR_T = [0.20, 0.38, 0.56]

// 星级 = 答对数 与 分数 两条线里更差的那条
export function starNeeds(level) {
  const t = level.shots
  return [Math.max(1, t - 2), Math.max(2, t - 1), t]
}

export function accStars(level, correct) {
  const n = starNeeds(level)
  if (correct >= n[2]) return 3
  if (correct >= n[1]) return 2
  if (correct >= n[0]) return 1
  return 0
}

// 满分 = 每张都在 0% 显影下答对（含连击倍率）。pts 从 game.json 参数来。
export function perfectScore(level, pts) {
  const med = level.medium === 'real' ? 1.5 : 1
  const base = pts.base + pts.bonus
  const step = pts.step
  const cap = pts.cap
  let s = 0
  for (let i = 0; i < level.shots; i++) s += base * Math.min(cap, 1 + step * i)
  return Math.max(1, s * med)
}

export function scoreStars(level, score, pts) {
  const r = score / perfectScore(level, pts)
  if (r >= STAR_T[2]) return 3
  if (r >= STAR_T[1]) return 2
  if (r >= STAR_T[0]) return 1
  return 0
}

export function starsFor(level, correct, score, pts) {
  return Math.min(accStars(level, correct), scoreStars(level, score, pts))
}
