// 擦显影的核心规则：雾必须真的盖住、擦得越多分越低、分数反馈要动起来。

test('开局时雾在画面中心完全不透明，照片不该透出来', () => {
  game.startLevel(0)
  const a = game.fogAlphaAt(0.5, 0.31)
  assert.equal(a, 255, '雾必须是全不透明的，实际 alpha = ' + a)
})

test('擦过的地方雾被擦开，没擦的地方依然全挡住', () => {
  game.startLevel(0)
  for (let i = 0; i < 8; i++) game.scrub(0.3 + i * 0.05, 0.31)
  const wiped = game.fogAlphaAt(0.5, 0.31)
  const untouched = game.fogAlphaAt(0.95, 0.06)
  assert(wiped < 40, '擦过的地方应当透光，实际 alpha = ' + wiped)
  assert.equal(untouched, 255, '没擦的地方必须还是全不透明，实际 alpha = ' + untouched)
})

test('擦得越多，答对可得的分越低', () => {
  game.startLevel(0)
  const s0 = game.state()
  const before = s0.potential
  assert.equal(s0.potentialShown, before, '开局显示值应等于潜在分')
  for (let i = 0; i < 14; i++) game.scrub(0.28 + i * 0.032, 0.30)
  const s1 = game.state()
  assert(s1.potential < before, '擦过之后潜在分应下降：' + before + ' -> ' + s1.potential)
  step(26)
  const s2 = game.state()
  assert(s2.potentialShown < before, '顶部大数字应跟着掉，实际 ' + s2.potentialShown)
  assert(Math.abs(s2.potentialShown - s2.potential) <= 12, '显示值应收敛到真实值')
})

test('每次掉分会吐出 -n 飘字', () => {
  game.startLevel(0)
  game.scrub(0.5, 0.3)
  step(12)
  assert(game.state().pops > 0, '擦过之后应有飘字，实际 ' + game.state().pops)
})

test('实拍的满分数高于线稿（×1.5）', () => {
  game.unlockAll()
  // 从关卡表里各找一张实拍和一张线稿
  const findLv = (medium) => {
    for (let i = 0; i < game.state().levelCount; i++) {
      game.startLevel(i)
      if (game.state().medium === medium) return game.state().potMax
    }
    return -1
  }
  const photo = findLv('real')
  const drawn = findLv('drawn')
  assert(photo > 0 && drawn > 0, '应能找到实拍和线稿关卡')
  assert(photo > drawn, '实拍满分应更高：' + photo + ' vs ' + drawn)
})

test('换到下一张时雾重新盖满', () => {
  game.startLevel(0)
  const s = game.state()
  game.input(String(s.correctIndex + 1), true)
  step(90)
  assert.equal(game.state().answered, false, '应已换到下一张')
  assert.equal(game.fogAlphaAt(0.5, 0.31), 255, '新照片必须重新盖满雾')
})
