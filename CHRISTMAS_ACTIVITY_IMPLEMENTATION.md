# 圣诞活动地基实现记录

> 记录日期：2026-12-12  
> 对应计划：[CHRISTMAS_EVENT_PLAN.md](./CHRISTMAS_EVENT_PLAN.md)  
> 素材清单：[CHRISTMAS_FOUNDATION_PLAN.md](./CHRISTMAS_FOUNDATION_PLAN.md)

## 本轮已确认的产品决定

- 活动入口从 Hub 进入，进入后先选择一个聊天窗口。
- 每个 `chatId + characterId + eventYear` 拥有独立的圣诞活动进度。
- 礼物、材料和之后的姜饼屋制作不会在不同聊天窗口之间串线。
- 角色先以现有头像、名字和对话提示陪伴，不制作角色模型。
- 视觉使用扁平、圆润、软萌、带细密颗粒的 2D 插画，不使用强体积光影。
- 12 月 25 日起停止领取新礼物；已经参加的聊天窗口仍可继续制作。

## 本轮实现范围

已经接入以下闭环：

1. Hub 首页右下角显示圣诞活动入口。
2. 打开入口后选择已有聊天窗口。
3. 进入该聊天窗口独立的 10 日礼物日历。
4. 领取礼物时在 Dexie 事务中检查重复领取并保存结果。
5. 关闭活动、刷新页面或重新进入后，已领取材料和进度仍然保留。
6. 礼物卡片使用本轮生成的扁平萌系 PNG；资源已复制到 `public/christmas-assets/`。
7. 当前开发环境提供“按顺序领取”的预览模式，便于在正式日期前测试地基；生产环境仍按计划书中的日期规则开放。

## 代码位置

- 活动入口：`src/apps/christmas/ChristmasActivityEntry.jsx`
- 聊天窗口选择：`src/apps/christmas/ChristmasChatPicker.jsx`
- 礼物日历：`src/apps/christmas/ChristmasCalendar.jsx`
- 日期与礼物配置：`src/apps/christmas/christmasConstants.js`
- 读写与领取事务：`src/apps/christmas/christmasService.js`
- 活动样式：`src/apps/christmas/ChristmasActivity.css`
- Hub 懒加载挂载：`src/apps/hub/HubPage.jsx`
- 数据库迁移：`src/db/index.js` 的 `db.version(124)`

## 活动数据结构

`christmasEvents` 每个聊天窗口和角色组合一行：

```text
chatId
characterId
eventYear
claimedDays: number[]
collectedGifts: { day, giftId, name, claimedAt }[]
currentStep
completedSteps: string[]
startedAt
updatedAt
lastClaimedAt
```

领取动作在事务内完成：先读当前记录，再判断礼物状态，最后一次性写入 `claimedDays` 和 `collectedGifts`。同一份礼物重复点击只返回已保存结果，不会重复增加材料。

## 已使用素材

素材源文件归档在 [圣诞节素材](./圣诞节素材/)；应用运行时资源位于 [public/christmas-assets](./public/christmas-assets/)。

本轮入口和日历使用了：

- `daily-gift.png`
- `special-gift.png`
- `flour.png`
- `butter.png`
- `brown-sugar.png`
- `ginger-powder.png`
- `house-template.png`
- `cinnamon.png`
- `dough.png`
- `roof-icing-v2.png`
- `fairy-lights-v2.png`

其余屋顶、装饰、热可可和纪念相框素材已一并放入运行时资源目录，供下一轮制作流程使用。

## 下一轮接入点

- 将礼物材料接入姜饼屋制作步骤和受控随机装饰。
- 接入每一步的自由聊天，让角色真正参与当前步骤的对话。
- 在 12 月 24 日 18:00 后开放制作流程。
- 完成后生成结构化活动记忆和圣诞纪念卡。
- 接入 Heartline 的活动状态触发，不把完整活动过程塞进角色上下文。

## 预览评审后的新增要求

- Hub 活动入口和倒数日历需要重新做视觉参考，当前版本只作为功能地基，不作为最终视觉稿。
- 随机装饰按 `chatId + characterId + eventYear` 稳定分配，不同活动身份可以得到不同组合。
- 未来日期只显示日期位置和封存状态，不提前显示礼物名称、图片或装饰内容。
- 参考页面任务已整理到 [CHRISTMAS_UI_REFERENCE_BRIEF.md](./CHRISTMAS_UI_REFERENCE_BRIEF.md)，后续可交给其他 AI 进行独立方案探索。

