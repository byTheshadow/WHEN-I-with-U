# 圣诞活动本轮改造记录

> 记录日期：2026-12-15  
> 本轮目标：修正倒数日历与参考稿视觉偏离的问题，并把 DeepSeek 制作的 `christmas-advent` 纸艺立体场景直接接入正式活动页面。

## 一、本轮结论

之前使用 CSS 重新模拟的倒数日历没有达到参考稿效果，尤其是纸艺立体书、雪景、房屋、树木和门的开合关系都被削弱了。本轮已停止把那套模拟结构作为主视觉，改为直接承载参考稿的原始 Three.js 场景。

当前正式活动页的关系是：

```text
React 活动页
  └─ iframe 直接加载 public/christmas-advent/index.html
       └─ 原始 papercraft Three.js 场景
```

React 继续负责真实业务状态，参考场景负责视觉和开门动画。

## 二、已完成的代码改动

### 1. 接入参考场景

已从工作区的参考目录复制以下内容到运行时目录：

```text
视觉原型参考在这里，不用推送/christmas-advent/
  ├─ index.html
  ├─ scene.js
  ├─ harness.js
  ├─ lib/
  └─ vendor/
```

目标目录：

```text
public/christmas-advent/
```

正式活动日历在 `src/apps/christmas/ChristmasActivityEntry.jsx` 的 `ChristmasCalendar` 中直接加载：

```jsx
<iframe
  ref={adventFrame}
  title="圣诞倒数日历纸艺场景"
  src={`${import.meta.env.BASE_URL}christmas-advent/index.html`}
  onLoad={syncAdvent}
/>
```

### 2. 加入 React 与 Three.js 场景之间的状态桥接

父页面发送给 iframe：

```js
{
  type: 'christmas-advent-set-door',
  door: 1, // 1 到 10，对应 15 到 24 日
  open: true
}
```

iframe 场景在用户点击门后发送给父页面：

```js
{
  type: 'christmas-advent-door',
  door: 1,
  open: true
}
```

对应实现位置：

- 父页面：`src/apps/christmas/ChristmasActivityEntry.jsx`
- 场景桥接：`public/christmas-advent/scene.js`
- 场景函数：`setDoor(i, on, delay = 0, notifyParent = true)`

`notifyParent` 参数用于避免父页面同步已领取状态时造成消息循环。

### 3. 保留原有领取业务

门的序号通过以下方式映射到活动礼物：

```js
const slot = CHRISTMAS_GIFTS.findIndex((gift) => gift.day === Number(day)) + 1;
```

当前映射为：

```text
第 1 扇门 -> 12 月 15 日
第 2 扇门 -> 12 月 16 日
...
第 10 扇门 -> 12 月 24 日
```

用户点击门后：

- `available`：调用 `claimChristmasGift()`，领取成功后保存到 Dexie，并保持门打开。
- `locked`：父页面收到消息后立即把门关回去。
- `claimed`：如果用户手动关掉已领取的门，父页面会再次同步为打开。
- 领取失败：把对应的门关闭，避免出现“动画打开但数据没有保存”的假状态。

### 4. 修正资源基础路径

`src/apps/christmas/christmasConstants.js` 已改为使用 Vite 基础路径：

```js
export const CHRISTMAS_ASSET_ROOT = `${import.meta.env.BASE_URL}christmas-assets`;
```

这样在当前项目的 `/WHEN-I-with-U/` 部署路径下，礼物和材料不会再请求到错误的根路径。

同时，圣诞素材已复制到：

```text
public/christmas-assets/
```

### 5. 活动页外层承载样式

`src/apps/christmas/christmas-overrides.css` 文件末尾新增了参考场景承载样式：

- 深绿色蓝绿色夜景背景
- 中央窄幅纸艺场景
- iframe 自适应桌面端和窄屏高度
- 保留原有角色陪伴区、材料盒和姜饼屋制作入口

文件中仍保留前期 CSS 模拟版的大量样式，但最终追加的 iframe 样式覆盖了它们。后续如果清理旧样式，必须先确认没有其他页面依赖这些类名。

## 三、当前关键文件

### 正式活动代码

- `src/apps/christmas/ChristmasActivityEntry.jsx`
- `src/apps/christmas/christmasConstants.js`
- `src/apps/christmas/christmasService.js`
- `src/apps/christmas/christmas.css`
- `src/apps/christmas/christmas-overrides.css`
- `src/apps/christmas/ChristmasWorkshop.jsx`

### 参考场景运行文件

- `public/christmas-advent/index.html`
- `public/christmas-advent/scene.js`
- `public/christmas-advent/vendor/three.module.js`
- `public/christmas-advent/lib/`

### 运行时素材

- `public/christmas-assets/01-house/`
- `public/christmas-assets/02-ingredients/`
- `public/christmas-assets/03-tools/`
- `public/christmas-assets/04-decorations/`
- `public/christmas-assets/05-cocoa/`
- `public/christmas-assets/06-event-ui/`

## 四、验证结果

- `npm run build` 已通过。
- 本地预览根路径返回 `200`。
- `public/christmas-advent/index.html` 返回 `200`。
- `public/christmas-advent/scene.js` 返回 `200`。
- `public/christmas-advent/vendor/three.module.js` 返回 `200`。
- 当前本地预览地址：<http://127.0.0.1:5175/WHEN-I-with-U/>

构建过程中仍会有项目原本的动态导入和大 chunk 警告，但没有新增构建错误。

## 五、当前需要注意的事项

### 1. 这不是把参考稿重新画了一遍

倒数日历的核心纸艺场景现在直接使用参考稿的原始代码。后续不要为了“重新实现得更像”而把 iframe 换回一套新的 CSS 卡片，除非用户明确要求放弃参考稿。

### 2. 业务状态和视觉状态不能混为一谈

`scene.js` 只知道门是否打开，不负责知道用户是否真的领取成功。领取状态必须由 `ChristmasActivityEntry.jsx` 和 `christmasService.js` 决定。

### 3. 日期测试规则需要后续确认

当前 `getEventPhase()` 是按系统日期判断：

- 12 月 15 日之前：未开始
- 12 月 15 日至 24 日 18:00 前：领取阶段
- 12 月 24 日 18:00 至 25 日前：制作阶段
- 12 月 25 日起：活动结束阶段

旧的 `CHRISTMAS_ACTIVITY_IMPLEMENTATION.md` 中提到“开发环境按顺序领取预览模式”，但当前 `christmasConstants.js` 里没有明显的预览开关。下一个 AI 如果需要测试未来日期，应先增加明确、可关闭的测试入口，不要偷偷改生产日期判断。

### 4. 不要清理用户现有工作区改动

当前工作区还有其他功能和文档的未提交改动。本轮只处理圣诞活动相关内容，不要使用 `git reset --hard`、`git checkout --` 或批量删除来“整理工作区”。

## 六、下一步建议

1. 先打开本地预览，确认直接参考场景在活动入口中的尺寸、上下留白和窄屏表现。
2. 再决定是继续保留外层角色陪伴区和材料盒，还是让参考场景占据更大比例。
3. 增加一个明确的开发测试日期开关，方便验证 15 至 24 日的十扇门。
4. 检查 12 月 24 日 18:00 后进入姜饼屋制作的切换是否符合产品计划。
5. 最后再清理 `christmas-overrides.css` 中不再使用的旧模拟样式。
