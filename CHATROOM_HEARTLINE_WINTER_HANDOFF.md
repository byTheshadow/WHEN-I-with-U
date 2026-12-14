# ChatRoom 心电图与雪景主题 AI 接手文档

更新时间：2026-12-14

这份文档给后续负责修改 ChatRoom 心电图和雪景主题的 AI 使用。目标是让接手者先理解现有结构和已知问题，再开始改动，避免把参考 HTML 的视觉语言拆散后产生回归。

## 1. 项目概况

项目：`WHEN-I-with-U`

技术栈：React 18、Vite 5、Tailwind CSS、Dexie、Lucide React、Lucide Animated。

生产构建：

```powershell
npm run build
```

推送约定：当前用户要求本项目后续直接推送到远端 `main`。提交前只暂存本次任务涉及的文件，不能把工作区里其他未完成的改动一起提交。

```powershell
git add -- <本次涉及的文件>
git commit -m "<说明性提交信息>"
git push origin HEAD:main
```

工作区经常存在其他未提交改动。不要使用 `git reset --hard`、`git checkout --` 或清理命令覆盖它们。

## 2. 任务边界

本交接文档只覆盖两个区域：

1. ChatRoom 顶部横向信息栏的第三页 Heartline 心电图。
2. ChatRoom 可选的冬季/雪景主题，尤其是头像圣诞帽和底部输入栏按钮。

视觉参考目录：

```text
视觉原型参考在这里，不用推送/heartbeat-status.html
视觉原型参考在这里，不用推送/heartbeat.html
```

该目录只用于阅读参考，禁止加入提交或推送。

## 3. ChatRoom 结构

主要入口：

- `src/apps/messages/ChatRoom.jsx`：聊天房间、主题 class、输入栏、底部按钮、冬季素材变量。
- `src/apps/messages/components/ChatHeaderBar.jsx`：顶部信息栏和三页横向详情区域。
- `src/apps/messages/components/InteractiveMenuPopover.jsx`：输入栏左侧互动菜单按钮。
- `src/apps/messages/winterChatTheme.css`：冬季主题 CSS 覆盖。

顶部第三页挂载位置：

```jsx
<HeartlinePanel
  chatId={chat.id}
  character={character}
  active={isExpanded && detailPage === 2}
/>
```

顶部页面顺序：角色信息/摘要、天气氛围、Heartline。

## 4. Heartline 当前实现

相关文件：

- `src/apps/messages/heartline/HeartlinePanel.jsx`
- `src/apps/messages/heartline/HeartlineWaveform.jsx`
- `src/apps/messages/heartline/heartlineEngine.js`
- `src/apps/messages/heartline/heartlineConstants.js`
- `src/apps/messages/heartline/heartlineService.js`
- `src/apps/messages/heartline/heartlineResponseParser.js`
- `src/apps/messages/heartline/heartlineContextService.js`
- `src/apps/messages/heartline/heartlineCard.css`：聊天消息中的 Heartline 卡片，不是顶部第三页，修改时不要误伤。

功能定位：Heartline 是角色状态演出，不是医疗监测，也不代表真实健康数据。频率数值、波形和声音都属于本地视觉/听觉表达。

### 4.1 状态和交互

`HeartlinePanel` 当前负责：

- 读取角色当前心绪状态。
- 显示当前频率、BPM、情绪标签和角色短句。
- 点击波形后短暂提高当前频率。
- 可选开启心跳声音。
- 面板不可见时通过 `active` 暂停波形动画。
- 支持 `prefers-reduced-motion`。

状态字段包括：`mood`、`moodIntensity`、`moodTag`、`moodLine`、`baseRate`、`currentRate`、`source`、`updatedAt`、`expiresAt`。

### 4.2 参考 HTML 的正确视觉方向

参考文件 `heartbeat-status.html` 的好看之处来自完整的绘制层，而不是单条 CSS 折线：

- 白色卡片和非常轻的粉色边缘。
- 多个粉白 mist 光团缓慢漂移。
- 中央 aura 负责整条心电图区域的柔光。
- 主心电图必须是连续、完整、可见的 P/QRS/T 风格波形。
- 发光拖尾可以单独移动，但不能用长虚线把主尖峰隐藏。
- 右侧竖排“心动”和小标签保持轻量。
- 底部短句和 footer 保持安静，不能和波形争夺视觉焦点。

当前 `HeartlinePanel.jsx` 使用内嵌 style，`HeartlineWaveform.jsx` 使用 SVG。后续修改时优先保持这两个组件的职责分离：Panel 管布局和雾光，Waveform 管 SVG 线路和交互。

### 4.3 Heartline 常见回归

- 不要再次给主线使用类似 `stroke-dasharray: 42 58` 的长间隔；这会让尖峰刚好消失，只剩粉色雾线。
- 不要只增强 blur、opacity 和 aura；必须先确认主折线本身可见。
- SVG 的 gradient 可以作为装饰，但主线最好使用明确的 `var(--heartline-pink-hot)`，避免渐变或 `color-mix()` 在部分浏览器里造成整条线不可见。
- 不要把 `heartline-card.css` 的消息卡片样式误改成顶部 Panel 的样式。
- 心电图不应引入额外 AI 请求，也不应保存每一帧动画数据。

## 5. 雪景主题当前实现

主题开关来自当前聊天对象的 `chat.winterThemeEnabled`。主题 class 在 `ChatRoom.jsx`：

```jsx
winter-chat-theme
winter-chat-night
```

主题变量在 `ChatRoom.jsx` 注入：

- `--winter-day-bg`
- `--winter-night-bg`
- `--winter-menu-icon`
- `--winter-more-icon`
- `--winter-send-icon`
- `--winter-respond-icon`

素材目录：

```text
public/winter-assets/
```

主要素材包括冬日/雪夜背景、圣诞帽、房屋围栏，以及旧版按钮 SVG。旧按钮素材变量可以保留兼容，但当前主题按钮不应再显示这些旧贴图伪元素。

### 5.1 圣诞帽

头像区域位于：

```text
src/apps/messages/components/ChatHeaderBar.jsx
```

DOM class：`.winter-hat-overlay`。

头像舞台尺寸约为 `4.6rem × 4.6rem`。圣诞帽应该压在头像舞台顶部，不能固定在页面右上角，也不能因为透明素材边界而看起来漂浮。调整时注意：

- `top/right` 要以头像舞台为参照。
- `width/height` 要适配头像，而不是按原始 PNG 尺寸直接缩放。
- `transform-origin` 影响帽檐是否贴住头像。
- 不要让帽子遮住在线状态圆点或角色名。

### 5.2 底部按钮

底部输入栏按钮主要位于：

- `src/apps/messages/ChatRoom.jsx`
- `src/apps/messages/components/InteractiveMenuPopover.jsx`

当前冬季主题使用已安装的动态 SVG：

```jsx
import { SnowflakeIcon } from 'lucide-animated';
```

使用位置包括：互动菜单、更多输入、发送、回应按钮。`SnowflakeIcon` 支持 hover 动画；主题 CSS 还提供轻微的持续呼吸/旋转。

当前按钮主题规则在 `winterChatTheme.css`：

- `.winter-snowflake-icon`：只负责显示动态雪花和动画。
- 旧按钮背景伪元素 `.chat-input-sparkle-btn::after`、`.winter-input-more-btn::after`、`.chat-send-btn::after`、`.chat-respond-btn::after` 已关闭。
- 不能同时显示旧贴图和 `SnowflakeIcon`，否则会出现截图中那种两个图形叠在一起的情况。
- `.chat-respond-btn` 不应保留为旧雪人贴图预留的左侧大空位。

动态 SVG 包的相关导出：

- `SnowflakeIcon`：底部按钮首选。
- `CloudSnowIcon`：适合做雪云或展开菜单装饰。
- `SparklesIcon`：适合做少量闪光辅助。
- `WindIcon`：适合做风雪流动辅助。

不要为了按钮动画重新引入 PNG；优先使用 `lucide-animated`。如果需要手动控制动画，库支持 ref 的 `startAnimation()` / `stopAnimation()`。

## 6. 视觉验收重点

每次修改后必须实际检查以下内容：

### Heartline

- 主心电图尖峰清楚可见，不是只有一条粉色横线。
- 波形不会被大面积粉雾吞掉。
- 数字、BPM、右侧竖排文字、短句和 footer 位置稳定。
- 点击波形仍能加速，心跳声开关仍能工作。
- 第三页不影响前两页横向滑动。
- 减少动态效果时不再持续动画。

### 雪景主题

- 圣诞帽贴住头像顶部，尺寸自然，不遮挡在线点。
- 底部按钮每个只显示一个主图标，不出现旧贴图残影。
- 雪花图标和按钮文字垂直居中。
- 发送、更多、互动和回应按钮的宽度不会被图标撑坏。
- 主题关闭后原始按钮图标和样式完全恢复。
- 手机窄屏下输入栏不溢出，按钮仍可点击。

## 7. 推荐修改流程

1. 先读取本文件和对应组件，不要直接改参考 HTML。
2. 先修复主结构和层级，再调颜色、blur 和动画。
3. 每次只改一个视觉区域，避免同时重写 Heartline 数据逻辑和冬季主题逻辑。
4. `git diff --check` 检查格式。
5. 需要语法/打包确认时运行 `npm run build`。
6. 只暂存本次涉及文件。
7. 提交后直接 `git push origin HEAD:main`。

## 8. 当前已知限制

- `npm run build` 可能输出已有的动态导入和大 chunk 警告；这些不是本任务的失败条件。
- 工作区可能有其他 AI 或用户留下的未提交文件，不能擅自整理或删除。
- 视觉参考目录不是生产资源目录，不要把 `heartbeat-status.html` 或参考素材推送到仓库。
- Heartline 的数值不要解释为真实心率，也不要引入医疗语义。

## 9. 最近相关提交

- `8d5bde8`：Heartline 参考视觉和雪花图标初版。
- `31a64e7`：切换到 `lucide-animated` 的 `SnowflakeIcon`。
- `376acef`：修复动态雪花 JSX 构建错误。
- `c8494f6`：恢复可见心电图主线、移除冬季按钮旧贴图叠层。

后续如果需要继续调整，先以 `main` 最新代码为准，不要从旧的功能分支回退。
