import { optimizedStaticImageUrl } from '../../utils/optimizedStaticImage';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Coffee, Home, LockKeyhole } from 'lucide-react';
import { CHRISTMAS_ASSET_ROOT, COCOA_OPTIONS, findDecoration, WORKSHOP_STEPS } from './christmasConstants';
import { completeChristmasWorkshop, saveWorkshopChoice } from './christmasService';

const availableDecorations = (event) => event.collectedGifts
  .map((gift) => findDecoration(gift.decorationId) || findDecoration(gift.giftId))
  .filter(Boolean)
  .filter((item, index, items) => items.findIndex((candidate) => candidate.id === item.id) === index);

export default function ChristmasWorkshop({ chat, character, event, onBack, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState(event.workshop?.step === 'calendar' ? 'mix' : event.workshop?.step || 'mix');
  const [decorationId, setDecorationId] = useState(event.workshop?.decorationId || availableDecorations(event)[0]?.id || null);
  const [cocoaId, setCocoaId] = useState(event.workshop?.cocoaId || null);
  const [actions, setActions] = useState(event.workshop?.actions || {});
  const isComplete = activeStep === 'complete' || event.workshop?.step === 'complete';
  const stepIndex = isComplete ? WORKSHOP_STEPS.length - 1 : Math.max(0, WORKSHOP_STEPS.findIndex((step) => step.id === activeStep));
  const decorations = useMemo(() => availableDecorations(event), [event]);
  const selectedDecoration = findDecoration(decorationId);
  const stepActionDone = Boolean(actions[activeStep]);
  useEffect(() => setActions(event.workshop?.actions || {}), [event.workshop]);
  const save = async (patch) => {
    setBusy(true); setError('');
    try {
      const nextEvent = await saveWorkshopChoice({ chatId: chat.id, characterId: character.id, patch });
      onChange(nextEvent);
      return nextEvent;
    }
    catch { setError('这一小步暂时没有保存好，请再试一次。'); return null; }
    finally { setBusy(false); }
  };
  const completeAction = async () => {
    if (isComplete || stepActionDone) return;
    const nextActions = { ...actions, [activeStep]: true };
    const nextEvent = await save({ workshop: { step: activeStep, decorationId, cocoaId, actions: nextActions } });
    if (!nextEvent) return;
    setActions(nextActions);
  };
  const next = async () => {
    if (isComplete) return;
    const completedSteps = Array.from(new Set([...event.completedSteps, activeStep]));
    if (stepIndex === WORKSHOP_STEPS.length - 1) {
      setBusy(true); setError('');
      try {
        onChange(await completeChristmasWorkshop({ chatId: chat.id, characterId: character.id, characterName: character.name, decorationId, cocoaId }));
      } catch {
        setError('圣诞纪念暂时没有保存好，请再试一次。');
        setBusy(false);
        return;
      }
      setBusy(false);
      setActiveStep('complete');
      return;
    }
    const nextStep = WORKSHOP_STEPS[stepIndex + 1].id;
    const nextEvent = await save({ currentStep: nextStep, completedSteps, workshop: { step: nextStep, decorationId, cocoaId, actions } });
    if (!nextEvent) return;
    setActiveStep(nextStep);
  };
  return <section className="christmas-panel__content christmas-workshop">
    <button className="christmas-panel__back" type="button" onClick={onBack}><ArrowLeft size={16} /> 返回倒数日历</button>
    <div className="christmas-workshop__heading"><div><div className="christmas-panel__eyebrow">平安夜小厨房</div><h2 className="christmas-panel__title">和 {character.name || 'TA'} 一起做姜饼屋</h2><p>{chat.title || '这个聊天窗口'} · 每一步都会自动保存</p></div><Home size={28} strokeWidth={1.5} /></div>
    <div className="christmas-workshop__steps" aria-label="制作进度">{WORKSHOP_STEPS.map((step, index) => <button key={step.id} type="button" className={index === stepIndex && !isComplete ? 'is-active' : index < stepIndex || isComplete ? 'is-done' : ''} onClick={() => !isComplete && index <= stepIndex && setActiveStep(step.id)} disabled={isComplete || index > stepIndex}><span>{index < stepIndex || isComplete ? <Check size={13} /> : index > stepIndex ? <LockKeyhole size={12} /> : index + 1}</span>{step.label}</button>)}</div>
    <div className="christmas-workshop__scene"><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/${isComplete || stepIndex >= 2 ? 'gingerbread-house-finished.png' : 'gingerbread-house-base.png'}`)} decoding="async" alt="姜饼屋" /><div className="christmas-workshop__note"><strong>{isComplete ? '你们的小屋完成了' : WORKSHOP_STEPS[stepIndex].title}</strong><span>{isComplete ? '它不需要完全笔直或完全对称，只要是你们一起做出来的，就已经很特别。' : WORKSHOP_STEPS[stepIndex].copy}</span></div></div>
    {isComplete && <div className="christmas-workshop__completion"><div><strong>圣诞小屋已保存</strong><span>{selectedDecoration ? `门边留下了「${selectedDecoration.name}」` : '这次先保留了最简单、最温暖的样子'}</span><span>热可可：{COCOA_OPTIONS.find((option) => option.id === cocoaId)?.label || '棉花糖'}</span><span>{event.memoryId ? '这段共同经历也已经写入角色记忆。' : '圣诞纪念正在整理。'}</span></div>{selectedDecoration && <img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${selectedDecoration.assetPath}`)} decoding="async" loading="lazy" alt={selectedDecoration.name} />}</div>}
    {!isComplete && activeStep === 'decorate' && <div className="christmas-choice-grid">{decorations.length ? decorations.map((item) => <button key={item.id} type="button" className={decorationId === item.id ? 'is-selected' : ''} onClick={() => setDecorationId(item.id)}><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${item.assetPath}`)} decoding="async" loading="lazy" alt="" /><span>{item.name}</span></button>) : <div className="christmas-empty-state">这次没有额外装饰也没关系，可以用基础糖霜完成小屋。</div>}</div>}
    {!isComplete && activeStep === 'cocoa' && <div className="christmas-choice-grid">{COCOA_OPTIONS.map((option) => <button key={option.id} type="button" className={cocoaId === option.id ? 'is-selected' : ''} onClick={() => setCocoaId(option.id)}><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${option.assetPath}`)} decoding="async" loading="lazy" alt="" /><span>{option.label}</span></button>)}</div>}
    {!isComplete && activeStep === 'mix' && <div className="christmas-workshop__materials"><strong>已收集 {event.collectedGifts.length} 件材料</strong><span>缺少的材料不会阻止制作，完整收集会带来更多装饰选择。</span><button type="button" className="christmas-workshop__action" onClick={completeAction} disabled={busy}>{stepActionDone ? '面团已经揉好了' : '把材料倒进搅拌碗'}</button></div>}
    {!isComplete && activeStep === 'build' && <div className="christmas-workshop__materials"><strong>墙面和屋顶已经准备好</strong><span>把模板、烤盘和擀面杖留下的痕迹，慢慢拼成一间能亮灯的小屋。</span><button type="button" className="christmas-workshop__action" onClick={completeAction} disabled={busy}>{stepActionDone ? '小屋已经站起来了' : '把墙面和屋顶拼起来'}</button></div>}
    {error && <div className="christmas-error" role="status">{error}</div>}
    {!isComplete && <button className="christmas-workshop__next" type="button" onClick={next} disabled={busy || ((activeStep === 'mix' || activeStep === 'build') && !stepActionDone) || (activeStep === 'cocoa' && !cocoaId)}>{busy ? '正在保存…' : stepIndex === WORKSHOP_STEPS.length - 1 ? <><Coffee size={16} /> 保存这杯热可可</> : '完成这一步，继续'}</button>}
  </section>;
}
