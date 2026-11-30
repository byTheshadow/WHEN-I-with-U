// src/apps/messages/abebe/AbebeAwayLogDrawer.jsx
//
// 角色的玩偶阿贝贝 —— 独处记录小票机抽屉组件：
//   - 热敏小票机头部（带 LED 指示灯与张数统计）
//   - 每条独处记录以带锯齿底边与条形码的热敏小票渲染（含编号、时间、天气、角色动作、玩偶遭遇状态、未发出的独白）
//   - 点击"打印一条新记录"：调用 AI 实时生成一条贴合角色性格的独处小票，并以打印步进动画吐出
//   - 点击"撕掉全部小票"：带 3.2 秒倒计时进度条的内联二次确认 + 取消按钮，确认后播放逐张撕纸动画并清空数据库
//   - 严格遵循零 Emoji 规范，未读指示圆点使用纯 CSS 渲染

import React, { useEffect, useRef, useState } from 'react';
import { AbebeBtn, AbebeIcon, buzz } from './AbebeArtParts';

const Receipt = ({ log, no, characterName, dollName }) => (
  <article className="rc">
    {log.fresh && <span className="rc-new">NEW</span>}
    <div className="rc-head">
      <b>
        {characterName} 与 {dollName}
      </b>
      <span>独处记录</span>
    </div>
    <div className="rc-dash" />
    <div className="rc-kv">
      <span>编号</span>
      <span>NO.{String(no).padStart(4, '0')}</span>
    </div>
    <div className="rc-kv">
      <span>时间</span>
      <span>{log.timeLabel || log.time || '刚刚'}</span>
    </div>
    <div className="rc-kv">
      <span>天气</span>
      <span>
        <AbebeIcon n={log.wIcon || 'Sun'} size={12} />
        {log.weather || '晴'}
      </span>
    </div>
    <div className="rc-dash" />
    <div className="rc-sec">
      <span className="rc-label">动作</span>
      <p>{log.action}</p>
    </div>
    <div className="rc-sec">
      <span className="rc-label">玩偶状态</span>
      <p>{log.dollStatus || log.doll}</p>
    </div>
    <div className="rc-dash" />
    <div className="rc-mono">
      <span className="rc-label">独白 · 没有发出去</span>
      <p>{log.monologue || log.mono}</p>
    </div>
    <div className="rc-foot">
      <span className="barcode" aria-hidden="true" />
      <span className={`rc-state ${log.unread ? 'unread' : ''}`}>
        {log.unread && <i className="rc-unread-dot" aria-hidden="true" />}
        {log.unread ? '未读' : '已读'}
      </span>
    </div>
  </article>
);

const ClearButton = ({ empty, disabled, onConfirm, notify }) => {
  const [armed, setArmed] = useState(false);
  const [shk, setShk] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 3200);
    return () => clearTimeout(timer);
  }, [armed]);

  const handleClick = () => {
    if (disabled) return;
    if (empty) {
      setShk(true);
      setTimeout(() => setShk(false), 460);
      notify('出纸口已经空了', 'Info');
      return;
    }
    if (!armed) {
      setArmed(true);
      buzz(14);
      return;
    }
    setArmed(false);
    onConfirm();
  };

  return (
    <div className="clear-wrap">
      <AbebeBtn
        className={`btn-clear ${armed ? 'armed' : ''} ${shk ? 'shake' : ''}`}
        disabled={disabled}
        onClick={handleClick}
      >
        <AbebeIcon n={armed ? 'TriangleAlert' : 'Scissors'} size={16} />
        <span>{armed ? '再按一次撕掉' : '撕掉全部小票'}</span>
        {armed && <i className="arm-bar" />}
      </AbebeBtn>
      {armed && (
        <AbebeBtn
          className="btn-cancel"
          onClick={() => {
            setArmed(false);
            notify('已取消，小票都还在', 'Undo2');
          }}
        >
          取消
        </AbebeBtn>
      )}
    </div>
  );
};

export const AbebeAwayLogDrawer = ({
  open,
  onClose,
  characterName,
  dollName,
  logs,
  isGeneratingLog,
  onGenerateNewLog,
  onClearAllLogs,
  notify,
}) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [printingId, setPrintingId] = useState(null);
  const [tearing, setTearing] = useState(false);
  const dragRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setDragY(0);
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 520);
    return () => clearTimeout(timer);
  }, [open]);

  const handleAddLog = async () => {
    if (tearing || printingId || isGeneratingLog) return;
    const newLog = await onGenerateNewLog();
    if (newLog?.id) {
      if (listRef.current) {
        listRef.current.scrollTop = 0;
      }
      setPrintingId(newLog.id);
      buzz(20);
      setTimeout(() => setPrintingId(null), 1300);
    }
  };

  const handleClear = () => {
    if (tearing || logs.length === 0) return;
    setTearing(true);
    buzz(30);
    const dur = 700 + Math.min(logs.length, 8) * 60;
    setTimeout(async () => {
      await onClearAllLogs();
      setTearing(false);
      notify('小票已全部撕掉', 'Scissors');
    }, dur);
  };

  const handlePointerDown = (e) => {
    dragRef.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragRef.current == null) return;
    setDragY(Math.max(0, e.clientY - dragRef.current));
  };

  const handlePointerUp = () => {
    if (dragRef.current == null) return;
    dragRef.current = null;
    if (dragY > 110) {
      onClose();
    } else {
      setDragY(0);
    }
  };

  if (!mounted) return null;
  const n = logs.length;
  const isBusyPrinting = Boolean(printingId) || isGeneratingLog;

  return (
    <div className={`drawer-root ${visible ? 'show' : ''}`}>
      <div className="drawer-backdrop" onClick={onClose} />
      <section
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${characterName}的独处记录`}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      >
        <div
          className="sheet-grab"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <span />
        </div>

        <header className="sheet-head">
          <div>
            <h3>{characterName}的独处记录</h3>
            <p>你不在的时候，一台旧小票机替{characterName}记下了这些（自动保留最近 7 天）。</p>
          </div>
          <AbebeBtn className="icon-btn" onClick={onClose} aria-label="关闭">
            <AbebeIcon n="X" size={18} />
          </AbebeBtn>
        </header>

        <div className="printer" aria-hidden="true">
          <span className={`pr-led ${isBusyPrinting ? 'on' : ''}`} />
          <span className="pr-name">{isBusyPrinting ? 'PRINTING' : 'ABEBE LOG'}</span>
          <span className="pr-count">{String(n).padStart(2, '0')} 张</span>
          <i className="pr-slot" />
        </div>

        <div className="rc-list" ref={listRef}>
          {n > 0 ? (
            logs.map((l, i) => (
              <div
                key={l.id}
                className={`rc-wrap ${printingId === l.id ? 'printing' : ''} ${
                  tearing ? 'tearing' : ''
                }`}
                style={{ '--i': i }}
              >
                <div className="rc-in">
                  <Receipt
                    log={l}
                    no={n - i}
                    characterName={characterName}
                    dollName={dollName}
                  />
                </div>
              </div>
            ))
          ) : (
            <div className="rc-empty">
              <AbebeIcon n="Receipt" size={30} />
              <b>出纸口空空的</b>
              <span>
                下次你离开一会儿，{characterName}就会打印新的记录。也可以点下方「打印一条新记录」看看 TA 此刻在做什么。
              </span>
            </div>
          )}
        </div>

        <footer className="sheet-foot">
          <AbebeBtn
            className="btn-new"
            disabled={isBusyPrinting || tearing}
            onClick={handleAddLog}
          >
            <AbebeIcon
              n={isGeneratingLog ? 'LoaderCircle' : 'Printer'}
              size={16}
              className={isGeneratingLog ? 'spin' : ''}
            />
            <span>{isGeneratingLog ? '正在打印…' : '打印一条新记录'}</span>
          </AbebeBtn>
          <ClearButton
            empty={n === 0}
            disabled={isBusyPrinting || tearing}
            onConfirm={handleClear}
            notify={notify}
          />
        </footer>
      </section>
    </div>
  );
};

export default AbebeAwayLogDrawer;
