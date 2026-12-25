import React, { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles/themes.css';
import '../src/index.css';
import StickerPickerModal from '../src/apps/messages/components/StickerPickerModal';
import { insertDraft } from '../src/apps/messages/kaomoji/kaomojiModel';
const params = new URLSearchParams(location.search);
document.documentElement.dataset.theme = params.get('theme') || 'mono-mist';
function Harness() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('你好 世界');
  const [chat, setChat] = useState('A');
  const input = useRef(null), selection = useRef(null), caret = useRef(null);
  const active = useRef(chat); active.current = chat;
  useLayoutEffect(() => {
    if (caret.current == null) return;
    input.current.style.height = 'auto';
    input.current.style.height = Math.min(input.current.scrollHeight, 160) + 'px';
    input.current.focus(); input.current.setSelectionRange(caret.current, caret.current); caret.current = null;
  }, [text]);
  return <main style={{background:'var(--bg-main)',color:'var(--text-main)',minHeight:'100dvh',padding:12}}>
    <p>聊天 {chat}</p>
    <textarea ref={input} value={text} onChange={e => setText(e.target.value)} aria-label="草稿" />
    <button onClick={() => { selection.current = {chat, start:input.current.selectionStart, end:input.current.selectionEnd}; input.current.blur(); setOpen(true); }}>打开表情</button>
    <button onClick={() => {setChat(chat === 'A' ? 'B' : 'A'); setOpen(false); setText('');}}>切换聊天</button>
    <StickerPickerModal isOpen={open} onClose={() => setOpen(false)}
      onSelectSticker={() => { window.imageSelected = true; }}
      onInsertKaomoji={value => {
        const s = selection.current;
        if (!s || s.chat !== active.current) return false;
        const result = insertDraft(text, value, s.start, s.end);
        caret.current = result.caret; setText(result.text); return true;
      }} />
  </main>;
}
createRoot(document.getElementById('root')).render(<Harness />);
