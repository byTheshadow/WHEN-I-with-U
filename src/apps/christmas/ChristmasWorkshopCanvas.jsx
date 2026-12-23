import { optimizedStaticImageUrl } from '../../utils/optimizedStaticImage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CHRISTMAS_ASSET_ROOT, findDecoration } from './christmasConstants';

const readPayload = (event) => {
  try { return JSON.parse(event.dataTransfer.getData('text/plain')); } catch { return null; }
};

const dropPoint = (event, node) => {
  const rect = node.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 50, y: 50 };
  return {
    x: Math.max(4, Math.min(96, ((event.clientX - rect.left) / rect.width) * 100)),
    y: Math.max(4, Math.min(96, ((event.clientY - rect.top) / rect.height) * 100)),
  };
};

function DragItem({ item, type, disabled, onPick, onDrop }) {
  const payload = { type, id: item.id };
  const [isPointerDown, setIsPointerDown] = useState(false);
  const cleanupRef = useRef(null);
  useEffect(() => () => cleanupRef.current?.(), []);
  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' || disabled) return;
    event.preventDefault();
    setIsPointerDown(true);
    const finish = (finishEvent) => {
      const node = document.elementFromPoint(finishEvent.clientX, finishEvent.clientY)?.closest('[data-drop-slot]');
      if (node) onDrop(payload, node.dataset.dropSlot, dropPoint(finishEvent, node));
      cleanupRef.current?.();
      cleanupRef.current = null;
      setIsPointerDown(false);
    };
    const cancel = () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      setIsPointerDown(false);
    };
    cleanupRef.current = () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
    };
    window.addEventListener('pointerup', finish, { once: true });
    window.addEventListener('pointercancel', cancel, { once: true });
  };
  return <button
    type="button"
    className={`workshop-drag-item${isPointerDown ? ' is-dragging' : ''}`}
    draggable={!disabled}
    disabled={disabled}
    onDragStart={(event) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', JSON.stringify(payload));
      setIsPointerDown(true);
    }}
    onDragEnd={() => setIsPointerDown(false)}
    onPointerDown={handlePointerDown}
    onPointerUp={() => setIsPointerDown(false)}
    onClick={() => onPick(payload)}
    aria-label={`拖动${item.label || item.name}`}
  >
    <span className="workshop-drag-item__art"><img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${item.assetPath}`)} decoding="async" loading="lazy" alt="" /></span>
    <span className="workshop-drag-item__copy"><strong>{item.label || item.name}</strong><small>{item.materialName || item.description || '拖到工作台'}</small></span>
  </button>;
}

function DropSlot({ slot, label, hint, active, children, onDrop, onDragOver, className = '' }) {
  return <div
    className={`workshop-drop-slot ${className}${active ? ' is-active' : ''}${children ? ' is-filled' : ''}`}
    data-drop-slot={slot}
    onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; onDragOver?.(slot); }}
    onDragEnter={() => onDragOver?.(slot)}
    onDragLeave={() => onDragOver?.(null)}
    onDrop={(event) => { event.preventDefault(); onDrop(readPayload(event), slot, dropPoint(event, event.currentTarget)); onDragOver?.(null); }}
  >
    {children || (label ? <><span className="workshop-drop-slot__label">{label}</span><small>{hint}</small></> : null)}
  </div>;
}

function MixingBowl({ count }) {
  const doughScale = 0.55 + Math.min(count, 5) * 0.09;
  return <svg viewBox="0 0 320 250" aria-label="面团碗">
    <ellipse cx="160" cy="120" rx="120" ry="28" fill="#f6e3c8" stroke="#e7c9a0" strokeWidth="3" />
    <ellipse cx="160" cy="123" rx="108" ry="22" fill="#e6c99f" />
    {count > 0 && <g style={{ transformOrigin: '160px 112px', transform: `scale(${doughScale})` }}>
      <ellipse cx="160" cy="112" rx="78" ry="44" fill="#d49a5c" stroke="#a8683a" strokeWidth="3" />
      <circle cx="124" cy="100" r="3" fill="#b87b45" />
      <circle cx="196" cy="96" r="3" fill="#b87b45" />
      <circle cx="168" cy="84" r="2.5" fill="#b87b45" />
      {count >= 5 && <g>
        <circle cx="140" cy="108" r="4.5" fill="#5a3320" />
        <circle cx="180" cy="108" r="4.5" fill="#5a3320" />
        <path d="M152 120q8 8 16 0" fill="none" stroke="#5a3320" strokeWidth="3" strokeLinecap="round" />
      </g>}
    </g>}
    <path d="M40 120C40 215 100 242 160 242C220 242 280 215 280 120A120 28 0 0 1 40 120Z" fill="#cf3b50" stroke="#a82a3c" strokeWidth="3" />
    <g fill="#fff9ef" opacity=".85">
      <circle cx="90" cy="185" r="6" /><circle cx="135" cy="208" r="6" /><circle cx="185" cy="208" r="6" /><circle cx="230" cy="185" r="6" /><circle cx="160" cy="176" r="5" />
    </g>
    <path d="M40 120A120 28 0 0 0 280 120" fill="none" stroke="#fff9ef" strokeWidth="6" strokeLinecap="round" />
  </svg>;
}

function MixStage({ placedIngredients, onDrop, hoverSlot, setHoverSlot }) {
  const ingredientCount = placedIngredients.length;
  return <div className="workshop-mix-stage">
    <DropSlot slot="bowl" label="搅拌碗" hint={ingredientCount ? `${ingredientCount} 种材料已放入` : '把材料拖到这里'} active={hoverSlot === 'bowl'} onDrop={onDrop} onDragOver={setHoverSlot} className="workshop-bowl-slot">
      <div className="workshop-bowl">
        <MixingBowl count={ingredientCount} />
        <div className="workshop-bowl__contents">{ingredientCount || 0}</div>
      </div>
    </DropSlot>
  </div>;
}

const clampScale = (value) => Math.max(0.35, Math.min(2.6, Number(value) || 1));

function HousePiece({ piece, index, selected, interactive, onSelect, onUpdate }) {
  const item = findDecoration(piece.id);
  const scale = clampScale(piece.scale);
  if (!item) return null;
  const onPointerDown = (event) => {
    if (!interactive || !onUpdate) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(index);
    const layer = event.currentTarget.closest('[data-drop-slot="house"]');
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (moveEvent) => {
      if (!layer) return;
      onUpdate(index, dropPoint(moveEvent, layer), false);
    };
    const up = (upEvent) => {
      if (layer) onUpdate(index, dropPoint(upEvent, layer), true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onResize = (event) => {
    if (!interactive || !onUpdate) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(index);
    const startX = event.clientX;
    const startScale = scale;
    const move = (moveEvent) => {
      const next = clampScale(startScale + (moveEvent.clientX - startX) / 90);
      onUpdate(index, { scale: next }, false);
    };
    const up = (upEvent) => {
      const next = clampScale(startScale + (upEvent.clientX - startX) / 90);
      onUpdate(index, { scale: next }, true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onResizeKeyDown = (event) => {
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(index);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onUpdate(index, { scale: clampScale(scale - 0.12) }, true);
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onUpdate(index, { scale: clampScale(scale + 0.12) }, true);
    }
  };
  const onKeyDown = (event) => {
    if (!interactive || !onUpdate) return;
    const step = event.shiftKey ? 8 : 3;
    const currentX = Number.isFinite(Number(piece.x)) ? Number(piece.x) : 50;
    const currentY = Number.isFinite(Number(piece.y)) ? Number(piece.y) : 50;
    let patch = null;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(index);
      return;
    }
    if (event.key === 'ArrowLeft') patch = { x: Math.max(4, currentX - step) };
    if (event.key === 'ArrowRight') patch = { x: Math.min(96, currentX + step) };
    if (event.key === 'ArrowUp') patch = { y: Math.max(4, currentY - step) };
    if (event.key === 'ArrowDown') patch = { y: Math.min(96, currentY + step) };
    if (event.key === '+' || event.key === '=' || event.key === 'Add') patch = { scale: clampScale(scale + 0.12) };
    if (event.key === '-' || event.key === '_' || event.key === 'Subtract') patch = { scale: clampScale(scale - 0.12) };
    if (!patch) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(index);
    onUpdate(index, patch, true);
  };
  return <div
    className={`workshop-piece workshop-piece--${item.slot} workshop-piece--${item.id}${interactive ? ' is-live' : ''}${selected ? ' is-selected' : ''}`}
    style={{ left: `${piece.x}%`, top: `${piece.y}%`, '--piece-scale': scale }}
    tabIndex={interactive ? 0 : undefined}
    role={interactive ? 'group' : undefined}
    aria-label={interactive ? `${item.name}，${selected ? '已选中' : '未选中'}，使用方向键移动，加减号缩放` : item.name}
    onPointerDown={onPointerDown}
    onKeyDown={onKeyDown}
    onWheel={interactive ? (event) => {
      event.preventDefault();
      event.stopPropagation();
      onSelect(index);
      onUpdate(index, { scale: clampScale(scale + (event.deltaY > 0 ? -0.08 : 0.08)) }, true);
    } : undefined}
  >
    <img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${item.assetPath}`)} decoding="async" loading="lazy" alt={item.name} draggable={false} />
    {selected && interactive && <>
      <div className="workshop-piece__tools">
        <button type="button" aria-label={`缩小${item.name}`} onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onUpdate(index, { scale: clampScale(scale - 0.12) }, true); }}>-</button>
        <span>{Math.round(scale * 100)}%</span>
        <button type="button" aria-label={`放大${item.name}`} onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onUpdate(index, { scale: clampScale(scale + 0.12) }, true); }}>+</button>
      </div>
      <button type="button" className="workshop-piece__handle" aria-label={`缩放${item.name}`} onPointerDown={onResize} onKeyDown={onResizeKeyDown} />
    </>}
  </div>;
}

function HousePortrait({ placedPieces = [], interactive = false, onDrop, onMove }) {
  const [selected, setSelected] = useState(null);
  return <div className="workshop-house-frame">
    <img className="workshop-house-stage__base" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-base.png`)} decoding="async" alt="姜饼小屋" />
    <div
      className="workshop-house-layer"
      data-drop-slot="house"
      role={interactive ? 'group' : undefined}
      aria-label={interactive ? '姜饼小屋装饰摆放区' : undefined}
      onDragOver={interactive ? (event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } : undefined}
      onDrop={interactive ? (event) => { event.preventDefault(); onDrop(readPayload(event), 'house', dropPoint(event, event.currentTarget)); } : undefined}
      onPointerDown={interactive ? (event) => { if (event.target === event.currentTarget) setSelected(null); } : undefined}
    >
      {placedPieces.map((piece, index) => <HousePiece key={piece.key || `${piece.id}-${index}`} piece={piece} index={index} selected={selected === index} interactive={interactive} onSelect={setSelected} onUpdate={onMove} />)}
    </div>
  </div>;
}

function HouseStage({ step, placedParts, placedPieces, assemblyParts, onDrop, onMove, hoverSlot, setHoverSlot }) {
  const placedPartIds = new Set(placedParts);
  const builtCount = placedPartIds.size;
  const houseClass = `workshop-house-stage workshop-house-stage--${step} workshop-house-stage--built-${builtCount}`;
  if (step === 'build') {
    return <div className={houseClass}>
      <div className="workshop-house-frame">
        <img className="workshop-house-stage__base" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-base.png`)} decoding="async" alt="姜饼屋工作台" />
        {assemblyParts.map((part) => <DropSlot key={part.id} slot={part.slot} label={part.label} hint={part.materialName} active={hoverSlot === part.slot} onDrop={onDrop} onDragOver={setHoverSlot} className={`workshop-house-slot workshop-house-slot--${part.slot}`}>
          {placedPartIds.has(part.id) ? <div className="workshop-house-part"><img className="workshop-house-part__image" src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/${part.assetPath}`)} decoding="async" loading="lazy" alt={`${part.label}已就位`} /><span className="workshop-house-part__label"><b>{part.label}</b><small>已就位</small></span></div> : null}
        </DropSlot>)}
      </div>
      <div className="workshop-house-stage__status"><span>{builtCount} / {assemblyParts.length} 个构件已就位</span></div>
    </div>;
  }
  return <div className={houseClass}>
    <HousePortrait placedPieces={placedPieces} interactive onDrop={onDrop} onMove={onMove} />
    <div className="workshop-house-stage__status"><span>拖到小屋上摆位置。点选后可放大缩小，滚轮也能调大小</span></div>
  </div>;
}

export default function ChristmasWorkshopCanvas({ step, placedIngredients, placedParts, placedPieces, assemblyParts, onDrop, onMove }) {
  const [hoverSlot, setHoverSlot] = useState(null);
  const stage = useMemo(() => step === 'mix'
    ? <MixStage placedIngredients={placedIngredients} onDrop={onDrop} hoverSlot={hoverSlot} setHoverSlot={setHoverSlot} />
    : <HouseStage step={step} placedParts={placedParts} placedPieces={placedPieces} assemblyParts={assemblyParts} onDrop={onDrop} onMove={onMove} hoverSlot={hoverSlot} setHoverSlot={setHoverSlot} />,
  [assemblyParts, hoverSlot, onDrop, onMove, placedIngredients, placedParts, placedPieces, step]);

  return <div className={`christmas-workshop__studio christmas-workshop__studio--${step}`}>{stage}</div>;
}

export { DragItem, HousePortrait };
