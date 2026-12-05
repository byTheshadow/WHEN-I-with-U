import React from 'react';
import {
  Camera,
  Check,
  Clapperboard,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  DIRECTOR_LIMITS,
  DIRECTOR_PERSONALITIES,
  DIRECTOR_STATUS,
} from './cameraDirectorConstants';
import './cameraDirector.css';

const OptionButton = ({ active, children, onClick, disabled = false }) => (
  <button
    type="button"
    className="wiu-cam-director-option"
    data-active={active ? '1' : '0'}
    disabled={disabled}
    onClick={onClick}
  >
    {children}
  </button>
);

export const CameraDirectorSheet = ({
  character,
  settings,
  liveCameraOn,
  onChange,
  onAuthorize,
  onClose,
}) => (
  <>
    <div className="wiu-cam-scrim wiu-cam-director-layer" onClick={onClose} />
    <section className="wiu-cam-sheet wiu-cam-director-sheet" aria-label="角色导演设置">
      <div className="wiu-cam-slot" />
      <header className="wiu-cam-director-head">
        <div>
          <div className="wiu-cam-director-kicker">
            <Clapperboard size={13} />
            PHOTO DIRECTOR
          </div>
          <h2>角色导演模式</h2>
          <p>
            {character
              ? `${character.name} 会先提示你，再通过倒计时决定拍摄时机。`
              : '请先选择一位合影角色，再授权自动拍摄。'}
          </p>
        </div>
        <button type="button" className="wiu-cam-director-iconbtn" aria-label="关闭" onClick={onClose}>
          <X size={17} />
        </button>
      </header>

      <div className="wiu-cam-director-scroll">
        <section className="wiu-cam-director-section">
          <div className="wiu-cam-director-label">导演性格</div>
          <div className="wiu-cam-director-personalities">
            {DIRECTOR_PERSONALITIES.map((personality) => (
              <button
                type="button"
                key={personality.id}
                className="wiu-cam-director-personality"
                data-active={settings.personality === personality.id ? '1' : '0'}
                onClick={() => onChange({ personality: personality.id })}
              >
                <span>{personality.name}</span>
                <small>{personality.description}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="wiu-cam-director-section">
          <div className="wiu-cam-director-label">本次最多拍摄</div>
          <div className="wiu-cam-director-options">
            {DIRECTOR_LIMITS.maxShots.map((count) => (
              <OptionButton
                key={count}
                active={settings.maxShots === count}
                onClick={() => onChange({ maxShots: count })}
              >
                {count} 张
              </OptionButton>
            ))}
          </div>
        </section>

        <section className="wiu-cam-director-section">
          <div className="wiu-cam-director-label">两张照片之间的冷却</div>
          <div className="wiu-cam-director-options">
            {DIRECTOR_LIMITS.cooldownSec.map((seconds) => (
              <OptionButton
                key={seconds}
                active={settings.cooldownSec === seconds}
                onClick={() => onChange({ cooldownSec: seconds })}
              >
                {seconds} 秒
              </OptionButton>
            ))}
          </div>
        </section>

        <section className="wiu-cam-director-toggles">
          <button
            type="button"
            className="wiu-cam-director-toggle"
            data-active={settings.soundOn ? '1' : '0'}
            onClick={() => onChange({ soundOn: !settings.soundOn })}
          >
            {settings.soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>倒计时声音提示</span>
            <b>{settings.soundOn ? '开' : '关'}</b>
          </button>
          <button
            type="button"
            className="wiu-cam-director-toggle"
            data-active={settings.flashOn ? '1' : '0'}
            onClick={() => onChange({ flashOn: !settings.flashOn })}
          >
            <Zap size={15} />
            <span>拍摄时闪光</span>
            <b>{settings.flashOn ? '开' : '关'}</b>
          </button>
        </section>

        <section className="wiu-cam-director-future">
          <div>
            <strong>互动拍摄与随机抓拍</strong>
            <span>后续版本开放</span>
          </div>
          <p>第一版只实现有明确提示的角色喊拍，不会静默拍摄。</p>
        </section>

        <div className="wiu-cam-director-consent">
          <ShieldCheck size={16} />
          <span>授权后，角色只会提出拍摄意图，真正的快门仍由相机页面统一校验和执行。</span>
        </div>
      </div>

      <footer className="wiu-cam-director-footer">
        <div className="wiu-cam-director-camera-state">
          <Camera size={14} />
          {liveCameraOn ? '实时镜头已开启' : '需要先开启实时镜头'}
        </div>
        <button
          type="button"
          className="wiu-cam-btn-amber wiu-cam-director-authorize"
          disabled={!character || !liveCameraOn}
          onClick={onAuthorize}
        >
          <Check size={15} />
          授权并开始喊拍
        </button>
      </footer>
    </section>
  </>
);

export const CameraDirectorPanel = ({
  character,
  status,
  line,
  shotCount,
  maxShots,
  onPause,
  onResume,
  onExit,
}) => {
  const isPaused = status === DIRECTOR_STATUS.PAUSED;
  const isBusy = [
    DIRECTOR_STATUS.PROMPTING,
    DIRECTOR_STATUS.COUNTDOWN,
    DIRECTOR_STATUS.PROCESSING,
  ].includes(status);

  return (
    <aside className="wiu-cam-director-panel" aria-live="polite">
      <div className="wiu-cam-director-panel-top">
        <span className="wiu-cam-director-live">
          <i />
          {character?.name || '角色'} 导演中
        </span>
        <span className="wiu-cam-director-count">{shotCount}/{maxShots}</span>
      </div>
      <div className="wiu-cam-director-line">{line || '导演正在准备下一句提示。'}</div>
      <div className="wiu-cam-director-panel-actions">
        <button type="button" onClick={isPaused ? onResume : onPause} disabled={isBusy}>
          {isPaused ? <Play size={13} /> : <Pause size={13} />}
          {isPaused ? '继续' : '暂停'}
        </button>
        <button type="button" onClick={onExit}>
          退出导演
        </button>
      </div>
    </aside>
  );
};

export default CameraDirectorSheet;
