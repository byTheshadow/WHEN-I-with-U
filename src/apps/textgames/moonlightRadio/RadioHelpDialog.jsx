import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Radio, X } from 'lucide-react';

export default function RadioHelpDialog({ onClose }) {
  const dialog = useRef(null);
  const close = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus();
    const keydown = event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const items = dialog.current?.querySelectorAll('button, [href], [tabindex="0"]');
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); previous?.focus?.(); };
  }, [onClose]);
  return createPortal(<div className="radio-help-overlay" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section ref={dialog} className="radio-help-dialog" role="dialog" aria-modal="true" aria-labelledby="radio-help-title">
      <button ref={close} className="radio-help-close" aria-label="关闭帮助" onClick={onClose}><X size={18} /></button>
      <div className="radio-help-icon"><Radio size={23} /></div>
      <p className="radio-help-kicker">MOONLIGHT RADIO</p>
      <h2 id="radio-help-title">电台帮助手册</h2>
      <p>和搭档轮流发送暗号，在九张公开词卡里点亮四个目标。</p>
      <ol>
        <li><strong>发信</strong><span>只查看自己负责的剩余目标，输入短暗号并选择提示张数。暗号不能包含桌面完整词或位置编号。</span></li>
        <li><strong>收听</strong><span>根据暗号逐张选择，猜中即可点亮。也可以主动结束收听。</span></li>
        <li><strong>换台</strong><span>猜错会提示串台并结束本轮，已经点亮的卡会保留。完成目标的一方自动跳过发信。</span></li>
        <li><strong>结算</strong><span>六回合内点亮全部目标即可通关。连接失败时可以重试当前步骤，回合不会减少。</span></li>
      </ol>
      <button className="radio-help-done" onClick={onClose}>明白了</button>
    </section>
  </div>, document.body);
}
