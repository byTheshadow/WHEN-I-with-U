// src/apps/camera/CameraEditorScreen.jsx
//
// 次元合影相机贴纸编辑屏：
//   - 白边相纸画布，支持多张角色贴纸单指拖动、双指捏合/右下角圆钮缩放旋转、非 passive 滚轮微调
//   - 贴纸入场动画放在独立 .wiu-cam-stk-anim 层，动画结束自动清除 fresh，绝不覆盖 flipX 与抬起缩放
//   - 选中贴纸实体工具栏：重画（严格按贴纸自身归属 characterId）、白边开关、水平翻转、移到最上、撕掉
//   - 底部四风格滑动槽：纯前端零成本切换 贴纸 / 邮票 / 涂鸦 / 像素

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Download,
  Eye,
  FlipHorizontal2,
  Layers,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Sticker,
  Trash2,
} from 'lucide-react';
import { STICKER_STYLES, STICKER_STYLE_LABELS, getFilmById } from './cameraConstants';
import { getFrameById, getFrameLayout } from './cameraCreativeConstants';
import { cameraBuzz, cameraSfx } from './cameraSound';

const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const CameraEditorScreen = ({
  active,
  photo,
  basePhotoUrl,
  comparePhotoUrl = '',
  layers = [],
  activeStyle = 'die',
  filmIntensity = 1,
  frameId = 'none',
  isFilmRendering = false,
  stickerCount = 0,
  isVisionBusy = false,
  regenLayerId = null,
  isExporting = false,
  onBack,
  onOpenLibrary,
  onOpenQuickPreset,
  onOpenFramePicker,
  onUpdateLayers,
  onClearFresh,
  onToggleWhiteBorder,
  onRegenLayer,
  onChangeStyle,
  onChangeFilmIntensity,
  onCompareOriginal,
  onRestoreOriginal,
  onVisionAddSticker,
  onExport,
}) => {
  const stageAreaRef = useRef(null);
  const stageRef = useRef(null);
  const [stageSize, setStageSize] = useState({ width: 260, height: 346 });
  const [selectedId, setSelectedId] = useState(null);
  const [liftedId, setLiftedId] = useState(null);
  const [isShowingOriginal, setIsShowingOriginal] = useState(false);

  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const onUpdateLayersRef = useRef(onUpdateLayers);
  onUpdateLayersRef.current = onUpdateLayers;

  const selectedLayer = layers.find((item) => item.uid === selectedId) || null;

  // 失活或选中贴纸消失时清理全部手势状态，防指针残留
  useEffect(() => {
    if (!active || (selectedId && !layers.some((item) => item.uid === selectedId))) {
      dragRef.current = null;
      pointersRef.current.clear();
      setLiftedId(null);
      if (selectedId && !layers.some((item) => item.uid === selectedId)) {
        setSelectedId(null);
      }
    }
  }, [active, layers, selectedId]);

  useEffect(() => {
    setIsShowingOriginal(false);
  }, [photo?.id]);

  // 依据容器尺寸和底片画幅自适应计算白边相纸大小
  useEffect(() => {
    const updateSize = () => {
      const area = stageAreaRef.current;
      if (!area) return;
      const rect = area.getBoundingClientRect();
      const imageAspect = photo?.ratio === '1:1' ? 1 : 3 / 4;
      const frameSpec = getFrameById(frameId);
      const aspect =
        (1 + frameSpec.sideRatio * 2) /
        (1 / imageAspect + frameSpec.topRatio + frameSpec.bottomRatio);
      let w = Math.max(120, rect.width - 40);
      let h = Math.max(120, rect.height - 32);
      if (w / h > aspect) {
        w = h * aspect;
      } else {
        h = w / aspect;
      }
      const innerWidth = w / (1 + frameSpec.sideRatio * 2);
      setStageSize({ width: Math.round(innerWidth), height: Math.round(innerWidth / imageAspect) });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (stageAreaRef.current) ro.observe(stageAreaRef.current);
    return () => ro.disconnect();
  }, [photo?.ratio, frameId, active]);

  // 原生非 passive 滚轮监听，避免 React passive wheel 报错
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    const handleNativeWheel = (e) => {
      const curSelectedId = selectedIdRef.current;
      if (!curSelectedId) return;
      const curLayer = layersRef.current.find((item) => item.uid === curSelectedId);
      if (!curLayer) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.06 : 1 / 1.06;
      const next = layersRef.current.map((item) =>
        item.uid === curSelectedId ? { ...item, s: clamp(item.s * factor, 0.3, 2.8) } : item
      );
      onUpdateLayersRef.current(next);
    };

    stage.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleNativeWheel);
  }, []);

  const patchLayer = (uid, updater) => {
    const next = layersRef.current.map((item) =>
      item.uid === uid
        ? { ...item, ...(typeof updater === 'function' ? updater(item) : updater) }
        : item
    );
    onUpdateLayers(next);
  };

  const handleStagePointerDown = (e) => {
    const stage = stageRef.current;
    if (!stage) return;

    // 正在使用手柄缩放旋转时忽略其他手指
    if (dragRef.current?.type === 'handle') return;

    // 已经有一指在拖动贴纸时，第二指无论落在贴纸还是画布空白处都直接进入双指捏合
    if (pointersRef.current.size === 1 && dragRef.current?.type === 'move') {
      const targetLayer = layersRef.current.find((item) => item.uid === dragRef.current.uid);
      if (targetLayer) {
        e.preventDefault();
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {
          // 忽略捕获异常
        }
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...pointersRef.current.values()];
        dragRef.current = {
          type: 'pinch',
          uid: targetLayer.uid,
          d0: Math.hypot(b.x - a.x, b.y - a.y) || 1,
          a0: Math.atan2(b.y - a.y, b.x - a.x),
          s0: targetLayer.s,
          r0: targetLayer.r,
        };
        return;
      }
    }

    const handleEl = e.target.closest('[data-handle="1"]');
    if (handleEl && selectedLayer && pointersRef.current.size === 0) {
      e.preventDefault();
      e.stopPropagation();
      try {
        handleEl.setPointerCapture(e.pointerId);
      } catch {
        // 忽略
      }
      const rect = stage.getBoundingClientRect();
      const cx = rect.left + selectedLayer.x * rect.width;
      const cy = rect.top + selectedLayer.y * rect.height;
      dragRef.current = {
        type: 'handle',
        pointerId: e.pointerId,
        captureEl: handleEl,
        uid: selectedLayer.uid,
        cx,
        cy,
        d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1,
        a0: Math.atan2(e.clientY - cy, e.clientX - cx),
        s0: selectedLayer.s,
        r0: selectedLayer.r,
      };
      cameraSfx.tick();
      cameraBuzz(6);
      return;
    }

    const stkEl = e.target.closest('[data-stk-uid]');
    if (!stkEl) {
      if (selectedId) cameraSfx.soft();
      setSelectedId(null);
      return;
    }

    const uid = stkEl.dataset.stkUid;
    const layer = layersRef.current.find((item) => item.uid === uid);
    if (!layer) return;

    e.preventDefault();
    if (selectedId !== uid) {
      cameraSfx.tick();
      cameraBuzz(6);
    }
    setSelectedId(uid);
    setLiftedId(uid);
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // 忽略
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        type: 'move',
        uid,
        x0: layer.x,
        y0: layer.y,
        px: e.clientX,
        py: e.clientY,
      };
    }
  };

  const handleStagePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.type === 'handle') {
      if (e.pointerId !== drag.pointerId) return;
      const d = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy);
      const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
      patchLayer(drag.uid, {
        s: clamp((drag.s0 * d) / drag.d0, 0.3, 2.8),
        r: drag.r0 + (a - drag.a0),
      });
      return;
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;

    if (drag.type === 'move' && pointersRef.current.size === 1) {
      patchLayer(drag.uid, {
        x: clamp(drag.x0 + (e.clientX - drag.px) / rect.width, -0.05, 1.05),
        y: clamp(drag.y0 + (e.clientY - drag.py) / rect.height, -0.05, 1.05),
      });
    } else if (drag.type === 'pinch' && pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      patchLayer(drag.uid, {
        s: clamp((drag.s0 * d) / drag.d0, 0.3, 2.8),
        r: drag.r0 + (ang - drag.a0),
      });
    }
  };

  const handleStagePointerUp = (e) => {
    const drag = dragRef.current;
    if (drag && drag.type === 'handle') {
      if (e.pointerId === drag.pointerId) {
        try {
          drag.captureEl?.releasePointerCapture?.(e.pointerId);
        } catch {
          // 忽略
        }
        dragRef.current = null;
        cameraSfx.soft();
      }
      return;
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    try {
      stageRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // 忽略
    }

    if (pointersRef.current.size === 0) {
      setLiftedId(null);
      if (drag) cameraSfx.soft();
      dragRef.current = null;
    } else if (drag) {
      const [remain] = [...pointersRef.current.values()];
      const cur = layersRef.current.find((item) => item.uid === drag.uid);
      if (cur) {
        dragRef.current = {
          type: 'move',
          uid: drag.uid,
          x0: cur.x,
          y0: cur.y,
          px: remain.x,
          py: remain.y,
        };
      }
    }
  };

  const handleBringFront = () => {
    if (!selectedLayer) return;
    cameraSfx.knob();
    const rest = layers.filter((item) => item.uid !== selectedLayer.uid);
    onUpdateLayers([...rest, { ...selectedLayer, fresh: false }]);
  };

  const handleFlipX = () => {
    if (!selectedLayer) return;
    cameraSfx.knob();
    patchLayer(selectedLayer.uid, (item) => ({ flipX: !item.flipX, fresh: false }));
  };

  const handleRemoveLayer = () => {
    if (!selectedLayer) return;
    cameraSfx.peel();
    onUpdateLayers(layers.filter((item) => item.uid !== selectedLayer.uid));
    setSelectedId(null);
  };

  const film = getFilmById(photo?.filmId);
  const frame = getFrameById(frameId);
  const frameLayout = getFrameLayout(frameId, stageSize.width, stageSize.height);
  const stagePhotoUrl = isShowingOriginal && comparePhotoUrl ? comparePhotoUrl : basePhotoUrl;
  const styleIndex = Math.max(
    0,
    STICKER_STYLES.findIndex((item) => item.id === activeStyle)
  );
  const selBoxSize = selectedLayer ? stageSize.width * 0.36 * selectedLayer.s * 0.88 : 0;

  return (
    <section
      className={`wiu-cam-screen wiu-cam-leather ${active ? '' : 'is-off'}`}
      aria-label="贴纸编辑台"
    >
      {/* 顶栏金属条 */}
      <header className="wiu-cam-metal z-10 flex items-center gap-2 border-b border-black/40 px-3 pb-2.5 pt-[calc(10px+env(safe-area-inset-top,0px))] shadow-md">
        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            setSelectedId(null);
            onBack();
          }}
          aria-label="返回相机"
          className="wiu-cam-sq"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="wiu-cam-engr min-w-0 flex-1">
          <h2 className="m-0 truncate text-[15px] font-bold leading-tight">
            No.{pad2(photo?.no || 1)}
          </h2>
          <small className="block truncate text-[11px] opacity-80">
            {film.name} / {frame.name} / {STICKER_STYLE_LABELS[activeStyle] || '贴纸'}风格
          </small>
        </div>

        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onOpenQuickPreset();
          }}
          aria-label="快捷预设生成新贴纸"
          className="wiu-cam-sq"
          title="快捷预设现画贴纸"
        >
          <Plus size={18} />
        </button>

        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onOpenLibrary();
          }}
          aria-label="打开贴纸库"
          className="wiu-cam-sq"
          title="从贴纸库添加"
        >
          <Sticker size={17} />
          {stickerCount > 0 ? (
            <span
              className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
              style={{ background: 'var(--cam-stamp)' }}
            >
              {stickerCount > 99 ? '99' : stickerCount}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onOpenFramePicker();
          }}
          aria-label="选择拍立得边框"
          className="wiu-cam-sq"
          title="选择拍立得边框"
        >
          <Square size={17} />
        </button>
      </header>

      {/* 白边相纸舞台 */}
      <div
        ref={stageAreaRef}
        className="relative flex min-h-0 flex-1 items-center justify-center p-4"
      >
        <div
          className="wiu-cam-frame-preview"
          style={{
            width: `${frameLayout.width}px`,
            height: `${frameLayout.height}px`,
            padding: `${frameLayout.top}px ${frameLayout.right}px ${frameLayout.bottom}px ${frameLayout.left}px`,
            background: frame.paper,
            borderColor: frame.edge,
            backgroundImage:
              frame.texture === 'warm-paper'
                ? 'repeating-linear-gradient(0deg, rgba(116,82,46,.07) 0 1px, transparent 1px 8px), repeating-linear-gradient(90deg, rgba(255,255,255,.08) 0 1px, transparent 1px 12px)'
                : undefined,
          }}
        >
          <div
            ref={stageRef}
            className="wiu-cam-estage"
            style={{
              width: `${stageSize.width}px`,
              height: `${stageSize.height}px`,
              backgroundImage: stagePhotoUrl ? `url(${stagePhotoUrl})` : undefined,
            }}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
          >
          {!isShowingOriginal ? layers.map((layer) => {
            const isRegening = regenLayerId === layer.uid;
            const isLifted = liftedId === layer.uid;
            return (
              <div
                key={layer.uid}
                data-stk-uid={layer.uid}
                className={`wiu-cam-stk ${isLifted ? 'is-lifted' : ''} ${
                  layer.fresh ? 'is-peel' : ''
                }`}
                style={{
                  left: `${layer.x * 100}%`,
                  top: `${layer.y * 100}%`,
                  transform: `translate(-50%, -50%) rotate(${layer.r}rad) scale(${layer.s})`,
                }}
              >
                <div
                  className="wiu-cam-stk-anim"
                  onAnimationEnd={() => {
                    if (layer.fresh) onClearFresh?.(layer.uid);
                  }}
                >
                  <img
                    src={layer.renderedSrc || layer.thumbnail}
                    alt={layer.actionLabel || '角色贴纸'}
                    style={{
                      transform: `${layer.flipX ? 'scaleX(-1)' : ''} ${
                        isLifted ? 'scale(1.06)' : ''
                      }`.trim(),
                      filter: isRegening
                        ? 'blur(6px) saturate(0.25) brightness(1.4)'
                        : undefined,
                    }}
                  />
                </div>
                {isRegening ? (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <Loader2 size={24} className="animate-spin text-[#ffd38a]" />
                  </div>
                ) : null}
              </div>
            );
          }) : null}

          {selectedLayer && !isShowingOriginal ? (
            <div
              className="wiu-cam-selbox"
              style={{
                left: `${selectedLayer.x * 100}%`,
                top: `${selectedLayer.y * 100}%`,
                width: `${selBoxSize}px`,
                height: `${selBoxSize}px`,
                transform: `translate(-50%, -50%) rotate(${selectedLayer.r}rad)`,
              }}
            >
              <span
                data-handle="1"
                className="wiu-cam-sel-handle"
                aria-label="拖动缩放和旋转"
              >
                <Maximize2 size={14} />
              </span>
            </div>
          ) : null}
          </div>
        </div>
      </div>

      {/* 选中贴纸实体工具栏 */}
      <div className="flex min-h-[60px] items-center justify-center gap-2 px-3">
        {selectedLayer ? (
          <>
            <button
              type="button"
              disabled={Boolean(regenLayerId)}
              onClick={() => {
                cameraSfx.knob();
                onRegenLayer(selectedLayer);
              }}
              className="wiu-cam-tbtn"
            >
              <RefreshCw
                size={15}
                className={regenLayerId === selectedLayer.uid ? 'animate-spin' : ''}
              />
              重画
            </button>
            <button
              type="button"
              data-active={selectedLayer.whiteBorder ? '1' : '0'}
              onClick={() => {
                cameraSfx.knob();
                onToggleWhiteBorder(selectedLayer);
              }}
              className="wiu-cam-tbtn"
            >
              <Square size={15} />
              {selectedLayer.whiteBorder ? '白边开' : '白边关'}
            </button>
            <button type="button" onClick={handleFlipX} className="wiu-cam-tbtn">
              <FlipHorizontal2 size={15} />
              翻转
            </button>
            <button type="button" onClick={handleBringFront} className="wiu-cam-tbtn">
              <Layers size={15} />
              置顶
            </button>
            <button type="button" onClick={handleRemoveLayer} className="wiu-cam-tbtn is-warn">
              <Trash2 size={15} />
              撕掉
            </button>
          </>
        ) : (
          <p className="m-0 text-center text-[11px] leading-relaxed text-[#dcc6aa]">
            {layers.length > 0
              ? '点选照片上的贴纸可拖动、缩放、旋转或开关白边'
              : '照片上还没有贴纸，可点右上角贴纸库、加号预设或下方看图生成'}
          </p>
        )}
      </div>

      <div
        className="mx-4 mt-1 rounded-xl px-3 py-2.5"
        style={{
          background: 'rgba(255,255,255,0.08)',
          boxShadow: 'inset 0 0 0 1px rgba(255,235,205,0.1)',
        }}
        aria-busy={isFilmRendering}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#e6d1b7]">
          <span className="font-semibold">胶卷强度</span>
          <span style={{ fontFamily: 'var(--cam-mono)' }}>{Math.round(filmIntensity * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(filmIntensity * 100)}
          disabled={isFilmRendering || !comparePhotoUrl}
          onChange={(event) => onChangeFilmIntensity?.(Number(event.target.value) / 100)}
          aria-label="胶卷滤镜强度"
          className="mt-1.5 h-4 w-full cursor-pointer accent-[#d58a29] disabled:cursor-not-allowed disabled:opacity-45"
        />
        <div className="mt-1.5 flex gap-2">
          <button
            type="button"
            disabled={!comparePhotoUrl}
            onPointerDown={() => {
              setIsShowingOriginal(true);
              onCompareOriginal?.(true);
            }}
            onPointerUp={() => {
              setIsShowingOriginal(false);
              onCompareOriginal?.(false);
            }}
            onPointerLeave={() => {
              setIsShowingOriginal(false);
              onCompareOriginal?.(false);
            }}
            onPointerCancel={() => {
              setIsShowingOriginal(false);
              onCompareOriginal?.(false);
            }}
            className="wiu-cam-tbtn flex-1"
            aria-label="按住查看原片"
          >
            <Eye size={14} />
            按住看原片
          </button>
          <button
            type="button"
            disabled={isFilmRendering || filmIntensity <= 0 || !comparePhotoUrl}
            onClick={() => {
              cameraSfx.knob();
              onRestoreOriginal?.();
            }}
            className="wiu-cam-tbtn flex-1"
          >
            <RotateCcw size={14} />
            恢复原片色彩
          </button>
        </div>
      </div>

      {/* 四风格零成本滑动切换槽 */}
      <div className="mx-4 mt-1.5">
        <div className="wiu-cam-modes" role="radiogroup" aria-label="贴纸风格">
          <i
            className="wiu-cam-mode-slider"
            style={{ transform: `translateX(${styleIndex * 100}%)` }}
          />
          {STICKER_STYLES.map((item) => {
            const checked = item.id === activeStyle;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  if (checked) return;
                  cameraSfx.knob();
                  onChangeStyle(item.id);
                }}
                className="relative z-10 cursor-pointer border-0 bg-transparent py-2 text-[12px] font-semibold transition-colors"
                style={{ color: checked ? 'var(--cam-engrave)' : '#cdb69a' }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 底部双操作按钮 */}
      <div className="flex gap-2.5 px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-3">
        <button
          type="button"
          disabled={isVisionBusy}
          onClick={() => {
            cameraSfx.knob();
            onVisionAddSticker();
          }}
          className="wiu-cam-btn2"
        >
          {isVisionBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {isVisionBusy ? '构思绘制中...' : '看图贴一张'}
        </button>

        <button
          type="button"
          disabled={isExporting || isFilmRendering}
          onClick={() => {
            cameraSfx.knob();
            onExport();
          }}
          className="wiu-cam-btn-amber flex-1"
        >
          {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          {isExporting ? '冲印合成中...' : '冲印导出'}
        </button>
      </div>
    </section>
  );
};

export default CameraEditorScreen;
