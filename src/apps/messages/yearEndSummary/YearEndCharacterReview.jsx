import React, { useEffect, useMemo, useState } from 'react';
import { Check, LockKeyhole, RotateCcw } from 'lucide-react';
import {
  YEAR_END_SUMMARY_ANSWER_STATUS,
  YEAR_END_SUMMARY_QUESTIONS,
  YEAR_END_SUMMARY_STATUS,
} from './yearEndSummaryConstants';

const readAnswer = (summary, questionId) => summary?.answers?.character?.[questionId] || '';
const readState = (summary, questionId) => summary?.answerStates?.character?.[questionId]
  || YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER;

export default function YearEndCharacterReview({ summary, onSave, onConfirm, onRegenerate, isBusy }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [isNoAnswer, setIsNoAnswer] = useState(false);
  const [notice, setNotice] = useState('');
  const question = YEAR_END_SUMMARY_QUESTIONS[index];
  const isCompleted = summary?.status === YEAR_END_SUMMARY_STATUS.COMPLETED;
  const needsRegeneration = Boolean(summary?.needsCharacterRegeneration);

  useEffect(() => {
    if (!question) return;
    setAnswer(readAnswer(summary, question.id));
    setIsNoAnswer(readState(summary, question.id) === YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER);
    setNotice('');
  }, [summary, question]);

  const answeredCount = useMemo(() => YEAR_END_SUMMARY_QUESTIONS.filter((item) => (
    readState(summary, item.id) === YEAR_END_SUMMARY_ANSWER_STATUS.ANSWERED
      && readAnswer(summary, item.id).trim()
  )).length, [summary]);

  const saveCurrent = async () => {
    if (!question || isCompleted) return summary;
    const next = await onSave({
      [question.id]: isNoAnswer ? '' : answer,
    }, {
      [question.id]: isNoAnswer
        ? YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER
        : (answer.trim() ? YEAR_END_SUMMARY_ANSWER_STATUS.ANSWERED : YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER),
    });
    setNotice('已保存这道回答');
    return next;
  };

  const moveTo = async (nextIndex) => {
    await saveCurrent();
    setIndex(nextIndex);
  };

  const toggleNoAnswer = () => {
    if (isCompleted) return;
    const nextNoAnswer = !isNoAnswer;
    setIsNoAnswer(nextNoAnswer);
    setAnswer('');
    setNotice('');
    void onSave(
      { [question.id]: '' },
      { [question.id]: nextNoAnswer
        ? YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER
        : YEAR_END_SUMMARY_ANSWER_STATUS.UNANSWERED },
    );
  };

  const confirm = async () => {
    await saveCurrent();
    await onConfirm();
  };

  return (
    <section className="yes-review-card">
      <div className="yes-review-heading">
        <div>
          <p className="yes-eyebrow">TA 的回答</p>
          <h2>{isCompleted ? '这一份回答已经确认' : '先读一遍 TA 想说的话'}</h2>
        </div>
        <div className="yes-count">{answeredCount}<span>/45 已回答</span></div>
      </div>
      <p className="yes-review-lead">
        {isCompleted ? '你们的年终信已经写好。之后仍可重新生成一份新的版本。' : '你可以逐题修改，也可以把暂时无法回答的题目留白。确认后，TA 的回答和年终信会一起保存。'}
      </p>
      <div className="yes-progress" aria-label="角色回答进度"><span style={{ width: `${((index + 1) / 45) * 100}%` }} /></div>
      <div className="yes-question-meta"><span>{String(index + 1).padStart(2, '0')}</span><span>{question.sectionTitle}</span></div>
      <h3>{question.title}</h3>
      {isCompleted ? (
        <div className={`yes-character-answer${isNoAnswer ? ' is-empty' : ''}`}>
          {isNoAnswer ? 'TA 暂时没有回答这道题。' : answer}
        </div>
      ) : (
        <textarea
          className="yes-answer yes-answer--character"
          value={isNoAnswer ? '' : answer}
          onChange={(event) => { setAnswer(event.target.value); setIsNoAnswer(false); setNotice(''); }}
          onBlur={() => { void saveCurrent(); }}
          placeholder="TA 暂时没有回答这道题……"
          disabled={isBusy}
        />
      )}
      <div className="yes-actions">
        <button type="button" className="yes-secondary" onClick={() => void moveTo(Math.max(0, index - 1))} disabled={index === 0 || isBusy}>上一题</button>
        {!isCompleted && (
          <button type="button" className="yes-secondary" onClick={toggleNoAnswer} disabled={isBusy}>
            {isNoAnswer ? '继续回答' : '暂不回答'}
          </button>
        )}
        {index < YEAR_END_SUMMARY_QUESTIONS.length - 1 ? (
          <button type="button" className="yes-primary" onClick={() => void moveTo(index + 1)} disabled={isBusy}>下一题</button>
        ) : (
          <button type="button" className="yes-primary" onClick={() => void confirm()} disabled={isBusy || isCompleted || needsRegeneration}>
            <Check size={16} />确认 TA 的回答
          </button>
        )}
      </div>
      <div className="yes-review-footer">
        {isCompleted ? <LockKeyhole size={15} /> : <RotateCcw size={15} />}
        <span>{notice || (isCompleted ? '已确认。若用户修改了回答，需要重新生成。' : (needsRegeneration ? 'user 修改了回答，请先重新生成 TA 的回答。' : '每道题会自动保存。'))}</span>
      </div>
      {isCompleted && (
        <button type="button" className="yes-regenerate" onClick={onRegenerate} disabled={isBusy}>
          重新生成 TA 的回答和年终信
        </button>
      )}
    </section>
  );
}
