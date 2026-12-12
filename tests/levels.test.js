// 闯关结构：解锁、星级、超时、通关。

function answerCorrect() {
  game.input(String(game.state().correctIndex + 1), true)
  step(90)
}
function answerWrong() {
  const s = game.state()
  const wrong = [0, 1, 2].find(i => i !== s.correctIndex)
  game.input(String(wrong + 1), true)
  step(100)
}

test('开局只有第一关解锁', () => {
  const s = game.state()
  assert.equal(s.phase, 'title', '开局应在标题页')
  assert.equal(s.levelCount, 40, '应有 40 关')
  assert.equal(s.unlocked[0], true, '第一关应解锁')
  assert.equal(s.unlocked[1], false, '第二关应未解锁')
})

test('进关之后进入试玩，张数和关卡配置一致', () => {
  assert(game.startLevel(0), '第一关应能进')
  const s = game.state()
  assert.equal(s.phase, 'play', '应在试玩中')
  assert(s.levelShots >= 3, '第一关至少 3 张')
  assert.equal(s.shotIndex, 0, '从第一张开始')
  assert(s.shotTimeLeft > 0, '应有倒计时')
})

// 通关后可能先弹案卷卡，再进结算
function settle() {
  if (game.state().phase === 'casefile') game.goto('levelresult')
  return game.state()
}

test('全对拿三星，并解锁下一关', () => {
  game.startLevel(0)
  const total = game.state().levelShots
  for (let i = 0; i < total; i++) answerCorrect()
  const s = settle()
  assert.equal(s.phase, 'levelresult', '答完应结算')
  assert.equal(s.lastStars, 3, '全对应是三星，实际 ' + s.lastStars)
  assert.equal(s.stars.l1, 3, '进度应记录三星')
  assert.equal(s.unlocked[1], true, '第二关应解锁')
})

test('错一张拿两星', () => {
  game.unlockAll()
  game.startLevel(3) // 非考验关
  const total = game.state().levelShots
  for (let i = 0; i < total - 1; i++) answerCorrect()
  answerWrong()
  const s = settle()
  assert.equal(s.phase, 'levelresult', '应结算')
  assert.equal(s.lastStars, 2, '错 1 张应是两星，实际 ' + s.lastStars)
})

test('答错够多会不及格（0 星）', () => {
  game.unlockAll()
  game.startLevel(1)
  const total = game.state().levelShots
  for (let i = 0; i < total; i++) answerWrong()
  const s = settle()
  assert.equal(s.phase, 'levelresult', '应结算')
  assert.equal(s.lastStars, 0, '全错应是 0 星，实际 ' + s.lastStars)
})

test('第一次达标通关会先弹案卷卡', () => {
  game.unlockAll()
  // 用没在前面用例里通关过的最后一关，保证 caseShown 是空的
  game.startLevel(8)
  const n = game.state().levelShots
  for (let i = 0; i < n; i++) answerCorrect()
  assert.equal(game.state().phase, 'casefile', '首次达标应先看案卷卡')
  game.goto('levelresult')
  assert.equal(game.state().phase, 'levelresult', '看完案卷进结算')
})

test('超时算作答错，会推进到下一张', () => {
  game.startLevel(0)
  const before = game.state().shotIndex
  step(23 * 60)
  step(90)
  const s = game.state()
  assert.equal(s.phase, 'play', '还在关卡里')
  assert(s.shotIndex > before || s.phase === 'levelresult', '应推进到下一张')
  assert.equal(s.levelCorrect, 0, '超时不算答对')
})

test('答对的照片会进图鉴', () => {
  game.startLevel(0)
  const id = game.state().photoId
  answerCorrect()
  assert(id, '有照片 id')
  assert(game.state().seen >= 1, '图鉴应记录至少一张')
})

test('被排除的选项点不动', () => {
  game.setItems({ evict: 5, repour: 5, flood: 5 })
  game.startLevel(0)
  game.useHint('evict')
  const el = game.state().eliminated
  assert(el >= 0, '应排除一项')
  assert(el !== game.state().correctIndex, '不能排除正确项')
  game.input(String(el + 1), true)
  assert.equal(game.state().answered, false, '排除项不应能作答')
})

test('同一种道具每张只能用一次，用掉扣次数', () => {
  game.setItems({ evict: 5, repour: 5, flood: 5 })
  game.startLevel(0)
  assert(game.useHint('evict'), '第一次应该成功')
  assert.equal(game.state().items.evict, 4, '次数要减一')
  assert(!game.useHint('evict'), '同一张不能再用同一个道具')
  assert.equal(game.state().items.evict, 4, '失败不该扣次数')
})

test('强制显影会显到五成以上但仍能得分', () => {
  game.setItems({ evict: 5, repour: 5, flood: 5 })
  game.startLevel(0)
  game.useHint('flood')
  const s = game.state()
  assert(s.revealed >= 0.5, '应显影到 50% 以上，实际 ' + s.revealed)
  assert(s.potential > 0, '仍应有分可拿')
})

test('重新倒液：清空这张的显影并回满倒液次数', () => {
  game.setItems({ evict: 5, repour: 5, flood: 5 })
  game.unlockAll()
  game.setMode('pour')
  game.startLevel(0)
  game.pour(0.5, 0.31)
  step(40)
  const before = game.state()
  assert(before.revealed > 0.03, '先要有显影，实际 ' + before.revealed)
  assert(before.poursLeft < 4, '先用掉一次倒液')
  assert(game.useHint('repour'), '重新倒液应该成功')
  const after = game.state()
  assert.equal(after.revealed, 0, '显影要清零，实际 ' + after.revealed)
  assert.equal(after.poursLeft, 4, '倒液次数回满，实际 ' + after.poursLeft)
  game.setMode('wipe')
})

test('道具在商店买：底片够才买得下', () => {
  game.setItems({ evict: 0 })
  game.setFilm(0)
  assert(!game.buyItem('evict'), '没底片买不了')
  game.setFilm(100)
  assert(game.buyItem('evict'), '够钱能买')
  assert.equal(game.state().items.evict, 1, '买完应该有一个')
  assert.equal(game.state().film, 35, '应该扣 65，剩 ' + game.state().film)
  game.setFilm(0)
})

test('倒液模式：遍数按关卡给，倒下去会扩散出一块', () => {
  game.setMode('pour')
  assert(game.startLevel(0), '倒液模式下也能进第一关')
  const s0 = game.state()
  assert.equal(s0.mode, 'pour', '应处于倒液模式')
  assert.equal(s0.poursLeft, 4, '第一关给 4 次倒液，实际 ' + s0.poursLeft)

  game.pour(0.5, 0.31)
  step(60)
  const s1 = game.state()
  assert(s1.revealed > 0.05, '倒下去应该扩散出一块，实际 ' + s1.revealed)
  assert(s1.revealed < 0.4, '一次不该显影太多，实际 ' + s1.revealed)
  assert.equal(s1.poursLeft, 3, '应消耗一次，实际 ' + s1.poursLeft)
  game.setMode('wipe')
})

test('倒液次数随难度减少，最后一关只给 1 次', () => {
  game.unlockAll()
  game.setMode('pour')
  game.startLevel(0)
  const first = game.state().poursLeft
  game.startLevel(39)
  const last = game.state().poursLeft
  assert(first > last, '前面比后面给得多：' + first + ' vs ' + last)
  assert.equal(last, 1, '最后一关只有 1 次，实际 ' + last)
  game.setMode('wipe')
})

test('两个模式的进度是分开的', () => {
  game.setMode('wipe')
  const wipeStars = game.state().stars
  assert(wipeStars && typeof wipeStars === 'object', '擦拭模式应有自己的进度表')
  game.setMode('pour')
  const pourStars = game.state().stars
  assert(pourStars && typeof pourStars === 'object', '倒液模式应有自己的进度表')
  game.unlockAll()
  game.setMode('wipe')
})

test('暗房小铺：底片够才买得下，买完自动换上', () => {
  game.setSkin('default')
  game.setFilm(0)
  assert(!game.buySkin('amber'), '没底片买不了')
  assert.equal(game.state().skin, 'default', '没买成不该换皮肤')

  game.setFilm(200)
  assert(game.buySkin('amber'), '够钱应该买得下')
  const s = game.state()
  assert.equal(s.skin, 'amber', '买完自动使用')
  assert(s.owned.indexOf('amber') >= 0, '应该进入已拥有')
  assert.equal(s.film, 50, '应扣掉 150，剩 ' + s.film)

  assert(game.buySkin('amber'), '已拥有可以直接换回来')
  assert.equal(game.state().film, 50, '重复装备不该再扣钱')

  game.setSkin('default')
  game.setFilm(0)
})

test('一张照片能出三种题：认物 / 分类 / 是非', () => {
  game.setMode('wipe')
  game.unlockAll()
  const seen = {}
  for (let i = 0; i < 60; i++) {
    game.startLevel(32)
    const s = game.state()
    seen[s.qType] = true
    assert(s.choiceCount >= 2, '每题至少两个选项，实际 ' + s.choiceCount)
    assert(s.correctIndex >= 0, '每题必须有正确项')
    assert(s.correctIndex < s.choiceCount, '正确项下标要在范围内')
    assert(s.choices.length === s.choiceCount, '选项文案数量要对上')
    if (s.qType === 'yesno') assert.equal(s.choiceCount, 2, '是非题两个选项')
    if (s.qType === 'cat') assert.equal(s.choiceCount, 3, '分类题三个选项')
    if (s.qType === 'yesno') assert(s.qFactor < 1, '是非题分值要打折')
  }
  assert(seen.name && seen.cat && seen.yesno,
    '三种题都要出现，实际：' + Object.keys(seen).join(','))
})
