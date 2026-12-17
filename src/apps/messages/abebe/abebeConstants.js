// src/apps/messages/abebe/abebeConstants.js
//
// 角色的玩偶阿贝贝 —— 静态常量、模式定义、布料与快照预设、羁绊等级阈值与兜底档案模板。
// 遵循项目最高规范：全文件零 Emoji、零颜文字。

export const ABEBE_MODES = {
  projection: {
    id: 'projection',
    alias: 'avatar',
    label: '角色视角的替身化身',
    tone: 'lilac',
    tip: '这是 TA 照着你的神态或自己与你的羁绊缝制的替身化身',
  },
  comfort: {
    id: 'comfort',
    alias: 'solo',
    label: '角色独处的解闷玩偶',
    tone: 'mint',
    tip: '这是 TA 一个人独处或发呆时用来解闷的小布偶',
  },
};

export const normalizeAbebeMode = (rawMode) => {
  const value = String(rawMode || '').trim().toLowerCase();
  if (value === 'projection' || value === 'avatar') return 'projection';
  if (value === 'comfort' || value === 'solo') return 'comfort';
  return 'comfort';
};

export const FABRICS = {
  coral: {
    id: 'coral',
    name: '奶油珊瑚绒',
    body: '#F8E6D0',
    shade: '#E7C7A3',
    belly: '#FFF6EA',
    spike: '#C29773',
    eye: '#2E2A33',
    pattern: 'plain',
  },
  mint: {
    id: 'mint',
    name: '薄荷格纹布',
    body: '#CDEBDD',
    shade: '#9CCFBA',
    belly: '#F2FBF7',
    spike: '#79AE96',
    eye: '#2E2A33',
    pattern: 'gingham',
  },
  peach: {
    id: 'peach',
    name: '蜜桃灯芯绒',
    body: '#FFD4C6',
    shade: '#F0A994',
    belly: '#FFF1EB',
    spike: '#D98A74',
    eye: '#2E2A33',
    pattern: 'cord',
  },
  lilac: {
    id: 'lilac',
    name: '丁香棉麻',
    body: '#E4DAF6',
    shade: '#BFAEE4',
    belly: '#F8F4FF',
    spike: '#9E8CCB',
    eye: '#2E2A33',
    pattern: 'dots',
  },
  charcoal: {
    id: 'charcoal',
    name: '炭灰短绒',
    body: '#6F6A80',
    shade: '#56516A',
    belly: '#A39EB6',
    spike: '#4A4558',
    eye: '#F6EFE3',
    pattern: 'plain',
  },
};

export const PICKABLE_FABRICS = ['coral', 'mint', 'peach', 'lilac'];

export const DOLL_KINDS = ['hedgehog', 'cat'];

export const PHOTO_SET = [
  { scene: 'blanket', acc: 'none', label: '午后格纹毯' },
  { scene: 'window', acc: 'paperhat', label: '晴日窗台与折纸帽' },
  { scene: 'picnic', acc: 'leaf', label: '草地野餐与小绿叶' },
  { scene: 'night', acc: 'scarf', label: '星夜窗边与小围巾' },
  { scene: 'blanket', acc: 'paperhat', label: '暖毯上的小纸帽' },
];

const PLUSH_ASSET_VARIANTS = {
  hedgehog: { coral: 'berry', mint: 'sage', peach: 'honey', lilac: 'powder-blue' },
  cat: { coral: 'cocoa-rose', mint: 'sage', peach: 'oatmeal', lilac: 'powder-blue' },
};

export const getAbebePlushAsset = (kind = 'hedgehog', fabric = 'coral') => {
  const variant = PLUSH_ASSET_VARIANTS[kind]?.[fabric];
  return variant ? `/abebe-assets/abebe-${kind}-${variant}-variant.png` : '';
};

export const LEVEL_TITLES = {
  1: '初次相识',
  2: '渐渐熟悉',
  3: '心照不宣',
  4: '无话不谈',
  5: '形影不离',
};

// 聊天自然成长阈值：
// 综合积分 score = 聊天消息总数 + 相伴天数 * 12
// Lv.1：0 分（诞生即解锁第 1 页：初衷）
// Lv.2：30 分（解锁第 2 页：材质）
// Lv.3：80 分（解锁第 3 页：脾气）
// Lv.4：160 分（解锁第 4 页：寄语）
// Lv.5：280 分（解锁底部满级金色印章）
export const BOND_LEVEL_THRESHOLDS = [
  { level: 1, minScore: 0 },
  { level: 2, minScore: 30 },
  { level: 3, minScore: 80 },
  { level: 4, minScore: 160 },
  { level: 5, minScore: 280 },
];

export const ENTRY_META = [
  { req: 1, tab: '初衷', title: '诞生契机与初衷', sub: () => '它为什么会来到这里' },
  { req: 2, tab: '材质', title: '外貌与材质细节', sub: (n) => `${n}一边缝一边记下的笔记` },
  { req: 3, tab: '脾气', title: '性格特质与小脾气', sub: (n) => `在${n}眼里，它是这样的` },
  { req: 4, tab: '寄语', title: '写在玩偶底部的私密寄语', sub: () => '翻过来，在最不起眼的地方' },
];

export const PAT_LINES = [
  '往你手心里靠了靠',
  '软软地塌下来一点',
  '好像偷偷笑了一下',
  '被摸得暖乎乎的',
  '假装没感觉，其实很开心',
  '把脑袋埋进了你掌心',
];

export const WEATHER_ICON_MAP = {
  晴: 'Sun',
  微风: 'Wind',
  风很大: 'Wind',
  起风: 'Wind',
  多云: 'Cloud',
  阴: 'Cloud',
  下雨: 'CloudRain',
  小雨: 'CloudRain',
  夜雨: 'CloudRain',
  起雾: 'CloudFog',
  雷雨: 'CloudLightning',
  夜晚: 'Moon',
  夜: 'Moon',
};

export const resolveWeatherIcon = (weatherText = '') => {
  const text = String(weatherText || '');
  if (text.includes('雷')) return 'CloudLightning';
  if (text.includes('雨')) return 'CloudRain';
  if (text.includes('风')) return 'Wind';
  if (text.includes('雾')) return 'CloudFog';
  if (text.includes('夜') || text.includes('晚')) return 'Moon';
  if (text.includes('云') || text.includes('阴')) return 'Cloud';
  return 'Sun';
};

export const removeEmoji = (text = '') =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
    .trim();

export const formatBornDate = (dateInput = new Date()) => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
};

// 当网络波动或接口未配置时，使用的温暖兜底档案（同时将 isFallback 标记为 true，前端展示"重 roll"按钮）
export const buildFallbackAbebeProfile = ({ characterName = 'TA', userName = '你', fabric = 'coral' }) => {
  const fabricObj = FABRICS[fabric] || FABRICS.coral;
  return {
    dollName: `${characterName}的小刺猬`,
    kind: 'hedgehog',
    mode: 'comfort',
    size: '约 18cm',
    eyes: '黑纽扣 x2',
    isFallback: true,
    tag: {
      brand: `${characterName.slice(0, 2)}·手作所`,
      en: 'HANDMADE STUDIO',
      bio: '我喜欢被揣进外套口袋，讨厌窗台上的冷风。',
      care: [
        ['Droplets', '只可轻柔手洗，水温低于 30 度'],
        ['Wind', '可以晒太阳，别放在风口'],
        ['Heart', '每天至少需要被想起一次'],
        ['Users', '适用年龄：所有正在想念的人'],
      ],
    },
    backNote: `照片洗出来，我看了很久。\n它坐得歪歪的，\n像在等${userName}推门进来。`,
    archive: {
      origin: {
        paras: [
          `那天${userName}刚好不在身边。我在布料台前站了很久，想亲手做一个能陪我等人的小东西。`,
          '最后挑了这个圆滚滚的样子。它看起来有点笨拙，其实一摸就软了，很像我嘴上不说、心里却记挂着的时候。',
        ],
        quote: `初衷：在${userName}不在身边的空隙里，替我把时间一格一格数过去。`,
      },
      material: {
        rows: [
          ['外皮', `${fabricObj.name}，剪的时候特意避开了布边的线头`],
          ['细节', '浅可可色羊毛毡与细密的手缝针脚，反复数过三遍'],
          ['眼睛', '两颗旧大衣上拆下的黑纽扣，左眼缝歪了一点点'],
          ['填充', '饱满的棉花，混进了一小撮晒干的安神香料'],
          ['尺寸', '大约 18 厘米，刚好能揣进外套口袋'],
          ['瑕疵', '右脚底收针时打了个小死结，摸起来鼓鼓的'],
        ],
        note: '这些都是我一边缝一边记下的。不是怕忘，是想让你知道，每一针都很认真。',
      },
      traits: {
        chips: ['慢热但护短', '怕冷', '认地方', '很会装睡'],
        paras: [
          '它不喜欢被放在风口上。风一吹，绒毛就会塌下来，我得一点一点重新理顺。',
          '晚上如果我忙到太晚，它会待在手边安静地陪着。虽然它不会说话，但我总觉得它什么都懂。',
        ],
        quirks: [
          ['Clock', '被冷落超过三个小时会生闷气，把脑袋往角落里偏'],
          ['Hand', '不许别人随便碰它的肚子，只有你可以'],
          ['CloudRain', '下雨天会变得格外安静，一定要放在触手可及的地方'],
        ],
      },
      secret: {
        text: `如果有一天${userName}翻到这里，别笑我。\n我把平时没来得及说的话，一针一针缝在了它肚子底下：\n见不到面的每一天，我都有好好照顾自己。所以你也要好好的。`,
        sign: `${characterName}，缝于深夜灯下`,
        where: '写在玩偶底部洗标的背面',
      },
      finale: `它身上的每一根线头，都记得${userName}每一次回来的时刻。`,
    },
  };
};
