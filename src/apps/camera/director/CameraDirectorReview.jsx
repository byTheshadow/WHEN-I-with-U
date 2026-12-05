import React, { useState } from 'react';
import { Check, Clapperboard, RefreshCcw } from 'lucide-react';
import './cameraDirector.css';

const CameraDirectorReview = ({ photo, evaluation, onKeep, onRetake }) => {
  const [confirmingRetake, setConfirmingRetake] = useState(false);
  const [isRetaking, setIsRetaking] = useState(false);

  const handleConfirmRetake = async () => {
    if (isRetaking) return;
    setIsRetaking(true);
    try {
      await onRetake();
    } finally {
      setIsRetaking(false);
    }
  };

  return (
    <>
      <div className="wiu-cam-scrim wiu-cam-director-layer" />
      <section className="wiu-cam-director-review" aria-label="角色导演评价">
        <div className="wiu-cam-director-kicker">
          <Clapperboard size={13} />
          DIRECTOR REVIEW
        </div>
        <div className="wiu-cam-director-review-photo">
          {photo?.thumbnail ? <img src={photo.thumbnail} alt="刚拍摄的照片" /> : null}
          <span>No.{String(photo?.no || '').padStart(2, '0')}</span>
        </div>
        <p className="wiu-cam-director-review-line">
          {evaluation?.line || '这一格已经保存好了。'}
        </p>
        <p className="wiu-cam-director-review-note">
          {confirmingRetake
            ? '确认后会删除当前照片，再拍一张新的。'
            : '保留会把当前照片留在相册；重拍前会再次确认删除。'}
        </p>
        {confirmingRetake ? (
          <div className="wiu-cam-director-retake-confirm">
            <strong>删除当前照片并重拍吗？</strong>
            <div>
              <button type="button" className="wiu-cam-btn2" onClick={() => setConfirmingRetake(false)}>
                取消
              </button>
              <button
                type="button"
                className="wiu-cam-btn-amber"
                disabled={isRetaking}
                onClick={handleConfirmRetake}
              >
                删除并重拍
              </button>
            </div>
          </div>
        ) : (
          <div className="wiu-cam-director-review-actions">
            <button
              type="button"
              className="wiu-cam-btn2"
              onClick={() => setConfirmingRetake(true)}
            >
              <RefreshCcw size={14} />
              重拍这一张
            </button>
            <button type="button" className="wiu-cam-btn-amber" onClick={onKeep}>
              <Check size={14} />
              保留并继续
            </button>
          </div>
        )}
      </section>
    </>
  );
};

export default CameraDirectorReview;
