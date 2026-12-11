# 世界裂缝 Debug 清单

> 建立日期：2026-12-10
> 适用范围：`src/apps/rift/`、世界裂缝入口、Dexie 数据清理与聊天删除联动
> 当前基线：`npm run build` 已通过；世界裂缝相关 JavaScript 已通过 `node --check`

## 使用方式

- 每次只处理一个条目，完成后勾选对应复选框。
- 先完成 P0，再处理 P1，最后处理 P2 和视觉验收。
- 每个条目修改后都要执行“局部检查”和“回归检查”，不要一次性重写整个模块。
- 不修改历史 Dexie 版本迁移；如确实需要新增索引，只在 `src/db/index.js` 文件末尾追加新版本。

## P0：进入流程阻断问题

### [x] RIFT-001 准入人数门槛与按钮状态不一致

- 优先级：P0
- 位置：`src/apps/rift/RiftPage.jsx:93`、`src/apps/rift/RiftPage.jsx:440`
- 现象：页面文案要求至少选择 3 个聊天框，但按钮只在选择数量大于 0 时启用；选择 1～2 个时点击没有反馈。
- 修复目标：按钮必须在 `enabledCount < 3` 时禁用；如果保留可点击状态，则必须显示明确的缺少数量提示。
- 验收标准：
  - 0、1、2 个聊天框时不能进入世界裂缝。
  - 3 个及以上聊天框时可以正常进入。
  - 进入失败不会把 `accessConfigured` 错误设置为 `true`。

## P1：数据与页面状态一致性

### [x] RIFT-002 修复盲盒树洞强制重 roll 被缓存拦截

- 优先级：P1
- 位置：`src/apps/rift/riftConfessionService.js:55-60`
- 现象：`force: true` 时仍可能直接返回当天已有的同一批树洞，页面上的“重 roll”不一定产生新内容。
- 修复目标：缓存命中只能在 `force === false` 时返回；强制生成成功后清理同一日旧树洞及其回复，再写入新记录。
- 验收标准：
  - 普通打开命中缓存，不重复请求模型。
  - 点击“重 roll”会重新请求并替换当天树洞。
  - 树洞候选身份集合变化时不会复用旧树洞。

### [x] RIFT-003 防止广场强制刷新重复写入帖子和热搜

- 优先级：P1
- 位置：`src/apps/rift/riftContentService.js:69-72`、`src/apps/rift/riftContentService.js:107`
- 现象：强制刷新绕过缓存后直接 `bulkAdd`，同一天多次刷新会累积重复帖子和热搜。
- 修复目标：明确采用“替换当天内容”或“按信号版本更新”策略，不允许同一批内容无界重复增长。
- 验收标准：
  - 连续点击 3 次“重新生成”后，页面不会出现三倍帖子。
  - 当前日期的热搜数量保持为 3 条。
  - 已存在的真实帖子回复不会因普通刷新意外丢失；强制替换时要有明确策略。

### [x] RIFT-004 清空世界裂缝后同步清空页面热搜状态

- 优先级：P1
- 位置：`src/apps/rift/RiftPage.jsx:410-415`、`src/apps/rift/RiftPage.jsx:477`
- 现象：清空 Dexie 内容后，竞猜或树洞板块仍可能显示旧的顶部热搜。
- 修复目标：清空成功后同步执行 `setHotSearches([])`，并让当前板块重新读取数据库。
- 验收标准：
  - 在广场、竞猜、树洞三个板块分别执行清空。
  - 清空后顶部热搜为空，内容卡片也与数据库一致。
  - 准入名单、马甲和自动生成设置是否保留，要与产品规则保持一致并记录清楚。

### [x] RIFT-005 增加回复写入的准入校验

- 优先级：P1
- 位置：`src/apps/rift/riftService.js:136-143`
- 现象：服务层只检查帖子类型，不检查帖子所属聊天框当前是否仍在准入名单中。
- 修复目标：回复写入前重新校验帖子来源和当前准入状态，避免旧页面或并发操作绕过准入设置。
- 验收标准：
  - 禁用帖子所属聊天框后，旧页面提交回复会被拒绝。
  - 正常准入的真实帖子仍可以接楼。
  - 不存在的帖子、非广场帖子仍然被拒绝。

## P1：消息读取与异步生命周期

### [x] RIFT-006 限制最近消息读取范围，避免整窗扫描

- 优先级：P1
- 位置：`src/apps/rift/riftSignalService.js:71-81`
- 现象：当前先读取某个聊天框的全部复合索引结果，再在内存中过滤、排序、截取 30 条。
- 修复目标：利用 `[chatId+timestamp]` 索引倒序读取，尽量在读取阶段限制数量；同时保留 offline、bubble、call、system、error 和非文本过滤规则。
- 验收标准：
  - 仍然只向模型发送最近 30 条可用文本消息。
  - 旧消息数量很大时不会把整个聊天记录加载进内存。
  - 消息时间戳为数字和可解析字符串时排序结果一致。

### [x] RIFT-007 为竞猜和树洞加载增加卸载保护与请求代次

- 优先级：P1
- 位置：`src/apps/rift/RiftPage.jsx:264-268`、`src/apps/rift/RiftPage.jsx:345-347`
- 现象：切换板块或离开页面后，旧请求返回仍可能更新已卸载组件状态；快速重 roll 也可能出现旧结果覆盖新结果。
- 修复目标：使用 active 标记、请求序号或 AbortController，确保只有最新请求可以提交状态。
- 验收标准：
  - 请求进行中切换板块，不出现控制台异常或旧内容回写。
  - 快速重复操作时，最后一次有效操作结果优先。
  - 加载按钮始终有防连点锁。

### [ ] RIFT-013 清空数据与在途模型请求的并发边界

- 优先级：P1
- 位置：`src/apps/rift/RiftPage.jsx`、`src/apps/rift/riftSignalService.js`、`src/apps/rift/riftContentService.js`、`src/apps/rift/riftBetService.js`、`src/apps/rift/riftConfessionService.js`
- 风险：用户清空世界裂缝时，先前发起的模型请求可能稍后完成并再次写入数据库。
- 修复目标：清空时使旧请求失效或取消；各服务写入前核对请求代次。
- 验收标准：在生成中清空数据，请求完成后数据库和页面依然为空；随后手动刷新仍可正常生成。

## P2：解析、容量与长期维护

### [x] RIFT-008 强化信号解析字段长度和类型校验

- 优先级：P2
- 位置：`src/apps/rift/riftSignalService.js:175-192`
- 现象：当前只限制 topics 数量，没有严格限制每个字段的长度和类型；异常模型输出可能膨胀数据库内容和后续 Prompt。
- 修复目标：对关系、情绪、互动模式、张力和 topics 逐字段清洗、截断并设置默认值；继续保持 chatId 严格匹配。
- 验收标准：
  - 缺字段、重复 chatId、缺少 chatId、非法 confidence 时整批按规则处理。
  - topics 最多 4 项，每项不超过产品规定长度。
  - 入库文本经过去 Emoji 清洗。

### [ ] RIFT-009 复核 7 天清理和级联删除边界

- 优先级：P2
- 位置：`src/apps/rift/riftService.js:38-89`、`src/db/index.js:5223-5239`
- 验收内容：
  - 清理边界按用户本地时间计算。
  - 过期帖子对应的回复同步删除。
  - 删除聊天框后，信号、帖子、回复、竞猜和准入记录全部删除。
  - 竞猜使用锁定的 `chatIds` 揭晓，不受之后禁用聊天框影响。
  - 世界裂缝表继续排除在全量备份之外。

## P2：入口与页面结构

### [x] RIFT-010 恢复 Hub 中的世界裂缝入口

- 优先级：P2
- 位置：`src/apps/hub/appRegistry.js`、`src/apps/hub/appGridItems.jsx`
- 背景：路由和懒加载仍存在，但之前的提交 `c5d41f4` 有意移除了 Hub 注册和默认卡片。
- 修复目标：在确认 P0、P1 逻辑稳定后，再恢复“故事与创作”分组中的世界裂缝入口。
- 验收标准：
  - Hub 可以看到“世界裂缝”卡片。
  - 点击卡片进入 `currentApp === 'rift'` 路由。
  - 返回按钮可以回到 Hub。
  - 入口仍通过懒加载，不增加 Hub 首屏负担。

### [x] RIFT-011 统一页面主题变量和 CSS 覆盖层

- 优先级：P2
- 位置：`src/apps/rift/rift.css`、`src/apps/rift/riftOverrides.css`
- 现象：两个样式文件存在大量重复选择器；主页面仍有较多固定颜色，主题变量只在部分覆盖样式中使用。
- 修复内容：保留 `rift.css` 的结构布局，将 `riftOverrides.css` 重写为唯一的语义主题层；背景、文字、边框、卡片、按钮、选项、侧栏、输入框和移动端触控尺寸统一映射到项目主题变量；弹窗遮罩改用正确的 `--modal-overlay`。
- 验收标准：
  - 不同全局主题下文字和控件仍有足够对比度。
  - 页面没有因重复 CSS 顺序产生的隐藏样式冲突。
  - 样式调整不改变三板块的数据布局。

### [ ] RIFT-012 完善移动端触控与无障碍尺寸

- 优先级：P2
- 位置：`src/apps/rift/rift.css:1`、`src/apps/rift/riftOverrides.css:3-4`
- 现象：部分图标按钮为 30px 或 40px，低于项目 UI 标准建议的 44px 触控目标。
- 修复目标：扩大按钮实际点击区域，保持视觉图标尺寸不变；确认 icon-only 按钮均有 aria-label。
- 验收标准：
  - 移动宽度下返回、设置、关闭、发送和编辑按钮易于点击。
  - Tab、select、checkbox、输入框不会被横向布局挤压。
  - 长角色名和长聊天框备注不会破坏布局。

### [x] RIFT-014 隔离 AI 生成中的聊天框身份，避免人设串线

- 优先级：P1
- 位置：`src/apps/rift/riftPromptUtils.js`、`riftSignalService.js`、`riftContentService.js`、`riftBetService.js`、`riftConfessionService.js`
- 现象：信号之后的广场、竞猜和树洞只接收轻量字段，缺少统一的聊天框边界；多条历史信号存在时，部分下游链路可能取到旧信号，导致关系、语气或经历被错误迁移到其他聊天框。
- 修复内容：
  - 为每个聊天框建立低敏的 `chatId/characterId/roomLabel` 身份锚点，不新增发送或保存完整角色 `bio/extraNotes`。
  - 统一使用 `BEGIN_CHAT_BLOCK`、`END_CHAT_BLOCK` 和身份隔离规则，要求每条生成内容只使用同一 `chatId` 的信号。
  - 信号写入身份快照；广场和竞猜统一按 `chatId` 取最新信号，树洞继续使用最新信号。
  - 降低广场、竞猜、树洞的生成温度，并要求竞猜只描述用户行为、树洞不伪造角色直接原话。
- 验收标准：
  - 生成结果字段中的 `chatId` 必须属于当前候选集合，且每个广场帖子只出现一次。
  - 不同聊天框之间不共享关系、语气、经历或角色反应。
  - 重复信号存在时，四个生成链路使用同一聊天框最新的一条信号。
  - 已通过世界裂缝相关 JavaScript 语法检查和完整 Vite 构建；真实模型输出仍需按 RIFT-REG-005 做回归。

### [x] RIFT-015 隐藏 Hub 入口，保留开发专用检查路由

- 位置：`src/App.jsx`、`src/apps/rift/riftDevRoute.js`、Hub 应用卡片与注册表。
- 修复内容：移除 Hub 中的世界裂缝卡片；开发环境使用 `#/world-rift-preview` 打开；生产环境和普通路由切换都会拒绝进入。
- 验收方式：开发服务器地址后追加 `#/world-rift-preview`，例如 `http://localhost:5173/#/world-rift-preview`。

## 最终回归清单

### [x] RIFT-REG-001 静态检查

- `node --check src/apps/rift/riftService.js`
- `node --check src/apps/rift/riftSignalService.js`
- `node --check src/apps/rift/riftContentService.js`
- `node --check src/apps/rift/riftBetService.js`
- `node --check src/apps/rift/riftConfessionService.js`
- `npm run build`

### [ ] RIFT-REG-002 入口与基础状态

- Hub 显示入口并能进入世界裂缝。
- 返回 Hub 正常。
- 没有 API 配置时显示明确提示，不发起无效请求。
- 少于 3 个聊天框或少于 3 个有效信号时显示明确空状态。

### [ ] RIFT-REG-003 三个板块

- 裂缝广场生成、缓存、强制刷新、接楼均正常。
- 竞猜生成、下注保存、手动揭晓均正常。
- 盲盒树洞生成、重 roll、猜测和揭晓均正常。

### [ ] RIFT-REG-004 数据边界

- 开关准入聊天框后，三个板块的候选范围同步变化。
- 清空世界裂缝后页面与 Dexie 一致。
- 删除聊天框后相关裂缝数据级联删除。
- 7 天过期清理不会误删未过期内容。

### [ ] RIFT-REG-005 异常与重复操作

- 正常 JSON、Markdown 包裹 JSON、部分 chatId、重复 chatId、非 JSON 响应。
- 模型超时、HTTP 错误、空响应。
- 快速重复点击刷新、重 roll、下注和揭晓。
- 切换板块、返回 Hub、重新进入世界裂缝。

## 2026-12-10 修复记录

- 已完成代码修复：RIFT-001～008、RIFT-010；另修复马甲和准入记录重复保存时的唯一索引冲突，并让竞猜强制重 roll 替换当天旧记录。
- RIFT-012 已扩大主要按钮点击区域并补充安全区间距；移动端实机布局尚待验收，因此保持未勾选。
- RIFT-009 的 7 天边界与级联删除尚待专项处理；RIFT-011 已完成 CSS 去重和主题变量统一，仍需在多套主题下做视觉回归。
- 下方回归项目需要在本地测试数据和已配置的模型 API 环境中逐项验证；勾选状态暂不代表完成端到端验收。

## 2026-12-10 弹窗结构调整

- 首次准入与设置弹窗共用 `src/apps/rift/RiftModal.jsx` 和 `riftModal.css`，统一遮罩、面板头部、正文滚动、底部操作区及主题变量。
- 弹窗通过 Portal 挂到 `document.body`，避免受世界裂缝页面滚动容器和局部层叠上下文影响；支持 Escape、焦点约束和背景滚动锁定。
- 小屏幕使用整视口布局，正文独立滚动，底部操作保留安全区。
- 已通过 JSX 解析与完整 Vite 构建；手机端视觉和触控验收仍归入 RIFT-012。

## 2026-12-11 AI 生成一致性修复

- 新增 `riftPromptUtils.js`，统一聊天框身份锚点、Prompt 隔离规则和最新信号选择。
- 信号、广场、竞猜、树洞均禁止跨 `chatId` 借用关系、语气、经历或角色反应；树洞不再要求模型伪造角色直接原话。
- 不新增发送或保存完整角色 `bio/extraNotes`，避免为了人设一致性扩大隐私数据外发范围。
- 已通过五个世界裂缝服务的 `node --check` 和完整 `npm run build`；真实模型输出仍需执行 RIFT-REG-005 的多聊天框回归。
