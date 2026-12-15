import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Coffee, Home, LockKeyhole } from 'lucide-react';
import { CHRISTMAS_ASSET_ROOT, COCOA_OPTIONS, WORKSHOP_STEPS } from './christmasConstants';
import { saveWorkshopChoice } from './christmasService';

const availableDecorations = (event) => event.collectedGifts.filter(({ giftId }) => ['roof-icing', 'fairy-lights', 'special-gift'].includes(giftId));

export default function ChristmasWorkshop({ chat, character, event, onBack, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState(event.workshop?.step === 'calendar' ? 'mix' : event.workshop?.step || 'mix');
  const [decorationId, setDecorationId] = useState(event.workshop?.decorationId || availableDecorations(event)[0]?.giftId || 'roof-icing');
  const [cocoaId, setCocoaId] = useState(event.workshop?.cocoaId || 'marshmallow');
  const stepIndex = Math.max(0, WORKSHOP_STEPS.findIndex((step) => step.id === activeStep));
  const decorations = useMemo(() => availableDecorations(event), [event]);
  const save = async (patch) => {
    setBusy(true); setError('');
    try { onChange(await saveWorkshopChoice({ chatId: chat.id, characterId: character.id, patch })); }
    catch { setError('这一小步暂时没有保存好，请再试一次。'); }
    finally { setBusy(false); }
  };
  const next = async () => {
    const nextStep = WORKSHOP_STEPS[Math.min(stepIndex + 1, WORKSHOP_STEPS.length - 1)].id;
    await save({ currentStep: nextStep, completedSteps: Array.from(new Set([...event.completedSteps, activeStep])), workshop: { step: nextStep, decorationId, cocoaId } });
    setActiveStep(nextStep);
  };
  return <section className="christmas-panel__content christmas-workshop">
    <button className="christmas-panel__back" type="button" onClick={onBack}><ArrowLeft size={16} /> 返回倒数日历</button>
    <div className="christmas-workshop__heading"><div><div className="christmas-panel__eyebrow">平安夜小厨房</div><h2 className="christmas-panel__title">和 {character.name || 'TA'} 一起做姜饼屋</h2><p>{chat.title || '这个聊天窗口'} · 每一步都会自动保存</p></div><Home size={28} strokeWidth={1.5} /></div>
    <div className="christmas-workshop__steps" aria-label="制作进度">{WORKSHOP_STEPS.map((step, index) => <button key={step.id} type="button" className={index === stepIndex ? 'is-active' : index < stepIndex ? 'is-done' : ''} onClick={() => index <= stepIndex && setActiveStep(step.id)} disabled={index > stepIndex}><span>{index < stepIndex ? <Check size={13} /> : index > stepIndex ? <LockKeyhole size={12} /> : index + 1}</span>{step.label}</button>)}</div>
    <div className="christmas-workshop__scene"><img src={`${CHRISTMAS_ASSET_ROOT}/01-house/${stepIndex >= 2 ? 'gingerbread-house-finished.png' : 'gingerbread-house-base.png'}`} alt="姜饼屋" /><div className="christmas-workshop__note"><strong>{WORKSHOP_STEPS[stepIndex].title}</strong><span>{WORKSHOP_STEPS[stepIndex].copy}</span></div></div>
    {activeStep === 'decorate' && <div className="christmas-choice-grid">{decorations.length ? decorations.map((item) => <button key={item.giftId} type="button" className={decorationId === item.giftId ? 'is-selected' : ''} onClick={() => setDecorationId(item.giftId)}><img src={`${CHRISTMAS_ASSET_ROOT}/${item.assetPath}`} alt="" /><span>{item.name}</span></button>) : <div className="christmas-empty-state">再收几件装饰，小屋就能亮起来了。</div>}</div>}
    {activeStep === 'cocoa' && <div className="christmas-choice-grid">{COCOA_OPTIONS.map((option) => <button key={option.id} type="button" className={cocoaId === option.id ? 'is-selected' : ''} onClick={() => setCocoaId(option.id)}><img src={`${CHRISTMAS_ASSET_ROOT}/${option.assetPath}`} alt="" /><span>{option.label}</span></button>)}</div>}
    {activeStep === 'mix' && <div className="christmas-workshop__materials">已收集 {event.collectedGifts.length} 件材料。面团会记住每一份等待。</div>}
    {error && <div className="christmas-error" role="status">{error}</div>}
    <button className="christmas-workshop__next" type="button" onClick={next} disabled={busy || (activeStep === 'decorate' && !decorations.length)}>{busy ? '正在保存…' : stepIndex === WORKSHOP_STEPS.length - 1 ? <><Coffee size={16} /> 保存这杯热可可</> : '完成这一步，继续'}</button>
  </section>;
}
