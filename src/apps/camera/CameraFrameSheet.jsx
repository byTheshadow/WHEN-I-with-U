import React from 'react';
import { Check, X } from 'lucide-react';
import { CAMERA_FRAME_PRESETS } from './cameraCreativeConstants';
import { cameraSfx } from './cameraSound';

const FrameSwatch = ({ frame }) => (
  <span
    className="wiu-cam-frame-swatch"
    style={{
      background: frame.paper,
      borderColor: frame.edge,
      boxShadow:
        frame.texture === 'warm-paper'
          ? 'inset 0 0 0 2px rgba(123, 91, 56, 0.12)'
          : undefined,
    }}
    aria-hidden="true"
  />
);

const CameraFrameSheet = ({ currentFrameId = 'none', onSelect, onClose }) => (
  <>
    <div className="wiu-cam-scrim" onClick={onClose} />
    <section className="wiu-cam-sheet wiu-cam-metal" role="dialog" aria-label="选择拍立得边框">
      <div className="mx-auto mb-2.5 h-[5px] w-10 rounded-full bg-black/20" />
      <div className="mb-3 flex items-center justify-between wiu-cam-engr">
        <h2 className="m-0 text-[16px] font-bold">拍立得边框</h2>
        <button
          type="button"
          onClick={() => {
            cameraSfx.knob();
            onClose();
          }}
          aria-label="关闭边框选择"
          className="grid h-8 w-8 place-items-center rounded-full border-0 bg-black/10 transition-transform active:scale-90"
        >
          <X size={17} />
        </button>
      </div>
      <div className="grid gap-2.5">
        {CAMERA_FRAME_PRESETS.map((frame) => {
          const selected = frame.id === currentFrameId;
          return (
            <button
              key={frame.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (selected) return;
                cameraSfx.knob();
                onSelect(frame.id);
              }}
              className="flex min-h-[68px] items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-transform active:scale-[0.98]"
              style={{
                borderColor: selected ? 'var(--accent-color)' : 'var(--card-border)',
                background: selected ? 'var(--control-soft-bg)' : 'rgba(255,255,255,0.06)',
                color: 'var(--text-main)',
              }}
            >
              <FrameSwatch frame={frame} />
              <span className="min-w-0 flex-1">
                <strong className="block text-[13px]">{frame.name}</strong>
                <small className="mt-0.5 block text-[11px] opacity-70">{frame.note}</small>
              </span>
              {selected ? <Check size={17} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </section>
  </>
);

export default CameraFrameSheet;
