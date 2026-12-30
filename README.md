# Grind · 独立版

面向初高中生的本地学习应用：自己上传教材和试卷，导师先摸底、排出一条学习路线，再在白板上一节一节讲，讲完出小测，隔几天还会把错题拿出来回顾。

这个版本已经从 DeepSeek Harness（DSH）插件里独立出来，**不需要安装 DSH**。在本机启动一个服务，用浏览器打开就能用。

## 保留了什么

- **上传教材和试卷**：支持 PDF、Markdown、txt、照片（手持拍摄的卷子/课本也可以），Word/PPT 请先另存为 PDF。可拖进页面，也可从文件夹选择；勾选要学的章节，试卷会按题号剪出题目、按考点分摞。
- **摸底和排课**：先回答几道选择题（基础、目标、时间、讲法学法），导师排出路线，确认后开始上课。
- **白板讲课**：边写边画，支持文字、公式（KaTeX）、图表、流程图、表格、电路图、几何/场景图；可以圈一下提问、举手打断、做小测、我来讲一遍（费曼学习法）。
- **小测、错题回顾、小抄**：每节课后有小测，答错的题按 1/3/7/14/30 天安排回顾；每门课有课后笔记和一页小抄。
- **独立对话栏**：和导师的文字对话在同一页面里，模型可以调用白板/课程/读教材工具。
- **分享**：一节课可以存成一个单独的 HTML 文件发给别人；课程路线可以导出成文件。

## 已去掉

- 内置的 426 个互动实验（以及讲课提示里的实验推荐）。
- 试听课、书单推荐、从指南选课、从 DSH 对话/文件导入。
- 论文精读入口（`paper` 学法的界面入口已隐藏）。
- 所有 DSH 插件/客户端依赖和 DSH 安装步骤。

## 快速开始

需要 Node.js 22.19+ 或 24+，以及 pnpm。

```sh
pnpm install
pnpm build
pnpm start
```

打开终端里显示的地址，默认是 <http://127.0.0.1:4310>。

可以用环境变量改端口和监听地址：

```sh
PORT=4320 HOST=127.0.0.1 pnpm start
```

### 配置模型

第一次使用先点主页右上角的 **设置**，填：

- **API Key**：DeepSeek 或任何 OpenAI 兼容接口的 Key；
- **接口地址**：默认 `https://api.deepseek.com`，如果走代理或别的兼容服务就换成对应地址（程序会请求 `<baseUrl>/chat/completions`）；
- **默认模型**：默认 `deepseek-chat`，也可以填 `deepseek-reasoner` 或你兼容服务里的模型名。

也可以不用界面，启动前设置环境变量：

```sh
DEEPSEEK_API_KEY=sk-... GRIND_MODEL=deepseek-chat pnpm start
```

还支持 `GRIND_BASE_URL`、`GRIND_API_KEY`、`GRIND_MODEL`。设置和 API Key 保存在本机数据目录的 `config.json` 里（权限 0600）。

### 数据放在哪里

默认在 `~/.grind`（Windows 是 `%USERPROFILE%\.grind`），可以用 `GRIND_HOME` 指定到别的目录。里面有：

- `config.json`：模型配置
- `domains/`：课程、白板、回顾等结构化数据
- `sessions/`：每个会话的聊天记录
- `books/`：上传的教材和试卷（原文 + 提取的文字 + 页面图）
- `notes/`：保存的小抄
- `pictures/`：白板上用过的真实图片缓存

## 开发

```sh
pnpm typecheck
pnpm test
pnpm build
```

- 宿主入口：`src/host/standalone.ts`（HTTP 服务、SSE、设置和聊天接口）
- 本地运行时：`src/host/runtime/`（存储域、工具注册、提示词、模型循环、配置）
- 独立前端入口：`src/client/standalone/main.tsx`（主页/课程页/白板/对话）
- 业务逻辑：`src/host/course`、`src/host/lecture`、`src/host/book`、`src/model`

说明：页面上的「设置」填写的 API Key 同时用于：
- 对话/备课/出题（`<baseUrl>/chat/completions`）
- 朗读的云端声音（`<deepseekBaseUrl>/v1/tools/tts`，默认跟随接口地址的站点）
- 开口讲时的语音识别（`/v1/tools/asr`）
- 可选联网搜索/读网页（`/v1/tools/search`、`/v1/tools/fetch`）

默认朗读使用浏览器自带语音，不花钱；不配置 Key 时网页仍能打开，但导师无法备课和回答。

## 授权

学科封面由项目程序原创绘制，按 MIT 授权随代码分发；其余插画为二次创作，遵循 CC BY-NC-SA 4.0；内嵌字体和播放器许可见 `LICENSE`、`NOTICE`、`licenses/`。
