import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight, BookHeart, Compass, Heart, Lock, MapPinned, Moon, Music2,
  NotebookPen, Package, Palette, Scissors, Search, Shirt, Shuffle, Stamp, Sun, Ticket, X,
} from 'lucide-react';
import './pawMenu.css';

const GROUPS = [
  {
    title: '羁绊邀约',
    entries: [
      { id: 'innerWorld', title: '内心主页', desc: '看看 TA 此刻的心境', Icon: Moon },
      { id: 'memoir', title: '回忆录', desc: '翻阅共同经历', Icon: BookHeart },
      { id: 'offlineComposer', title: '邀请线下见面', desc: '发起一段新行程', Icon: Compass },
      { id: 'offlineArchive', title: '查看线下邀约', desc: '查看已有邀约', Icon: Ticket },
      { id: 'companion', title: '小伙伴', desc: '陪伴与互动', Icon: Heart },
    ],
  },
  {
    title: '足迹秘密',
    entries: [
      { id: 'dailyTrace', title: 'TA 的日常足迹', desc: '翻阅已留下的日常', Icon: NotebookPen },
      { id: 'placeBooklet', title: '地点小册子', desc: '记录去过的地方', Icon: MapPinned },
      { id: 'characterArea', title: 'TA 的小秘密', desc: '悄悄话与心事', Icon: Lock },
      { id: 'challengeBoard', title: '异地任务挑战', desc: '一起完成挑战', Icon: Stamp },
      { id: 'yearEndSummary', title: '年终总结', desc: '回看这一年的陪伴', Icon: NotebookPen, seasonal: true },
    ],
  },
  {
    title: '趣味工坊',
    entries: [
      { id: 'parcel', title: '神秘快递', desc: '查收不定期惊喜', Icon: Package },
      { id: 'characterDiy', title: '角色的DIY', desc: '一起动手制作', Icon: Palette },
      { id: 'harp', title: '星光小竖琴', desc: '拨动一段旋律', Icon: Music2 },
      { id: 'moonViewing', title: '共赏一轮月', desc: '打开安静的月窗', Icon: Moon },
      { id: 'abebe', title: '阿贝贝', desc: '随身陪伴小物', Icon: Scissors },
      { id: 'pixelCloset', title: '像素衣橱施工中', desc: '看看装扮空间', Icon: Shirt },
    ],
  },
];

export default function PawMenu({ onClose, onSelect, showYearEndSummary }) {
  const [activeGroup, setActiveGroup] = useState(0);
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState(null);
  const [mode, setMode] = useState(() => ['obsidian-dark', 'cyber-velvet'].includes(document.documentElement.dataset.theme) ? 'dark' : 'light');
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const touchStart = useRef(null);
  const groups = useMemo(() => GROUPS.map(group => ({
    ...group,
    entries: group.entries.filter(entry => !entry.seasonal || showYearEndSummary),
  })), [showYearEndSummary]);
  const search = query.trim().toLocaleLowerCase();
  const entries = search
    ? groups.flatMap(group => group.entries).filter(entry => `${entry.title} ${entry.desc}`.toLocaleLowerCase().includes(search))
    : groups[activeGroup].entries;

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const focusables = [...(dialogRef.current?.querySelectorAll('button:not(:disabled), input') || [])];
      if (!focusables.length) return;
      if (event.shiftKey && document.activeElement === focusables[0]) {
        event.preventDefault();
        focusables.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === focusables.at(-1)) {
        event.preventDefault();
        focusables[0].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  const selectGroup = index => { setQuery(''); setPickedId(null); setActiveGroup(index); };
  const pickRandom = () => {
    const all = groups.flatMap(group => group.entries);
    if (!all.length) return;
    const picked = all[Math.floor(Math.random() * all.length)];
    setQuery('');
    setActiveGroup(groups.findIndex(group => group.entries.some(entry => entry.id === picked.id)));
    setPickedId(picked.id);
  };
  const onCardMove = event => {
    if (event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty('--mx', `${x * 100}%`);
    event.currentTarget.style.setProperty('--my', `${y * 100}%`);
    event.currentTarget.style.setProperty('--rx', `${(0.5 - y) * 5}deg`);
    event.currentTarget.style.setProperty('--ry', `${(x - 0.5) * 5}deg`);
  };
  const onCardLeave = event => {
    event.currentTarget.style.removeProperty('--rx');
    event.currentTarget.style.removeProperty('--ry');
  };

  return createPortal(
    <div className={`paw-menu-backdrop paw-menu-${mode}`} onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} className="paw-menu-dialog" role="dialog" aria-modal="true" aria-label="探索空间" data-tab={activeGroup}>
        <div className="paw-menu-diffusion" aria-hidden="true"><i /><i /></div>
        <div className="paw-menu-grain" aria-hidden="true" />
        <div className="paw-menu-content">
        <header className="paw-menu-header">
          <div><h2>探索空间</h2><p>白黑弥散 · 轻触卡片或抽取今日灵感</p></div>
          <div className="paw-menu-header-actions">
            <button type="button" className="paw-menu-mode" onClick={() => setMode(value => value === 'light' ? 'dark' : 'light')} aria-label={mode === 'light' ? '切换深色菜单' : '切换浅色菜单'}>
              {mode === 'light' ? <Moon size={15} /> : <Sun size={15} />}{mode === 'light' ? '暗色' : '浅色'}
            </button>
            <button ref={closeRef} type="button" className="paw-menu-close" onClick={onClose} aria-label="关闭菜单"><X size={17} /></button>
          </div>
        </header>

        <div className="paw-menu-utility"><div className="paw-menu-search">
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={event => { setQuery(event.target.value); setPickedId(null); }} placeholder="搜索想去的地方..." aria-label="搜索功能" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={13} /></button>}
        </div><button type="button" className="paw-menu-lucky" onClick={pickRandom}><Shuffle size={15} />随心抽</button></div>

        {!search && <div className="paw-menu-tabs" role="tablist" aria-label="功能分类">
          <span className="paw-menu-tab-glider" style={{ transform: `translateX(${activeGroup * 100}%)` }} aria-hidden="true" />
          {groups.map((group, index) => (
            <button key={group.title} type="button" role="tab" aria-selected={activeGroup === index && !search}
              className={activeGroup === index && !search ? 'active' : ''}
              onClick={() => selectGroup(index)}>
              {group.title}<span>{group.entries.length}</span>
            </button>
          ))}
        </div>}

        <div className="paw-menu-results" role="tabpanel" aria-label={search ? '搜索结果' : groups[activeGroup].title}
          onTouchStart={event => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
          onTouchEnd={event => {
            if (search || !touchStart.current) return;
            const dx = event.changedTouches[0].clientX - touchStart.current.x;
            const dy = event.changedTouches[0].clientY - touchStart.current.y;
            if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) selectGroup(Math.max(0, Math.min(2, activeGroup + (dx < 0 ? 1 : -1))));
            touchStart.current = null;
          }}>
          {entries.length ? entries.map(({ id, title, desc, Icon }, index) => (
            <button key={id} type="button" className={`paw-menu-card ${!search && index === 0 ? 'featured' : ''} ${pickedId === id ? 'picked' : ''}`}
              onClick={() => onSelect(id)} onPointerMove={onCardMove} onPointerLeave={onCardLeave}>
              <span className="paw-menu-card-glow" aria-hidden="true" />
              <span className="paw-menu-card-icon"><Icon size={!search && index === 0 ? 22 : 18} strokeWidth={1.8} /></span>
              <span className="paw-menu-card-copy"><strong>{title}</strong><small>{desc}</small></span>
              {!search && index === 0 ? <span className="paw-menu-card-arrow" aria-hidden="true"><ArrowRight size={16} /></span> : <span className="paw-menu-card-tag">探索</span>}
            </button>
          )) : <p className="paw-menu-empty">没有找到对应功能</p>}
        </div>
        <footer className="paw-menu-footer"><span>{search ? `找到 ${entries.length} 个功能` : '支持左右滑动切换 · 轻触卡片进入'}</span>
          {!search && <span className="paw-menu-dots" aria-hidden="true">{groups.map((group, index) => <i key={group.title} className={activeGroup === index ? 'active' : ''} />)}</span>}
        </footer>
        </div>
      </section>
    </div>,
    document.body,
  );
}
