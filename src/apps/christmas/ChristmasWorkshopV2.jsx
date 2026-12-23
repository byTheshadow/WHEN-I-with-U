import { optimizedStaticImageUrl } from '../../utils/optimizedStaticImage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import ChristmasWorkshopCanvas, { DragItem, HousePortrait } from './ChristmasWorkshopCanvas';
import { generateChristmasCompanionLine, generateChristmasMemorySummary } from './christmasAiService';
import { CHRISTMAS_ASSET_ROOT, CHRISTMAS_EVENT_YEAR, COCOA_OPTIONS, findDecoration, getWorkshopCraftDecorations, WORKSHOP_ASSEMBLY_PARTS, WORKSHOP_INGREDIENT_IDS, WORKSHOP_STEPS } from './christmasConstants';
import { buildChristmasMemoryFallback, buildChristmasProductionSummary, completeChristmasWorkshop, saveWorkshopChoice } from './christmasService';
import './christmas-workshop.css';

const defaultWorkshop = { step: 'mix', decorationId: null, cocoaId: null, placedIngredients: [], placedParts: [], placedDecorations: {}, placedCrafts: [], placedPieces: [], actions: {} };
const SLOT_ORIGIN = { roof: { x: 50, y: 22 }, window: { x: 36, y: 48 }, door: { x: 57, y: 70 }, yard: { x: 16, y: 78 }, prop: { x: 84, y: 76 } };
const piecesFromWorkshop = (workshop = {}) => {
  if (workshop.placedPieces?.length) return workshop.placedPieces;
  const fromSlots = Object.entries(workshop.placedDecorations || {}).map(([slot, id]) => ({ key: `slot-${slot}`, id, x: SLOT_ORIGIN[slot]?.x ?? 50, y: SLOT_ORIGIN[slot]?.y ?? 50 }));
  const fromCrafts = (workshop.placedCrafts || []).map((craft, index) => ({ key: craft.key || `craft-${index}`, id: craft.id, x: craft.x, y: craft.y }));
  return [...fromSlots, ...fromCrafts];
};
const decorationsFromPieces = (pieces) => {
  const next = {};
  pieces.forEach((piece) => {
    const item = findDecoration(piece.id);
    if (item && item.slot !== 'craft' && !next[item.slot]) next[item.slot] = item.id;
  });
  return next;
};
const workshopPreviewReset = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('christmasWorkshop') === 'reset';
const availableDecorations = (event) => event.collectedGifts.flatMap((gift) => [findDecoration(gift.decorationId), ...(gift.decorationExtras || []).map((extra) => findDecoration(extra.decorationId)), findDecoration(gift.giftId)]).filter(Boolean).filter((item, index, items) => items.findIndex((candidate) => candidate.id === item.id) === index);
const unique = (items) => Array.from(new Set(items));
const INGREDIENT_NAMES = { flour: '面粉', butter: '黄油', 'brown-sugar': '红糖', 'ginger-powder': '姜粉', cinnamon: '肉桂' };
const STEP_HINTS = {
  mix: '把材料一样一样拖进碗里。一个人拖，一个人数数，一共五样。',
  build: '桌上是一张纸样，虚线就是每一块该去的地方。把右边的构件拖过去。',
  decorate: '把装饰拖到小屋上。点选后再挪位置，用加减或右下角圆点放大缩小。',
  cocoa: '小屋已经站起来了。挑一杯今晚想一起喝的热可可。',
};
const STEP_NOTES = {
  mix: '编辑手记：五种原料进碗，面团就会自己鼓起来。',
  build: '编辑手记：屋顶合拢的那一刻最有成就感，也最容易做歪。歪一点，更可爱。',
  decorate: '编辑手记：槽位对不齐就自己摆。灯串贴屋檐，门牌贴门口，灯笼放旁边。',
  cocoa: '编辑手记：热可可是收尾，不是主菜。选好味道，这段制作就会被记住。',
};
const NEXT_LABELS = { mix: '去搭小屋', build: '去挂装饰', decorate: '去做热可可', cocoa: '保存这杯热可可' };

export default function ChristmasWorkshopV2({ chat, character, event, onBack, onChange }) {
  const storedWorkshop = workshopPreviewReset ? defaultWorkshop : event.workshop;
  const initialStep = storedWorkshop?.step === 'calendar' ? 'mix' : storedWorkshop?.step || 'mix';
  const [activeStep, setActiveStep] = useState(initialStep);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const companionName = character?.name || 'TA';
  const [companionLine, setCompanionLine] = useState(() => `${companionName}把碗往你这边推了推：慢慢来，五样材料一个都别漏。`);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPromptContext, setAiPromptContext] = useState(null);
  const [memoryReview, setMemoryReview] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState('');
  const [memoryAiError, setMemoryAiError] = useState('');
  const aiRequestRef = useRef(0);
  const [workshop, setWorkshop] = useState(() => ({ ...defaultWorkshop, ...(storedWorkshop || {}) }));
  const workshopRef = useRef(workshop);
  const decorations = useMemo(() => availableDecorations(event), [event]);
  const craftDecorations = useMemo(() => getWorkshopCraftDecorations({ chatId: chat.id, characterId: character.id, eventYear: CHRISTMAS_EVENT_YEAR }), [chat.id, character.id]);
  const collectedIds = useMemo(() => new Set(event.collectedGifts.map((gift) => gift.giftId)), [event.collectedGifts]);
  const ingredientItems = useMemo(() => event.collectedGifts.filter((gift) => WORKSHOP_INGREDIENT_IDS.includes(gift.giftId)).map((gift) => ({ id: gift.giftId, label: gift.name, assetPath: gift.assetPath })), [event.collectedGifts]);
  const assemblyItems = useMemo(() => WORKSHOP_ASSEMBLY_PARTS.filter((part) => collectedIds.has(part.materialId)).map((part) => { const source = event.collectedGifts.find((gift) => gift.giftId === part.materialId); return { ...part, assetPath: part.assetPath || source?.assetPath || '02-ingredients/dough.png' }; }), [collectedIds, event.collectedGifts]);
  const isComplete = !workshopPreviewReset && (workshop.step === 'complete' || event.workshop?.step === 'complete');
  const stepIndex = isComplete ? WORKSHOP_STEPS.length - 1 : Math.max(0, WORKSHOP_STEPS.findIndex((step) => step.id === activeStep));
  const currentStep = WORKSHOP_STEPS[stepIndex] || WORKSHOP_STEPS[0];
  const placedIngredients = workshop.placedIngredients || [];
  const placedParts = workshop.placedParts || [];
  const placedPieces = piecesFromWorkshop(workshop);
  const placedDecorations = decorationsFromPieces(placedPieces);
  const placedCrafts = placedPieces.filter((piece) => findDecoration(piece.id)?.slot === 'craft');
  const missingIngredients = WORKSHOP_INGREDIENT_IDS.filter((id) => !collectedIds.has(id));
  const canMix = WORKSHOP_INGREDIENT_IDS.every((id) => placedIngredients.includes(id));
  const canBuild = WORKSHOP_ASSEMBLY_PARTS.every((part) => collectedIds.has(part.materialId) && placedParts.includes(part.id));
  const canDecorate = decorations.length === 0 || placedPieces.length > 0;
  const canContinue = activeStep === 'mix' ? canMix : activeStep === 'build' ? canBuild : activeStep === 'decorate' ? canDecorate : Boolean(workshop.cocoaId);
  const decorationCount = placedPieces.length;
  const progressValue = activeStep === 'mix' ? placedIngredients.length / 5 : activeStep === 'build' ? placedParts.length / 3 : activeStep === 'decorate' ? Math.min(decorationCount, 8) / 8 : workshop.cocoaId ? 1 : 0;
  const progressCount = activeStep === 'mix' ? `材料 ${placedIngredients.length}/5` : activeStep === 'build' ? `构件 ${placedParts.length}/3` : activeStep === 'decorate' ? `装饰 ${decorationCount}` : workshop.cocoaId ? '已选热可可' : '还没选';
  const productionSummary = buildChristmasProductionSummary({ cocoaId: workshop.cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts });

  useEffect(() => { if (workshopPreviewReset) return; const nextWorkshop = { ...defaultWorkshop, ...(event.workshop || {}) }; workshopRef.current = nextWorkshop; setWorkshop(nextWorkshop); }, [event.workshop]);

  const save = async (patch) => {
    setBusy(true); setError('');
    try { const nextEvent = await saveWorkshopChoice({ chatId: chat.id, characterId: character.id, patch }); onChange(nextEvent); return nextEvent; }
    catch { setError('这一处没有保存好，材料还在工作台上，请再试一次。'); return null; }
    finally { setBusy(false); }
  };

  const persistWorkshop = async (patch) => {
    const nextWorkshop = { ...workshopRef.current, ...patch };
    workshopRef.current = nextWorkshop; setWorkshop(nextWorkshop);
    const nextEvent = await save({ currentStep: nextWorkshop.step || activeStep, workshop: nextWorkshop });
    if (nextEvent?.workshop) { workshopRef.current = nextEvent.workshop; setWorkshop(nextEvent.workshop); }
    return nextEvent;
  };

  const requestCompanionLine = async (context) => {
    if (!context) return null;
    const requestId = aiRequestRef.current + 1;
    aiRequestRef.current = requestId;
    setAiPromptContext(context);
    setAiBusy(true);
    setAiError('');
    try {
      const line = await generateChristmasCompanionLine({ chatId: chat.id, chat, character, ...context });
      if (requestId !== aiRequestRef.current) return null;
      if (!line) {
        setAiError('AI 暂时没有回应，可以重roll。');
        return null;
      }
      setCompanionLine(line);
      return line;
    } finally {
      if (requestId === aiRequestRef.current) setAiBusy(false);
    }
  };

  const place = async (payload, slot, point) => {
    if (!payload || busy || isComplete) return;
    if (activeStep === 'mix' && payload.type === 'ingredient' && slot === 'bowl') {
      if (!WORKSHOP_INGREDIENT_IDS.includes(payload.id) || placedIngredients.includes(payload.id)) return;
      const nextEvent = await persistWorkshop({ placedIngredients: unique([...placedIngredients, payload.id]) });
      if (nextEvent) setCompanionLine(`${companionName}点了点碗里的新材料：很好，${INGREDIENT_NAMES[payload.id] || '这一样'}也进来了。`);
      return;
    }
    if (activeStep === 'build' && payload.type === 'part') {
      const part = WORKSHOP_ASSEMBLY_PARTS.find((item) => item.id === payload.id);
      if (!part || part.slot !== slot || !collectedIds.has(part.materialId)) return;
      const nextEvent = await persistWorkshop({ placedParts: unique([...placedParts, part.id]) });
      if (nextEvent) setCompanionLine(`${companionName}扶住了${part.label}：这片放稳了，下一片就能接上。`);
      return;
    }
    if (activeStep === 'decorate' && payload.type === 'decoration') {
      const decoration = decorations.find((item) => item.id === payload.id) || craftDecorations.find((item) => item.id === payload.id) || findDecoration(payload.id);
      if (!decoration || slot !== 'house' || !point) return;
      if (decoration.slot === 'craft' && placedCrafts.filter((piece) => piece.id === decoration.id).length >= 3) return;
      const nextPieces = decoration.slot === 'craft'
        ? [...placedPieces, { key: `${decoration.id}-${Date.now()}`, id: decoration.id, x: point.x, y: point.y, scale: 1 }]
        : [...placedPieces.filter((piece) => piece.id !== decoration.id), { key: decoration.id, id: decoration.id, x: point.x, y: point.y, scale: placedPieces.find((piece) => piece.id === decoration.id)?.scale || 1 }];
      const nextEvent = await persistWorkshop({ placedPieces: nextPieces, placedDecorations: decorationsFromPieces(nextPieces), placedCrafts: nextPieces.filter((piece) => findDecoration(piece.id)?.slot === 'craft'), decorationId: nextPieces[0]?.id || decoration.id });
      if (nextEvent) setCompanionLine(`${companionName}看了看你放下的${decoration.name}：就放在这里，屋子一下有了自己的性格。`);
    }
  };

  const movePiece = async (index, patch, persist) => {
    if (!patch || isComplete) return;
    const nextPieces = placedPieces.map((piece, pieceIndex) => pieceIndex === index ? { ...piece, ...patch } : piece);
    workshopRef.current = { ...workshopRef.current, placedPieces: nextPieces };
    setWorkshop(workshopRef.current);
    if (persist) await persistWorkshop({ placedPieces: nextPieces, placedDecorations: decorationsFromPieces(nextPieces), placedCrafts: nextPieces.filter((piece) => findDecoration(piece.id)?.slot === 'craft') });
  };

  const autoPlace = (payload) => {
    if (!payload || busy) return;
    if (activeStep === 'mix' && payload.type === 'ingredient') return place(payload, 'bowl');
    if (activeStep === 'build' && payload.type === 'part') { const part = WORKSHOP_ASSEMBLY_PARTS.find((item) => item.id === payload.id); if (part) return place(payload, part.slot); }
    if (activeStep === 'decorate' && payload.type === 'decoration') {
      const index = placedPieces.length;
      return place(payload, 'house', {
        x: 34 + (index % 4) * 11,
        y: 34 + (Math.floor(index / 4) % 3) * 15,
      });
    }
    return undefined;
  };

  const chooseCocoa = async (cocoaId) => {
    if (busy) return;
    const option = COCOA_OPTIONS.find((item) => item.id === cocoaId);
    const nextEvent = await persistWorkshop({ cocoaId });
    if (nextEvent && option) setCompanionLine(`${companionName}把${option.label}那杯留在你面前：今晚就喝这个。`);
    if (nextEvent && option) void requestCompanionLine({ step: 'cocoa', action: '选择热可可', detail: option.label });
  };

  const draftMemorySummary = async () => {
    const decorationNames = [...Object.values(placedDecorations), ...placedCrafts.map((piece) => piece.id)].map((id) => findDecoration(id)?.name).filter(Boolean).join('、');
    const cocoa = COCOA_OPTIONS.find((option) => option.id === workshop.cocoaId);
    setAiBusy(true); setMemoryAiError('');
    try {
      const memoryContent = await generateChristmasMemorySummary({ chatId: chat.id, chat, character, eventYear: CHRISTMAS_EVENT_YEAR, decorationNames, cocoaName: cocoa?.label, placedPartsCount: placedParts.length, placedIngredientsCount: placedIngredients.length });
      const fallback = buildChristmasMemoryFallback({ eventYear: CHRISTMAS_EVENT_YEAR, characterName: character.name, decorationId: Object.values(placedDecorations)[0] || workshop.decorationId, cocoaId: workshop.cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts });
      setMemoryDraft(memoryContent || fallback);
      if (!memoryContent) setMemoryAiError('AI 暂时没有回应，可以重roll。');
      return memoryContent || fallback;
    } finally { setAiBusy(false); }
  };

  const finishWorkshop = async (memoryContent) => {
    setBusy(true); setError('');
    try {
      const productionSummary = buildChristmasProductionSummary({ cocoaId: workshop.cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts });
      const nextEvent = await completeChristmasWorkshop({ chatId: chat.id, characterId: character.id, characterName: character.name, decorationId: Object.values(placedDecorations)[0] || workshop.decorationId, cocoaId: workshop.cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts, placedPieces, memoryContent, productionSummary });
      onChange(nextEvent); workshopRef.current = nextEvent.workshop; setWorkshop(nextEvent.workshop); setMemoryReview(false); setActiveStep('complete');
    } catch { setError('圣诞纪念暂时没有保存好，请再试一次。'); }
    finally { setBusy(false); }
  };

  const next = async () => {
    if (busy || isComplete || !canContinue) return;
    if (stepIndex === WORKSHOP_STEPS.length - 1) {
      setBusy(true); setError('');
      try {
        await draftMemorySummary();
        setMemoryReview(true);
      } catch { setError('圣诞纪念暂时没有保存好，请再试一次。'); }
      finally { setBusy(false); }
      return;
    }
    const nextStep = WORKSHOP_STEPS[stepIndex + 1].id;
    const nextEvent = await persistWorkshop({ step: nextStep, actions: { ...(workshop.actions || {}), [activeStep]: true } });
    if (nextEvent) {
      setActiveStep(nextStep);
      setCompanionLine(nextStep === 'build'
        ? `${companionName}把三片纸艺构件排成一行：先从前墙开始。`
        : nextStep === 'decorate'
          ? `${companionName}把小屋转过来：现在轮到你决定它住在哪里。`
          : `${companionName}捧起两只杯子：最后一步，选今晚的热可可。`);
      void requestCompanionLine({ step: nextStep, action: '完成制作阶段', detail: activeStep === 'mix' ? '面团已经揉好' : activeStep === 'build' ? '三块纸艺构件已经就位' : `${decorationCount} 件装饰已经放到小屋上` });
    }
  };

  const renderTray = () => {
    if (activeStep === 'mix') return ingredientItems.map((item) => <DragItem key={item.id} item={item} type="ingredient" disabled={busy || placedIngredients.includes(item.id)} onPick={autoPlace} onDrop={place} />);
    if (activeStep === 'build') return assemblyItems.map((item) => <DragItem key={item.id} item={item} type="part" disabled={busy || placedParts.includes(item.id)} onPick={autoPlace} onDrop={place} />);
    if (activeStep === 'decorate') {
      const craftUsed = (id) => placedPieces.filter((piece) => piece.id === id).length >= 3;
      return [...decorations, ...craftDecorations].map((item) => <DragItem key={item.id} item={item} type="decoration" disabled={busy || (item.slot === 'craft' && craftUsed(item.id))} onPick={autoPlace} onDrop={place} />);
    }
    return null;
  };
  const trayItems = renderTray();
  const doneCount = isComplete ? 4 : WORKSHOP_STEPS.filter((_, index) => index < stepIndex).length;

  return <section className="christmas-workshop">
    <div className="christmas-workshop__sky" aria-hidden="true" />
    <div className="christmas-workshop__moon" aria-hidden="true" />
    <div className="christmas-workshop__snow" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
    <svg className="christmas-workshop__garland" aria-hidden="true"><defs><pattern id="workshopGarlandA" width="120" height="60" patternUnits="userSpaceOnUse"><path d="M0 4Q60 44 120 4" fill="none" stroke="#5b4a73" strokeWidth="2" /><circle cx="30" cy="26" r="6" fill="#ff6b7d" /><circle cx="90" cy="26" r="6" fill="#6fd6a6" /></pattern><pattern id="workshopGarlandB" width="120" height="60" patternUnits="userSpaceOnUse"><circle cx="60" cy="31" r="6" fill="#ffd24d" /></pattern></defs><rect className="ga" width="100%" height="60" fill="url(#workshopGarlandA)" /><rect className="gb" width="100%" height="60" fill="url(#workshopGarlandB)" /></svg>

    <div className="christmas-workshop__inner">
      <div className="christmas-workshop__mast"><span>圣诞特刊</span><b>冬夜手作</b><span>{chat.title || character.name || '两位'}</span></div>
      <header className="christmas-workshop__hero">
        <div>
          <button className="christmas-workshop__back" type="button" onClick={onBack}><ArrowLeft size={16} /> 返回倒数日历</button>
          <h1>把一间小屋，<br />亲手搭出来</h1>
          <p>倒数日历收集到的材料，现在都放在你们的工作台上。拖动它们，看看小屋怎样从一张纸变成一个有灯的地方。</p>
        </div>
        <svg className="christmas-workshop__house-mark" viewBox="0 0 170 140" aria-hidden="true"><path d="M20 128H150V70H20ZM12 74L85 16L158 74" fill="none" stroke="#fff3e4" strokeWidth="3" strokeDasharray="6 7" strokeLinejoin="round" strokeLinecap="round" /><rect x="38" y="86" width="30" height="30" rx="6" fill="#ffc65c" /><path d="M96 128V104a14 14 0 0 1 28 0V128" fill="none" stroke="#fff3e4" strokeWidth="3" strokeDasharray="6 7" /></svg>
      </header>

      <nav className="christmas-workshop__progress" style={{ '--p': doneCount / 4 }} aria-label="制作进度">
        {WORKSHOP_STEPS.map((step, index) => <button key={step.id} type="button" className={index === stepIndex && !isComplete ? 'is-active' : index < stepIndex || isComplete ? 'is-done' : ''} onClick={() => !isComplete && index <= stepIndex && setActiveStep(step.id)} disabled={isComplete || index > stepIndex}><b>{index + 1}</b><span>{step.label}</span></button>)}
      </nav>

      {!isComplete && <div className="christmas-workshop__paper-wrap">
        <i className="christmas-workshop__tape christmas-workshop__tape--l" aria-hidden="true" />
        <i className="christmas-workshop__tape christmas-workshop__tape--r" aria-hidden="true" />
        <div className="christmas-workshop__paper">
          <h2 className="christmas-workshop__step-title"><span className="christmas-workshop__sn">第{stepIndex + 1}步</span>{currentStep.title}</h2>
          <p className="christmas-workshop__hint">{STEP_HINTS[activeStep]}</p>
          <p className="christmas-workshop__companion" aria-live="polite"><b>{companionName}</b><span>{aiBusy ? '正在想一句合适的话……' : companionLine}</span>{aiError && <button type="button" onClick={() => requestCompanionLine(aiPromptContext)} disabled={aiBusy}>重roll</button>}</p>
          <p className="christmas-workshop__note">{STEP_NOTES[activeStep]}</p>
          {memoryReview && <section className="christmas-workshop__memory-review" aria-label="圣诞记忆预览">
            <div className="christmas-workshop__memory-window" aria-hidden="true"><span className="christmas-workshop__memory-snow christmas-workshop__memory-snow--far" /><span className="christmas-workshop__memory-snow christmas-workshop__memory-snow--near" /><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-finished.png`)} decoding="async" alt="" /></div>
            <span className="christmas-workshop__memory-kicker">先看一眼这段记忆</span>
            <h3>这是准备写进你们共同记忆的内容</h3>
            <p>AI 先整理了一版，你可以直接修改。只有点击保存后，才会写入角色记忆。</p>
            {memoryAiError && <p className="christmas-workshop__memory-error" role="status">{memoryAiError}</p>}
            <div className="christmas-workshop__memory-facts"><span>制作摘要</span><p>{productionSummary}</p></div>
            <textarea value={memoryDraft} onChange={(event) => setMemoryDraft(event.target.value)} rows={7} aria-label="可编辑的圣诞记忆" />
            <div className="christmas-workshop__memory-actions">
              <button type="button" onClick={() => setMemoryReview(false)} disabled={busy}>回到热可可</button>
              <button type="button" onClick={draftMemorySummary} disabled={busy || aiBusy}>重roll</button>
              <button type="button" className="is-primary" onClick={() => finishWorkshop(memoryDraft.trim())} disabled={busy || !memoryDraft.trim()}>{busy ? '正在保存……' : '保存这段记忆'}</button>
            </div>
          </section>}
          {!memoryReview && <div className="christmas-workshop__workspace">
            {activeStep === 'cocoa'
              ? <div className="christmas-workshop__studio christmas-workshop__studio--cocoa"><div className="christmas-workshop__cocoa"><HousePortrait placedPieces={placedPieces} /><div className="christmas-workshop__cocoa-panel"><p className="christmas-workshop__cocoa-intro">小屋已经挂好了。选一样小料，作为今晚的收尾。</p><div className="christmas-workshop__cocoa-grid">{COCOA_OPTIONS.map((option) => <button key={option.id} type="button" className={`christmas-workshop__cocoa-card${workshop.cocoaId === option.id ? ' is-selected' : ''}`} onClick={() => chooseCocoa(option.id)}><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${option.assetPath}`)} decoding="async" loading="lazy" alt="" /><span>{option.label}</span></button>)}</div></div></div></div>
              : <ChristmasWorkshopCanvas step={activeStep} placedIngredients={placedIngredients} placedParts={placedParts} placedPieces={placedPieces} assemblyParts={WORKSHOP_ASSEMBLY_PARTS} onDrop={place} onMove={movePiece} />}
            <aside className="christmas-workshop__tray">
              <div className="christmas-workshop__tray-head"><div><strong>{activeStep === 'mix' ? '原料托盘' : activeStep === 'build' ? '纸艺构件' : activeStep === 'decorate' ? '装饰抽屉' : '制作收尾'}</strong><small>{activeStep === 'mix' ? '拖进红碗，合成面团' : activeStep === 'build' ? '拖到小屋上对应的槽位' : activeStep === 'decorate' ? '拖到小屋上；也可以点击后用方向键微调' : '选择今晚的味道'}</small></div><span className="christmas-workshop__tray-count">{activeStep === 'mix' ? `${placedIngredients.length}/5` : activeStep === 'build' ? `${placedParts.length}/3` : activeStep === 'decorate' ? decorationCount : workshop.cocoaId ? '已选' : '—'}</span></div>
              {trayItems}
              {activeStep === 'mix' && missingIngredients.length > 0 && <div className="christmas-workshop__tray-empty">还缺少：{missingIngredients.map((id) => INGREDIENT_NAMES[id]).join('、')}<br />回到倒数日历继续收集</div>}
              {activeStep !== 'mix' && !trayItems?.length && <div className="christmas-workshop__tray-empty">还没有可用材料。<br />先回到倒数日历打开纸包。</div>}
            </aside>
          </div>
          }
          {!memoryReview && <div className="christmas-workshop__bottom">
            <div className="christmas-workshop__bar" aria-hidden="true"><i style={{ width: `${Math.round(progressValue * 100)}%` }} /></div>
            <span className="christmas-workshop__instruction">{progressCount}</span>
            <button className={`christmas-workshop__next${canContinue ? ' rdy' : ''}`} type="button" onClick={next} disabled={busy || !canContinue}>{busy ? '正在保存……' : NEXT_LABELS[activeStep]}</button>
          </div>}
          {error && <div className="christmas-error" role="status">{error}</div>}
        </div>
      </div>}

      {isComplete && <div className="christmas-workshop__completion">
        <div>
          <strong>你们的小屋完成了</strong>
          <span>{decorationCount ? `屋顶、窗户、门边和院子上，一共留下了 ${decorationCount} 件你们自己放上去的装饰。` : '这次保留了小屋最简单、最温暖的样子。'}</span>
          <span>热可可：{COCOA_OPTIONS.find((option) => option.id === workshop.cocoaId)?.label || '棉花糖'}</span>
          <span>{event.memoryId ? '这段共同经历也已经写入角色记忆。' : '圣诞纪念正在整理。'}</span>
        </div>
        <div className="workshop-house-stage workshop-house-stage--decorate workshop-house-stage--preview" aria-label="完成的姜饼屋">
          <HousePortrait placedPieces={placedPieces} />
        </div>
      </div>}

      <footer className="christmas-workshop__hills">
        <svg viewBox="0 0 1200 150" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70Q220 10 460 56T900 44T1200 36V150H0Z" fill="#9b84b3" /><path d="M0 100Q260 52 560 92T1200 80V150H0Z" fill="#fff3e4" /></svg>
        <p>两个人，一间小屋，一杯热可可。</p>
      </footer>
    </div>
  </section>;
}
