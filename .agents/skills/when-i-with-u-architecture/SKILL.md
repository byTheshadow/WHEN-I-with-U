---
name: when-i-with-u-architecture
description: >-
  WHEN-I-with-U 项目专属架构规范、沙盒隔离机制、交互模式、美化主题风格与防 Bug 开发铁律。
  在这个项目（G:\WHEN-I-with-U）中开发任何新功能、修改聊天室、操作数据库或编写 AI 提示词时，必须首先读取并严格遵守本规范。
---

# WHEN-I-with-U 项目核心开发规范与架构指南（星浮 & shadow 共创铁律）

本规范总结自 `WHEN-I-with-U` 全项目现有 115+ 个数据库版本与数十个子应用模块的最佳实践规律。在编写任何一行代码前，必须严格对齐以下七大核心准则。

---

## 一、文件拆分与「严禁撑爆大文件」铁律（防 Bug 第一要务）

项目中存在几个历史核心大文件（严禁继续往里面堆积业务逻辑）：
- `src/db/index.js`（5200+ 行）
- `src/services/aiService.js`（4400+ 行）
- `src/apps/messages/ChatRoom.jsx`（3500+ 行）
- `src/App.jsx`（1600+ 行）

### 1.1 模块高内聚与小文件拆分原则
- **一切新功能必须建立独立文件夹**：
  - 属于聊天室内的子功能（如 DIY 小屋、神秘快递、小玩具、阿贝贝），放在 `src/apps/messages/<feature>/` 或 `src/apps/<feature>/`。
  - 按职责拆分为精细的小文件，严禁写成上千行的单文件巨无霸：
    - `<Feature>Page.jsx`：全屏页面外壳、顶部返回与状态编排。
    - `<Feature>Card.jsx` / `<Feature>Drawer.jsx` / `<Feature>Modal.jsx`：独立的子 UI 组件。
    - `<feature>Service.js`：纯 IndexedDB (Dexie) 数据读写、过期清理、业务状态计算（**不碰 AI 请求**）。
    - `<feature>AiService.js`：独立构建 Prompt、发起 AI 请求与解析返回结果。
    - `<feature>ContextService.js` / `<feature>Injection.js`：负责将本模块的数据格式化为轻量字符串，供 `aiService.js` 注入主聊天系统提示词。
    - `<feature>Scheduler.js`：后台定时检查与自动生成逻辑。
    - `<feature>Constants.js`：静态常量、预设种子数据、SVG 兜底插画资源。

### 1.2 大文件「极简一行挂载」原则
- **在 `ChatRoom.jsx` 中**：
  - **禁止静态 import 新模块内部文件**！顶部统一使用 `const XxxPage = lazy(() => import('./xxx/XxxPage'));` 懒加载，确保不增加聊天室首屏体积。
  - 只允许在 `ChatRoom.jsx` 中添加：1 个 `lazy` 声明、1 个 `const [showXxx, setShowXxx] = useState(false)` 状态、1 个菜单按钮、1 个 `if (showXxx) return (<Suspense fallback={null}><XxxPage ... /></Suspense>)` 提前返回块，以及将 `showXxx` 放入滚动 `useLayoutEffect` / `ResizeObserver` 的依赖数组中。
- **在 `aiService.js` 中**：
  - 绝不在 `aiService.js` 内直接写具体业务查询和长段 Prompt 拼接。
  - 必须在独立模块的 `xxxInjection.js` / `xxxContextService.js` 中封装好 `buildXxxPromptBlock(chatId)`（内部自带 `try/catch`，出错返回空字符串 `''`），在 `aiService.js` 的 `buildChatSystemPrompt` 里仅用 **1~3 行代码** 调用并拼接到模板中。
- **在 `src/db/index.js` 中**：
  - **绝对不要修改任何历史 `db.version(1)` ~ `db.version(N)` 的代码**！
  - 只在文件最末尾追加最新一版 `db.version(N + 1).stores({ 新表或修改索引的表 })`，并附上清晰注释说明所属模块与索引用途。

---

## 二、严禁循环依赖与 AI 单次调用规范

- **核心禁忌**：新模块的 `xxxService.js` 或 `xxxAiService.js` **严禁从 `src/services/aiService.js` 导入 `generateResponse` 或 `getRecentChatMessages`**！因为 `aiService.js` 往往需要反过来导入新模块的上下文注入函数或指令解析函数，双向导入会直接引发 Vite/ESModule 循环依赖崩溃。
- **标准实现方式**：
  1. **直接复用或独立请求 `apiConfig`**：从 `src/apps/challenges/challengeService.js` 导入 `callSingleCompletion` 和 `getRecentHistoryText`，或者直接读取 `await db.settings.get('apiConfig')` 发起原生 `fetch(`${baseUrl}/chat/completions`)`。
  2. **最近聊天记录读取**：直接使用 Dexie 复合索引查询：
     ```javascript
     const recentMessages = await db.messages
       .where('[chatId+timestamp]')
       .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
       .reverse()
       .filter((m) => m.mode !== 'offline' && m.mode !== 'bubble' && m.type === 'text')
       .limit(20)
       .toArray()
       .then((rows) => rows.reverse());
     ```
     *严禁使用 `db.messages.where('chatId').equals(chatId).toArray()` 全表扫描后在内存中排序！*
  3. **多行/富文本 AI 输出解析**：如果 AI 输出可能包含 `]`、HTML、CSS 或多段独白，不要用单行正则 `/\[TAG:\s*([^\]]+)\]/`，必须使用成对边界标签（如 `[ABEBE_START]...[ABEBE_END]`）或逐行字段解析 + JSON 容错解析。

---

## 三、沙盒与安全隔离机制（Sandbox & Sanitizer）

当功能允许 AI 生成自定义界面、HTML、CSS、互动小游戏或手账排版时，**绝对不能直接信任 AI 输出的原始代码**，必须根据场景采用本项目的两套标准沙盒机制之一：

### 3.1 完整 HTML / 小游戏 / 房间布置：`iframe` 无源沙盒隔离
- 适用场景：如 `CharacterDiyPage.jsx`（角色的 DIY 小屋）、`chatToys`（角色做的小玩具）。
- 实现标准：
  - 将 AI 生成的 HTML/CSS/JS 包装进完整的 `<!doctype html>` 模板字符串，交给 `<iframe srcDoc={...} sandbox="allow-scripts" />` 渲染。
  - **严禁添加 `allow-same-origin`**！不带 `allow-same-origin` 时，`iframe` 拥有独立的不透明 Origin，内部脚本虽然可以正常运行动画和交互，但**完全无法读取父页面的 DOM、`localStorage` 或 `IndexedDB`**，内部写 `position: fixed; inset: 0` 也最多撑满该 `iframe` 容器，绝对不会污染或破坏整个 App。

### 3.2 局部内联 HTML 封面 / 气泡 CSS：纯函数白名单清洗器（Sanitizer）
- 适用场景：需要在页面 DOM 流中直接渲染的局部样式或封面（如 `characterAreaCoverSanitizer.js`、`bubbleCssSanitizer.js`）。
- 实现标准：
  - 采用**严格白名单重组**而非黑名单替换。
  - 限制允许的 HTML 标签（仅排版标签 `div/span/p/h1-h3` 等，丢弃 `script/style/iframe/svg/a/img`）。
  - 仅允许 `style` 属性，且对 CSS 属性名、CSS 函数名做白名单校验（严禁 `url()`、`image-set()`、`expression()`、`javascript:`、外部变量越权引用）。
  - 禁止视口单位（`vw/vh/dvh`）和脱离容器的 `position: fixed` 或超高 `z-index`，并对字号、尺寸、节点总数、嵌套深度设硬性上限。

---

## 四、聊天室子应用交互形式与防 Bug 规范

### 4.1 作用域隔离（`chatId` vs `characterId`）
- 聊天室顶栏爪印（`PawPrint`）菜单内的陪伴类子应用（如小伙伴、DIY 小屋、像素衣橱、专属区域、星光小竖琴、阿贝贝），**一律绑定在具体的聊天框 `chatId` 上**（主表将 `&chatId` 设为唯一索引或主键），同时记录 `characterId`。这样同一个角色如果开了多个平行聊天窗，各自的数据与养成状态完全独立、互不串台。

### 4.2 全屏子页面返回主聊天的「四步防 Bug 铁律」
所有从 `ChatRoom.jsx` 打开并替换视图的全屏子应用（如 `AbebePage`、`HarpPage`、`CharacterAreaPage`）：
1. **外层容器规范**：子页面根元素统一使用：
   ```jsx
   className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden animate-fade-in-up"
   style={{ background: 'var(--bg-main)', color: 'var(--text-main)' }}
   ```
   顶部返回按钮优先采用轻盈的左上角悬浮圆形按钮（`ArrowLeft` 图标）或简洁顶栏。
2. **返回回调必须重置滚动锚点**：在 `ChatRoom.jsx` 渲染子页面的 `onBack` 中，**必须将 `hasScrolledToLatestRef.current = false` 重置**：
   ```jsx
   if (showAbebe) {
     return (
       <Suspense fallback={null}>
         <AbebePage
           chatId={chatId}
           character={character}
           onBack={() => {
             hasScrolledToLatestRef.current = false;
             setShowAbebe(false);
           }}
         />
       </Suspense>
     );
   }
   ```
3. **加入滚动副作用依赖数组**：必须把 `showAbebe` 加入 `ChatRoom.jsx` 中控制自动滚到底部的 `useLayoutEffect` 依赖数组，以及监听高度变化的 `ResizeObserver` `useEffect` 依赖数组中，否则从子页面返回主聊天时会出现滚动条卡在半空或跳到顶部的 Bug。
4. **本地插入真实聊天消息的实时刷新**：如果子应用在后台或操作中往 `db.messages` 写入了新消息，必须派发全局自定义事件通知 `ChatRoom` 刷新：
   ```javascript
   window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
   ```

### 4.3 后台调度器与数据容量防膨胀机制
- **合并调度，禁止乱起 `setInterval`**：周期性遍历聊天窗的后台任务，优先挂入 `src/services/globalChatScheduler.js` 的共享 3 分钟基准 tick（或像 `abebeScheduler` 一样具备严格的 `isRunning` 互斥锁、启动防抖、4~8 小时独立冷却戳与单轮最多 1~2 个角色的预算上限，串行 `for...of` 执行，严禁 `Promise.all` 并发轰炸 AI 接口）。
- **开通即生效（惰性检查）**：后台调度器只扫描**用户已经点开并创建过档案行**的 `chatId`（例如先查 `db.abebeDolls` 是否有记录），没开通过该功能的聊天窗直接跳过，零 Token 消耗。
- **自动过期清理与条数上限**：日志类、历史记录类表（如 `abebeLogs`、`pixelDollGifts`）必须在写入或读取时自动执行物理删除清理（例如清理 7 天前记录、单聊天最多保留 50~60 条），防止 IndexedDB 无限膨胀拖慢手机端性能。
- **大体积二进制 Blob 备份豁免**：如果新建了专门存放大图片/二进制 `Blob` 的表，必须评估是否加入 `src/services/backupService.js` 的 `BACKUP_EXCLUDED_TABLES`，防止导出全量备份 JSON 时内存溢出。

---

## 五、美化风格与视觉设计规范

### 5.1 绝对禁止 Emoji 铁律（全站最高视觉红线）
- **在项目的任何地方（UI 界面文案、按钮、空状态提示、AI 系统提示词、AI 输出解析结果、代码注释向用户展示的部分）绝对禁止出现任何 Emoji 或颜文字**！
- **双保险措施**：
  1. 在所有 AI 生成 Prompt 末尾必须明确写上硬性约束：`严禁使用任何 emoji 或颜文字。`
  2. 在解析 AI 返回文本入库前，必须经过 `removeEmoji(text)` 清洗函数过滤：
     ```javascript
     export const removeEmoji = (text = '') =>
       String(text)
         .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
         .trim();
     ```
- **图标替代方案**：所有图标一律使用 `lucide-react`、`lucide-animated` 或精心绘制的精细内联 `<svg>` 矢量插画。

### 5.2 主题变量与拟物手账质感（Theme & Glassmorphism）
- **适配多套全局主题**：全站拥有 6 套主题（`mono-mist` 雾白、`cream-latte` 奶油拿铁、`obsidian-dark` 曜石黑、`cyber-velvet` 赛博丝绒、`rose-quartz` 玫瑰石英、`high-contrast` 高对比）以及 2 套玻璃质感（`frosted` 毛玻璃、`liquid` 液态玻璃）。
- **通用 UI 布局走 CSS 变量**：外层背景、通用按钮、弹窗分割线优先使用 `src/styles/themes.css` 中的语义化变量：
  - 背景：`var(--bg-main)`, `var(--bg-surface)`, `var(--card-bg)`, `var(--card-bg-gradient)`
  - 文字：`var(--text-main)`, `var(--text-sub)`, `var(--text-muted)`
  - 强调与控件：`var(--accent-color)`, `var(--accent-foreground)`, `var(--control-soft-bg)`, `var(--card-border)`
  - 半透明混合：`color-mix(in srgb, var(--text-main) 14%, transparent)`
- **特殊拟物道具质感（如拍立得相纸、牛皮纸手账、火漆蜡封、胶带贴角）**：
  - 允许为拟物实体道具（如阿贝贝的拍立得相纸正面、背面手账牛皮纸、半透明和纸胶带、立体蜡封印章）专门定制极具沉浸感的温暖复古色彩、纸张噪点纹理、手写体排版与 3D 翻转透视动效（`perspective` + `rotateY(180deg)` + `backface-visibility: hidden`），打造「像真实触摸到一件带着角色体温的小物件」的治愈陪伴感。
- **交互细节与无障碍体验**：
  - 按钮点击具备微缩放反馈（`active:scale-95`、`transition-transform`）。
  - 危险操作（如清空独处日志、删除作品）必须有**二次确认**（内联二次确认按钮或 `ConfirmModal`），绝不误删数据。
  - 所有异步请求按钮必须有防连点锁（`isBusy` / `Set` 锁）与温和的陪伴感加载文案（如「TA 正在认真捏制中……」而非生硬的「Loading...」）。

---

## 六、星浮与 shadow 的协作与工程推进准则

1. **切片式稳步交付**：复杂模块严格按切片（如 切片 A 数据层 -> 切片 B AI 与上下文注入 -> 切片 C 视觉组件 -> 切片 D 调度器与入口联调）推进，每完成一个切片确保无语法错误、导入路径 100% 准确。
2. **先讲原理再动手**：每次进行重要修改前，用通俗易懂的中文向 shadow 解释这一步的作用和防坑设计。
3. **安全第一**：未经 shadow 明确同意，绝不擅自覆盖无关程序文件或执行危险脚本。
