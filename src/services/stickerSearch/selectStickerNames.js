const groups = [
  ['安慰', '难过 伤心 哭 委屈 低落 崩溃 孤独 累 疲惫 压力 不舒服 病 焦虑', '抱 抱抱 摸摸 安慰 哄 热茶 热毛巾 煮汤 陪 咖啡 奶茶'],
  ['庆祝', '开心 高兴 成功 完成 搞定 毕业 通过 赢 好消息 庆祝 做完 结束了', '点赞 万岁 鞠躬 信心 惊喜 开心'],
  ['鼓励', '紧张 害怕 担心 考试 挑战 努力 加油', '信心 强壮 点头 加油 认真'],
  ['亲近', '喜欢 爱 想你 想念 亲亲 可爱', '亲亲 心动 爱 喜欢 摇尾巴'],
  ['休息', '困 睡 晚安 休息 熬夜', '晚安 打盹 睡 被窝'],
  ['饮食', '饿 吃 饭 喝 咖啡 奶茶', '汤 咖啡 奶茶 吃 杯'],
  ['寒冷', '冷 下雪 冬天 冻', '暖 冰块 雪 毛衣 热'],
  ['工作', '工作 上班 忙 加班 任务', '工作 敲电脑 忙 认真'],
  ['疑问', '为什么 什么 怎么 疑惑 不懂', '问号 怀疑 左思 右想 眨眨'],
  ['道歉', '对不起 抱歉 失误 误会', '对不起 安慰 点头'],
  ['生气', '生气 愤怒 气死 烦恼', '生气 炸毛'],
  ['日常', '你好 嗨 早上 出门 聊天', '点头 听 眨眨 你好 微笑']
].map(([intent, cues, actions]) => ({ intent, cues: cues.split(' '), actions: actions.split(' ') }));
const general = ['点头','在听','认真的听','微笑','好的','眨眨','看看','喜欢','你好','乖巧','观察','嘻嘻'];
const splitWords = s => Array.isArray(s) ? s.filter(x => typeof x === 'string').join(' ') : typeof s === 'string' ? s : '';
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const series = s => s.pack || s.packId || (s.name.includes('·') ? s.name.split('·')[0] : s.category === 'custom' ? 'custom' : 'preset');

// Match cues with a bounded negation scope. Clause boundaries reset the scope.
function positiveCue(text, cue) {
  let pos = text.indexOf(cue);
  while (pos >= 0) {
    const before = text.slice(Math.max(0, pos - 6), pos).split(/[，。！？、,!?\n]|但是|不过|可是|其实/).pop();
    if (!/(并不|不是|没有|不太|不再|不怎么|不|没|别)$/.test(before)) return true;
    pos = text.indexOf(cue, pos + cue.length);
  }
  return false;
}

export function selectStickerNames(rows, { messages = [], chatId = '', turn = 0, mode = 'dynamic' } = {}) {
  const unique = new Map();
  for (const row of rows || []) {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    if (!name || /[\[\]|\r\n]/.test(name) || unique.has(name)) continue;
    unique.set(name, { ...row, name });
  }
  if (mode === 'full') return [...unique.keys()];
  const local = messages.filter(m => m && (!m.chatId || m.chatId === chatId) && m.mode !== 'offline' && m.mode !== 'bubble' && m.type !== 'error' && (!m.type || m.type === 'text' || m.type === 'sticker'));
  const recent = local.slice(-6);
  const user = recent.filter(m => m.sender === 'user').at(-1);
  const current = String(user?.content || '');
  const older = recent.filter(m => m !== user && m.type !== 'sticker').map(m => String(m.content || '')).join('。');
  const used = recent.filter(m => m.sender !== 'user').flatMap(m => m.type === 'sticker' ? [m.metadata?.name || m.content] : Array.from(String(m.content || '').matchAll(/\[STICKER:\s*([^\]|]+?)(?:\s*\|[^\]]*)?\]/g), x => x[1].trim()));
  const intents = groups.map(g => ({
    ...g, score: g.cues.reduce((n, cue) => n + (positiveCue(current, cue) ? 5 : 0) + (positiveCue(older, cue) ? 1 : 0), 0)
  }));
  // Comfort and celebration are response intents even when the user's emotion differs.
  const entries = [...unique.values()].map(row => {
    const labels = row.name + ' ' + splitWords(row.tags) + ' ' + splitWords(row.tag);
    const exact = current.split(/[\s，。！？、,!?：“”"「」]+/).includes(row.name) ||
      current.includes('「' + row.name + '」') || current.includes('“' + row.name + '”') ||
      current.includes('[STICKER: ' + row.name + ']') ||
      ['发个', '发一张', '表情叫', '表情包叫', '用'].some(prefix => current.includes(prefix + row.name + '表情') || current.includes(prefix + row.name + '吧') || current.includes(prefix + row.name + '。'));
    const relevance = intents.reduce((n, g) => n + (g.actions.some(a => labels.includes(a)) ? g.score : 0), 0);
    return { name: row.name, series: series(row), exact, relevance, penalty: used.includes(row.name) ? 4 : 0,
      general: general.some(a => labels.includes(a)) || !!row.isFavorite };
  });
  const chosen = [], taken = new Set();
  const counts = new Map();
  function take(pool, count, explore = false) {
    for (let i = 0; i < count; i++) {
      const available = pool.filter(e => !taken.has(e.name));
      if (!available.length) break;
      const value = e => (e.exact ? 10000 : 0) + (explore ? 0 : e.relevance) - e.penalty
        - (counts.get(e.series) || 0) * 3
        + (explore ? (hash(chatId + ':' + turn + ':' + e.name) % 1000) / 1000 : 0);
      available.sort((a,b) => value(b) - value(a) || a.name.localeCompare(b.name, 'zh'));
      const best = available[0]; chosen.push(best.name); taken.add(best.name);
      counts.set(best.series, (counts.get(best.series) || 0) + 1);
    }
  }
  take(entries.filter(e => e.exact), 30);
  take(entries.filter(e => e.relevance > 0), Math.max(0, 18 - chosen.length));
  take(entries.filter(e => e.general), Math.min(8, 30 - chosen.length));
  take(entries, Math.min(4, 30 - chosen.length), true);
  take(entries, 30 - chosen.length);
  return chosen;
}
