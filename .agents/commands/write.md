---
description: 读 current-config.json 生成散文，落盘到 作品/ 目录
---

# /write · ZCode 创作命令

读取项目根的 `current-config.json`，按其中的配置（形态/核心问题/项目设定词/主题/立场），
结合 `.agents/skills/write/SKILL.md` 里的思辨引导原则和形态指引，生成一篇散文，
落盘到 `作品/<标题>.md`。

## 使用方式

用户在浏览器页面里配好设定后点"生成"，页面会写出 `current-config.json`。
然后用户在 ZCode 执行 `/write`，本命令调用 write skill 完成生成。

生成的 md 文件落到 `作品/` 目录后，页面会自动轮询发现并读入 DB 显示。

## 参数

- 无参数。全部配置从 `current-config.json` 读取。
- 如果 `current-config.json` 不存在，提示用户先在页面里点"生成"。

## 执行

调用 `.agents/skills/write/SKILL.md` 里的流程执行。
