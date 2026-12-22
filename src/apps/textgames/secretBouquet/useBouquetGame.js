import { useEffect, useRef, useState } from 'react';
import { offerFlower, chooseFlower, nextChapter } from './bouquetEngine.js';
import { loadBouquet, startBouquet, saveBouquet } from './bouquetStore.js';
import { requestBouquetAction, requestBouquetLetter } from './bouquetAi.js';
import { useGameAiDraft } from '../useGameAiDraft';

export function useBouquetGame(chatId, characterId) {
  const [game, setGame] = useState(null);
  const [unlocked, setUnlocked] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false), alive = useRef(true), attempted = useRef('');
  const aiDraft = useGameAiDraft();
  async function reload() {
    aiDraft.clear();
    attempted.current = '';
    setLoading(true); setError('');
    try {
      const data = await loadBouquet(chatId, characterId);
      if (alive.current) { setGame(data.game); setUnlocked(data.unlocked); }
    } catch (e) { if (alive.current) setError(e.message || '存档读取失败。'); }
    finally { if (alive.current) setLoading(false); }
  }
  useEffect(() => {
    alive.current = true; reload();
    return () => { alive.current = false; };
  }, [chatId, characterId]);
  async function run(task) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await task(); }
    catch (e) { if (alive.current) setError(e.message || '操作失败，请重试。'); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  async function commit(next) {
    if (!alive.current || next === game) return;
    const data = await saveBouquet(chatId, characterId, game, next);
    if (alive.current) { setGame(data.game); setUnlocked(data.unlocked); }
  }
  const start = () => run(async () => {
    const next = await startBouquet(chatId, characterId, game?.sessionId || null);
    if (alive.current) { setGame(next); attempted.current = ''; }
  });
  const offer = id => run(() => commit(offerFlower(game, id, 'user')));
  const choose = choice => run(() => commit(chooseFlower(game, choice, 'user')));
  const advance = () => run(() => commit(nextChapter(game)));
  const needsChar = game?.phase === 'playing' &&
    ((game.current.phase === 'offer' && game.current.giver === 'char') ||
     (game.current.phase === 'choose' && game.current.giver === 'user'));
  const charStep = () => aiDraft.generate(signal =>
    requestBouquetAction(chatId, characterId, game, signal));
  const confirmChar = () => run(async () => {
    const action = aiDraft.candidate;
    if (!action) return;
    const next = game.current.phase === 'offer' ? offerFlower(game, action.face, 'char')
      : chooseFlower(game, action.choice, 'char');
    if (action.line && next !== game) next.lastLine = action.line;
    await commit(next);
    aiDraft.clear();
  });
  const generateLetter = () => run(async () => {
    if (game.summarySent) throw new Error("摘要已回传，无法修改花笺。");
    const letter = await requestBouquetLetter(chatId, characterId, game);
    await commit({ ...game, letter, revision: game.revision + 1 });
  });
  useEffect(() => {
    if (!needsChar || busy || loading) return;
    const token = game.sessionId + ':' + game.revision;
    if (attempted.current === token) return;
    attempted.current = token;
    charStep();
  }, [game, needsChar, busy, loading]);
  return { game, unlocked, loading, busy, error, needsChar, aiDraft, start, offer, choose, advance, charStep, confirmChar, reload, generateLetter };
}
