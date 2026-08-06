# 🍂 秋天的怀念文创小助手

> AI 驱动的多文体创作工坊 -- 小说、散文、剧本、诗歌、自定义文体，一站式创作。
>
> **当前版本：v0.1**

---

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-brown)
![Dexie](https://img.shields.io/badge/Dexie.js-IndexedDB-orange)
![PWA](https://img.shields.io/badge/PWA-Offline-green)
![License](https://img.shields.io/badge/License-MIT-green)

## 项目简介

秋天的怀念文创小助手是一款 AI 辅助的多文体创作工坊，支持：

- **小说** -- 长篇叙事，含世界观/角色/章节/伏笔等完整创作模块
- **散文** -- 人物立论、舞台对话、议论文、历史评论、书信体等形态
- **剧本** -- 场景说明、人物表、对白、动作指示
- **诗歌** -- 现代诗、古体诗
- **自定义** -- 用户自建文体类别（赋、演讲稿、书评……）

### 核心特色

1. **命令式共创** -- 你输入指令 -> AI 写一段 -> 你确认 [插入] -> 进正文。人主导，AI 辅助。
2. **思辨性引导** -- 求真、补足认知、多维穿梭。不下绝对结论，留判断给读者。
3. **灵感沙龙** -- 苏格拉底式学术对话，百科全书式文学大师陪你探讨、生成大纲。
4. **Agent 模式** -- AI 自主规划步骤、查内置典籍库引用原文、展示思考过程、自查思辨边界。
5. **API + ZCode 双模式** -- API 直接生成（默认）或 ZCode 本地生成（不耗 token）。
6. **多格式导出** -- Markdown、微信富文本、Word(.doc)、PDF。
7. **版本历史** -- 每次插入正文自动存快照，可回看/恢复。
8. **古文译注** -- 输入古文篇名，通译现代文 + 作者生平 + 思辨评论 + 归档。
9. **五套诗意主题** -- 露未晞（草绿）/ 墨池烟（水墨）/ 黄卷灯（古籍）/ 霜叶晚（秋意）/ 月如霜（深蓝）。

### v0.1 新增

10. **思考过程可视化** -- 苏格拉底模式下，AI 查典籍/规划/自查的每一步用打字机效果实时呈现，收到正文后自动折叠，不再干等。
11. **小秋助理增强** -- 全局浮窗能感知散文编辑区正文内容，针对你写的东西给反馈；流式输出自动清洗源码标记。
12. **AI 错误中文化** -- 401/429/500/断网等场景全链路中文提示，429/500/502 自动重试，不再让用户看英文堆栈。
13. **业务边界兜底** -- 生成中防误切会话串库、存储满时安全中止、DB 写失败不卡"保存中"、反问暂停切换会话防串上下文。
14. **散文标题行内编辑** -- hover 标题点铅笔即可改，Enter 确认 / Esc 取消。

## 快速开始

```bash
git clone https://github.com/David3901093/autumn-poetry-creation-hut.git
cd autumn-poetry-creation-hut
npm install
npm run dev
# 打开 http://localhost:1111/autumn/
```

## 技术栈

- React 19 + TypeScript + Vite 6
- Zustand（状态管理）+ Dexie（IndexedDB）
- Tailwind CSS（样式）+ Lucide React（图标）
- TipTap（富文本编辑器）
- PWA（离线可用）

## 数据存储

所有数据存在浏览器本地（IndexedDB），无需注册账号，无需后端服务器。
AI 调用通过浏览器直接请求第三方 LLM API（DeepSeek / GLM / OpenAI 等）。

## 致谢与声明

本项目基于 [StoryForge](https://github.com/yuanbw2025/storyforge)（MIT License）二次开发，
在原项目基础上增加了多文体创作、灵感沙龙、Agent 模式、思辨引导、古文译注等功能。
感谢原作者 yuanbw2025 的开源贡献。

- 原始协议：MIT License
- 本项目协议：MIT License

## License

MIT License - 详见 [LICENSE](./LICENSE)
