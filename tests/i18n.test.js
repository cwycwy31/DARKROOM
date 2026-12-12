// 中英双语：切语言之后，选项答案要跟着换，而且不能出现空串。

test('切到中文，选项是中文', () => {
  game.unlockAll()
  game.setLang('zh')
  game.startLevel(0)
  const s = game.state()
  assert.equal(s.lang, 'zh', '语言应为中文')
  assert.equal(s.choices.length, 3, '应有三条选项')
  for (const c of s.choices) {
    assert(c.length > 0, '选项不能为空')
    assert(/[\u4e00-\u9fa5]/.test(c), '中文模式下选项应含汉字，实际：' + c)
  }
})

test('切回英文，选项是英文', () => {
  game.setLang('en')
  game.startLevel(2)
  const s = game.state()
  assert.equal(s.lang, 'en', '语言应为英文')
  for (const c of s.choices) {
    assert(/^[A-Za-z][A-Za-z ]*$/.test(c), '英文模式下选项应为英文，实际：' + c)
  }
})

test('两个语言下正确项都在候选里，且互不相同', () => {
  for (const lang of ['zh', 'en']) {
    game.setLang(lang)
    game.startLevel(1)
    const s = game.state()
    assert(s.correctIndex >= 0 && s.correctIndex < 3, lang + '：应有正确项')
    const uniq = new Set(s.choices)
    assert.equal(uniq.size, 3, lang + '：三条选项不能重复')
  }
})

test('每张照片在两个语言下都有答案和名字', async () => {
  const mod = await importModule('src/photos.js')
  for (const p of mod.PHOTOS) {
    for (const lang of ['en', 'zh']) {
      assert(mod.answerText(p, lang).length > 0, p.id + ' 缺 ' + lang + ' 答案')
      assert(mod.nameText(p, lang).length > 0, p.id + ' 缺 ' + lang + ' 名字')
    }
  }
})
