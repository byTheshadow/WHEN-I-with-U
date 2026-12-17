import React, { useRef, useState } from 'react';
import { Download, X } from 'lucide-react';

export default function CharacterTreeExport({ rows, userHang, charHang, palette, onClose }) {
  const [hidden, setHidden] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const card = useRef(null);
  const words = [...new Set([...rows.flat().filter(item => item.side !== 'light').map(item => item.word), userHang, charHang].filter(Boolean))];
  const toggle = word => setHidden(current => current.includes(word) ? current.filter(w => w !== word) : [...current, word]);
  async function download() {
    if (!card.current || busy) return;
    setBusy(true); setError('');
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(card.current, { pixelRatio: 2 });
      const link = document.createElement('a');
      link.href = url; link.download = '字符圣诞树.png'; link.click();
    } catch { setError('图片保存失败，请重试。'); }
    finally { setBusy(false); }
  }
  return <div className="tree-dialog-backdrop"><div className="tree-preview" style={{maxHeight:'90dvh',overflow:'auto'}}>
    <div className="tree-preview__head"><h2>贺卡预览</h2><button type="button" onClick={onClose} aria-label="关闭"><X size={16}/></button></div>
    <p>点选词语可隐藏它。图片不包含聊天原句、角色标签和时间。</p>
    <div ref={card} className="character-tree-card tree-keepsake" data-palette={palette}>
      <div className="character-tree__top">✦ Merry Christmas ✦</div>
      <div className="character-tree">{rows.map((row, i) => <div className="tree-row" key={i}>{row.map(item => <span key={item.key} className={item.side === 'light' || hidden.includes(item.word) ? 'tree-light' : 'tree-word tree-word--' + item.side}>{hidden.includes(item.word) ? '✦' : item.word}</span>)}</div>)}</div>
      <div className="character-tree__trunk"/>
      <div className="tree-preview-hangs">{[userHang, charHang].filter(Boolean).map((hang, index) => <span key={index} className={hidden.includes(hang) ? 'tree-light' : 'tree-word'}>{hidden.includes(hang) ? '✦' : hang}</span>)}</div>
    </div>
    <div className="tree-preview__actions">{words.map(word => <button type="button" key={word} aria-pressed={hidden.includes(word)} className={hidden.includes(word) ? 'is-hidden' : ''} onClick={() => toggle(word)}>{hidden.includes(word) ? '隐藏 · ' : ''}{word}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    <button type="button" className="tree-primary tree-primary--wide" disabled={busy} onClick={download}><Download size={15}/>{busy ? '正在保存…' : '保存 PNG 贺卡'}</button>
  </div></div>;
}
