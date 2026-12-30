# Grind · Standalone Edition

A local study app for middle- and high-school students. Upload your own textbooks and exam papers, let the tutor ask a few questions and plan a route, learn on a whiteboard you can interrupt, then take a short quiz and review later.

This edition has been separated from the DeepSeek Harness (DSH) plugin. **It does not need DSH installed**: run a local server and open it in your browser.

## What is included

- **Upload textbooks and exam papers**: PDF, Markdown, txt and photos of pages (Word/PowerPoint should be saved as PDF first). Papers are split into questions and grouped by topic.
- **Placement and planning**: a few multiple-choice questions, then a route you can edit and confirm.
- **Whiteboard lessons**: text, KaTeX formulas, plots, diagrams, tables, circuits and scenes; circle any part to ask, raise a hand, do quick quizzes, or explain the lesson back to the tutor.
- **Quizzes, spaced review and notes**: after-lesson quizzes, review cards scheduled at 1/3/7/14/30 days, lesson notes and a cheat sheet per course.
- **Standalone chat panel**: talks to the model and lets it call the whiteboard/course/textbook tools.

## Removed

- The 426 interactive lab experiments (and their prompt recommendations).
- The sample lesson, textbook catalog/recommendations, online course guide, DSH conversation/file import.
- The research-paper reading mode entry.
- All DSH plugin/client runtime dependencies.

## Quick start

Requires Node.js 22.19+ or 24+ and pnpm.

```sh
pnpm install
pnpm build
pnpm start
```

Open <http://127.0.0.1:4310> (or the URL printed by the server).

Set the model in the top-right **Settings**: API Key, base URL (default `https://api.deepseek.com`, OpenAI-compatible `<baseUrl>/chat/completions`), and model name. You can also use environment variables `DEEPSEEK_API_KEY` (or `GRIND_API_KEY`), `GRIND_BASE_URL`, `GRIND_MODEL`.

Data is stored locally in `~/.grind` (override with `GRIND_HOME`): config, course/board/recall domains, chat history, uploaded books, notes, and picture cache.
