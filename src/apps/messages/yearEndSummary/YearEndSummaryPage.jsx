import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, LockKeyhole, Save } from 'lucide-react';
import {
  YEAR_END_SUMMARY_ANSWER_STATUS,
  YEAR_END_SUMMARY_QUESTIONS,
  YEAR_END_SUMMARY_STATUS,
  YEAR_END_SUMMARY_YEAR,
} from './yearEndSummaryConstants';
import {
  getOrCreateYearEndSummary,
  saveCharacterDraft,
  saveUserAnswers,
  submitUserAnswers,
  confirmCharacterAnswers,
} from './yearEndSummaryService';
import { generateYearEndCharacterDraft } from './yearEndSummaryAiService';
import YearEndCharacterReview from './YearEndCharacterReview';
import YearEndLetter from './YearEndLetter';
import YearEndSummaryLoadingState from './YearEndSummaryLoadingState';
import './yearEndSummary.css';

const isAnswered = (value, status) => status === YEAR_END_SUMMARY_ANSWER_STATUS.ANSWERED
  || (typeof value === 'string' && value.trim().length > 0);

export default function YearEndSummaryPage({ chatId, character, onBack }) {
  const characterId = character?.id;
  const [summary, setSummary] = useState(null);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [isSkipped, setIsSkipped] = useState(false);
  const [isBusy, setIsBusy] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [generationError, setGenerationError] = useState('');
  const [saveState, setSaveState] = useState('');
  const summaryRef = useRef(null);
  const draftRef = useRef('');
  const skippedRef = useRef(false);
  const saveQueueRef = useRef(Promise.resolve());
  const scopeRef = useRef('');

  const enqueueSave = (operation) => {
    const task = saveQueueRef.current.then(operation, operation);
    saveQueueRef.current = task.catch(() => undefined);
    return task;
  };

  useEffect(() => {
    let cancelled = false;
    const scope = `${chatId}:${characterId}`;
    scopeRef.current = scope;
    setSummary(null);
    setIndex(0);
    draftRef.current = '';
    skippedRef.current = false;
    setIsBusy(true);
    getOrCreateYearEndSummary({ chatId, characterId }).then((value) => {
      if (cancelled) return;
      setSummary(value);
      summaryRef.current = value;
      const initialDraft = value.answers?.user?.[YEAR_END_SUMMARY_QUESTIONS[0].id] || '';
      const initialSkipped = value.answerStates?.user?.[YEAR_END_SUMMARY_QUESTIONS[0].id]
        === YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED;
      draftRef.current = initialDraft;
      skippedRef.current = initialSkipped;
      setDraft(initialDraft);
      setIsSkipped(
        value.answerStates?.user?.[YEAR_END_SUMMARY_QUESTIONS[0].id]
          === YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED,
      );
      setIsBusy(false);
    }).catch(() => {
      if (!cancelled) setIsBusy(false);
    });
    return () => { cancelled = true; };
  }, [chatId, characterId]);

  const question = YEAR_END_SUMMARY_QUESTIONS[index];
  const answeredCount = useMemo(
    () => YEAR_END_SUMMARY_QUESTIONS.filter((item) => isAnswered(
      summary?.answers?.user?.[item.id],
      summary?.answerStates?.user?.[item.id],
    )).length,
    [summary],
  );
  const isSubmitted = summary?.status !== YEAR_END_SUMMARY_STATUS.DRAFT;
  const isInteractionLocked = isGenerating || isConfirming;

  const persistCurrent = () => {
    const operationScope = scopeRef.current;
    const operationQuestion = question;
    const operationDraft = draftRef.current;
    const operationSkipped = skippedRef.current;
    return enqueueSave(async () => {
    const currentSummary = summaryRef.current;
    if (!currentSummary || !question) return currentSummary;
    if (scopeRef.current !== operationScope) return summaryRef.current;
    const next = await saveUserAnswers(
      currentSummary,
      { [operationQuestion.id]: operationDraft },
      { [operationQuestion.id]: operationSkipped
        ? YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED
        : undefined },
    );
    summaryRef.current = next;
    setSummary(next);
    setSaveState('已保存');
    return next;
    });
  };

  const moveTo = async (nextIndex) => {
    const next = await persistCurrent();
    setIndex(nextIndex);
    const nextQuestion = YEAR_END_SUMMARY_QUESTIONS[nextIndex];
    const nextDraft = next?.answers?.user?.[nextQuestion.id] || '';
    const nextSkipped = next?.answerStates?.user?.[nextQuestion.id]
      === YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED;
    draftRef.current = nextDraft;
    skippedRef.current = nextSkipped;
    setDraft(nextDraft);
    setIsSkipped(
      next?.answerStates?.user?.[nextQuestion.id]
        === YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED,
    );
    setSaveState('');
  };

  const toggleSkip = async () => {
    if (!question?.skipAllowed || isInteractionLocked) return;
    const nextSkipped = !skippedRef.current;
    const operationScope = scopeRef.current;
    const operationQuestion = question;
    draftRef.current = '';
    skippedRef.current = nextSkipped;
    setDraft('');
    setIsSkipped(nextSkipped);
    const next = await enqueueSave(async () => {
      if (scopeRef.current !== operationScope) return summaryRef.current;
      return saveUserAnswers(
      summaryRef.current,
      { [operationQuestion.id]: '' },
      { [operationQuestion.id]: nextSkipped
          ? YEAR_END_SUMMARY_ANSWER_STATUS.SKIPPED
          : YEAR_END_SUMMARY_ANSWER_STATUS.UNANSWERED },
      );
    });
    summaryRef.current = next;
    setSummary(next);
    setSaveState(nextSkipped ? '已标记为暂时跳过' : '已取消跳过');
  };

  const handleSubmit = async () => {
    if (isInteractionLocked) return;
    const next = await persistCurrent();
    const submitted = await submitUserAnswers(next);
    summaryRef.current = submitted;
    setSummary(submitted);
    setSaveState('已提交，等待 TA 填写');
  };

  const handleInviteCharacter = async () => {
    if (!summaryRef.current?.userSubmittedAt || isGenerating) return;
    const generationScope = scopeRef.current;
    setIsGenerating(true);
    setGenerationError('');
    try {
      const latestSummary = await persistCurrent();
      const generationUserAnswers = JSON.stringify({
        answers: latestSummary?.answers?.user || {},
        states: latestSummary?.answerStates?.user || {},
      });
      const result = await generateYearEndCharacterDraft({ summary: latestSummary, character });
      const currentAfterGeneration = await getOrCreateYearEndSummary({ chatId, characterId });
      const currentUserAnswers = JSON.stringify({
        answers: currentAfterGeneration?.answers?.user || {},
        states: currentAfterGeneration?.answerStates?.user || {},
      });
      if (generationUserAnswers !== currentUserAnswers) {
        throw new Error('user 的回答在生成期间发生了变化，请重新生成');
      }
      if (scopeRef.current !== generationScope) return;
      const next = await saveCharacterDraft(currentAfterGeneration, result.answers, result.letter, result.answerStates);
      if (scopeRef.current !== generationScope) return;
      summaryRef.current = next;
      setSummary(next);
      setSaveState('TA 的回答草稿已生成');
    } catch (error) {
      setGenerationError(error?.message || 'TA 暂时没能完成这份回答');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveCharacterAnswer = async (answers, answerStates) => {
    const operationScope = scopeRef.current;
    const latest = await enqueueSave(async () => {
      if (scopeRef.current !== operationScope) return summaryRef.current;
      const current = await getOrCreateYearEndSummary({ chatId, characterId });
      return saveCharacterDraft(current, answers, current?.characterLetter || '', answerStates);
    });
    summaryRef.current = latest;
    setSummary(latest);
    return latest;
  };

  const handleConfirmCharacter = async () => {
    if (isConfirming || isGenerating) return;
    setIsConfirming(true);
    setGenerationError('');
    try {
      await saveQueueRef.current;
      const current = await getOrCreateYearEndSummary({ chatId, characterId });
      if (!current?.characterGeneratedAt) return;
      const confirmed = await confirmCharacterAnswers(current, current.answers?.character || {}, current.characterLetter || '', current.answerStates?.character || {});
      summaryRef.current = confirmed;
      setSummary(confirmed);
      setSaveState('TA 的回答和年终信已确认');
    } catch (error) {
      setGenerationError(error?.message || '暂时无法确认这份回答');
    } finally {
      setIsConfirming(false);
    }
  };

  if (isBusy) return <YearEndSummaryLoadingState title="正在打开这份年终回顾" detail="正在读取这段聊天里的年终总结进度，请稍等。" />;
  if (!summary || !question) return <div className="yes-page yes-page--center">这份年终回顾暂时无法打开。</div>;

  return (
    <main className="yes-page">
      <header className="yes-header">
        <button type="button" className="yes-icon-button" onClick={onBack} aria-label="返回聊天">
          <ArrowLeft size={18} />
        </button>
        <div>
          <p className="yes-kicker">YEAR END LETTER</p>
          <h1>我们这一年</h1>
        </div>
        <div className="yes-header-status"><Save size={14} /><span>{saveState || '自动保存'}</span></div>
      </header>

      <section className="yes-shell">
        <div className="yes-intro-row">
          <div>
            <p className="yes-eyebrow">{YEAR_END_SUMMARY_YEAR} · 写给彼此的回顾</p>
            <p className="yes-lead">先写下你眼里的这一年。提交给 TA 之后，TA 才会读到这些回答并开始填写。</p>
          </div>
          <div className="yes-count">{answeredCount}<span>/45 已写</span></div>
        </div>
        <div className="yes-progress" aria-label="填写进度"><span style={{ width: `${((index + 1) / YEAR_END_SUMMARY_QUESTIONS.length) * 100}%` }} /></div>
        <div className="yes-question-meta"><span>{String(index + 1).padStart(2, '0')}</span><span>{question.sectionTitle}</span></div>
        <h2>{question.title}</h2>
        {question.skipAllowed && <p className="yes-hint">这是一道比较重的问题，可以暂时跳过。</p>}
        <textarea
          className="yes-answer"
          value={draft}
          onChange={(event) => {
            draftRef.current = event.target.value;
            skippedRef.current = false;
            setDraft(event.target.value);
            if (isSkipped) setIsSkipped(false);
            setSaveState('');
          }}
          onBlur={() => { void persistCurrent(); }}
          placeholder="把想说的话写在这里……"
          disabled={isInteractionLocked}
        />
        <div className="yes-actions">
          <button type="button" className="yes-secondary" onClick={() => void moveTo(Math.max(0, index - 1))} disabled={index === 0 || isInteractionLocked}>上一题</button>
          {question.skipAllowed && (
            <button type="button" className="yes-secondary" onClick={() => void toggleSkip()} disabled={isInteractionLocked}>
              {isSkipped ? '取消跳过' : '暂时跳过'}
            </button>
          )}
          {index < YEAR_END_SUMMARY_QUESTIONS.length - 1 ? (
            <button type="button" className="yes-primary" onClick={() => void moveTo(index + 1)} disabled={isInteractionLocked}>下一题</button>
          ) : (
            <button type="button" className="yes-primary" onClick={() => void handleSubmit()} disabled={isInteractionLocked}><Check size={16} />{isSubmitted ? '重新提交给 TA' : '提交给 TA'}</button>
          )}
        </div>
        {isSubmitted && <div className="yes-locked-note"><LockKeyhole size={15} /><span>TA 正在阅读你的回答。你之后仍然可以修改；修改后会需要重新生成 TA 的回答和年终信。</span></div>}
        {isSubmitted && (
          <div className="yes-char-action">
            <button type="button" className="yes-primary" onClick={() => void handleInviteCharacter()} disabled={isGenerating}>
              {isGenerating ? 'TA 正在认真填写……' : summary.characterGeneratedAt ? '重新生成 TA 的回答' : '邀请 TA 填写'}
            </button>
            {isGenerating && (
              <div className="yes-loading-note" role="status" aria-live="polite">
                <span className="yes-loading-orbit yes-loading-orbit--small" aria-hidden="true" />
                <span>TA 正在阅读你的回答，并整理一封年终信……</span>
              </div>
            )}
            {generationError && <p className="yes-error">{generationError}</p>}
          </div>
        )}
        {isSubmitted && summary.characterGeneratedAt && (
          <YearEndCharacterReview
            summary={summary}
            onSave={handleSaveCharacterAnswer}
            onConfirm={handleConfirmCharacter}
            onRegenerate={handleInviteCharacter}
            isBusy={isGenerating || isConfirming}
          />
        )}
        {summary.status === YEAR_END_SUMMARY_STATUS.COMPLETED && (
          <YearEndLetter letter={summary.characterLetter} />
        )}
      </section>
    </main>
  );
}
