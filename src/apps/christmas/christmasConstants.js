export const CHRISTMAS_EVENT_YEAR = 2026;
export const CHRISTMAS_ASSET_ROOT = `${import.meta.env.BASE_URL}christmas-assets`;
export const CHRISTMAS_ADVENT_SRC = `${import.meta.env.BASE_URL}christmas-advent/index.html`;

export const CHRISTMAS_GIFTS = [
  { day: 15, id: 'flour', name: '面粉', assetPath: '02-ingredients/flour.png', story: '今天先把面粉收好，小屋的第一点香气就从这里开始。' },
  { day: 16, id: 'butter', name: '黄油', assetPath: '02-ingredients/butter.png', story: '加一点柔软的黄油，面团会更香，也更容易抱在一起。' },
  { day: 17, id: 'brown-sugar', name: '红糖', assetPath: '02-ingredients/brown-sugar.png', story: '红糖把冬天的甜味藏进了每一块姜饼里。' },
  { day: 18, id: 'ginger-powder', name: '姜粉', assetPath: '02-ingredients/ginger-powder.png', story: '姜粉准备好了，厨房里开始有一点暖乎乎的味道。' },
  { day: 19, id: 'house-template', name: '姜饼屋模板', assetPath: '03-tools/house-template.png', story: '今天收到小屋的轮廓，我们可以慢慢想象它最后的样子。' },
  { day: 20, id: 'cinnamon', name: '肉桂', assetPath: '02-ingredients/cinnamon.png', story: '一点肉桂，让平安夜的空气先变成甜甜的颜色。' },
  { day: 21, id: 'dough', name: '姜饼面团', assetPath: '02-ingredients/dough.png', story: '面团揉好了，接下来可以一起擀开、切出小屋的墙面。' },
  { day: 22, id: 'roof-icing', name: '屋顶糖霜', assetPath: '04-decorations/roof-icing-v2.png', story: '屋顶铺上一点软绵绵的糖霜，像刚落下的雪。' },
  { day: 23, id: 'fairy-lights', name: '小灯串', assetPath: '04-decorations/fairy-lights-v2.png', story: '小灯串一亮，姜饼屋就有了等你回来的感觉。' },
  { day: 24, id: 'special-gift', name: '平安夜特别礼物', assetPath: '06-event-ui/special-gift.png', story: '今晚我们一起把最后一件礼物打开，然后开始做姜饼屋。', special: true },
];

export const CHRISTMAS_DECORATION_POOLS = {
  roof: [
    { id: 'roof-icing', name: '屋顶糖霜', assetPath: '04-decorations/roof-icing-v2.png', slot: 'roof', rarity: 'common', description: '奶油色糖霜沿着屋檐落下来，像刚下过一场小雪。' },
    { id: 'star-topper', name: '星星屋顶', assetPath: '04-decorations/star-topper.png', slot: 'roof', rarity: 'special', description: '屋顶顶着一颗暖黄色的星星，远远看也能找到它。' },
    { id: 'chimney', name: '小烟囱', assetPath: '04-decorations/chimney.png', slot: 'roof', rarity: 'common', description: '一只小烟囱让姜饼屋看起来像真的有人住在里面。' },
  ],
  window: [
    { id: 'fairy-lights', name: '小灯串', assetPath: '04-decorations/fairy-lights-v2.png', slot: 'window', rarity: 'common', description: '一串小灯沿着窗边亮起来，像是在等你回家。' },
    { id: 'candy-window', name: '糖果窗', assetPath: '04-decorations/candy-window.png', slot: 'window', rarity: 'common', description: '窗户边缘变成了透明的糖果色，里面透出一点甜味。' },
    { id: 'glowing-window-special', name: '暖光窗户', assetPath: '04-decorations/generated/glowing-window-special.png', slot: 'window', rarity: 'special', description: '一扇会发出暖光的小窗，把整间屋子照得柔软起来。' },
    { id: 'blueberry-sugar-window', name: '蓝莓糖玻璃窗', assetPath: '04-decorations/generated/blueberry-sugar-window.png', slot: 'window', rarity: 'common', description: '窗格变成半透明的蓝莓糖，屋里的灯从糖色里透出来。' },
  ],
  door: [
    { id: 'holly-door-swag', name: '冬青门饰', assetPath: '04-decorations/generated/holly-door-swag.png', slot: 'door', rarity: 'common', description: '斜斜的冬青枝和蝴蝶结挂在门边，像一句轻声的欢迎。' },
    { id: 'wreath', name: '门上花环', assetPath: '04-decorations/wreath.png', slot: 'door', rarity: 'common', description: '门上挂着一只小花环，像一句没有写出来的欢迎回来。' },
    { id: 'nameplate', name: '姜饼门牌', assetPath: '04-decorations/nameplate.png', slot: 'door', rarity: 'common', description: '门牌留出一块空白，等着写下只属于你们的名字。' },
    { id: 'keepsake-charm-special', name: '回忆挂件', assetPath: '04-decorations/generated/keepsake-charm-special.png', slot: 'door', rarity: 'special', description: '心形和雪花叠在一起，像把这段圣诞时间轻轻挂在门边。' },
    { id: 'bell-door-chime', name: '冬青门铃', assetPath: '04-decorations/generated/bell-door-chime.png', slot: 'door', rarity: 'common', description: '两只小铃铛挂在门边，推门时会替你们说一声欢迎回来。' },
  ],
  yard: [
    { id: 'little-tree', name: '庭院小树', assetPath: '04-decorations/little-tree.png', slot: 'yard', rarity: 'common', description: '小树站在姜饼屋旁边，像一位安静守夜的邻居。' },
    { id: 'fence', name: '雪边围栏', assetPath: '04-decorations/fence.png', slot: 'yard', rarity: 'common', description: '围栏把屋前的一小块雪地圈成了自己的院子。' },
    { id: 'gingerbread-mailbox', name: '姜饼邮筒', assetPath: '04-decorations/generated/gingerbread-mailbox.png', slot: 'yard', rarity: 'common', description: '红色小旗子竖起来，里面像是藏着一封还没寄出的信。' },
    { id: 'snowy-lantern-yard', name: '雪帽纸灯笼', assetPath: '04-decorations/generated/snowy-lantern-yard.png', slot: 'yard', rarity: 'common', description: '雪花镂空的灯笼把屋前照出一圈安静的暖色。' },
    { id: 'peppermint-path-yard', name: '薄荷糖小路', assetPath: '04-decorations/generated/peppermint-path-yard.png', slot: 'yard', rarity: 'common', description: '红白薄荷糖一颗颗排到门口，像给回家的路做了标记。' },
  ],
  prop: [
    { id: 'cocoa-mug-prop', name: '热可可杯', assetPath: '04-decorations/generated/cocoa-mug-prop.png', slot: 'prop', rarity: 'common', description: '一杯带棉花糖的热可可，放在小屋旁边慢慢冒着香气。' },
    { id: 'gift-box-prop', name: '小礼物盒', assetPath: '04-decorations/generated/gift-box-prop.png', slot: 'prop', rarity: 'common', description: '一只系好红丝带的小礼物盒，等着在平安夜被打开。' },
    { id: 'icing-tools-prop', name: '糖霜工具', assetPath: '04-decorations/generated/icing-tools-prop.png', slot: 'prop', rarity: 'common', description: '裱花袋和小木铲还放在桌边，像是刚刚一起做完装饰。' },
    { id: 'cookie-plate-prop', name: '星形饼干盘', assetPath: '04-decorations/generated/cookie-plate-prop.png', slot: 'prop', rarity: 'common', description: '三块星形姜饼留在盘子里，给路过的小客人尝一口。' },
  ],
};

const decorationPoolForDay = { 22: 'roof', 23: 'window', 24: 'door' };

const stableHash = (value) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

export const getDecorationForGift = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR, day }) => {
  const poolName = decorationPoolForDay[Number(day)];
  const pool = poolName ? CHRISTMAS_DECORATION_POOLS[poolName] : null;
  if (!pool?.length) return null;
  const seed = stableHash(`${chatId}:${characterId}:${eventYear}:${day}`);
  return resolveVariant(pool[seed % pool.length], CHRISTMAS_DECORATION_VARIANTS, `${chatId}:${characterId}:${eventYear}:${day}`);
};

export const getBonusDecorationForGift = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR, day }) => {
  if (Number(day) !== 24) return null;
  const pools = [CHRISTMAS_DECORATION_POOLS.yard, CHRISTMAS_DECORATION_POOLS.prop].filter(Boolean);
  const pool = pools.flat();
  if (!pool.length) return null;
  const seed = stableHash(`${chatId}:${characterId}:${eventYear}:${day}:bonus`);
  return pool[seed % pool.length];
};

export const CHRISTMAS_DECORATION_VARIANTS = {
  'roof-icing': [
    { id: 'a', label: '雪白款', assetPath: '04-decorations/generated/roof-icing-variant-a.png' },
    { id: 'b', label: '薄荷款', assetPath: '04-decorations/generated/roof-icing-variant-b.png' },
    { id: 'c', label: '莓果款', assetPath: '04-decorations/generated/roof-icing-variant-c.png' },
  ],
};

export const WORKSHOP_CRAFT_DECORATIONS = [
  { id: 'candy-cane', name: '糖果杖', assetPath: '04-decorations/candy-cane.png', slot: 'craft', rarity: 'common', description: '红白糖果杖，想插在屋顶还是门口都可以。' },
  { id: 'wrapped-candy', name: '包装软糖', assetPath: '04-decorations/wrapped-candy.png', slot: 'craft', rarity: 'common', description: '一颗包装糖，挂在墙上最不对称的地方最好看。' },
  { id: 'snowflake-cookie', name: '雪花饼干', assetPath: '04-decorations/snowflake-cookie.png', slot: 'craft', rarity: 'common', description: '一块小雪花饼干，当作墙上的糖霜贴画。' },
];

export const WORKSHOP_CRAFT_VARIANTS = {
  'candy-cane': [
    { id: 'a', label: '莓红款', assetPath: '04-decorations/generated/candy-cane-variant-a.png' },
    { id: 'b', label: '薄荷款', assetPath: '04-decorations/generated/candy-cane-variant-b.png' },
    { id: 'c', label: '覆盆子款', assetPath: '04-decorations/generated/candy-cane-variant-c.png' },
  ],
};

const resolveVariant = (item, variants, seed) => {
  const options = variants[item.id];
  if (!options?.length) return item;
  const variant = options[stableHash(`${seed}:${item.id}:variant`) % options.length];
  return { ...item, id: `${item.id}-${variant.id}`, baseId: item.id, variantId: variant.id, name: `${item.name}·${variant.label}`, assetPath: variant.assetPath };
};

const findBaseDecoration = (decorationId) => Object.values(CHRISTMAS_DECORATION_POOLS).flat().find((item) => item.id === decorationId);
const findCraftDecoration = (decorationId) => WORKSHOP_CRAFT_DECORATIONS.find((item) => item.id === decorationId);

export const getWorkshopCraftDecorations = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR }) => {
  const seed = `${chatId}:${characterId}:${eventYear}:workshop-craft`;
  return WORKSHOP_CRAFT_DECORATIONS.map((item) => resolveVariant(item, WORKSHOP_CRAFT_VARIANTS, seed));
};

export const findDecoration = (decorationId) => (
  findBaseDecoration(decorationId)
  || Object.entries(CHRISTMAS_DECORATION_VARIANTS).flatMap(([baseId, variants]) => variants.map((variant) => ({ ...findBaseDecoration(baseId), id: `${baseId}-${variant.id}`, baseId, variantId: variant.id, name: `${findBaseDecoration(baseId)?.name || baseId}·${variant.label}`, assetPath: variant.assetPath }))).find((item) => item.id === decorationId)
  || WORKSHOP_CRAFT_DECORATIONS.find((item) => item.id === decorationId)
  || Object.entries(WORKSHOP_CRAFT_VARIANTS).flatMap(([baseId, variants]) => variants.map((variant) => ({ ...findCraftDecoration(baseId), id: `${baseId}-${variant.id}`, baseId, variantId: variant.id, name: `${findCraftDecoration(baseId)?.name || baseId}·${variant.label}`, assetPath: variant.assetPath }))).find((item) => item.id === decorationId)
  || null
);

export const WORKSHOP_STEPS = [
  { id: 'mix', label: '揉好面团', title: '先把冬天揉进面团里', copy: '把倒数日历里收集到的原料拖进搅拌碗，亲手合成一团面。' },
  { id: 'build', label: '搭起小屋', title: '一片一片，把小屋站起来', copy: '把面团和模板做成的纸艺构件，拖到工作台上的对应槽位。' },
  { id: 'decorate', label: '挂上装饰', title: '让它变成只属于你们的屋子', copy: '把收集到的装饰拖到屋顶、窗户或门上，它们会留在小屋上。' },
  { id: 'cocoa', label: '热可可', title: '最后，给彼此一杯热可可', copy: '选一杯今晚想一起分享的热可可，保存这段共同制作。' },
];

export const WORKSHOP_INGREDIENT_IDS = ['flour', 'butter', 'brown-sugar', 'ginger-powder', 'cinnamon'];

export const WORKSHOP_ASSEMBLY_PARTS = [
  { id: 'front-wall', label: '前墙', materialId: 'dough', materialName: '姜饼面团', assetPath: '01-house/front-wall-paper-v1.png', slot: 'front', copy: '把软面团压成正面的墙。' },
  { id: 'side-wall', label: '侧墙', materialId: 'dough', materialName: '姜饼面团', assetPath: '01-house/side-wall-paper-v1.png', slot: 'side', copy: '再做一片能撑住屋顶的侧墙。' },
  { id: 'roof', label: '屋顶', materialId: 'house-template', materialName: '姜饼屋模板', assetPath: '01-house/roof-paper-v1.png', slot: 'roof', copy: '沿着模板折出屋顶的折线。' },
];

export const COCOA_OPTIONS = [
  { id: 'marshmallow', label: '棉花糖', assetPath: '05-cocoa/marshmallows.png' },
  { id: 'cream', label: '奶油', assetPath: '05-cocoa/cream-topping.png' },
  { id: 'plain', label: '什么都不加', assetPath: '05-cocoa/hot-cocoa.png' },
];

const getDevelopmentPreviewPhase = () => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const requested = new URLSearchParams(window.location.search).get('christmasPreview');
  return ['collecting', 'production', 'after-event'].includes(requested) ? requested : null;
};

export const getEventPhase = (now = new Date()) => {
  const previewPhase = getDevelopmentPreviewPhase();
  if (previewPhase) return previewPhase;
  const year = now.getFullYear();
  const start = new Date(year, 11, 15);
  const production = new Date(year, 11, 24, 18);
  const end = new Date(year, 11, 25);
  if (now < start) return 'before-start';
  if (now < production) return 'collecting';
  if (now < end) return 'production';
  return 'after-event';
};

export const getGiftState = (day, event, now = new Date()) => {
  if (event?.claimedDays?.includes(Number(day))) return 'claimed';
  const phase = getEventPhase(now);
  if (phase === 'before-start') return 'locked';
  // Once production has opened, the calendar is still a material shelf:
  // unclaimed doors must remain available so a late visitor can finish
  // collecting before entering the workshop.
  if (phase === 'production' || phase === 'after-event') return 'available';
  return Number(day) <= now.getDate() ? 'available' : 'locked';
};

export const normalizeEvent = (event) => ({
  ...event,
  claimedDays: Array.isArray(event?.claimedDays) ? event.claimedDays.map(Number) : [],
  collectedGifts: Array.isArray(event?.collectedGifts) ? event.collectedGifts : [],
  completedSteps: Array.isArray(event?.completedSteps) ? event.completedSteps : [],
  workshop: {
    step: 'calendar',
    decorationId: null,
    cocoaId: null,
    placedIngredients: [],
    placedParts: [],
    placedDecorations: {},
    ...(event?.workshop || {}),
  },
});
