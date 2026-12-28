export const THEMES = {
  "daily": {
    "name": "日常",
    "color": "#d1b58b",
    "nouns": "茶杯 窗台 围巾 书页 雨伞 路灯 面包 钥匙 桌角 清晨 牛奶 车站 石阶 猫 背包 碗筷 枕头 月亮 花 信",
    "verbs": "端起 翻开 等候 收起 推开 擦拭 走过 折叠 递给 倚着 听见 寻找",
    "modifiers": "微凉 柔软 安静 缓缓 温热 清淡 轻轻 明亮"
  },
  "dream": {
    "name": "梦境",
    "color": "#b5b5df",
    "nouns": "云梯 星河 纸鹿 房屋 银鱼 玻璃海 雾桥 空钟 蓝鲸 梦田 羽毛 雪原 风铃 镜湖 云朵 影子 萤火 月亮 花 信",
    "verbs": "漂浮 旋转 逸散 潜入 倒悬 融化 漫游 穿梭 发芽 呼吸 升起 失重",
    "modifiers": "朦胧 漂渺 缓缓 幽蓝 银白 轻轻 无声 绵长"
  },
  "mystery": {
    "name": "悬疑",
    "color": "#9ecbd0",
    "nouns": "钥匙 密信 门锁 脚印 档案 怀表 暗门 雨伞 走廊 纸屑 烟灰 窗影 线索 密室 台灯 楼梯 指纹 月亮 花 信",
    "verbs": "窥视 追寻 封存 敲击 潜伏 回头 翻查 低语 掩盖 藏起 推开 逼近",
    "modifiers": "昏暗 冰凉 沉默 缓缓 隐约 微弱 苍白 轻轻"
  },
  "absurd": {
    "name": "荒诞",
    "color": "#e0ad9c",
    "nouns": "河马 茶壶 王冠 土豆 雨靴 企鹅 时钟 面包 法官 鱼缸 云朵 纸马 邮差 口袋 牙刷 锅盖 书本 月亮 花 信",
    "verbs": "争论 打嗝 跳舞 倒立 逃跑 宣布 旋转 漂移 唱歌 偷笑 借走 投诉",
    "modifiers": "认真 滑稽 荒唐 缓缓 轻轻 笨拙 盛大 突然"
  }
};
export const COMMON = '的 了 着 过 在 从 向 往 对 给 和 与 或 也 又 还 就 才 都 便 却 而 且 但 若 虽 因为 所以 如果 那么 于是 然后 直到 只 不 没 有 把 被 比'.split(' ');
export const PUNCT = '， 。 ； ： ？ ！ 、 …… —— 「 」 （ ） · ／ ／ ？ ！ ， 。 、 ； ： …… —— 「 」 （ ） · ／ ， 。 ！ ？ 、 ； ： …… ——'.split(' ');
export const BANK_VERSION = 1;
export const COUNTS = { noun: 8, verb: 5, modifier: 4, common: 5, punctuation: 2 };
export function bank(theme) {
  const t = THEMES[theme] || THEMES.daily;
  const groups = { noun: t.nouns.split(' '), verb: t.verbs.split(' '), modifier: t.modifiers.split(' '), common: COMMON, punctuation: PUNCT };
  return Object.fromEntries(Object.entries(groups).map(([source, words]) => [source, words.map((text, i) => ({
    id: 'v1:' + theme + ':' + source + ':' + i, text, source, locked: false
  }))]));
}
