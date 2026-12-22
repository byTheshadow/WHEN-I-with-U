import { selectEvent } from './townEvents.js';

export const CHAPTERS = ['初来乍到', '渐渐熟悉', '镇上故事', '第一百天'];
export const PLACES = [
  { id: 'cottage', name: '湖畔小屋', kind: 'home', duration: 1, initial: 'complete' },
  { id: 'book', name: '旧书店', kind: 'repair', duration: 2, initial: 'hidden' },
  { id: 'gazebo', name: '湖边木亭', kind: 'build', duration: 2, initial: 'vacant' },
  { id: 'garden', name: '旧花圃', kind: 'repair', duration: 1, initial: 'hidden' },
  { id: 'ferry', name: '旧渡口', kind: 'repair', duration: 3, initial: 'hidden' },
  { id: 'hill', name: '山坡观景台', kind: 'build', duration: 2, initial: 'hidden' },
];
export const ACTION_NAMES = { build: '建造', repair: '修复', explore: '探索', discuss: '商议' };
const clean = (s, max = 200) => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, '').trim().slice(0, max);
const placeName = id => PLACES.find(p => p.id === id)?.name || id;

export function createTown({ id, name, characterId, chatId, terrain = 'lake' }) {
  const title = clean(name, 24);
  if (!id || !title || !characterId || !chatId) throw new Error('请填写小镇名称并选择聊天窗。');
  const world = {
    version: 1, id, name: title, characterId, chatId, seed: id, terrain: ['lake', 'woodland', 'meadow'].includes(terrain) ? terrain : 'lake',
    turn: 1, phase: 'playing', seen: [], locations: Object.fromEntries(PLACES.map(p =>
      [p.id, { status: p.initial }])), projects: [], residents: [], relationships: [],
    choices: [], journal: [], events: [], epilogue: '', summarySent: false,
  };
  return beginTurn(world);
}

function beginTurn(world) {
  const next = structuredClone(world);
  next.projects = next.projects.map(p => ({ ...p, remaining: p.remaining - 1 }));
  for (const p of next.projects.filter(p => p.remaining <= 0)) {
    next.locations[p.target] = { status: 'complete', completedTurn: next.turn };
    next.journal.push({ turn: next.turn, actor: 'town', text: placeName(p.target) + '完工了。' });
  }
  next.projects = next.projects.filter(p => p.remaining > 0);
  const event = selectEvent(next, next.turn, next.seed);
  if (!event) throw new Error('没有可用事件。');
  next.currentEvent = event.id;
  next.seen.push(event.id);
  next.events.push({ turn: next.turn, id: event.id, title: event.title, text: event.text });
  const residents = {
    traveler: ['traveler', '借宿的旅人'], tea: ['neighbor', '送茶的邻居'],
    books_donated: ['reader', '捐书的读者'], ferry_visit: ['visitor', '渡口的来客'],
    garden_gathering: ['gardener', '照料花圃的人'], gazebo_meeting: ['neighbor', '送茶的邻居']
  };
  const resident = residents[event.id];
  if (resident) {
    if (!next.residents.some(r => r.id === resident[0])) next.residents.push({ id: resident[0], name: resident[1], arrivedTurn: next.turn });
    next.relationships.push({ residentId: resident[0], eventId: event.id, turn: next.turn, kind: 'met' });
  }
  if (event.reveal && next.locations[event.reveal]?.status === 'hidden') {
    next.locations[event.reveal] = { status: 'available' };
    next.journal.push({ turn: next.turn, actor: 'town', text: '发现了' + placeName(event.reveal) + '。' });
  }
  return next;
}

export function actorFor(world) { return world.turn % 2 ? 'user' : 'char'; }
export function availableActions(world) {
  if (world.phase !== 'playing') return [];
  const result = [];
  for (const p of PLACES) {
    const status = world.locations[p.id]?.status;
    if ((status === 'available' && p.kind === 'repair') || (status === 'vacant' && p.kind === 'build') ||
        (status === 'available' && p.kind === 'build')) {
      const type = p.kind;
      result.push({ id: type + ':' + p.id, type, target: p.id, label: ACTION_NAMES[type] + placeName(p.id) });
    }
  }
  for (const p of PLACES.filter(p => world.locations[p.id]?.status === 'hidden')) {
    result.push({ id: 'explore:' + p.id, type: 'explore', target: p.id, label: '探索' + placeName(p.id) + '附近' });
  }
  result.push({ id: 'discuss:town', type: 'discuss', target: 'town', label: '商议小镇的下一步' });
  return result;
}

// A turn is applied exactly once. Callers must persist the returned state before requesting another action.
export function applyAction(world, { turn, actor, actionId, text, line = '' }) {
  if (world.phase !== 'playing' || turn !== world.turn || actor !== actorFor(world)) throw new Error('回合已变化，请刷新后重试。');
  const action = availableActions(world).find(a => a.id === actionId);
  if (!action) throw new Error('这个行动目前无法执行。');
  const next = structuredClone(world);
  const note = clean(text);
  const voice = clean(line, 100);
  const label = action.label;
  if (action.type === 'build' || action.type === 'repair') {
    const duration = PLACES.find(p => p.id === action.target).duration;
    next.locations[action.target] = { status: 'building' };
    next.projects.push({ id: world.id + ':' + turn, target: action.target, remaining: duration, startedTurn: turn, actor });
  } else if (action.type === 'explore') {
    next.locations[action.target] = { status: 'available' };
  }
  next.choices.push({ turn, actor, actionId, label, text: note, line: voice });
  next.journal.push({ turn, actor, text: voice || note || label, action: label });
  if (turn === 20) {
    next.phase = 'finished';
    next.futurePlans = next.projects.map(p => ({ ...p, name: placeName(p.target) }));
    next.currentEvent = null;
    return next;
  }
  next.turn++;
  return beginTurn(next);
}

export function townView(world) {
  return {
    name: world.name, day: world.turn * 5, chapter: CHAPTERS[Math.floor((world.turn - 1) / 5)],
    actor: actorFor(world), locations: PLACES.map(p => ({ ...p, ...world.locations[p.id],
      project: world.projects.find(x => x.target === p.id) || null })),
    event: world.events.find(e => e.id === world.currentEvent) || null,
  };
}
