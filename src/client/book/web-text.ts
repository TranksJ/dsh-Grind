/** 照网上的课学时用到的字，中英各一份。 */
import type { Locale } from '../../model/lecture/types.js'
import { useLocale } from '../text.js'

interface Facts { readonly school: string; readonly hard: number; readonly hours: string }
/** 官网直连接口按成功请求计费。若本地没能显示内容，不能据此判定服务端没计费。
 * https://api-docs.deepseek.com/zh-cn/guides/search/ 及 https://api-docs.deepseek.com/zh-cn/guides/fetch/ */
const SEARCH_YUAN = 5 / 1000
const FETCH_YUAN = 5 / 1000
const zh = {
  open: '照网上的课学', which: '想跟哪门课？', pick: '挑一门课，或者贴一个网址', keep: '读到的文字留在本机。导师用到哪几段，才把那几段发给模型。', ask: '贴一个网址，或者写想学什么，比如「操作系统」', read: '读这个网址', free: '不花钱，直接从这台电脑去读。只读公开的网页，不带你的登录信息。',
  guide: '可以跟的公开课', guideFrom: '选自 CS 自学指南', look: '看看网站', take: '照它排课', taken: '放好了',
  facts: ({ school, hard, hours }: Facts): string => [school, hours && `约 ${hours} 小时`, hard > 0 && `难度 ${hard}/5`].filter(Boolean).join(' · '), need: (what: string) => `要先会：${what}`,
  search: '用 DeepSeek 搜课程', searching: '正在搜…', cost: `搜一次约 ${SEARCH_YUAN} 元，从你的 DeepSeek 余额扣，金额以账单为准。`, sends: '只发出这一句：',
  offline: '使用 DeepSeek 搜索或读网页需要先在「设置」里填好 API Key。贴网址直接读不受影响。',
  hits: 'DeepSeek 搜到的', empty: '没有可显示的结果。换个说法再试试。', refused: 'DeepSeek 没接这句话。换个说法再试试。',
  pdf: '也可以把网页存成 PDF，再把文件放进来。',
  again: `请 DeepSeek 读这个网址（约 ${FETCH_YUAN} 元，从 DeepSeek 余额扣）`, pages: (count: number) => `读了 ${count} 个网页`, paid: '正文是 DeepSeek 读来的', site: '打开网站',
  trouble: {
    'web-link': '这不像一个能打开的网址，看看有没有少写什么。', 'web-pdf': '这个地址是一份 PDF。先下载，再把文件放进来。', 'web-closed': '这个网站没打开。可能要登录，也可能不让程序读。', 'web-thin': '网页打开了，可是几乎没有字。这种网页多半要运行脚本才显示内容。',
    'ds-no-key': '请先在「设置」里检查 API Key。', 'ds-no-balance': 'DeepSeek 账号余额不够。', 'ds-busy': 'DeepSeek 那边正忙，过一会儿再试。', 'ds-refused': 'DeepSeek 也没能读到。可以把内容存成 PDF 放进来。', 'ds-failed': '没能收到完整结果。请先核对 DeepSeek 账单，再决定要不要重试。',
  } as Readonly<Record<string, string>>,
}
type WebCopy = typeof zh
const en: WebCopy = {
  open: 'Follow an online course', which: 'Which course would you like to follow?', pick: 'Choose a course or paste a link', keep: 'The text stays on this device. It goes to the model only as the tutor reads each part.', ask: 'Paste a link, or type a subject such as “operating systems”', read: 'Read this page', free: 'Free. This computer reads the page directly. Public pages only, without your sign-ins.',
  guide: 'Open courses you can follow', guideFrom: 'From the CS self-learning guide', look: 'Visit', take: 'Plan from this', taken: 'Added',
  facts: ({ school, hard, hours }) => [school, hours && `about ${hours} hours`, hard > 0 && `difficulty ${hard}/5`].filter(Boolean).join(' · '), need: (what) => `Know first: ${what}`,
  search: 'Search with DeepSeek', searching: 'Searching…', cost: `About ¥${SEARCH_YUAN} per search, charged to your DeepSeek balance at the current rate.`, sends: 'Only this is sent:',
  offline: 'DeepSeek search and page reading need an API key in Settings. You can still paste a public link.',
  hits: 'Found by DeepSeek', empty: 'No results to show. Try other words.', refused: 'DeepSeek did not accept these words. Try other words.',
  pdf: 'You can also save the page as a PDF and add the file.',
  again: `Send this link to DeepSeek to read (about ¥${FETCH_YUAN}, charged to your DeepSeek balance)`, pages: (count) => `${count} web ${count === 1 ? 'page' : 'pages'} read`, paid: 'text read by DeepSeek', site: 'Open website',
  trouble: {
    'web-link': 'This does not look like a working link. Check whether something is missing.', 'web-pdf': 'This address is a PDF. Download it first, then add the file.', 'web-closed': 'The website did not open. It may need a sign-in or block programs.', 'web-thin': 'The page opened but has almost no words. It probably needs scripts to show its content.',
    'ds-no-key': 'Check your API key in Settings.', 'ds-no-balance': 'Your DeepSeek balance is too low.', 'ds-busy': 'DeepSeek is busy. Try again soon.', 'ds-refused': 'DeepSeek could not read it either. You can save the content as a PDF and add that.', 'ds-failed': 'The result was incomplete. Check your DeepSeek bill before retrying.',
  },
}
const COPY: Record<Locale, WebCopy> = { zh, en }
export const useWebText = (): WebCopy => COPY[useLocale()]
