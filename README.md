# 🍂 秋天的怀念文创小助手

> AI 辅助的多文体创作工坊 —— 不是让 AI 替你写，而是让 AI 陪你聊、帮你想、替你查。
>
> **当前版本：v1.0**

---

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-brown)
![Dexie](https://img.shields.io/badge/Dexie.js-IndexedDB-orange)
![PWA](https://img.shields.io/badge/PWA-Offline-green)
![License](https://img.shields.io/badge/License-MIT-green)

## 这是什么

一个 **AI 不代写、只激发灵感** 的创作工具。

市面上大多数 AI 写作工具都是"输入主题 → AI 生成全文"。本应用反其道而行：**AI 的默认产出是问题、选项和提醒，不是长文。** 它像一个有学问的对话者——激发你、质疑你、补全你的知识盲区，但最终动笔的是你。

为什么这么设计？因为我们认为**写作是情感的表达，AI 没有真正的情感，所以它在原理上替代不了写作。** AI 写出来的再流畅，也只是公式化、机械化的文字重组。个人风格，只能来自你自己。

## 支持的文体

- **散文** —— 人物立论、历史评论、议论文、书信体等形态
- **诗歌** —— 现代诗、古体诗
- **剧本** —— 场景说明、人物表、对白、动作指示
- **小说** —— 长篇叙事，含世界观/角色/章节/伏笔等完整创作模块
- **自定义** —— 用户自建文体类别（赋、演讲稿、书评……）

## 核心特色

**灵感沙龙** —— 苏格拉底式学术对话。AI 扮演百科全书式的文学大师，在夜晚围坐的氛围里陪你探讨想写的东西。大师会反过来质疑你的观点、给方向性选项激发灵感，而不是直接给结论。

**思辨性引导** —— 求真、补足认知盲区、多维穿梭。不下绝对结论，留判断给读者。

**内置典籍库** —— AI 引用古典文献时，通过工具调取真实原文，不靠凭记忆默写。这把"可能编造"变成了"可查证"。

**Agent 模式** —— AI 自主规划步骤、查典籍、引用原文、展示思考过程（打字机效果实时呈现）、自查思辨边界。

**多 LLM provider** —— 支持 DeepSeek / 智谱 GLM / OpenAI / 豆包 / Qwen / Kimi 等 17 个 provider，浏览器直连，数据不出本地。

**纯本地优先** —— 所有数据存在浏览器 IndexedDB，无需注册账号，无需后端服务器。可离线使用（PWA）。

**多格式导出** —— Markdown、纯文本。

**五套诗意主题** —— 翠竹居（草绿）/ 墨池烟（水墨）/ 黄卷灯（古籍）/ 霜叶晚（秋意）/ 月如霜（深蓝）。

## 快速开始

```bash
git clone https://github.com/David3901093/autumn-poetry-creation-hut.git
cd autumn-poetry-creation-hut
npm install
npm run dev
# 打开 http://localhost:1111/
```

打开后，进入「设置」→「AI 配置」，填入你的 API Key 即可开始使用。推荐 DeepSeek（性价比高，浏览器可直连）或智谱 GLM。

## 技术栈

| 层 | 技术 |
|---|---|
| 框架 | React 19 + TypeScript + Vite 6 |
| 状态管理 | Zustand（44 个 store） |
| 本地存储 | Dexie（IndexedDB，49 张表） |
| 样式 | Tailwind CSS + Lucide React |
| 富文本 | TipTap |
| AI | 自研多 provider 适配层（17 provider），流式输出 + Agent 循环 |
| 离线 | PWA（Service Worker 预缓存） |

## 数据存储

**所有数据存在浏览器本地（IndexedDB），不上传任何服务器。** 无需注册账号，无需后端。AI 调用通过浏览器直接请求你配置的 LLM API，不经过任何中间服务器。

支持 JSON 导入导出（完整保留关系）、Markdown 导出、本地文件夹自动备份（File System Access API）。

## 开发者文档

- [架构与设计教程（连载）](docs/ZCODE-SETUP.md) —— 从需求分析到架构落地的软件工程笔记
- [ZCode 桥模式配置指南](docs/ZCODE-SETUP.md) —— 高级用户如何用智谱 Coding Plan 套餐跑通本地生成
- `CLAUDE.md` / `AGENTS.md` —— AI 接手者指南（三个注册表的铁律）

## 致谢

本项目基于 [StoryForge](https://github.com/yuanbw2025/storyforge)（MIT License）二次开发，在原项目基础上增加了灵感沙龙、散文/诗歌/剧本多文体工作区、Agent 苏格拉底模式、古文译注等功能。感谢原作者 yuanbw2025 的开源贡献。

## License

MIT License - 详见 [LICENSE](./LICENSE)

Copyright (c) 2025 yuanbw2025
Copyright (c) 2026 秋天的怀念
