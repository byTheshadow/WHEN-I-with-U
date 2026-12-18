import React, { useState } from 'react';
import { Loader2, RefreshCw, RotateCw, Sparkles, X } from 'lucide-react';
import { cameraSfx } from './cameraSound';

const hasMessageContent = (message) =>
  Boolean(message?.review || message?.message || message?.nextShot);

const MemoryFace = ({ children, style }) => (
  <div
    className="absolute inset-0 overflow-hidden rounded-sm"
    style={{
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
      ...style,
    }}
  >
    {children}
  </div>
);

const CameraMemoryCard = ({
  photoUrl = '',
  caption = '',
  dateText = '',
  backMessage = null,
  onGenerate = null,
  isGenerating = false,
  onClose = null,
  overlay = false,
}) => {
  const [flipped, setFlipped] = useState(false);
  const hasMessage = hasMessageContent(backMessage);

  const toggleFlip = () => {
    cameraSfx.knob();
    setFlipped((value) => !value);
  };

  const card = (
    <div className="w-full max-w-[286px]">
      <div className="relative w-full" style={{ perspective: '1200px' }}>
        <div
          className="relative aspect-[3/4] w-full transition-transform duration-500"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          <MemoryFace style={{ background: 'var(--cam-paper)', padding: 10 }}>
            <div className="flex h-full flex-col">
              <div className="min-h-0 flex-1 overflow-hidden bg-black">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="冲印合影照片"
                    className="h-full w-full object-cover"
                    style={{ WebkitTouchCallout: 'default' }}
                  />
                ) : (
                  <div className="grid h-full place-items-center text-[12px] text-[#b29a84]">
                    暂无照片预览
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 px-0.5 pt-2 text-[11px] text-[#7a6c5c]">
                <span className="truncate">{caption}</span>
                <span className="flex-none" style={{ fontFamily: 'var(--cam-mono)' }}>
                  {dateText}
                </span>
              </div>
            </div>
          </MemoryFace>

          <MemoryFace
            style={{
              transform: 'rotateY(180deg)',
              background:
                'radial-gradient(circle at 18% 15%, rgba(255,255,255,0.42), transparent 34%), linear-gradient(145deg, #f2e5ca, #dfc7a2)',
              color: '#604936',
              padding: 18,
            }}
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7656]">
                    Photo Booth / Back Side
                  </div>
                  <div className="mt-1 text-[16px] font-bold">写给你的这一格</div>
                </div>
                <span className="mt-1 h-3 w-3 rounded-full bg-[#b65a43] shadow-inner" />
              </div>

              {hasMessage ? (
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto text-[12px] leading-relaxed">
                  {backMessage.review ? (
                    <section>
                      <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-[#9a7656]">
                        这一格看起来
                      </div>
                      <p className="m-0">{backMessage.review}</p>
                    </section>
                  ) : null}
                  {backMessage.message ? (
                    <section className="rounded-xl bg-white/35 px-3 py-2.5">
                      <p className="m-0">{backMessage.message}</p>
                    </section>
                  ) : null}
                  {backMessage.nextShot ? (
                    <section className="mt-auto border-t border-[#b99570]/45 pt-2.5">
                      <div className="mb-1 text-[10px] font-bold tracking-[0.14em] text-[#9a7656]">
                        下次一起拍
                      </div>
                      <p className="m-0">{backMessage.nextShot}</p>
                    </section>
                  ) : null}
                </div>
              ) : (
                <div className="grid flex-1 place-items-center text-center text-[12px] leading-relaxed text-[#9a7656]">
                  这张相纸还没有背面留言。
                </div>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-[#b99570]/45 pt-2 text-[10px] text-[#9a7656]">
                <span>{backMessage?.characterName || '合影角色'}</span>
                <span style={{ fontFamily: 'var(--cam-mono)' }}>{dateText}</span>
              </div>
            </div>
          </MemoryFace>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {hasMessage ? (
          <>
            <button
              type="button"
              onClick={toggleFlip}
              className="wiu-cam-btn2 flex-1"
            >
              <RotateCw size={15} />
              {flipped ? '看正面' : '翻到背面'}
            </button>
            {onGenerate ? (
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  cameraSfx.knob();
                  onGenerate();
                }}
                className="wiu-cam-btn-amber flex-1"
              >
                {isGenerating ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                {isGenerating ? '重写中...' : '重新写一版'}
              </button>
            ) : null}
          </>
        ) : onGenerate ? (
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => {
              cameraSfx.knob();
              onGenerate();
            }}
            className="wiu-cam-btn-amber flex-1"
          >
            {isGenerating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {isGenerating ? '正在写留言...' : '让 TA 写留言'}
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={() => {
              cameraSfx.knob();
              onClose();
            }}
            className="wiu-cam-btn2"
            aria-label="关闭留言卡"
          >
            <X size={15} />
          </button>
        ) : null}
      </div>
    </div>
  );

  if (!overlay) return card;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/65 px-5 py-8">
      <div className="wiu-cam-metal w-full max-w-[330px] rounded-3xl p-4 shadow-2xl">
        <div className="mb-2 flex items-center justify-between">
          <span className="wiu-cam-engr text-[13px] font-bold">拍立得背面</span>
          {onClose ? (
            <button
              type="button"
              onClick={() => {
                cameraSfx.knob();
                onClose();
              }}
              className="grid h-8 w-8 place-items-center rounded-full border-0 bg-black/10 text-[#5f4a38]"
              aria-label="关闭留言卡"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>
        {card}
      </div>
    </div>
  );
};

export { hasMessageContent };
export default CameraMemoryCard;
