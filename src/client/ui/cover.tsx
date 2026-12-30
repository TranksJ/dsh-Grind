/**
 * 主题封面：按主题里的字挑一张画。同一个主题每次都是同一张。
 * 只是装饰，不代表学到了什么程度。画的出处和授权见 `art/README.md`。
 */
import type { ReactNode } from 'react'

import art from './art/art.webp'
import biology from './art/biology.webp'
import chemistry from './art/chemistry.webp'
import chinese from './art/chinese.webp'
import english from './art/english.webp'
import geography from './art/geography.webp'
import history from './art/history.webp'
import it from './art/it.webp'
import math from './art/math.webp'
import music from './art/music.webp'
import other from './art/other.webp'
import physics from './art/physics.webp'
import politics from './art/politics.webp'
import sport from './art/sport.webp'

/** 和画里那块底色同一支颜色，用在画的周围（见 `styles.ts` 的 ART）。 */
type Palette = 'sea' | 'coral' | 'sun' | 'leaf' | 'slate'
export type Subject = 'chinese' | 'math' | 'english' | 'physics' | 'chemistry' | 'biology' | 'history' | 'geography' | 'politics' | 'it' | 'music' | 'art' | 'sport' | 'other'
type Picture = readonly [words: RegExp, src: string, palette: Palette, subject: Subject]

/**
 * 从上往下找，先认出来的算数。名字越专门的越靠前：
 * 「强化学习」里有「化学」，「化学方程式」里有「方程」，「音乐史」里有「历史」，得先认前面那个。
 * 光一个字容易认错（「血」「星」「雨」），前后都要拦一下。
 */
const PICTURES: readonly Picture[] = [
  [/人工智能|机器学习|深度学习|强化学习|神经网络|大(语言)?模型|智能体|提示词|扩散模型|计算机视觉|自然语言处理|transformer|chatgpt|deepseek|\b(ai|llms?|gpt|rag|nlp|agents?)\b|(machine|deep|reinforcement|supervised) learning|neural net|language model|马尔可夫|编程|代码|程序|算法|数据结构|数据库|计算机|电脑|软件|硬件|芯片|cpu|gpu|内存|操作系统|互联网|网络|服务器|浏览器|缓存|http|tcp|dns|协议|信息技术|信息科技|物联网|机器人|自动化|excel|python|java|linux|kubernetes|docker|区块链|比特币|\bvue\b|react ?(?:入门|教程|组件|hooks|native|js)|前端|后端|code|coding|program|algorithm|sql|software|hardware|computer|network|server|internet|browser|cache|chip|operating system|robot|blockchain/i, it, 'sea', 'it'],
  [/体育|健身|跑步|马拉松|篮球|足球|排球|乒乓球|羽毛球|网球|游泳|瑜伽|滑雪|田径|跳远|跳高|铅球|跳绳|体操|武术|太极|体能|锻炼|sport|fitness|workout|running|marathon|basketball|football|soccer|volleyball|badminton|swimming|yoga|tennis|skiing|athlete|gym/i, sport, 'sun', 'sport'],
  // 生物要在化学、物理前面：「氨基酸」里有「酸」，「光合作用」里有「光」
  [/生物|细胞|基因|dna|遗传|变异|进化|生态|食物链|光合作用|呼吸作用|植物|动物|细菌|病毒|真菌|疫苗|免疫|人体|血液|血为什么|心脏|大脑|神经|消化|骨骼|肌肉|显微|染色体|蛋白质|氨基酸|核酸|酶|恐龙|昆虫|种子|发芽|生理|医学|医生|疾病|感冒|发烧|血压|手术|药物|药品|阿司匹林|biolog|\bcells?\b|genetic|evolution|photosyn|plant\b|plants|animal|blood|\bbrains?\b|virus|bacteri|vaccin|dinosaur|insect|enzyme|protein|medic|disease/i, biology, 'leaf', 'biology'],
  [/(?<![强深优异文])化学|分子|原子|元素周期|周期表|化合价|化学式|化学键|酸碱|酸性|碱性|盐酸|硫酸|硝酸|碳酸|氧化|还原|燃烧|生锈|溶液|浓度|摩尔|离子|电解质|有机物|无机物|化学反应|方程式配平|chem|molecul|\batoms?\b|periodic table|oxidation|reduction|\bacid|\bbase\b|solution|electrolyte|rust(s|ing)?\b/i, chemistry, 'sea', 'chemistry'],
  [/英语|英文|雅思|托福|单词|语法|句型|时态|音标|口语|听力|english|ielts|toefl|vocabulary|grammar|phrasal verb|verb tense|english (writing|reading|grammar)/i, english, 'sea', 'english'],
  [/语文|文言文|文言|古诗|古诗词|诗歌|诗词|唐诗|宋词|元曲|作文|文学|名著|红楼梦|三国演义|水浒|西游记|论语|散文|小说|成语|病句|修辞|汉字|拼音|课文|默写|背诵|古文|现代文|鲁迅|李白|杜甫|苏轼|白居易|chinese|classical chinese|poetry|poem|novel|literature|essay/i, chinese, 'coral', 'chinese'],
  [/物理|力学|牛顿|加速度|匀加速|匀变速|匀速|自由落体|平抛|斜抛|运动学|运动定律|速度|位移|摩擦力|浮力|压强|密度|杠杆|滑轮|惯性|圆周运动|曲线运动|电路|电流|电压|电阻|电功率|欧姆|电磁|磁场|磁感线|静电|光学|折射|反射|透镜|光|声波|声音|波动|波长|频率|热量|热学|传热|温度|内能|比热|能量|动能|势能|功率|相对论|量子|引力|天空|雪花|彩虹|闪电|打雷|下雨|雨滴|天气|信号与系统|控制理论|控制工程|机械|材料力学|physic|quantum|gravity|\blight\b|\bsky\b|relativity|thermodynamic|\bsnow|\brain(bow|s)?\b|lightning|weather|magnet|\bsound|electric|circuit|voltage|current|friction|optics|refraction|reflection|prism|density|pressure/i, physics, 'slate', 'physics'],
  [/地理|地球|地图|经纬|板块|地震|火山|气候|季风|洋流|河流|山脉|地形|高原|平原|盆地|沙漠|草原|海洋|湖泊|土壤|植被|人口|城市|农业|资源|环境|时区|自转|公转|天文|宇宙|星系|银河|黑洞|恒星|行星|卫星|月亮|月球|太阳|星座|火箭|航天|geograph|geolog|earthquake|volcano|climate|\bocean|plate tectonic|\bmaps?\b|earth|planet|astronom|universe|cosmo|black hole|galax|\bstars?\b|\bmoon|eclipse|\bsun\b|rocket|solar system|river|mountain|continent/i, geography, 'leaf', 'geography'],
  [/数学|高数|函数|导数|微分|积分|微积分|极限|几何|代数|矩阵|方程|不等式|因式分解|整式|分式|数列|三角|抛物线|双曲线|椭圆|向量|概率|统计|排列组合|集合|数轴|坐标系|勾股|圆周率|密码学|回归(?:分析|模型)|逻辑回归|线性回归|math|calculus|derivative|integral|algebra|geometry|gradient|matri(x|ces)|equation|vector|probab|statistic|regression|hypothesis test|bayes|data (analysis|science)|polygon|triangle|circle|fraction|theorem|pythagor/i, math, 'sun', 'math'],
  [/音乐|乐理|钢琴|吉他|小提琴|古筝|二胡|笛子|合唱|和弦|作曲|唱歌|声乐|五线谱|简谱|节奏|旋律|乐器|贝多芬|莫扎特|music|piano|guitar|violin|chord|singing|songwriting|orchestra|melody|rhythm|symphony/i, music, 'coral', 'music'],
  [/美术|绘画|画画|素描|水彩|油画|国画|水墨|版画|插画|设计|摄影|色彩|构图|艺术|雕塑|书法|动画|电影|art|drawing|painting|sketch|design|photograph|\bfilm|sculpture|animation|watercolor|oil painting/i, art, 'coral', 'art'],
  [/历史|近代史|古代史|现代史|世界史|中国史|史(?:$|纲|学|[ ：:（(])|王朝|朝代|帝国|共和|战争|革命|罗马|希腊|文艺复兴|工业革命|古代|考古|秦皇|汉武|唐朝|宋朝|元朝|明朝|清朝|甲午|辛亥|五四|长征|抗日|histo|empire|\bwars?\b|dynasty|revolution|ancient|renaissance|civilization/i, history, 'sun', 'history'],
  [/政治|道德与法治|道法|思想品德|思想政治|法治|宪法|法律|民法|刑法|合同|诉讼|司法|律师|权利|义务|公民|国家|政府|经济|市场|货币|通货膨胀|通胀|利率|汇率|gdp|税收|财政|金融|投资|理财|商业|创业|管理|营销|会计|哲学|伦理|逻辑(?!回归|电路|门)|唯物|辩证|价值|文化|民族|理想|民主|国际|社会|心理|情绪|焦虑|压力|人际关系|责任|信用|秩序|公平|正义|供需|供给|需求|博弈|law|legal|contract|constitution|econom|inflation|supply and demand|business|financ|invest|accounting|market|price|philosoph|ethic|politic|sociolog|psycholog|emotion|cognitive|personality|citizen|government|society|logic/i, politics, 'slate', 'politics'],
]
const OTHER: Picture = [/^/, other, 'slate', 'other']
const pictureOf = (title: string): Picture => PICTURES.find(([words]) => words.test(title)) ?? OTHER

export const paletteOf = (title: string): Palette => pictureOf(title)[2]
export const subjectOf = (title: string): Subject => pictureOf(title)[3]

/** 存成文件的课自己带着那一张封面，别的画不在文件里。 */
let own: string | undefined
export const provideCover = (src: string): void => { own = src }
export const coverOf = (title: string): string => own ?? pictureOf(title)[1]

/** `draw`：第一次出现时像刚印出来一样，从上往下露出来。 */
export function Cover({ title, draw = false, className = '' }: { readonly title: string; readonly draw?: boolean; readonly className?: string }): ReactNode {
  const palette = paletteOf(title)
  return <span className={`dt2-art dt2-art-${palette}${draw ? ' dt2-art-draw' : ''} ${className}`} aria-hidden="true"><img src={coverOf(title)} alt="" draggable={false} /></span>
}
