// 故事：12 章。通关（任一模式的某一关）解锁章节标题，找到线索解锁章节正文。
// 案卷给的是「这一卷记了什么」，线索给的是「这一章真正发生了什么」。

export const CHAPTERS = [
  {
    title: { zh: '一 · 交接', en: '1 · Handover' },
    body: {
      zh: '委托人把钥匙放在桌上就走了，没留名字。暗房东、老房子、四十卷没洗的底片。他说了一句：你只要负责看见，别的不用管。',
      en: 'The client left the key on the table and walked out without a name. A darkroom to the east, an old house, forty rolls undeveloped. He said one thing: you only have to look. Nothing else.'
    }
  },
  {
    title: { zh: '二 · 第一卷', en: '2 · Roll One' },
    body: {
      zh: '第一卷全是动物，拍得很稳，像有人练手。可每张的边角都留着一小块空白——取景的人特意避开了什么。',
      en: 'Roll one was all animals, shot steadily, like practice. But every frame keeps a small empty corner. Whoever framed it deliberately avoided something.'
    }
  },
  {
    title: { zh: '三 · 被撕掉的编号', en: '3 · The Torn Number' },
    body: {
      zh: '第三卷是从证物间调出来的，编号被撕掉了一半。留下的那半截，和第一卷末尾的编号能对上。',
      en: 'Roll three came out of the evidence room with half its number torn away. The remaining half matches the number at the end of roll one.'
    }
  },
  {
    title: { zh: '四 · 照着画的人', en: '4 · The One Who Copied' },
    body: {
      zh: '有些「照片」其实是画的。笔触太干净了，干净到不像相机拍的。有人先看过照片，再一笔一笔描下来，怕自己忘记。',
      en: 'Some of these "photographs" are drawn. The strokes are too clean for a lens. Someone saw the prints first, then copied them out line by line, afraid of forgetting.'
    }
  },
  {
    title: { zh: '五 · 别相信第一卷', en: '5 · Do Not Trust Roll One' },
    body: {
      zh: '字条只有六个字。写它的人显然知道第一卷里藏着什么——也知道，接手的人一定会从第一卷开始看。',
      en: 'Six words on a slip of paper. Whoever wrote it knew what roll one holds — and knew the next person would start there.'
    }
  },
  {
    title: { zh: '六 · 同一双手', en: '6 · The Same Hands' },
    body: {
      zh: '指纹出现在不该出现的地方：总卷扉页、药水瓶、还有每张照片的背面。四十卷底片，从头到尾只有一个人在碰。',
      en: 'The prints turn up where they should not: the master file front page, the chemical bottles, the back of every single print. Forty rolls, one pair of hands, start to finish.'
    }
  },
  {
    title: { zh: '七 · 三种底片', en: '7 · Three Stocks' },
    body: {
      zh: '一盘里混了三种底片，冲洗的手法也不一样。这不是一个人的活，是几个人赶出来的——像在赶在谁回来之前。',
      en: 'Three stocks in one tray, developed three different ways. This was not one person working. Several, hurrying — as if to finish before someone came back.'
    }
  },
  {
    title: { zh: '八 · 被翻过很多次', en: '8 · Handled Too Often' },
    body: {
      zh: '底片边缘磨得发白。这些底片被人反复翻看，不是一次两次，是几年。看的人不肯放手。',
      en: 'The edges are worn pale. These negatives were handled again and again — not twice, but for years. Whoever kept looking could not let go.'
    }
  },
  {
    title: { zh: '九 · 第十七扇门', en: '9 · The Seventeenth Door' },
    body: {
      zh: '钥匙对不上这栋房子的任何一扇门。我数过，十七扇。它不是用来开门的，是用来让人以为还有一扇门。',
      en: 'The key fits no door in this house. I counted. Seventeen. It was never for opening anything. It was there so you would believe one more door existed.'
    }
  },
  {
    title: { zh: '十 · 三点十七分', en: '10 · 3:17' },
    body: {
      zh: '表停在三点十七分，那天没有停电。真正停下的不是表，是看表的人。他把表摘下来，放在照片旁边，然后走进了画面里。',
      en: 'The watch stopped at 3:17. There was no power cut that night. What stopped was not the watch but the man reading it. He took it off, set it beside the print, and walked into the frame.'
    }
  },
  {
    title: { zh: '十一 · 那边也有人', en: '11 · Someone Over There' },
    body: {
      zh: '最后一夜，我用望远镜看了很久。对面窗子里也有人举着望远镜。我们对看了很久，谁也没有先放下。',
      en: 'On the last night I watched through the telescope for a long time. In the window opposite, someone was holding a telescope too. We watched each other. Neither of us put it down first.'
    }
  },
  {
    title: { zh: '十二 · 归档', en: '12 · Closing the File' },
    body: {
      zh: '我把四十卷都洗完了，编好号，写进案卷。案子仍然没有结。但从今天起，它有了一个看得见它的人——这就是归档的意思。',
      en: 'I developed all forty rolls, numbered them, wrote them into the file. The case is still open. But from today it has someone who can see it. That is what filing means.'
    }
  }
]

// 通关时那句案卷：按「模式 + 关卡」生成不同的一句
const MODE_LINE = {
  wipe: { zh: '我把这一卷上的雾一点点擦掉了', en: 'I wiped the fog off this roll, bit by bit' },
  pour: { zh: '药水自己漫开，我只看它漫到哪', en: 'The developer spread on its own; I just watched where it went' },
  loupe: { zh: '我拿着放大镜，一格一格找过去', en: 'I went over it with the loupe, square by square' },
  safelight: { zh: '红灯下只看得见红的一片，我还是认出来了', en: 'Under the safelight everything was red, and still I recognised it' },
  puzzle: { zh: '我把碎片一块块转正，它才肯露出样子', en: 'I turned the pieces upright until it agreed to show itself' }
}

export function caseLine(mode, levelIdx, levelName, lang) {
  const m = MODE_LINE[mode] || MODE_LINE.wipe
  const zh = lang === 'zh'
  const body = zh ? m.zh : m.en
  return zh
    ? body + '。第 ' + (levelIdx + 1) + ' 卷 · ' + levelName + '。'
    : body + '. Roll ' + (levelIdx + 1) + ', ' + levelName + '.'
}

export function chapterOfLevel(levelIdx) {
  return levelIdx % CHAPTERS.length
}
