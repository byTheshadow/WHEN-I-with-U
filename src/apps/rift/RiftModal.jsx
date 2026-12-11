import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import './riftModal.css';

export default function RiftModal({ titleId, title, eyebrow, onClose, children, footer, wide = false }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const controls = [...panelRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])')];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="rift-modal-layer">
      <div className="rift-modal-backdrop" onClick={onClose} aria-hidden="true" />
      <section ref={panelRef} tabIndex={-1} className={`rift-modal-panel${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="rift-modal-header">
          <div>
            <span className="rift-modal-eyebrow">{eyebrow}</span>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button className="rift-modal-close" type="button" onClick={onClose} aria-label="关闭弹窗"><X size={18} /></button>
        </header>
        <div className="rift-modal-body">{children}</div>
        {footer && <footer className="rift-modal-footer">{footer}</footer>}
      </section>
    </div>,
    document.body
  );
}
