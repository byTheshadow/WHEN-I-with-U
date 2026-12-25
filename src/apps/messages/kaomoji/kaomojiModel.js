export const slots = [
  ['leftEar', '左耳', ['／', 'ʕ', '╭', '૮', 'ฅ', 'ᘏ', '∩', '']],
  ['leftHand', '左手', ['٩', 'づ', 'ノ', 'っ', 'ง', '⊂', 'つ', '']],
  ['leftFace', '左脸', ['（', '(', '「', '₍', 'ʕ', '〔', '|', ' ', '']],
  ['leftEye', '左眼', ['•', 'ᵔ', '˘', '；', '˃', 'ˊ', '◠', '╥', '⁰', '•̀', '￣', '◔']],
  ['blush', '腮红', ['〃', '///', '', '˶', '⁄', '·', '｡', '*', ' ']],
  ['mouth', '嘴巴', ['ᴗ', 'ω', '▽', '﹏', 'ᗜ', 'ᴥ', '⤙', 'ε', 'ヮ', '3', ' ◡ ', ' ']],
  ['rightEye', '右眼', ['•', 'ᵔ', '˘', '；', '˂', 'ˋ', '◠', '╥', '⁰', '•́', '￣', '◔']],
  ['rightFace', '右脸', ['）', ')', '」', '₎', 'ʔ', '〕', '|', ' ', '']],
  ['rightHand', '右手', ['و', 'づ', 'ノ', 'c', 'ง', '⊃', 'つ', '']],
  ['rightEar', '右耳', ['＼', 'ʔ', '╮', 'ა', 'ฅ', 'ᘏ', '∩', '']],
  ['decoration', '装饰', ['♪', '｡', '～', '♡', '✿', '°', 'ˊ', '']],
];
export const slotKeys = slots.map(([key]) => key);
const makeParts = (values) => Object.fromEntries(slotKeys.map((key, i) => [key, values[i] ?? '']));
export const moods = {
  开心: ['','٩','（','ᵔ','','▽','ᵔ','）','و','','♪'],
  委屈: ['','づ','（','；','〃','﹏','；','）','','',''],
  撒娇: ['','づ','（','•','˶','ω','•','）','づ','',''],
  发呆: ['','','(', '・','','_','・',')','','',''],
};
export const examples = Object.entries(moods).map(([name, values], index) => ({
  id: 'seed-' + index, name, parts: makeParts(values), order: [...slotKeys], favorite: false,
}));
export function compose(parts, order = slotKeys) {
  return order.map(key => parts[key] ?? '').join('');
}
export function rollParts(parts, locks, mood, random = Math.random) {
  const preset = moods[mood] || moods.开心;
  return Object.fromEntries(slots.map(([key, , choices], i) => {
    if (locks[key]) return [key, parts[key] ?? ''];
    const pool = [preset[i] ?? '', ...choices];
    const pick = random();
    return [key, pick < 0.7 ? (preset[i] ?? '') : pool[1 + Math.min(choices.length - 1, Math.floor((pick - 0.7) / 0.3 * choices.length))]];
  }));
}
export function insertDraft(text, insert, start, end) {
  const a = Math.max(0, Math.min(text.length, start ?? text.length));
  const b = Math.max(a, Math.min(text.length, end ?? a));
  return { text: text.slice(0, a) + insert + text.slice(b), caret: a + insert.length };
}
export const storageKey = 'when-i-with-u:kaomoji:v1';
export function readLibrary(storage) {
  try {
    const data = JSON.parse(storage.getItem(storageKey) || 'null');
    if (data && Array.isArray(data.entries) && Array.isArray(data.recent)) return data;
  } catch { /* keep the starter library available */ }
  return { entries: examples.map(item => ({ ...item })), recent: [] };
}
export function writeLibrary(storage, data) {
  try { storage.setItem(storageKey, JSON.stringify(data)); return true; }
  catch { return false; }
}
