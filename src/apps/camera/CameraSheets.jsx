// src/apps/camera/CameraSheets.jsx
//
// 次元合影相机的底部抽屉集合：
//   - FilmSelectSheet：装入胶卷抽屉
//   - CharacterSelectSheet：合影角色选择与就地外貌锁定/人设一键提炼抽屉
//   - StickerLibrarySheet：按角色/收藏筛选的透明贴纸库抽屉
//   - QuickPresetSheet：快捷动作预设 + 自定义微调词生图抽屉
//   - GallerySheet：复古接触印相底片格相册抽屉
//   - ExportPrintSheet：冲印出纸口动效与导出/发送抽屉

import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Loader2,
  Send,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { setCharacterAppearance } from '../imagestudio/appearanceService';
import { extractCharacterAppearanceFromPersona } from './cameraAiService';
import { CAMERA_FILMS, QUICK_ACTION_PRESETS, getFilmById } from './cameraConstants';
import { cameraSfx } from './cameraSound';
import CameraMemoryCard from './CameraMemoryCard';

const pad2 = (n) => String(n).padStart(2, '0');

export const FilmCanisterIcon = ({ film, className = '' }) => (
  <span
    className={`wiu-cam-can ${className}`}
    style={{ '--lab': film.lab, '--band': film.band }}
    aria-hidden="true"
  >
    <i className="wiu-cam-can-cap is-t" />
    <i className="wiu-cam-can-body">
      <b>{film.unfiltered ? '原片' : film.iso}</b>
    </i>
    <i className="wiu-cam-can-cap is-b" />
    <i className="wiu-cam-can-lead" />
  </span>
);

const SheetShell = ({ title, dark = false, onClose, children, footerNote = '' }) => (
  <>
    <div
      className="wiu-cam-scrim"
      onClick={() => {
        cameraSfx.soft();
        onClose();
      }}
    />
    <section
      className={`wiu-cam-sheet ${dark ? 'wiu-cam-leather' : 'wiu-cam-metal'}`}
      role="dialog"
      aria-label={title}
    >
      <div
        className="mx-auto mb-2.5 h-[5px] w-10 rounded-full"
        style={{
          background: dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)',
        }}
      />
      <div className={`mb-3 flex items-center justify-between ${dark ? '' : 'wiu-cam-engr'}`}>
        <h2 className="m-0 text-[16px] font-bold" style={{ color: dark ? '#f1e2cc' : undefined }}>
          {title}
        </h2>
        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onClose();
          }}
          aria-label="关闭"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 transition-transform active:scale-90"
          style={{
            background: dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
            color: dark ? '#f1e2cc' : 'var(--cam-engrave)',
          }}
        >
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">{children}</div>
      {footerNote ? (
        <p
          className={`mb-0 mt-3 text-[11px] ${dark ? '' : 'wiu-cam-engr'}`}
          style={{ color: dark ? '#cbb396' : undefined }}
        >
          {footerNote}
        </p>
      ) : null}
    </section>
  </>
);

// -------------------- 1. 装入胶卷抽屉 --------------------

export const FilmSelectSheet = ({ currentFilmId, onSelectFilm, onClose }) => (
  <SheetShell
    title="选择拍摄效果"
    onClose={onClose}
    footerNote="原片模式不消耗胶卷张数，也不加颗粒与暗角；胶卷成片会保留对应质感。闪光与日期可单独开关。切换胶卷会重置剩余张数。"
  >
    <div className="flex gap-3 overflow-x-auto pb-2 pt-1">
      {CAMERA_FILMS.map((film) => {
        const active = film.id === currentFilmId;
        return (
          <button
            key={film.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              cameraSfx.knob();
              onSelectFilm(film);
            }}
            className="flex w-[126px] flex-none cursor-pointer flex-col rounded-2xl border-0 p-2.5 text-left transition-transform active:translate-y-0.5"
            style={{
              background: active ? 'rgba(255, 248, 232, 0.85)' : 'rgba(255, 255, 255, 0.38)',
              boxShadow: active
                ? '0 3px 0 rgba(0,0,0,0.18), inset 0 0 0 2px #e39b34'
                : '0 3px 0 rgba(0,0,0,0.15), inset 0 0 0 1px rgba(0,0,0,0.08)',
              color: 'var(--cam-engrave)',
            }}
          >
            <div
              className="relative mb-2 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg"
              style={{
                background: `linear-gradient(135deg, ${film.lab}, ${film.band})`,
              }}
            >
              {film.unfiltered ? (
                <span className="grid h-10 w-14 place-items-center rounded-lg border border-black/20 bg-white/60 text-[12px] font-bold tracking-widest">
                  原片
                </span>
              ) : (
                <FilmCanisterIcon film={film} />
              )}
            </div>
            <strong className="block text-[13px] font-bold">{film.name}</strong>
            <span className="mt-0.5 block text-[10px] opacity-75">
              {film.unfiltered ? '原始色彩 / 无胶卷计数' : `ISO ${film.iso} / ${film.frames} 张`}
            </span>
            <span className="mt-0.5 block text-[10px] leading-snug opacity-70">{film.note}</span>
          </button>
        );
      })}
    </div>
  </SheetShell>
);

// -------------------- 2. 合影角色与外貌锁定抽屉 --------------------

export const CharacterSelectSheet = ({
  characters = [],
  selectedCharId,
  autoExpandCharId = null,
  onSelectCharacter,
  onCharacterAppearanceUpdated,
  onToast,
  onClose,
}) => {
  const [editingCharId, setEditingCharId] = useState(null);
  const [draftAppearance, setDraftAppearance] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const editingCharIdRef = React.useRef(null);
  editingCharIdRef.current = editingCharId;

  useEffect(() => {
    if (!autoExpandCharId) return;
    const target = characters.find((c) => String(c.id) === String(autoExpandCharId));
    if (target) {
      setEditingCharId(target.id);
      setDraftAppearance(String(target.imageAppearance || '').trim());
    }
  }, [autoExpandCharId, characters]);

  const openEditorFor = (char) => {
    if (isExtracting || isSaving) return;
    setEditingCharId(char.id);
    setDraftAppearance(String(char.imageAppearance || '').trim());
  };

  const handleExtract = async (char) => {
    if (isExtracting || isSaving) return;
    const targetId = char.id;
    setIsExtracting(true);
    cameraSfx.tick();
    try {
      const tags = await extractCharacterAppearanceFromPersona(char);
      if (String(editingCharIdRef.current) !== String(targetId)) return;
      setDraftAppearance(tags);
      cameraSfx.done();
      onToast?.('已从人设提炼外貌标签，请确认后保存');
    } catch (error) {
      cameraSfx.thud();
      onToast?.(error?.message || '提炼外貌失败，请手动填写');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSaveAppearance = async (char) => {
    if (isSaving || isExtracting) return;
    const cleaned = draftAppearance.trim();
    if (!cleaned) {
      onToast?.('外貌锁定词不能为空');
      return;
    }
    setIsSaving(true);
    try {
      await setCharacterAppearance(char.id, cleaned);
      onCharacterAppearanceUpdated?.(char.id, cleaned);
      cameraSfx.done();
      setEditingCharId(null);
      onToast?.(`已保存「${char.name}」的外貌锁定词`);
    } catch (error) {
      onToast?.(error?.message || '保存外貌失败');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SheetShell
      title="选择合影角色"
      onClose={onClose}
      footerNote="外貌锁定词与「生图室」互通；每位角色独立生成单人贴纸，合拍互不串台。"
    >
      {characters.length === 0 ? (
        <div className="py-8 text-center text-[13px] opacity-75">
          还没有创建角色，请先在消息页新建角色后再来合拍。
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pb-1">
          {characters.map((char) => {
            const isSelected = String(char.id) === String(selectedCharId);
            const hasAppearance = Boolean(String(char.imageAppearance || '').trim());
            const isEditing = String(editingCharId) === String(char.id);

            return (
              <div
                key={char.id}
                className="rounded-xl p-2.5"
                style={{
                  background: isSelected
                    ? 'rgba(255, 248, 232, 0.88)'
                    : 'rgba(255, 255, 255, 0.45)',
                  boxShadow: isSelected
                    ? 'inset 0 0 0 2px #e39b34'
                    : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      cameraSfx.knob();
                      onSelectCharacter(char);
                      if (!hasAppearance) {
                        openEditorFor(char);
                      } else {
                        onClose();
                      }
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
                  >
                    {char.avatar ? (
                      <img
                        src={char.avatar}
                        alt={char.name}
                        className="h-10 w-10 flex-none rounded-full object-cover shadow-sm"
                      />
                    ) : (
                      <div className="grid h-10 w-10 flex-none place-items-center rounded-full bg-black/10">
                        <User size={18} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[14px] font-bold">{char.name}</span>
                        {isSelected ? <Check size={14} className="flex-none text-[#b45b12]" /> : null}
                      </div>
                      <span
                        className="mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          background: hasAppearance
                            ? 'rgba(47, 106, 74, 0.14)'
                            : 'rgba(178, 58, 43, 0.14)',
                          color: hasAppearance ? '#225438' : '#8f291c',
                        }}
                      >
                        {hasAppearance ? '已锁外貌词' : '未填外貌词（生图前需补齐）'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isExtracting || isSaving}
                    onClick={() => {
                      cameraSfx.tick();
                      if (isEditing) {
                        setEditingCharId(null);
                      } else {
                        openEditorFor(char);
                      }
                    }}
                    className="flex flex-none cursor-pointer items-center gap-1 rounded-lg border-0 bg-black/10 px-2.5 py-1.5 text-[11px] font-medium transition-transform active:scale-95 disabled:opacity-45"
                  >
                    <Edit3 size={12} />
                    {isEditing ? '收起' : '外貌'}
                  </button>
                </div>

                {isEditing ? (
                  <div className="mt-2.5 border-t border-black/10 pt-2.5">
                    <textarea
                      rows={3}
                      value={draftAppearance}
                      onChange={(e) => setDraftAppearance(e.target.value)}
                      placeholder="例如：1boy, short black hair, amber eyes, black turtleneck, silver glasses"
                      className="w-full resize-none rounded-lg border border-black/15 bg-white/80 p-2 text-[12px] leading-relaxed text-[#2d2822] outline-none focus:border-[#c47d26]"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isExtracting}
                        onClick={() => handleExtract(char)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 bg-black/10 px-3 py-2 text-[11px] font-semibold transition-transform active:scale-95 disabled:opacity-50"
                      >
                        {isExtracting ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Sparkles size={13} />
                        )}
                        {isExtracting ? '正在从人设提炼...' : '从人设一键提炼'}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveAppearance(char)}
                        className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border-0 bg-[#d58a29] px-3.5 py-2 text-[11px] font-bold text-[#2b1704] transition-transform active:scale-95 disabled:opacity-50"
                      >
                        {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                        保存
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </SheetShell>
  );
};

// -------------------- 3. 贴纸库抽屉 --------------------

export const StickerLibrarySheet = ({
  stickers = [],
  currentChar,
  onPickSticker,
  onToggleFavorite,
  onDeleteSticker,
  onOpenQuickPreset,
  onClose,
}) => {
  const [filterMode, setFilterMode] = useState(currentChar ? 'current' : 'all');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  const visibleStickers = stickers.filter((item) => {
    if (filterMode === 'fav') return item.favorite;
    if (filterMode === 'current' && currentChar) {
      return String(item.characterId) === String(currentChar.id);
    }
    return true;
  });

  return (
    <SheetShell
      title="贴纸库"
      onClose={onClose}
      footerNote="点选任意一张贴纸即可直接贴到当前照片上（零等待、不消耗生图额度）。"
    >
      <div className="mb-3 flex items-center gap-1.5">
        {currentChar ? (
          <button
            type="button"
            onClick={() => {
              cameraSfx.tick();
              setFilterMode('current');
            }}
            className="cursor-pointer rounded-full border-0 px-3 py-1 text-[11px] font-semibold"
            style={{
              background: filterMode === 'current' ? '#3a2417' : 'rgba(0,0,0,0.09)',
              color: filterMode === 'current' ? '#f6e7d4' : 'var(--cam-engrave)',
            }}
          >
            {currentChar.name}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            cameraSfx.tick();
            setFilterMode('all');
          }}
          className="cursor-pointer rounded-full border-0 px-3 py-1 text-[11px] font-semibold"
          style={{
            background: filterMode === 'all' ? '#3a2417' : 'rgba(0,0,0,0.09)',
            color: filterMode === 'all' ? '#f6e7d4' : 'var(--cam-engrave)',
          }}
        >
          全部角色
        </button>
        <button
          type="button"
          onClick={() => {
            cameraSfx.tick();
            setFilterMode('fav');
          }}
          className="cursor-pointer rounded-full border-0 px-3 py-1 text-[11px] font-semibold"
          style={{
            background: filterMode === 'fav' ? '#3a2417' : 'rgba(0,0,0,0.09)',
            color: filterMode === 'fav' ? '#f6e7d4' : 'var(--cam-engrave)',
          }}
        >
          仅收藏
        </button>
      </div>

      {visibleStickers.length === 0 ? (
        <div className="py-7 text-center text-[12px] leading-relaxed opacity-80">
          <p className="m-0">这里还没有存好的 Q 版贴纸。</p>
          {onOpenQuickPreset ? (
            <button
              type="button"
              onClick={() => {
                cameraSfx.knob();
                onOpenQuickPreset();
              }}
              className="wiu-cam-btn-amber mt-3 !h-9 !px-4 !text-[12px]"
            >
              <Sparkles size={14} />
              去快捷预设现画一张
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 pb-1">
          {visibleStickers.map((st) => {
            const confirming = pendingDeleteId === st.id;
            return (
              <div key={st.id} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => {
                    cameraSfx.knob();
                    onPickSticker(st);
                  }}
                  className="aspect-square w-full cursor-pointer overflow-hidden rounded-xl border-0 p-1.5 transition-transform active:scale-95"
                  style={{
                    background:
                      'repeating-conic-gradient(rgba(0,0,0,0.06) 0 25%, transparent 0 50%) 0 0 / 12px 12px, rgba(255,255,255,0.55)',
                    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.09)',
                  }}
                >
                  <img
                    src={st.thumbnail}
                    alt={st.actionLabel}
                    className="h-full w-full object-contain"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    cameraSfx.tick();
                    onToggleFavorite(st.id, !st.favorite);
                  }}
                  aria-label={st.favorite ? '取消收藏' : '收藏贴纸'}
                  className="absolute left-1 top-1 grid h-6 w-6 cursor-pointer place-items-center rounded-full border-0 bg-white/80 shadow-sm"
                  style={{ color: st.favorite ? '#d98218' : '#7a7267' }}
                >
                  <Star size={12} fill={st.favorite ? '#e39b34' : 'none'} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    cameraSfx.tick();
                    if (confirming) {
                      onDeleteSticker(st.id);
                      setPendingDeleteId(null);
                    } else {
                      setPendingDeleteId(st.id);
                    }
                  }}
                  aria-label="删除贴纸"
                  className="absolute right-1 top-1 flex h-6 cursor-pointer items-center justify-center rounded-full border-0 px-1.5 text-[10px] font-bold text-white shadow-sm"
                  style={{ background: confirming ? '#b23a2b' : 'rgba(65, 50, 42, 0.8)' }}
                >
                  {confirming ? '确认删' : <Trash2 size={11} />}
                </button>

                <span className="mt-1 truncate text-center text-[10px] font-medium">
                  {st.characterName ? `${st.characterName} · ` : ''}
                  {st.actionLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </SheetShell>
  );
};

// -------------------- 4. 快捷预设现场生图抽屉 --------------------

export const QuickPresetSheet = ({
  currentChar,
  includeArtistTags,
  onToggleArtistTags,
  isGenerating,
  onGenerate,
  onOpenCharSelect,
  onClose,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState(QUICK_ACTION_PRESETS[0].id);
  const [customNote, setCustomNote] = useState('');

  const activePreset =
    QUICK_ACTION_PRESETS.find((p) => p.id === selectedPresetId) || QUICK_ACTION_PRESETS[0];

  const handleSubmit = () => {
    if (isGenerating) return;
    cameraSfx.knob();
    const combinedPrompt = [activePreset?.prompt || '', customNote.trim()]
      .filter(Boolean)
      .join(', ');
    onGenerate({
      actionLabel: customNote.trim() ? `${activePreset.label}·微调` : activePreset.label,
      actionPrompt: combinedPrompt,
    });
  };

  return (
    <SheetShell
      title="快捷预设绘制贴纸"
      onClose={onClose}
      footerNote="绘制完成后将自动去除纯白背景、贴到照片上，并同步收藏进贴纸库。"
    >
      <div className="mb-3 flex items-center justify-between rounded-xl bg-white/50 px-3 py-2">
        <div className="min-w-0 text-[12px]">
          <span className="opacity-70">当前绘制角色：</span>
          <strong className="ml-1">{currentChar ? currentChar.name : '未选择角色'}</strong>
        </div>
        <button
          type="button"
          onClick={() => {
            cameraSfx.tick();
            onOpenCharSelect();
          }}
          className="cursor-pointer rounded-lg border-0 bg-black/10 px-2.5 py-1 text-[11px] font-semibold"
        >
          切换角色
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {QUICK_ACTION_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                cameraSfx.tick();
                setSelectedPresetId(preset.id);
              }}
              className="cursor-pointer rounded-xl border-0 px-2 py-2.5 text-[11px] font-semibold transition-transform active:scale-95"
              style={{
                background: active ? '#3a2417' : 'rgba(255,255,255,0.55)',
                color: active ? '#f6e7d4' : 'var(--cam-engrave)',
                boxShadow: active ? '0 2px 0 #1b0f08' : 'inset 0 0 0 1px rgba(0,0,0,0.08)',
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-[11px] font-medium opacity-80">
          补充动作或小道具（可选，支持英文标签或简短描述）
        </label>
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder="例如：holding strawberry cake, blush"
          className="w-full rounded-xl border border-black/15 bg-white/75 px-3 py-2 text-[12px] text-[#2d2822] outline-none focus:border-[#c47d26]"
        />
      </div>

      <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl bg-black/5 px-3 py-2 text-[11px]">
        <span>带上生图室已启用的画师串（默认关闭以保护纯白底抠图）</span>
        <input
          type="checkbox"
          checked={includeArtistTags}
          onChange={(e) => onToggleArtistTags(e.target.checked)}
          className="ml-2 h-4 w-4 accent-[#c47d26]"
        />
      </label>

      <button
        type="button"
        disabled={isGenerating || !currentChar}
        onClick={handleSubmit}
        className="wiu-cam-btn-amber mt-3.5 w-full"
      >
        {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        {isGenerating ? '正在绘制并自动去背...' : '生成这张 Q 版贴纸'}
      </button>
    </SheetShell>
  );
};

// -------------------- 5. 接触印相底片格相册抽屉 --------------------

export const GallerySheet = ({ photos = [], onOpenPhoto, onDeletePhoto, onClose }) => {
  const [confirmId, setConfirmId] = useState(null);
  const [memoryPhoto, setMemoryPhoto] = useState(null);

  return (
    <SheetShell title="底片相册" dark onClose={onClose}>
      <div className="wiu-cam-contact">
        {photos.length === 0 ? (
          <p className="m-0 py-7 text-center text-[12px] leading-relaxed text-[#d8c3a8]">
            还没有冲印过底片。选一张照片按下快门，第一格底片会出现在这里。
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo) => {
              const film = getFilmById(photo.filmId);
              const isConfirming = confirmId === photo.id;
              return (
                <div key={photo.id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      cameraSfx.knob();
                      onOpenPhoto(photo);
                    }}
                    className="w-full cursor-pointer border-0 bg-transparent p-0 text-left transition-transform active:scale-95"
                  >
                    <span
                      className="relative block aspect-[3/4] w-full overflow-hidden rounded-sm bg-black bg-cover bg-center"
                      style={{
                        backgroundImage: `url(${photo.exportedThumbnail || photo.thumbnail})`,
                      }}
                    >
                      {photo.exported ? (
                        <em className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-0.5 text-[10px] not-italic text-[#fff3e2]">
                          已冲印
                        </em>
                      ) : null}
                    </span>
                    {photo.backMessage ? (
                      <span
                        className="absolute bottom-5 left-1 rounded-full bg-[#f1d59f]/90 px-1.5 py-0.5 text-[9px] font-bold text-[#5f3f2a]"
                        title="查看背面留言"
                      >
                        留言
                      </span>
                    ) : null}
                    <span className="mt-1 flex items-center justify-between text-[10px]">
                      <span style={{ fontFamily: 'var(--cam-mono)', color: 'var(--cam-stamp)' }}>
                        {pad2(photo.no)}
                      </span>
                      <span className="truncate text-[#b99a80]">{film.name}</span>
                    </span>
                  </button>

                  {photo.backMessage ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        cameraSfx.knob();
                        setMemoryPhoto(photo);
                      }}
                      className="absolute left-1 top-1 rounded-full border-0 bg-[#f1d59f]/90 px-1.5 py-0.5 text-[9px] font-bold text-[#5f3f2a]"
                    >
                      看留言
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cameraSfx.tick();
                      if (isConfirming) {
                        onDeletePhoto(photo.id);
                        setConfirmId(null);
                      } else {
                        setConfirmId(photo.id);
                      }
                    }}
                    aria-label="删除底片"
                    className="absolute right-1 top-1 rounded-full border-0 px-1.5 py-0.5 text-[9px] font-bold text-white"
                    style={{
                      background: isConfirming ? '#b23a2b' : 'rgba(20, 12, 8, 0.72)',
                    }}
                  >
                    {isConfirming ? '确认删' : <Trash2 size={10} />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {memoryPhoto ? (
        <CameraMemoryCard
          overlay
          photoUrl={memoryPhoto.exportedThumbnail || memoryPhoto.thumbnail}
          caption={`No.${pad2(memoryPhoto.no)}`}
          dateText={memoryPhoto.dateText}
          backMessage={memoryPhoto.backMessage}
          onClose={() => setMemoryPhoto(null)}
        />
      ) : null}
    </SheetShell>
  );
};

// -------------------- 6. 冲印完成出纸口抽屉 --------------------

export const ExportPrintSheet = ({
  exportDataUrl,
  caption,
  dateText,
  backMessage = null,
  canGenerateMessage = false,
  onGenerateMessage = null,
  isGeneratingMessage = false,
  onDownload,
  onSendToChat,
  isSendingToChat = false,
  onClose,
}) => {
  const [printedOut, setPrintedOut] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      cameraSfx.print();
      setPrintedOut(true);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [exportDataUrl]);

  return (
    <SheetShell
      title="冲印完成"
      onClose={onClose}
      footerNote="在手机上长按冲印照片也可以直接保存到系统相册。"
    >
      <div className="wiu-cam-slot" />
      <div className="wiu-cam-printwrap">
        <div className={`wiu-cam-print ${printedOut ? 'is-out' : ''}`}>
          <CameraMemoryCard
            photoUrl={exportDataUrl}
            caption={caption}
            dateText={dateText}
            backMessage={backMessage}
            onGenerate={canGenerateMessage ? onGenerateMessage : null}
            isGenerating={isGeneratingMessage}
          />
        </div>
      </div>

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onDownload();
          }}
          className="wiu-cam-btn2 flex-1"
        >
          <Download size={15} />
          存到相册
        </button>
        {onSendToChat ? (
          <button
            type="button"
            disabled={isSendingToChat}
            onClick={() => {
              cameraSfx.knob();
              onSendToChat();
            }}
            className="wiu-cam-btn-amber flex-1"
          >
            {isSendingToChat ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            发给角色
          </button>
        ) : null}
      </div>
    </SheetShell>
  );
};

// -------------------- 7. 多聊天窗发送目标选择抽屉 --------------------

export const ChatTargetSheet = ({
  characterName = '',
  chats = [],
  isSending = false,
  onPickChat,
  onClose,
}) => (
  <SheetShell
    title={`选择发往「${characterName || '角色'}」的聊天框`}
    onClose={onClose}
    footerNote="合影将以照片消息发进选中的聊天室，角色下一次对话就能看到。"
  >
    <div className="flex flex-col gap-2 pb-1">
      {chats.map((chat, idx) => (
        <button
          key={chat.id}
          type="button"
          disabled={isSending}
          onClick={() => {
            cameraSfx.knob();
            onPickChat(chat);
          }}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border-0 bg-white/60 px-3.5 py-3 text-left transition-transform active:scale-[0.98] disabled:opacity-50"
          style={{
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.08)',
            color: 'var(--cam-engrave)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold">
              {chat.title || chat.name || `${characterName || '角色'}的聊天框 #${idx + 1}`}
            </div>
            {chat.remark || chat.scenario ? (
              <div className="mt-0.5 truncate text-[11px] opacity-70">
                {chat.remark || chat.scenario}
              </div>
            ) : null}
          </div>
          <Send size={14} className="ml-2 flex-none opacity-75" />
        </button>
      ))}
    </div>
  </SheetShell>
);
