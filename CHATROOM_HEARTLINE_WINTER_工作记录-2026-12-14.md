# ChatRoom 心电图与雪景主题工作记录

> 记录日期：2026-12-14
>
> 前置交接：`CHATROOM_HEARTLINE_WINTER_HANDOFF.md`
>
> 本轮提交：`215fe99` Compact Heartline panel and assign winter input icons by role.
>
> 当前状态：心电图缩小并改为会走的波形；底部冬季按钮拆成不同动态图标；圣诞帽左移歪戴。已推送到 `origin/main`。

这份记录给后续接手 ChatRoom 心电图或雪景主题的 AI 使用。先读交接文档，再读本记录，不要从旧分支回退，也不要把参考 HTML 推进仓库。

## 1. 本轮改了什么

两个视觉区域，没有改 Heartline 数据表、没有改 `aiService.js` 的联动逻辑。

1. 顶部信息栏第三页 Heartline：原先静态 SVG、面板过高挡住聊天；改为紧凑画布波形。
2. 雪景主题底部输入栏：原先原图标和雪花叠在一起，CSS 用 `visibility: hidden` 仍占位；改为冬季只显示一颗主题图标，并按按钮分工换图标。圣诞帽往左挪、加大倾斜。

视觉参考仍只读：

```text
视觉原型参考在这里，不用推送/heartbeat-status.html
```

该目录禁止提交或推送。

## 2. 修改文件

- `src/apps/messages/heartline/HeartlinePanel.jsx`
- `src/apps/messages/heartline/HeartlineWaveform.jsx`
- `src/apps/messages/winterChatTheme.css`
- `src/apps/messages/ChatRoom.jsx`
- `src/apps/messages/components/InteractiveMenuPopover.jsx`

未修改：

- `heartline-card.css`（聊天消息里的心动卡片，不要和顶部第三页搞混）
- `src/services/aiService.js`
- `src/db/index.js`
- 参考 HTML

## 3. Heartline 当前状态

面板固定高度约 `11.4rem`，不再使用 `21.5rem` 的 `min-height`。

`HeartlinePanel` 负责布局、粉雾、aura、数字、竖排标签、短句、心跳声。`HeartlineWaveform` 用 canvas 画连续 P/QRS/T 波形，按 `currentRate` 推进相位，面板不可见或 `prefers-reduced-motion` 时停动画。点击波形仍会短暂加速。

不要再给主线用长间隔 `stroke-dasharray`。不要把消息卡片样式改成顶部 Panel。

## 4. 雪景按钮当前状态

默认主题隐藏 `.winter-theme-icon`，显示原来的 Sparkles / Plus / Send / Sparkles。雪景主题用 `display: none` 藏原图标（不要再用 `visibility: hidden`，否则仍占位，会出现斜杠、空圈、双图标）。

当前冬季图标分工：

- 互动菜单：`CloudSnowIcon`
- 更多：`WindArrowDownIcon`
- 发送：`WindIcon`
- 回应白天：`SnowflakeIcon`（class 含 `winter-day-icon`）
- 回应雪夜：`MoonIcon`（class 含 `winter-night-icon`，容器有 `winter-chat-night` 时切换）

旧按钮 PNG 伪元素继续关闭。不要同时显示旧贴图和动态图标。

圣诞帽 `.winter-hat-overlay` 当前：`top: -.62rem`，`right: .22rem`，`rotate(-16deg)`，`transform-origin: 78% 90%`。参照头像舞台 `.chat-header-avatar-stage`，不要固定到页面右上角。

## 5. 和 AI 的联动（本轮未改代码）

顶部心电图已经能跟 AI 走，但不是每句回复都改波形。

- 陪伴模式会把当前情绪标签、短句、显示频率注入系统提示词。工作模式跳过。
- 回复里的 `[HEARTLINE_START]...[HEARTLINE_END]` 会被解析进消息 metadata，面板通过 `new-local-message-inserted` / `getHeartlineState` 同步。
- `[HEARTLINE_WANT]` 或角色说想改心绪时，另开 `heartlineSession` 写新状态，并派发 `heartline-state-updated`。
- 主聊天提示词平时不教模型输出改心绪格式，避免每句都跳心电图。
- 用户提到心跳/心率，或心绪波动较大时，才可能再出聊天里的心动卡片。

数值是演出用频率，不是真实心率，不要引入医疗语义。

## 6. 同日后续：冰块气泡与心动卡

参考只读：

```text
视觉原型参考在这里，不用推送/ice-chat-bubbles.html
视觉原型参考在这里，不用推送/心跳小卡片 (1).html
```

冬季气泡改为磨砂玻璃、斜切圆角、掠过冰光，以及雪人/松树/帽子/手套/可可贴纸加小雪花。实现文件：

- `src/apps/messages/components/WinterIceBubbleDeco.jsx`
- `src/apps/messages/components/MessageRow.jsx`（气泡内挂载，非雪景主题隐藏）
- `src/apps/messages/winterChatTheme.css`

角色发送的 Heartline 卡片按「心跳小卡片 (1)」改成毛玻璃光球、弥散粉光和按住时从光球向外的心电图。文件：

- `src/apps/messages/heartline/HeartlineCard.jsx`
- `src/apps/messages/heartline/heartlineCard.css`

不要把参考 HTML 推进仓库。气泡贴纸不要用 emoji。

## 7. 后续注意

- 工作区常有其他未提交文件。只暂存本次文件，不要 `git reset --hard`。
- 需要提交时：`git add -- <文件>`，然后 `git commit`，再 `git push origin HEAD:main`。
- `npm run build` 的动态导入 / 大 chunk 警告不是本任务失败条件。
- 继续改心电图时先保证主折线可见，再调雾和 blur。
- 继续改按钮时保持每个按钮只有一个主图标，雪夜只换回应按钮上的月亮。
