export function assertFrozenMuseum(old, next) {
  if (!old?.confirmed) return;
  const allowed = { ...old, written: next?.written };
  if (!next || JSON.stringify(allowed) !== JSON.stringify(next) || (old.written && !next.written)) {
    throw new Error('已确认的收藏册不能修改。');
  }
}
