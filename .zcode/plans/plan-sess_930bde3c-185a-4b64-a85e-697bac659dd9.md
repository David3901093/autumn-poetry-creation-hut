# 方案：命令面板全部浮动化 + 侧边栏折叠 + 卷轴感加强

## 核心思路

把所有命令面板统一抽象为一个**通用浮层组件 `FloatingCommandPanel`**，它在 layout 容器内用 `position: fixed/absolute` 悬浮，可拖动、可折叠、带拖动条。essay/script/poetry/custom 四个分支都统一用这个浮层，区别只在 CSS 主题装饰（便签风/幕布风/气泡风/普通面板风）。

---

## 改动清单

### A. 新建 `src/components/essay/FloatingPanel.tsx`（核心新组件）

一个可拖动、可折叠的通用浮层，封装在 layout 容器内（相对定位）：

**特性：**
- **拖动**：顶部一条拖动条（drag handle），mousedown 后跟随鼠标移动，`position` 用 `left/top`（脱离 flex 流）
- **防重叠边界**：拖动限制在 layout 容器范围内（通过 `getBoundingClientRect` 计算边界）
- **记住位置**：位置用 `useEffect` 存到 Zustand store（`useEssayConfigStore` 或新增 `floatingPanelState`），换页/刷新后恢复（按 workId 存）
- **折叠/展开**：顶部一个折叠按钮（`▸`/`▾`），折叠时面板缩成顶部一条标题栏，点标题栏展开
- **拖动条样式**：一条 32px 高的浅背景条，中间有 `⋮⋮` 或 `-` 纹理提示可拖动，hover 时变 accent 色
- **主题变体**：通过 `variant` prop 控制：
  - `variant="note"` — 散文：便签风（圆角不对称、折角、轻微阴影）
  - `variant="curtain"` — 剧本：幕布风（左右光泽条纹）
  - `variant="bubble"` — 诗歌：气泡风（椭圆圆角、底部尾巴）
  - `variant="panel"` — 自定义：普通面板风

**默认位置**（按 variant）：
- note: 右上 `(right: 20px, top: 10px)`
- curtain: 右上 `(right: 20px, top: 10px)`
- bubble: 右下 `(right: 24px, bottom: 32px)`
- panel: 右上 `(right: 20px, top: 10px)`

**Props**: `{ variant, collapsed, collapsedWidth?, onToggle, width?, height?, children }`

### B. 改造 `EssayWorkspacePage.tsx` — 四个分支统一

**左侧折叠**：每个 branch 的 EssaySidebar 外层包一个 `CollapsibleSidebar` 组件：
- 折叠态：宽度缩到 48px，只显示一个竖排的展开按钮 + 图标
- 展开态：正常宽度（240px/220px/200px/64）
- 折叠按钮在侧边栏内右上角（`▸` 箭头），点一下切换
- 用 CSS transition `width: 0.3s ease` 平滑过渡

**命令面板替换**：每个 branch 原来的 CommandPanel 内嵌 → 改成统一的 `<FloatingPanel variant="...">`，初始位置按 variant 设定

**布局结构调整**：
- 所有 layout 容器都设为 `position: relative`（已满足）
- BodyPanel 用 `flex: 1` 占满剩余空间（不再受命令面板占位影响）
- custom 分支的中间命令面板（原 w-[420px]）也变成浮层，正文占满

### C. `src/index.css` — 增强

**1. 卷轴感加强**（`.layout-scroll` 系列）：
- `.scroll-paper::before/::after` 卷轴棒从 6px 加粗到 **14px**，加 `box-shadow` 模拟圆柱立体感（上下两行不同亮度阴影），两端加 `::before` 伪元素的轴头装饰（用 radial-gradient 做圆形轴头）
- `.scroll-paper` 纸面：加纵向淡墨晕染纹理（多层 radial-gradient 错位），加 **四角朱砂印章**（用 `::after` + 额外装饰元素，红棕色小方块带"印"字）
- `.scroll-paper` 整体加内嵌阴影模拟"纸张从卷轴上展开"的卷曲——上下各 60px 的渐变暗色，模拟纸面边缘向上/向下卷起

**2. FloatingPanel 主题变体 CSS**（新增 class）：
- `.fp-variant-note`: 便签风（继承 book-float-panel 现有装饰）
- `.fp-variant-curtain`: 幕布风（光泽竖条纹）
- `.fp-variant-bubble`: 气泡风（椭圆圆角 + 尾巴）
- `.fp-variant-panel`: 普通面板（简洁圆角 + 阴影）
- `.fp-drag-handle`: 拖动条样式
- `.fp-collapsed`: 折叠态（只显标题栏）

**3. CollapsibleSidebar CSS**：
- `.sidebar-collapsible`: 默认展开，`transition: width 0.3s ease, padding 0.3s ease`
- `.sidebar-collapsible.collapsed`: `width: 48px; padding: 8px`，内容隐藏
- `.sidebar-toggle-btn`: 折叠按钮（右上角浮动箭头）
- `.sidebar-expand-hint`: 折叠态的展开入口（居中大箭头图标）

### D. `src/stores/` — 持久化浮动面板位置

在 `essay-config` 或 `essay-work` store 中新增字段（按 workId）：
```ts
floatingPanel: {
  collapsed: boolean
  left: number | null   // null = 使用 variant 默认位置
  top: number | null
}
```
位置在 `onMouseUp` 时持久化到 IndexedDB（复用现有 `flushNow` 模式）。

### E. 不动的部分
- `BodyPanel`：只保留之前加的 genre label，不动结构
- `CommandPanel`：内部逻辑不动，作为 FloatingPanel 的 children
- `EssaySidebar`：内部不动，作为 CollapsibleSidebar 的 children
- theme 系统：所有新 CSS 用现有 CSS 变量

---

## 实现顺序

1. 新建 `FloatingPanel.tsx`（拖动逻辑 + 4 种 variant CSS）
2. `src/index.css` 新增 FloatingPanel/CollapsibleSidebar/卷轴加强 CSS
3. 新建 `CollapsibleSidebar`（内联到 EssayWorkspacePage 或独立文件）
4. 改造 `EssayWorkspacePage.tsx` 四个分支
5. store 持久化
6. `npx tsc --noEmit` 验证
7. `git commit`

**文件影响范围**：
- 新建：`src/components/essay/FloatingPanel.tsx`
- 修改：`src/pages/EssayWorkspacePage.tsx`, `src/index.css`, `src/stores/essay-work.ts`（或 essay-config.ts）