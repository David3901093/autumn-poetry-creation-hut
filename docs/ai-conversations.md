# AI 对话映射

| 项目 | 平台 | 对话 URL | 主题 | 最近更新 |
|---|---|---|---|---|
| storyforge | gemini | https://gemini.google.com/app/4fac77e442b01914 | ⚠️ 已污染:被 storyforge-server 会话塞入 PR 1-B-1 tsc 评审,严禁复用 | 2026-07-19 |
| storyforge | gemini | https://gemini.google.com/app/33ae16915f8d8e3c | fit 算法 + safe insets 实现 (react-force-graph-2d) | 2026-07-19 |
| storyforge | gemini | https://gemini.google.com/app/05393da9aa01f91c | 关系网数据建模 + 灵感反推增量模式 (钢丝球/采纳后扩充) | 2026-07-20 |
| storyforge | gemini | https://gemini.google.com/app/fbd9fa8b3368973a | v2-roadmap 工程化评审(纯前端 T1-T8 + 三轨归档;Gemini 标题:StoryForge v2 Roadmap Engineering Review) | 2026-07-21 |
| storyforge | chatgpt | https://chatgpt.com/c/6a66aa7a-75a8-83ea-999c-f9547bdf94e5 | PR X+1.2 设计复核(用户在另一台机器上讨论的故事forge PR 合并;本人本机用) | 2026-07-27 |
| storyforge | chatgpt | https://chatgpt.com/c/6a66c602-2500-83ea-9af6-c306c4527b60 | Codex AGENTS.md 评审(全局 AGENTS.md 工程化审查) | 2026-07-27 |
| storyforge | chatgpt | https://chatgpt.com/c/6a66ca57-3cc8-83ea-8e44-fd46049ea1a8 | 模板系统迁移顺序分析(提示词模板架构迁移) | 2026-07-27 |
| storyforge | chatgpt | https://chatgpt.com/c/6a66d381-c968-83ea-9679-e954ce2e8417 | CORS / 中转 / 纯前端鉴别的本质(x5m5x.com 中转 nginx 403, OPTIONS 预检失败, fetch 报 net::ERR_FAILED;纯前端能否绕开 CORS) | 2026-07-27 |


### 2026-07-27 追问 2（与上一条同 URL）—"MV3 扩展擦 CORS" 思路评审
- URL: https://chatgpt.com/c/6a66d381-c968-83ea-9679-e954ce2e8417
- 追问内容: tmp/_ask_cors_followup.txt (705 字符)
- 回复摘要: tmp/_chatgpt_cors_followup.txt — 结论：删 Origin 无效（403 是路径白名单漏配不是 CORS），MV3 扩展不作主路径，推荐模型手填 + IndexedDB 缓存
