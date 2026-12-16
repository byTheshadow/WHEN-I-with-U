# 圣诞随机装饰素材计划

## 目标

第一版使用稳定的 `chatId + characterId + eventYear` 作为随机种子。每个活动身份从装饰池中得到固定结果，重新进入或刷新不会重新抽取。

不重复生成已经存在的普通装饰素材。当前普通素材足够组成第一版装饰池，优先补齐特殊装饰。

## 已有普通装饰

这些图片已经位于 `public/christmas-assets/04-decorations/`，后续接入配置即可：

- `roof-icing-v2.png`：屋顶糖霜
- `fairy-lights-v2.png`：彩灯串
- `candy-window.png`：糖果窗
- `chimney.png`：烟囱
- `fence.png`：小围栏
- `little-tree.png`：小树
- `nameplate.png`：门牌
- `snowflake-cookie.png`：雪花饼干
- `wrapped-candy.png`：糖果装饰
- `wreath.png`：花环
- `candy-cane.png`：糖果拐杖
- `star-topper.png`：星星屋顶装饰

## 需要补齐的特殊装饰

由独立生图任务生成到 `04-decorations/generated/`，不覆盖已有文件：

- `glowing-window-special.png`：可安装在姜饼屋上的暖光窗户/小灯窗
- `keepsake-charm-special.png`：代表用户与角色共同回忆的心形雪花纪念挂件

要求：透明背景、单独物件、扁平柔和纸艺颗粒风格、无文字、无人物、无复杂背景。

## 本次新增普通装饰

以下素材已生成到 `public/christmas-assets/04-decorations/generated/`，用于扩充不同槽位的可安装池；不覆盖已有图片：

- `holly-door-swag.png`：斜向冬青枝与珊瑚色蝴蝶结门饰；`slot: door`；`rarity: common`
- `gingerbread-mailbox.png`：带糖霜屋顶和红色旗子的姜饼邮筒；`slot: yard`；`rarity: common`
- `cocoa-mug-prop.png`：带棉花糖和糖果拐杖的热可可杯；`slot: prop`；`rarity: common`
- `snowy-lantern-yard.png`：带雪花镂空面板的红色雪帽纸灯笼；`slot: yard`；`rarity: common`

本次扩充后，`generated/` 中包含 2 件既有特殊装饰和 4 件新增普通装饰。新增素材均为透明背景、单独物件，无文字、人物或复杂背景，保持现有纸艺颗粒风格。

## 后续配置建议

装饰配置需要包含：

- 稳定 `id`
- 显示名称
- `slot`：`roof`、`window`、`door`、`yard`、`prop`
- 稀有度：`common` 或 `special`
- 图片路径
- 角色可理解的外观描述

装饰结果在首次领取对应奖励时生成并写入活动存档；制作流程只读取已保存结果，不重新随机。

## 2026-12-16 本轮新增装饰素材

本轮新增 6 件透明背景的独立纸艺部件，均归档在 `public/christmas-assets/04-decorations/generated/`，不覆盖已有素材：

- `peppermint-path-yard.png`：红白薄荷糖小路；`slot: yard`；`rarity: common`
- `blueberry-sugar-window.png`：蓝莓糖玻璃窗；`slot: window`；`rarity: common`
- `gift-box-prop.png`：红丝带圣诞礼物盒；`slot: prop`；`rarity: common`
- `icing-tools-prop.png`：糖霜裱花袋与木铲；`slot: prop`；`rarity: common`
- `cookie-plate-prop.png`：星形姜饼饼干盘；`slot: prop`；`rarity: common`
- `bell-door-chime.png`：冬青红带门铃；`slot: door`；`rarity: common`

本轮随机装饰候选因此扩展为：`roof` 可选屋顶糖霜、星星屋顶、小烟囱；`window` 可选小灯串、糖果窗、暖光窗户、蓝莓糖玻璃窗；`door` 可选花环、姜饼门牌、回忆挂件、冬青门铃；`yard` 可选小树、围栏、姜饼邮筒、雪灯笼、薄荷糖小路；`prop` 可选热可可杯、礼物盒、糖霜工具、星形饼干盘。

这些图片先作为素材池候选归档；`yard` 与 `prop` 的工作台槽位接入仍按启动包顺序单独完成，避免在槽位视觉尚未校准前改变正式制作流程。

## 第一版不做

- 不为每个角色单独生成肖像型装饰
- 不把所有装饰烘焙成一张固定成品图
- 不在 `scene.js` 中承载随机奖励或角色记忆业务

## 本轮制作台接入状态

当前制作页面已经支持把装饰拖到实际小屋槽位，而不是把图片单独放在页面旁边：

- `roof`：屋顶糖霜、星星屋顶、小烟囱
- `window`：小灯串、糖果窗、暖光窗户
- `door`：花环、姜饼门牌、回忆挂件

当前接入代码：

- 装饰池和槽位配置：`src/apps/christmas/christmasConstants.js`
- 拖拽和吸附显示：`src/apps/christmas/ChristmasWorkshopCanvas.jsx`
- 制作台视觉：`src/apps/christmas/christmas-workshop.css`
- 运行时素材：`public/christmas-assets/04-decorations/`

制作台已改为在小屋图上自由摆放：`placedPieces` 保存 `id + x + y + scale`。`slot` 仍用于分类和默认尺寸，但不再强制吸附到固定框。完成态叠用户手摆的图层。

工作台还常驻三件可重复贴上的糖纸：`candy-cane`、`wrapped-candy`、`snowflake-cookie`。池子补充了蓝莓糖玻璃窗和冬青门饰。

下一步不是再校准槽位坐标，而是：

- 给拼屋阶段补前墙、侧墙、屋顶的独立纸艺块，替代现在的「完成」色块。
- 若要更密，可再生成糖霜屋檐长条、单独灯串层。现有 yard、prop 和糖纸已经够用户手摆出差别。

## 2026-12-16 随机组合接入

当前随机结果继续使用 `chatId + characterId + eventYear + day` 的稳定种子：

- 22 日从 `roof` 池抽取屋顶装饰。
- 23 日从 `window` 池抽取窗户装饰。
- 24 日从 `door` 池抽取门边主装饰，并额外从 `yard` 与 `prop` 的合并池抽取 1 件庭院或桌面摆件。

24 日的额外装饰保存在该日礼物的 `decorationExtras` 中，因此刷新、重新进入或重复打开不会重新抽取；不同聊天窗口或角色身份会得到不同组合。制作台把这些结果和糖纸一起交给用户拖到小屋图上，位置和缩放自行决定。
