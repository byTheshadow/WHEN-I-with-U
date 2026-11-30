// src/apps/messages/abebe/AbebeAwayLogDrawer.jsx
//
// 角色的玩偶阿贝贝 —— 独处记录热敏小票机抽屉组件（v2 日系杂货铺质感升级版）：
//   - 珠光出纸口（带 LED 打印呼吸灯、张数计数与出纸黑缝）
//   - 热敏纸票面（锯齿撕裂边缘、缝合虚线、等宽排版、细线条条形码、NEW 印章）
//   - 步进打印吐纸动效与逐张/全部撕纸动画
//   - 严格遵循零 Emoji 规范，所有天气与操作图标统一使用 AbebeIcon

import React, { useEffect, useRef, useState } from 'react';
import { AbebeBtn, AbebeIcon, buzz } from './AbebeArtParts';

export const AbebeAwayLogDrawer = ({
  open,
  onClose,
  characterName,
  dollName,
  logs = [],
  isGeneratingLog = false,
  onGenerateNewLog,
  onClearAllLogs,
  notify,
}) => {
  const [mounted, setMounted] = useState(open);
  const [printingLogId, setPrintingLogId] = useState(null);
  const [tearingLogId, setTearingLogId] = useState(null);
  const [clearArmed, setClearArmed] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);

  const clearTimerRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
    } else {
      const timer = setTimeout(() => setMounted(false), 500);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // 全部撕下倒计时防误触
  useEffect(() => {
    if (!clearArmed) return undefined;
    clearTimerRef.current = setTimeout(() => {
      setClearArmed(false);
    }, 3200);
    return () => clearTimeout(clearTimerRef.current);
  }, [clearArmed]);

  if (!mounted && !open) return null;

  // 打印一条新记录
  const handlePrintNew = async () => {
    if (isGeneratingLog || isClearingAll) return;
    buzz(16);
    const newLog = await onGenerateNewLog?.();
    if (newLog?.id) {
      setPrintingLogId(newLog.id);
      if (streamRef.current) {
        streamRef.current.scrollTop = 0;
      }
      setTimeout(() => setPrintingLogId(null), 1200);
    }
  };

  // 单张撕下
  const handleTearSingle = (logId) => {
    buzz(14);
    setTearingLogId(logId);
    setTimeout(() => {
      setTearingLogId(null);
      notify('已撕下这张小票', 'Scissors');
    }, 550);
  };

  // 全部撕下二次确认
  const handleClearAll = async () => {
    if (logs.length === 0) {
      notify('出纸口已经空了', 'Info');
      return;
    }
    if (!clearArmed) {
      buzz(12);
      setClearArmed(true);
      return;
    }
    setClearArmed(false);
    setIsClearingAll(true);
    buzz(30);
    await onClearAllLogs?.();
    setIsClearingAll(false);
    notify('所有小票已全部撕下', 'Scissors');
  };

  const logCount = logs.length;

  return (
    <div
      className={`drawer-layer ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="阿贝贝的小票机"
    >
      <div className="drawer-dim" onClick={onClose} />

      <section className="drawer-panel">
        <div className="drawer-handle" onClick={onClose}>
          <span />
        </div>

        <div className="drawer-head">
          <div>
            <h3>阿贝贝的小票机</h3>
            <p>你不在的时候，旧小票机替它记下了这些微小的想念。</p>
          </div>
          <button
            type="button"
            className="icon-circle"
            onClick={onClose}
            aria-label="收回小票机"
          >
            <AbebeIcon n="X" size={16} />
          </button>
        </div>

        {/* 珠光出纸口 */}
        <div className="thermal-slot-bar" aria-hidden="true">
          <span className={`slot-led ${isGeneratingLog || printingLogId ? 'printing' : ''}`} />
          <span className="slot-title">ABEBE THERMAL LOG</span>
          <span className="slot-count">{String(logCount).padStart(2, '0')} 张</span>
          <i className="slot-slit" />
        </div>

        {/* 小票出纸滚动区 */}
        <div className="receipt-stream" ref={streamRef}>
          {logCount === 0 ? (
            <div className="rc-empty-state">
              <b>出纸口空空的</b>
              <span>
                你不在的时刻里，如果{characterName}想你了，就会在小票机里吐出一张记录。
              </span>
            </div>
          ) : (
            logs.map((log, idx) => {
              const isPrinting = printingLogId === log.id;
              const isTearing = tearingLogId === log.id;
              const weatherIcon = log.wIcon || 'Sun';
              const logNo = String(logCount - idx).padStart(4, '0');

              return (
                <div
                  key={log.id || idx}
                  className={`receipt-wrap ${isPrinting ? 'printing' : ''} ${
                    isTearing ? 'tearing-one' : ''
                  }`}
                >
                  <article className="receipt-paper">
                    {log.unread && <span className="rc-new-stamp">NEW</span>}

                    <div className="rc-top">
                      <b>
                        {characterName} 与 {dollName}
                      </b>
                      <span>NO.{logNo} · 独处记录</span>
                    </div>

                    <div className="receipt-perf" />

                    <div className="rc-meta-row">
                      <span>时间</span>
                      <span>{log.timeLabel || log.time || '刚刚'}</span>
                    </div>
                    <div className="rc-meta-row">
                      <span>天气</span>
                      <span>
                        <AbebeIcon n={weatherIcon} size={11} />
                        <span>{log.weather || '晴'}</span>
                      </span>
                    </div>

                    <div className="receipt-perf" />

                    <div className="rc-block">
                      <span className="rc-block-label">动作</span>
                      <p>{log.action}</p>
                    </div>

                    <div className="rc-block">
                      <span className="rc-block-label">玩偶遭遇</span>
                      <p>{log.dollStatus || log.doll}</p>
                    </div>

                    <div className="receipt-perf" />

                    <div className="rc-block rc-mono-quote">
                      <span className="rc-block-label">独白 · 没有发出去</span>
                      <p>{log.monologue || log.mono}</p>
                    </div>

                    <div className="rc-bottom">
                      <div className="rc-barcode" aria-hidden="true" />
                      <button
                        type="button"
                        className="rc-tear-btn"
                        onClick={() => handleTearSingle(log.id)}
                        aria-label="撕下这张小票"
                      >
                        <AbebeIcon n="Scissors" size={11} />
                        <span>撕下保存</span>
                      </button>
                    </div>
                  </article>
                </div>
              );
            })
          )}
        </div>

        {/* 底部按钮栏 */}
        <footer className="drawer-foot">
          <AbebeBtn
            className="btn-luxe"
            disabled={isGeneratingLog || isClearingAll}
            onClick={handlePrintNew}
          >
            <AbebeIcon
              n={isGeneratingLog ? 'Loader2' : 'Printer'}
              size={15}
              className={isGeneratingLog ? 'spin' : ''}
            />
            <span>{isGeneratingLog ? '正在出纸中…' : '打印一条新记录'}</span>
          </AbebeBtn>

          <AbebeBtn
            className={`btn-ghost ${clearArmed ? 'armed' : ''}`}
            disabled={logCount === 0 || isClearingAll}
            onClick={handleClearAll}
          >
            <AbebeIcon n={clearArmed ? 'AlertTriangle' : 'Scissors'} size={14} />
            <span>{clearArmed ? '确认全部撕下' : '全部撕下'}</span>
          </AbebeBtn>
        </footer>
      </section>
    </div>
  );
};

export default AbebeAwayLogDrawer;
