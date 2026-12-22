// Events are selected once and stored with the turn. Requirements use stable world IDs.
const event = (id, chapter, title, text, requires = {}, reveal = null) =>
  ({ id, chapter, title, text, requires, reveal });

export const TOWN_EVENTS = [
  event('arrival', 0, '湖边的第一条路', '清晨的薄雾散去，湖边露出一条铺着浅色石子的路。'),
  event('crate', 0, '漂来的木箱', '一只木箱搁浅在湖岸，里面是几张没有署名的手绘地图。'),
  event('book_found', 0, '藏在树后的书店', '沿着树影走去，一间关门许久的小书店露出了门廊。', { day: 15 }, 'book'),
  event('bird', 0, '屋檐下的鸟鸣', '一只小鸟在屋檐下停了很久，像是在打量新来的住客。'),
  event('stones', 0, '一袋圆石', '湖水退去后，浅滩留下了一串圆润的石子。'),
  event('traveler', 0, '借宿的旅人', '一位旅人问能否在镇上借住一晚，愿意留下远方的见闻。'),
  event('garden_found', 1, '荒草里的花圃', '路旁的野草间露出一圈石沿，曾经这里应是一座小花圃。', {}, 'garden'),
  event('ferry_found', 1, '旧渡口的木桩', '湖岸的芦苇间露出几根旧木桩，似乎曾有一座渡口。', {}, 'ferry'),
  event('book_reading', 1, '书店亮起了灯', '修复后的旧书店迎来第一次夜读。有人在门边留下了读书的邀请。', { complete: 'book' }),
  event('rain', 1, '一场短雨', '细雨落在湖面，雨停后小径的颜色变得格外清晰。'),
  event('tea', 1, '邻居送来的茶', '一位邻居带来两杯热茶，想听听你们对小镇的打算。'),
  event('wind', 1, '风吹动纸条', '一张写着天气的纸条被风吹到路边，背面画着一片叶子。'),
  event('books_donated', 2, '一篮捐来的书', '参加过夜读的居民送来一篮书，希望能和下一位读者分享。', { seen: 'book_reading', complete: 'book' }),
  event('garden_bloom', 2, '花圃里的第一朵花', '修好的花圃里开出第一朵花，有人提议为它画一张小画。', { complete: 'garden' }),
  event('hill_found', 2, '山坡上的石阶', '沿着小径往上走，石阶通往一处可以望见湖面的高地。', {}, 'hill'),
  event('ferry_visit', 2, '渡口的来客', '渡口修好后，湖对岸的来客带来了一封写给小镇的信。', { complete: 'ferry' }),
  event('bread', 2, '分享面包的下午', '邻居把刚出炉的面包分成小份，放在路边请大家品尝。'),
  event('stars', 2, '湖上的星光', '夜里云层散开，湖面映出几颗明亮的星。'),
  event('reading_archive', 3, '留在书页里的名字', '居民在捐来的书中夹进了写给未来读者的便笺。', { seen: 'books_donated' }),
  event('garden_gathering', 3, '花圃旁的聚会', '花圃开花后，居民在旁边摆起了小桌，约好傍晚来赏花。', { seen: 'garden_bloom' }),
  event('ferry_letter', 3, '回信寄往湖对岸', '收到来信的人们在渡口一起写回信，准备交给下一位摆渡人。', { seen: 'ferry_visit' }),
  event('gazebo_meeting', 2, '木亭下的约定', '新建的木亭为路人遮住了风，大家约好在这里交换小镇的消息。', { complete: 'gazebo' }),
  event('gazebo_notice', 3, '木亭里的告示', '上次约定的消息被写成纸页，贴在木亭柱边，供路过的人阅读。', { seen: 'gazebo_meeting' }),
  event('hill_view', 3, '高地上的远景', '修好的观景台上，能看见湖畔一路延伸的灯火。', { complete: 'hill' }),
  event('last_letters', 3, '写给第一百天的信', '居民陆续把想说的话写下来，收进一只纸袋，留待第一百天打开。'),
  event('footprints', 0, '浅滩上的脚印', '细细的脚印从草地延伸到浅滩，停在一块平石旁。'),
  event('lantern', 1, '一盏纸灯', '有人把一盏纸灯放在路口，为傍晚经过的人照亮小径。'),
  event('postcards', 2, '小镇明信片', '旅人寄来一张明信片，画着他们记忆里的湖岸。'),
  event('quiet', 3, '安静的午后', '风从湖面吹来，街道安静下来，仿佛小镇也在回想走过的日子。'),
  event('morning', -1, '湖畔的清晨', '今天的湖面很平静。有人沿着小径散步，停下来和你们打招呼。'),
  event('cloud', -1, '云影经过', '一片云影掠过草地，小镇短暂地凉快下来。'),
  event('greeting', -1, '路口的问候', '路过的人停下来聊了几句，把今天听到的小故事留在镇上。'),
  event('leaf', -1, '夹在门边的叶子', '门边落着一片叶子，叶脉清晰得像一张小小的地图。'),
  event('water', -1, '湖水轻响', '微风推着水纹靠岸，芦苇轻轻碰在一起。'),
  event('chalk', -1, '石阶上的粉笔画', '有人在石阶上画了一只小船，旁边留着一行祝福。'),
  event('quiet_work', -1, '路边的闲谈', '两位居民在路边交谈，分享着各自喜欢的小镇角落。'),
  event('evening', -1, '傍晚的炊烟', '几缕炊烟升起，晚饭的香气飘过小径。'),
];

export function matchesEvent(event, world, day) {
  const r = event.requires;
  return (!event.reveal || world.locations[event.reveal]?.status === 'hidden') &&
    (!r.day || day >= r.day) &&
    (!r.complete || world.locations[r.complete]?.status === 'complete') &&
    (!r.seen || world.seen.includes(r.seen));
}

function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function selectEvent(world, turn, seed) {
  const chapter = Math.floor((turn - 1) / 5);
  const candidates = TOWN_EVENTS.filter(e =>
    (e.chapter === chapter || e.chapter === -1) &&
    !world.seen.includes(e.id) && matchesEvent(e, world, turn * 5));
  // Eligible causal events take precedence so that earlier choices have visible consequences.
  const priority = candidates.filter(e => e.requires.complete || e.requires.seen || e.reveal);
  const chapterPool = candidates.filter(e => e.chapter === chapter);
  const pool = priority.length ? priority : chapterPool.length ? chapterPool : candidates;
  return [...pool].sort((a, b) => hash(seed + ':' + turn + ':' + a.id) - hash(seed + ':' + turn + ':' + b.id))[0] || null;
}
