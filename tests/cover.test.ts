/** 主题归到哪一科：书架按它分组，封面按它挑。平常人怎么说，就要认得怎么说。 */
import { describe, expect, it } from 'vitest'

import { subjectOf } from '../src/client/ui/cover.js'

describe('主题归科目', () => {
  it.each([
    ['学习强化学习', 'it'], ['深度学习入门', 'it'], ['大模型是怎么训练的', 'it'], ['Reinforcement learning', 'it'], ['有机化学', 'chemistry'], ['化学反应速率', 'chemistry'], ['铁为什么会生锈', 'chemistry'], ['化学方程式配平', 'chemistry'],
    ['雪花为啥都是六个角的啊', 'physics'], ['彩虹是怎么来的', 'physics'], ['为啥月亮有时候圆有时候弯啊', 'geography'], ['Why is the moon round', 'geography'], ['牛顿第二定律是什么', 'physics'],
    ['恐龙是怎么灭绝的', 'biology'], ['血为什么是红的', 'biology'], ['阿司匹林这种药怎么起作用', 'biology'], ['光合作用', 'biology'],
    ['我想学线性代数', 'math'], ['概率论与数理统计', 'math'], ['二次函数怎么配方', 'math'], ['Python 列表和 for 循环', 'it'], ['HTTP 缓存', 'it'], ['CPU 是怎么从内存里取数据的', 'it'], ['电路分析', 'physics'],
    ['供给和需求', 'politics'], ['会计入门', 'politics'], ['罗马帝国', 'history'], ['合同法', 'politics'], ['康德的伦理学', 'politics'], ['为什么会焦虑', 'politics'], ['板块运动和地震', 'geography'], ['道德与法治', 'politics'],
    ['乐理入门', 'music'], ['素描基础', 'art'], ['雅思写作', 'english'], ['高中英语语法', 'english'], ['文言文常见虚词', 'chinese'], ['Training for a marathon', 'sport'], ['怎么做一碗面', 'other'], ['怎么跟邻居相处', 'other'],
    ['马尔可夫决策过程', 'it'], ['热学小课本 冷却', 'physics'], ['世界史', 'history'], ['中国近代史', 'history'], ['音乐史', 'music'], ['供需', 'politics'], ['博弈论', 'politics'], ['比特币', 'it'], ['Excel 函数', 'it'], ['密码学', 'math'], ['红楼梦', 'chinese'], ['信号与系统', 'physics'], ['逻辑回归', 'math'], ['围棋', 'other'], ['How plants react to light', 'biology'],
  ])('%s → %s', (title, subject) => { expect(subjectOf(title)).toBe(subject) })
})
