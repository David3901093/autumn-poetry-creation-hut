# ZCode 桥模式 · 环境配置指南（两台电脑可同步）

> 桥模式 = 网页负责编辑/管理，AI 生成走 ZCode，复用智谱 Coding Plan 套餐，不额外花钱。
> 本文档面向**已订阅智谱 Coding Plan 且电脑上装了 ZCode** 的高级用户。

---

## 🎯 核心理念：三个目录必须对齐

桥模式跑通依赖三方路径指向同一个目录（你的"创作目录"）：

```
┌───────────────────────────────────────────────────────┐
│ 1. 浏览器授权目录（File System Access API）            │
│    → 写 current-config.json                            │
│    → 读取 作品/*.md                                    │
├───────────────────────────────────────────────────────┤
│ 2. ZCode 工作目录（cwd，启动 ZCode 时打开的目录）      │
│    → 读 current-config.json（"项目根"= cwd）           │
│    → 写 作品/<标题>.md                                 │
├───────────────────────────────────────────────────────┤
│ 3. /写 skill 可发现（已通过 setup 脚本装到全局）       │
│    → ~/.zcode/skills/write/SKILL.md                    │
│    → ~/.zcode/commands/write.md                        │
└───────────────────────────────────────────────────────┘
```

前两个目录**必须完全一致**；第 3 个由全局 skill 保证，任何 cwd 都能用 `/写`。

---

## 📁 目录约定

| 名称 | 路径 | 用途 |
|---|---|---|
| **创作目录** | `D:\秋日创作\`（Win）/ `~/秋日创作/`（Mac） | 浏览器授权 + ZCode cwd，三端唯一根 |
| `current-config.json` | `<创作目录>/current-config.json` | 浏览器每次发送时自动写出（gitignore） |
| `作品/` | `<创作目录>/作品/` | ZCode 落盘的散文，浏览器轮询读取（gitignore） |
| `文选/` | `<创作目录>/文选/` | `/古文` 归档的古文译注（gitignore） |

> 创作目录本身**不进 git**。两台电脑各自维护本地的 `作品/`，互不干扰。
> 如果想把某篇散文搬到另一台电脑，手动拷 `.md` 文件即可。

---

## 🚀 首次配置（每台电脑各跑一次）

### 第 1 步：clone 项目 + 装依赖

```bash
git clone <repo-url> ~/autumn-poetry-creation-hut
cd autumn-poetry-creation-hut
npm install
```

### 第 2 步：安装 ZCode 全局 skill

```bash
npm run setup:zcode
```

这会把仓库 `skills/` 下的 `/写` 和 `/古文` 安装到 `~/.zcode/skills/` 和 `~/.zcode/commands/`。
两台电脑各跑一次，保证 skill 版本一致。**更新 skill 后重跑此命令即可同步。**

验证安装：
```bash
npm run setup:zcode:check
# 应输出："✓ skill 已是最新: write" 和 "✓ skill 已是最新: guwen"
```

### 第 3 步：创建创作目录

**Windows**：
```bash
mkdir D:\秋日创作
```

**macOS/Linux**：
```bash
mkdir ~/秋日创作
```

### 第 4 步：启动 ZCode 并打开创作目录

打开 ZCode → 「打开目录」→ 选 `D:\秋日创作\`（或 `~/秋日创作/`）。
ZCode 的 cwd 必须是创作目录，这样 `/写` 才能找到 `current-config.json`。

### 第 5 步：启动网页

```bash
npm run dev
# 打开 http://localhost:1111/
```

设置 → 外观 → 开启「ZCode 生成模式」开关。

---

## 🔄 日常工作流

1. **网页**：散文侧栏 → 生成模式 → 选「ZCode 模式」
2. **网页**：命令区输入指令，点「发送」
3. **浏览器弹窗**：选 `D:\秋日创作\`（首次）→ 授权 → 网页写出 `current-config.json`
4. **切到 ZCode**：输入 `/写` → 回车 → ZCode 读 config → 生成 → 落盘 `作品/<标题>.md`
5. **切回网页**：每 2 秒自动轮询，发现新 `.md` 后读入页面（最长等 60 秒）

---

## 🖥️ 两台电脑切换

### 场景 A：换电脑继续写

两台电脑都按「首次配置」跑过 `npm run setup:zcode` 后，每台都能独立工作。
**作品文件不自动同步**——在 A 电脑写的散文留在 A 电脑的 `D:\秋日创作\作品\`。

要搬过去：
- 手动拷 `D:\秋日创作\作品\*.md` 到 B 电脑的 `D:\秋日创作\作品\`
- 或在 B 电脑重新生成（同一个 config 会覆盖同名文件）

### 场景 B：项目代码更新

```bash
git pull
npm install              # 依赖更新才需要
npm run setup:zcode      # skill 更新了就重跑，同步到全局
```

### 场景 C：改了 skill 想同步到另一台

1. 在 A 电脑编辑 `skills/write/SKILL.md`
2. `git commit && git push`
3. B 电脑 `git pull && npm run setup:zcode`

---

## 🔧 命令速查

| 命令 | 作用 |
|---|---|
| `npm run setup:zcode` | 安装/更新 skill 到全局 `~/.zcode/` |
| `npm run setup:zcode:check` | 检查 skill 是否最新，不写入 |
| `./scripts/install-zcode-assets.sh` | Mac/Linux 直接调用 |
| `scripts\install-zcode-assets.bat` | Windows 直接调用 |

---

## ❓ 故障排查

### `/写` 命令在 ZCode 里找不到

- 跑 `npm run setup:zcode:check`，确认两个 skill 都"最新"
- 重启 ZCode（skill 列表在启动时加载）
- 确认 `~/.zcode/commands/write.md` 存在

### ZCode 报"current-config.json 不存在"

- 确认 ZCode 的 cwd 是创作目录（不是项目目录）
- 在 ZCode 里执行 `pwd` 看当前目录
- 在浏览器里重新发送一次命令，触发写出

### 浏览器弹不出目录选择框

- 浏览器必须是 Chrome 或 Edge（Firefox/Safari 不支持 File System Access API）
- 之前授权过别的目录：DevTools → Application → IndexedDB → 删 `autumn-poetry-fsa` 库
- 网页必须是 HTTPS 或 localhost（http://localhost:1111 ✓）

### 生成了但网页没读到

- 确认文件落在 `<创作目录>/作品/` 下，扩展名是 `.md`
- 文件名不能有 `/ \ : * ? " < > |` 等非法字符
- 网页轮询窗口是 60 秒，超过就停了，重新发送一次会重置计时

---

## 📐 架构约束（为什么是这样）

- **不能让浏览器碰项目源码**：所以创作目录独立，而不是用项目根目录
- **skill 必须全局化**：因为 ZCode cwd 是创作目录，那里没有 `.agents/`
- **创作文件不进 git**：避免两台电脑的草稿互相冲突，且 `.md` 散文是本机数据
- **skill 源文件进 git**：仓库是 skill 的"权威源"，两台电脑靠 `git pull + setup` 同步
