# 方案：四文体命令区差异化 + 诗歌 CSS 毛笔悬停（纯 CSS，主题自适应）

## 一、总体目标

四种文体的命令区（CommandDock）做视觉差异化，每种呼应编辑区风格：
- **散文**：便签贴书页（不对称圆角、折角、轻微旋转）
- **剧本**：幕布侧条（竖条纹高光、褶皱阴影、暗色下摆）
- **诗歌**：CSS 毛笔悬停在宣纸上方（伪3D 立体感，展开时笔尖朝下蘸墨）
- **自定义**：简洁面板（保持现有风格）

## 二、主题适配原则（核心约束）

项目有 5 个主题（bamboo/ink/ancient/autumn/night），通过 `[data-theme="xxx"]` 设置 CSS 变量。**所有新增 CSS 必须用 `var(--xxx)` 变量，严禁写死颜色值。**

### 毛笔各部位的主题适配映射
| 毛笔部位 | CSS 变量 | 说明 |
|---------|---------|------|
| 笔杆（竹木质感） | `color-mix(in srgb, var(--text-secondary) 60%, var(--bg-base))` | 跟随文字色，深主题自动变深 |
| 笔杆高光 | `color-mix(in srgb, var(--bg-elevated) 40%, transparent)` | 立体感 |
| 笔毫（墨色） | `var(--text-primary)` | 墨色随主题文字色变化 |
| 笔毫尖端淡墨 | `color-mix(in srgb, var(--text-primary) 60%, var(--bg-surface))` | 渐变到淡 |
| 笔挂（金属环） | `var(--accent)` | 跟随强调色 |
| 投影 | `color-mix(in srgb, var(--bg-base) 50%, transparent)` | 柔和阴影 |
| 墨珠 | `var(--text-primary)` | 同笔毫 |

### 四种命令区外壳的主题适配
| 文体 | 背景色 | 纹理/装饰 |
|------|--------|----------|
| 散文便签 | `color-mix(var(--accent) 8%, var(--bg-surface))` | 折角用 `var(--bg-base)` |
| 剧本幕布 | `color-mix(var(--bg-elevated) 30%, var(--bg-surface))` 叠加条纹 | 下摆用 `color-mix(var(--bg-base) 60%, transparent)` |
| 诗歌毛笔风 | `var(--bg-surface)` + 淡墨晕染 | 墨晕用 `color-mix(var(--text-primary) 4%, transparent)` |
| 自定义 | `var(--bg-surface)`（不变） | - |

## 三、改动清单

### A. CommandDock 增加 `variant` prop + 状态受控

**文件**：`src/components/essay/CommandDock.tsx`

1. 新增 props：`variant: 'note' | 'curtain' | 'brush' | 'panel'`（默认 `'panel'`）
2. 把 `expanded` 从内部 state 提升为受控 prop（`expanded: boolean` + `onToggle: () => void`），让 EssayWorkspacePage 统一管理，PoetryBrush 能同步
3. variant 决定外壳 class：`command-dock--note` / `--curtain` / `--brush` / `--panel`
4. 诗歌 variant=`brush` 时，收起态不渲染普通竖条按钮，改为渲染 `<PoetryBrush>` 组件（毛笔造型本身就是展开入口）

### B. 诗歌 CSS 毛笔组件

**新建**：`src/components/poetry/PoetryBrush.tsx`

纯 CSS + 少量 JS 的毛笔装饰组件，接收 `expanded` + `onToggle`。

**结构**（多层 div + CSS）：
```
<div class="poetry-brush" data-expanded={expanded} onClick={onToggle}>
  <div class="brush-cap" />        ← 笔帽（圆环：border-radius:50% + border:2px solid accent）
  <div class="brush-handle" />     ← 笔杆（圆柱：linear-gradient 模拟 + var(--text-secondary)）
  <div class="brush-neck" />       ← 笔颈（clip-path 梯形过渡）
  <div class="brush-tip" />        ← 笔毫（clip-path 圆锥 + var(--text-primary) 渐变）
  <div class="brush-shadow" />     ← 投影（blur 椭圆）
</div>
```

**CSS 动画**（全部用 var() 变量）：
- 收起态：`transform: rotate(-25deg)`，`@keyframes brush-float` 上下浮动（translateY ±4px，3s）
- 展开态：`transform: rotate(0deg)`，`@keyframes brush-dip` 笔尖向下蘸墨
- `transition: transform 0.4s ease`
- 鼠标悬停：JS 监听 mousemove 改 CSS variable `--tilt`，毛笔轻微偏转

**挂载位置**：poetry 分支的 `scroll-paper` 内，`position: absolute; top: 20px; right: 60px;`
- 收起态 `pointer-events: auto`（可点击展开）
- 不影响编辑区（毛笔只占右上角小区域）

### C. CommandDock CSS 四种外壳样式

**文件**：`src/index.css`

**`.command-dock--note`（散文便签风）**：
- `border-radius: 6px 14px 6px 14px`（不对称）
- `transform: rotate(-0.4deg)`（轻微倾斜）
- 背景 `color-mix(var(--accent) 8%, var(--bg-surface))`
- `::before` 左上角折角（`var(--bg-base)` 三角）
- 收起态竖条也带便签质感

**`.command-dock--curtain`（剧本幕布风）**：
- 背景 `repeating-linear-gradient(90deg, color-mix(var(--bg-elevated) 30%, transparent) 0px, ... 24px)`
- `::after` 底部 40px 渐变下摆 `color-mix(var(--bg-base) 60%, transparent)`
- 内阴影 `inset 8px 0 12px` 幕布褶皱
- 收起态竖条用幕布纹理

**`.command-dock--brush`（诗歌毛笔风）**：
- 收起态：隐藏普通竖条，显示 PoetryBrush 毛笔
- 展开态：侧栏顶部笔架装饰（`::before`/`::after` 两个小托架）
- 背景 `var(--bg-surface)` + `radial-gradient` 淡墨晕染
- 输入区加"砚台"质感（深色圆角内陷 `color-mix(var(--text-primary) 8%, var(--bg-elevated))`）

**`.command-dock--panel`（自定义）**：保持现有样式

### D. EssayWorkspacePage 调整

**文件**：`src/pages/EssayWorkspacePage.tsx`

1. 新增 `dockExpanded` state（`useState(false)`）
2. CommandDock 改为受控：
```tsx
<CommandDock
  variant={current.category === 'essay' ? 'note' : ...}
  expanded={dockExpanded}
  onToggle={() => setDockExpanded(v => !v)}
  title={...}
>
  <CommandPanel workId={current.id!} />
</CommandDock>
```
3. poetry 分支 scroll-paper 内加毛笔：
```tsx
{current.category === 'poetry' && (
  <PoetryBrush expanded={dockExpanded} onToggle={() => setDockExpanded(v => !v)} />
)}
```

## 四、实现顺序

1. **CommandDock 改受控** + 加 variant prop
2. **EssayWorkspacePage** 管理 dockExpanded + 传 variant
3. **CSS 四种外壳**（note/curtain/brush/panel），全部用 var() 变量
4. **新建 PoetryBrush 组件** + CSS 毛笔造型 + 动画，全部用 var() 变量
5. **tsc 验证** + **vite build 验证**
6. **浏览器验证**：5 个主题下分别看四种文体命令区
7. **git commit**

## 五、不动部分

- CommandPanel 内部逻辑不动
- BodyPanel / EssaySidebar 不动
- 5 个主题的 CSS 变量定义不动
- 小说和自定义页面布局不动
- 散文/剧本/诗歌编辑区现有装饰不动
- 不安装任何新依赖（纯 CSS）