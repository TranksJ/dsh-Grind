# 插画的出处和授权

## 学科封面

`chinese.webp`、`math.webp`、`english.webp`、`physics.webp`、`chemistry.webp`、`biology.webp`、`history.webp`、`geography.webp`、`politics.webp`、`it.webp`、`music.webp`、`art.webp`、`sport.webp`、`other.webp` 是项目为中学学科新画的封面：用 `tools/art/covers.mjs` 里的 SVG 程序绘制再转成 webp，不涉及第三方角色或图片，随项目代码按 MIT 许可分发。

- 画布 880×550（8:5），每张约 10–25 KB，总大小跟关系图小图加起来不超过 2.6 MB。
- 重画：改 `tools/art/covers.mjs` 后运行 `node tools/art/covers.mjs`；加 `--preview <目录>` 会同时导出 PNG 和一张拼图。
- 加一个学科：放一张图，在 `../cover.tsx` 的 `Subject` 和 `PICTURES` 里各加一行，再给 `../../study/text.ts` 的 `subjects` 补上中英文名。规则从上往下认，名字越专门的越靠前（「强化学习」要排在「化学」前面）。

## 关系图小图（thing-*.webp）

这个文件夹里的 `thing-*.webp` 是二次创作，**不适用**仓库的 MIT 授权。

| 谁 | 做了什么 |
| --- | --- |
| B 站 UP 主 上善无形 | 原创角色「溟月」 |
| B 站 UP 主 ZipZipPipe（<https://space.bilibili.com/4168597>） | DeepSeek 女仆鲸鱼娘的设计 |
| 本项目 | 二次创作的关系图方框小图，用 Codex 的生图功能绘制 |

授权：[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)

- 要写上两位原作者的名字，说明是二次创作。
- 不能商用。
- 分享这些画，或者拿它们再创作，要用同样的授权。

授权看的是两位作者自己写的话（2026-12-24 核对）：

- 上善无形：<https://www.bilibili.com/opus/1231977657712771073>
- ZipZipPipe：主页公告，<https://space.bilibili.com/4168597>

本项目和深度求索公司没有隶属关系，这些画也不是官方形象。

## 换图、加图

- `thing-*.webp` 是关系图方框里的小图：科普书插图的样子，东西不画脸，人是普通大人；用 DeepSeek 的蓝（接近 `#4D6BFE`），小鲸鱼放在本来就会有图案的地方，不用官方标志。加一张：放图，在 `../things.tsx` 和 `model/lecture/things.ts` 各加一行。月相、箭头、数量由程序画，不放图。
- 图会原样写进 `client.js`，加起来不要超过 2.6 MB（`tests/art.test.tsx` 会查）。
