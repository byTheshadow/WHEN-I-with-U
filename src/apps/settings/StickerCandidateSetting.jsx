import { useEffect, useState } from 'react';
import db from '../../db';

export default function StickerCandidateSetting() {
  const [mode, setMode] = useState('dynamic');
  useEffect(() => {
    db.settings.get('stickerCandidateMode').then(row => {
      if (row?.value === 'full') setMode('full');
    }).catch(() => {});
  }, []);
  async function change(value) {
    await db.settings.put({ key: 'stickerCandidateMode', value });
    setMode(value);
  }
  return <div className="space-y-2 text-left">
    <label className="block font-bold" htmlFor="sticker-candidate-mode">聊天表情包候选</label>
    <select id="sticker-candidate-mode" className="rounded-lg border p-2" value={mode}
      onChange={e => { change(e.target.value).catch(() => {}); }}>
      <option value="dynamic">动态候选（默认）</option>
      <option value="full">全量名称</option>
    </select>
    <p className="opacity-60">动态候选根据本窗对话筛选，减少提示词长度。</p>
  </div>;
}
