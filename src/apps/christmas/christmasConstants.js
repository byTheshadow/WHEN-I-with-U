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

export const WORKSHOP_STEPS = [
  { id: 'mix', label: '揉好面团', title: '先把冬天揉进面团里', copy: '把收集到的面粉、黄油、红糖和香料放在一起。' },
  { id: 'build', label: '搭起小屋', title: '让小屋慢慢站起来', copy: '墙面和屋顶都准备好了，接下来轮到你决定它的样子。' },
  { id: 'decorate', label: '挂上装饰', title: '给窗边留一盏灯', copy: '选择一件已经收集到的装饰，留下属于这个聊天窗口的小屋。' },
  { id: 'cocoa', label: '热可可', title: '最后，给彼此一杯热可可', copy: '制作完成后，选择今晚想一起分享的收尾。' },
];

export const COCOA_OPTIONS = [
  { id: 'marshmallow', label: '棉花糖', assetPath: '05-cocoa/marshmallows.png' },
  { id: 'cream', label: '奶油', assetPath: '05-cocoa/cream-topping.png' },
  { id: 'plain', label: '什么都不加', assetPath: '05-cocoa/hot-cocoa.png' },
];

export const getEventPhase = (now = new Date()) => {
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
  if (getEventPhase(now) !== 'collecting') return 'locked';
  return Number(day) <= now.getDate() ? 'available' : 'locked';
};

export const normalizeEvent = (event) => ({
  ...event,
  claimedDays: Array.isArray(event?.claimedDays) ? event.claimedDays.map(Number) : [],
  collectedGifts: Array.isArray(event?.collectedGifts) ? event.collectedGifts : [],
  completedSteps: Array.isArray(event?.completedSteps) ? event.completedSteps : [],
  workshop: event?.workshop || { step: 'calendar', decorationId: null, cocoaId: null },
});
