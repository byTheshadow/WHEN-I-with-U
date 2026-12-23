import { optimizedStaticImageUrl } from '../../utils/optimizedStaticImage';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Gift, Maximize2, Minimize2, X } from 'lucide-react';
import ChristmasWorkshop from './ChristmasWorkshopV2';
import { KitchenGarland, KitchenHills, KitchenJar, KitchenLights } from './christmasKitchenDecor';
import { CHRISTMAS_ADVENT_SRC, CHRISTMAS_ASSET_ROOT, CHRISTMAS_GIFTS, getEventPhase, getGiftState } from './christmasConstants';
import { claimChristmasGift, ensureChristmasEvent, listChristmasChats } from './christmasService';
import './christmas.css';
import './christmas-overrides.css';
import './christmas-kitchen.css';

const getEntrySummary = (phase, now = new Date()) => {
  if (phase === 'production') return { countdown: '平安夜制作已开启', status: '今晚一起搭起姜饼屋' };
  if (phase === 'after-event') return { countdown: '圣诞回忆已保存', status: '可以继续查看你们的小屋' };
  const days = Math.max(0, 24 - now.getDate());
  return { countdown: `距离平安夜还有 ${days} 天`, status: '今日纸包按日期解锁' };
};

export default function ChristmasActivityEntry() {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [event, setEvent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stageExpanded, setStageExpanded] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    listChristmasChats().then((items) => active && setOptions(items)).catch(() => active && setError('聊天窗口暂时没有整理好。'));
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const previousScrollY = window.scrollY;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      window.scrollTo(0, previousScrollY);
    };
  }, [open]);

  useEffect(() => {
    const refresh = (eventMessage) => {
      if (!selected || !eventMessage.detail) return;
      if (Number(eventMessage.detail.chatId) !== Number(selected.chat.id)) return;
      ensureChristmasEvent({ chatId: selected.chat.id, characterId: selected.character.id }).then(setEvent);
    };
    window.addEventListener('christmas-event-updated', refresh);
    return () => window.removeEventListener('christmas-event-updated', refresh);
  }, [selected]);

  const choose = async (item) => { setBusy(true); setError(''); setSelected(item); try { setEvent(await ensureChristmasEvent({ chatId: item.chat.id, characterId: item.character.id })); } catch { setError('活动存档暂时没有打开。'); } finally { setBusy(false); } };
  const close = () => { setStageExpanded(false); setOpen(false); setSelected(null); setEvent(null); setError(''); };
  const phase = getEventPhase();
  if (phase === 'before-start') return null;
  const entrySummary = getEntrySummary(phase);
  return <>
    <button type="button" className="christmas-entry" onClick={() => setOpen(true)} aria-label="打开和你一起过圣诞活动">
      <span className="christmas-entry__lights" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
      <span className="christmas-entry__copy">
        <span className="christmas-entry__kicker">WINTER KITCHEN · 10 DAYS</span>
        <strong>和你一起过圣诞</strong>
        <small>每天打开一扇小门，慢慢把姜饼屋准备好</small>
        <span className="christmas-entry__meta"><span>{entrySummary.countdown}</span><span>{entrySummary.status}</span></span>
        <span className="christmas-entry__cta">打开倒数日历 <ArrowRight size={15} /></span>
      </span>
      <span className="christmas-entry__scene" aria-hidden="true">
        <span className="christmas-entry__moon" />
        <span className="christmas-entry__snowbank" />
        <img className="christmas-entry__tree christmas-entry__tree--back" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/04-decorations/little-tree.png`)} decoding="async" alt="" />
        <img className="christmas-entry__house" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-finished.png`)} decoding="async" alt="" />
        <img className="christmas-entry__tree christmas-entry__tree--front" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/04-decorations/little-tree.png`)} decoding="async" alt="" />
        <img className="christmas-entry__gift" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/06-event-ui/daily-gift.png`)} decoding="async" alt="" />
      </span>
    </button>
    {open && createPortal(
      <div
        className={`christmas-modal christmas-modal--page${stageExpanded ? ' christmas-modal--stage-expanded' : ''}${selected && event ? ' christmas-modal--calendar' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="圣诞活动"
        onMouseDown={(e) => { if (stageExpanded) return; if (e.target === e.currentTarget) close(); }}
      >
        <div className="christmas-panel">
          <button type="button" className="christmas-panel__close" onClick={close} aria-label="关闭活动"><X size={18} /></button>
          {selected && event
            ? <ChristmasCalendar selected={selected} event={event} busy={busy} error={error} stageExpanded={stageExpanded} onStageExpandedChange={setStageExpanded} onBack={() => { setStageExpanded(false); setSelected(null); setEvent(null); }} onEventChange={setEvent} />
            : <ChatPicker options={options} busy={busy} error={error} onSelect={choose} />}
        </div>
      </div>,
      document.body,
    )}
  </>;
}

function ChatPicker({ options, busy, error, onSelect }) {
  return <section className="christmas-panel__content christmas-picker">
    <div className="christmas-picker__intro">
      <div>
        <div className="christmas-panel__eyebrow">先选一个聊天窗口</div>
        <h2 className="christmas-panel__title">和谁一起准备圣诞？</h2>
        <p className="christmas-panel__description">每个聊天窗口都有自己的材料盒，做出来的小屋也只属于你们。</p>
      </div>
      <div className="christmas-picker__stamp" aria-hidden="true"><Gift size={22} /><span>10<br />扇小门</span></div>
    </div>
    <div className="christmas-picker__scene" aria-hidden="true">
      <img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-finished.png`)} decoding="async" alt="" />
      <span className="christmas-picker__scene-copy">先选一扇属于你们的<br />小小厨房门</span>
    </div>
    {busy ? <div className="christmas-empty-state">正在整理聊天窗口……</div> : options.length ? <div className="christmas-chat-list">{options.map(({ chat, character }) => <button key={`${chat.id}-${character.id}`} type="button" onClick={() => onSelect({ chat, character })}><span className="christmas-chat-list__avatar">{character.avatar ? <img src={character.avatar} alt="" /> : <Gift size={18} />}</span><span><strong>{character.name || '未命名角色'}</strong><small>{chat.title || '聊天窗口'}</small></span><ArrowRight size={16} /></button>)}</div> : <div className="christmas-empty-state">还没有可以参加活动的聊天窗口。</div>}
    {error && <div className="christmas-error">{error}</div>}
  </section>;
}

function ChristmasCalendar({ selected, event, busy, error, stageExpanded, onStageExpandedChange, onBack, onEventChange }) {
  const [opening, setOpening] = useState(null);
  const [showWorkshop, setShowWorkshop] = useState(event.workshop?.step && event.workshop.step !== 'calendar');
  const adventFrame = useRef(null);
  const productionUnlocked = getEventPhase() === 'production' || getEventPhase() === 'after-event';
  const syncAdvent = () => {
    const target = adventFrame.current?.contentWindow;
    if (!target) return;
    event.claimedDays.forEach((day) => {
      const slot = CHRISTMAS_GIFTS.findIndex((gift) => gift.day === Number(day)) + 1;
      if (slot > 0) target.postMessage({ type: 'christmas-advent-set-door', door: slot, open: true }, '*');
    });
  };
  const closeAdventDoor = (slot) => adventFrame.current?.contentWindow?.postMessage({ type: 'christmas-advent-set-door', door: slot, open: false }, '*');
  const openGift = async (gift) => { setOpening(gift.day); try { onEventChange(await claimChristmasGift({ chatId: selected.chat.id, characterId: selected.character.id, day: gift.day })); } catch { closeAdventDoor(CHRISTMAS_GIFTS.findIndex((item) => item.day === gift.day) + 1); } finally { setOpening(null); } };

  useEffect(() => {
    const onAdventMessage = (eventMessage) => {
      if (eventMessage.source !== adventFrame.current?.contentWindow) return;
      const data = eventMessage.data;
      if (!data || data.type !== 'christmas-advent-door') return;
      const slot = Number(data.door);
      const gift = CHRISTMAS_GIFTS[slot - 1];
      if (!gift) return;
      const state = getGiftState(gift.day, event);
      if (state === 'available') openGift(gift);
      else if (state === 'locked') closeAdventDoor(slot);
      else if (state === 'claimed' && !data.open) syncAdvent();
    };
    window.addEventListener('message', onAdventMessage);
    return () => window.removeEventListener('message', onAdventMessage);
  }, [event, selected]);

  useEffect(() => {
    const timer = window.setTimeout(syncAdvent, 120);
    return () => window.clearTimeout(timer);
  }, [event]);

  useEffect(() => {
    if (!stageExpanded) return undefined;
    const onKey = (keyEvent) => {
      if (keyEvent.key === 'Escape') onStageExpandedChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stageExpanded, onStageExpandedChange]);


  if (showWorkshop) return <ChristmasWorkshop chat={selected.chat} character={selected.character} event={event} onBack={() => setShowWorkshop(false)} onChange={onEventChange} />;
  const openable = CHRISTMAS_GIFTS.find((gift) => getGiftState(gift.day, event) === 'available');
  const lastGift = event.collectedGifts[event.collectedGifts.length - 1];
  const shelfDetail = openable
    ? `${openable.day} 日 · ${openable.name}`
    : lastGift
      ? `${lastGift.day} 日 · ${lastGift.name}`
      : '今天还没有轮到打开';
  const companionLine = event.collectedGifts.length
    ? '很好。小屋的材料已经开始落进托盘了。'
    : '打开以后，把它放到材料托盘里，好吗？';
  const claimedByDay = new Map(event.collectedGifts.map((item) => [Number(item.day), item]));
  return (
    <section className={`christmas-panel__content christmas-calendar christmas-calendar--kitchen${stageExpanded ? ' christmas-calendar--stage-expanded' : ''}`}>
      <header className="christmas-wk-hero">
        <i className="christmas-wk-stars" aria-hidden="true" />
        <span className="christmas-wk-moon" aria-hidden="true" />
        <KitchenLights />
        <div className="christmas-wk-wrap">
          <div className="christmas-wk-bar">
            <button className="christmas-panel__back" type="button" onClick={onBack}><ArrowLeft size={16} /> 返回聊天窗口</button>
          </div>
          <div className="christmas-wk-copy">
            <span className="christmas-wk-tag">冬日小厨房 · 十扇门是 12 月 15 日至 24 日</span>
            <h1 className="christmas-wk-serif christmas-wk-title">今晚先打开一扇小门</h1>
            <p className="christmas-wk-lead">十个小纸包放在姜饼屋前。每天只打开属于今天的那一扇，等材料凑齐，我们就在平安夜把小屋搭起来。</p>
          </div>
        </div>
        <KitchenHills />
      </header>
      <KitchenGarland />
      <div className="christmas-wk-wrap">
        <section className="christmas-wk-shelf">
          <div className="christmas-wk-jar christmas-wk-jar--big"><KitchenJar filled={event.collectedGifts.length > 0} /></div>
          <div className="christmas-wk-jar"><KitchenJar /></div>
          <div className="christmas-wk-jar"><KitchenJar /></div>
          <div className="christmas-wk-tagk">
            <small>{openable ? '今日的纸包' : '材料进度'}</small>
            <b className="christmas-wk-serif">{shelfDetail}</b>
          </div>
          <div className="christmas-wk-plank" aria-hidden="true" />
        </section>
      </div>
      <section className="christmas-win" aria-label="窗边的倒数日历">
        <div className="christmas-win__rod" aria-hidden="true" />
        <div className="christmas-win__cur christmas-win__cur--l" aria-hidden="true" />
        <div className="christmas-win__frame">
          <div className="christmas-win__pane">
            <div className={`christmas-advent-stage${stageExpanded ? ' is-expanded' : ''}`}>
              <iframe
                ref={adventFrame}
                title="圣诞倒数日历纸艺场景"
                src={CHRISTMAS_ADVENT_SRC}
                onLoad={syncAdvent}
                aria-busy={Boolean(opening || busy)}
              />
            </div>
          </div>
        </div>
        <div className="christmas-win__cur christmas-win__cur--r" aria-hidden="true" />
        <div className="christmas-win__sill" aria-hidden="true" />
        <div className="christmas-win__fsrow">
          <button
            type="button"
            className="christmas-stage-expand"
            onClick={() => onStageExpandedChange(!stageExpanded)}
            aria-pressed={stageExpanded}
            aria-label={stageExpanded ? '收回日历' : '把日历铺满画面'}
          >
            {stageExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {stageExpanded ? '收回' : '铺满画面'}
          </button>
        </div>
      </section>
      <div className="christmas-advent-companion">
        <div className="christmas-calendar__companion-avatar">{selected.character.avatar ? <img src={selected.character.avatar} alt="" /> : <Gift size={22} />}</div>
        <div>
          <strong>{selected.character.name || 'TA'} 在厨房里等你</strong>
          <p>{companionLine}</p>
        </div>
      </div>
      <section className="christmas-wk-counter">
        <section className="christmas-advent-tray" aria-label="材料托盘">
          <div className="christmas-wk-pan-in">
            <h2>材料托盘</h2>
            <div className="christmas-wk-spots">
              {CHRISTMAS_GIFTS.map((gift) => {
                const claimed = claimedByDay.get(gift.day);
                return (
                  <div key={gift.day} className={`christmas-wk-spot${claimed ? ' is-on' : ''}`}>
                    {claimed ? <img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${claimed.decorationAssetPath || claimed.assetPath}`)} decoding="async" loading="lazy" alt={claimed.decorationName || claimed.name} /> : null}
                  </div>
                );
              })}
            </div>
            {productionUnlocked && event.collectedGifts.length > 0 && (
              <button type="button" className="christmas-advent-bake" onClick={() => setShowWorkshop(true)}>
                进入姜饼屋制作 <ArrowRight size={15} />
              </button>
            )}
          </div>
        </section>
      </section>
      <p className="christmas-wk-hint">轻触窗里的一扇门。未来日期仍然封存，不会提前看见礼物。</p>
      {error && <div className="christmas-error">{error}</div>}
    </section>
  );
}
