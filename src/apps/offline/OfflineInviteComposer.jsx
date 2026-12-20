import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';

import {
  proposeOfflineSessionByUser,
  validateUserOfflineInviteTime,
  OFFLINE_INVITE_MIN_DELAY_MS,
  OFFLINE_INVITE_MAX_DELAY_MS,
} from './offlineSessionService';
import { evaluateUserProposedOfflineSession } from './offlineSessionJudgeService';
import { triggerGlobalToast } from '../../components/NotificationToast';

const OfflineInviteComposer = ({ chatId, characterId, onClose, onCreated }) => {
  const [sceneLabel, setSceneLabel] = useState('');
  const [sceneDescription, setSceneDescription] = useState('');
  const [scheduledForLocal, setScheduledForLocal] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const scheduledForInputRef = useRef(null);

  const toDateTimeLocalValue = (date) => {
    const timezoneOffsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - timezoneOffsetMs).toISOString().slice(0, 16);
  };

  const minScheduledFor = toDateTimeLocalValue(
    new Date(Date.now() + OFFLINE_INVITE_MIN_DELAY_MS),
  );
  const maxScheduledFor = toDateTimeLocalValue(
    new Date(Date.now() + OFFLINE_INVITE_MAX_DELAY_MS),
  );

  const getScheduledForInputError = (input) => {
    if (!input.value || input.validity.valueMissing) return '请选择见面时间。';
    if (input.validity.badInput) return '请输入有效的见面时间。';
    if (input.validity.rangeUnderflow) return '见面时间至少要安排在 30 分钟后。';
    if (input.validity.rangeOverflow) return '见面时间不能超过 7 天后。';
    return '';
  };

  const handleScheduledForInput = (event) => {
    const input = event.currentTarget;
    const inputError = getScheduledForInputError(input);
    input.setCustomValidity(inputError);
    setScheduledForLocal(input.value);
    setErrorMessage(inputError);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (!sceneLabel.trim()) {
      setErrorMessage('请先填写见面场景。');
      return;
    }

    const scheduledForInput = scheduledForInputRef.current;
    if (!scheduledForInput || !event.currentTarget.reportValidity()) {
      setErrorMessage(
        getScheduledForInputError(scheduledForInput || { value: '', validity: { valueMissing: true } }),
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const scheduledFor = validateUserOfflineInviteTime(scheduledForLocal);

      const sessionId = await proposeOfflineSessionByUser({
        chatId,
        characterId,
        sceneLabel: sceneLabel.trim(),
        sceneDescription: sceneDescription.trim(),
        scheduledFor,
      });

      await onCreated?.();
      onClose?.();

      const reviewResult = await evaluateUserProposedOfflineSession(sessionId);
      if (reviewResult && !reviewResult.ok) {
        triggerGlobalToast({
          title: '邀约已发出，但回应暂时失败',
          content: '请回到邀约卡片，点击“重试审核”。',
          iconType: 'bell',
          duration: 6000,
        });
      }
    } catch (error) {
      const message = error?.message || '邀约发送失败，请稍后再试。';
      setErrorMessage(message);
      triggerGlobalToast({
        title: '线下邀约未发出',
        content: message,
        iconType: 'bell',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-2xl p-4 text-xs"
        style={{ background: 'var(--card-bg-gradient)', color: 'var(--text-main)' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="font-semibold">邀请线下见面</span>
          <button type="button" onClick={onClose} className="p-1 opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <input
            type="text"
            value={sceneLabel}
            onChange={(event) => setSceneLabel(event.target.value)}
            placeholder="见面场景（如：傍晚的河边散步）"
            className="w-full rounded-xl p-2 outline-none"
            style={{ background: 'var(--control-soft-bg)', color: 'var(--text-main)' }}
          />

          <textarea
            value={sceneDescription}
            onChange={(event) => setSceneDescription(event.target.value)}
            placeholder="场景细节（可选）"
            rows={2}
            className="w-full resize-none rounded-xl p-2 outline-none"
            style={{ background: 'var(--control-soft-bg)', color: 'var(--text-main)' }}
          />

          <input
            ref={scheduledForInputRef}
            type="datetime-local"
            value={scheduledForLocal}
            min={minScheduledFor}
            max={maxScheduledFor}
            required
            onInput={handleScheduledForInput}
            onChange={handleScheduledForInput}
            onInvalid={(event) => {
              setErrorMessage(getScheduledForInputError(event.currentTarget));
            }}
            className="w-full rounded-xl p-2 outline-none"
            style={{ background: 'var(--control-soft-bg)', color: 'var(--text-main)' }}
          />

          <div className="text-[11px] opacity-60">
            可安排在 30 分钟后至 7 天内。
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border px-3 py-2 text-[12px]"
              style={{
                borderColor: 'var(--accent-color)',
                color: 'var(--text-main)',
                background: 'var(--control-soft-bg)',
              }}
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !sceneLabel.trim() || !scheduledForLocal}
            className="w-full rounded-full py-2 font-semibold disabled:opacity-50"
            style={{ background: 'var(--accent-color)', color: 'var(--accent-foreground)' }}
          >
            发出邀约
          </button>
        </form>
      </div>
    </div>
  );
};

export default OfflineInviteComposer;
