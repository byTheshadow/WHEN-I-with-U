import db from '../../../db';
import {
  YEAR_END_SUMMARY_ANSWER_STATUS,
  YEAR_END_SUMMARY_STATUS,
  YEAR_END_SUMMARY_TEMPLATE_ID,
  YEAR_END_SUMMARY_TEMPLATE_VERSION,
  YEAR_END_SUMMARY_YEAR,
  createEmptyAnswerStates,
  createEmptyAnswers,
} from './yearEndSummaryConstants';

const now = () => new Date().toISOString();

const createDraft = ({ chatId, characterId, year = YEAR_END_SUMMARY_YEAR }) => {
  const timestamp = now();
  return {
    chatId,
    characterId,
    year,
    templateId: YEAR_END_SUMMARY_TEMPLATE_ID,
    templateVersion: YEAR_END_SUMMARY_TEMPLATE_VERSION,
    status: YEAR_END_SUMMARY_STATUS.DRAFT,
    answers: {
      user: createEmptyAnswers(),
      character: createEmptyAnswers(),
    },
    answerStates: {
      user: createEmptyAnswerStates(),
      character: createEmptyAnswerStates(),
    },
    confirmedCharacterAnswers: [],
    completedSections: [],
    characterLetter: '',
    userSubmittedAt: null,
    characterGeneratedAt: null,
    characterConfirmedAt: null,
    needsCharacterRegeneration: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
};

export const getOrCreateYearEndSummary = async ({
  chatId,
  characterId,
  year = YEAR_END_SUMMARY_YEAR,
}) => {
  if (!chatId || !characterId) throw new Error('年终总结缺少聊天或角色信息');

  const key = [chatId, characterId, year];
  const existing = await db.yearEndSummaries.where('[chatId+characterId+year]').equals(key).first();
  if (existing) return existing;

  const draft = createDraft({ chatId, characterId, year });
  try {
    const id = await db.yearEndSummaries.add(draft);
    return { ...draft, id };
  } catch (error) {
    // Another tab or a StrictMode effect may have created the same record.
    // Only recover when the unique record is now present; preserve other errors.
    const concurrent = await db.yearEndSummaries.where('[chatId+characterId+year]').equals(key).first();
    if (concurrent) return concurrent;
    throw error;
  }
};

export const updateYearEndSummary = async (id, changes) => {
  if (!id || !changes || typeof changes !== 'object') return null;
  await db.yearEndSummaries.update(id, { ...changes, updatedAt: now() });
  return db.yearEndSummaries.get(id);
};

const mergeAnswerStates = ({ existingStates, answers, explicitStates, emptyStatus }) => {
  const nextStates = {
    ...createEmptyAnswerStates(),
    ...(existingStates || {}),
  };

  Object.entries(answers || {}).forEach(([questionId, value]) => {
    nextStates[questionId] = explicitStates?.[questionId]
      || (typeof value === 'string' && value.trim().length > 0
        ? YEAR_END_SUMMARY_ANSWER_STATUS.ANSWERED
        : emptyStatus);
  });

  return nextStates;
};

const assertCharacterWriteAllowed = (summary, operation) => {
  const allowedStatuses = new Set([
    YEAR_END_SUMMARY_STATUS.USER_SUBMITTED,
    YEAR_END_SUMMARY_STATUS.CHAR_DRAFT,
    YEAR_END_SUMMARY_STATUS.COMPLETED,
  ]);

  if (!summary?.userSubmittedAt || !allowedStatuses.has(summary.status)) {
    throw new Error(`${operation} 只能在 user 提交年终总结后执行`);
  }
};

export const saveUserAnswers = async (summary, answers, explicitStates = {}) => {
  const currentSummary = await db.yearEndSummaries.get(summary?.id) || summary;
  const nextAnswers = { ...(currentSummary?.answers?.user || {}), ...answers };
  const previousAnswers = currentSummary?.answers?.user || {};
  const previousAnswerStates = currentSummary?.answerStates?.user || {};
  const nextAnswerStates = mergeAnswerStates({
    existingStates: currentSummary?.answerStates?.user,
    answers,
    explicitStates,
    emptyStatus: YEAR_END_SUMMARY_ANSWER_STATUS.UNANSWERED,
  });
  const userAnswersChanged = Object.entries(answers || {}).some(([questionId, value]) => (
    previousAnswers[questionId] !== value
  ));
  const userAnswerStatesChanged = Object.keys(answers || {}).some((questionId) => (
    previousAnswerStates[questionId] !== nextAnswerStates[questionId]
  ));
  const shouldRegenerate = Boolean(
    (currentSummary?.characterGeneratedAt || currentSummary?.characterLetter)
      && (userAnswersChanged || userAnswerStatesChanged),
  );
  return updateYearEndSummary(currentSummary.id, {
    answers: { ...(currentSummary.answers || {}), user: nextAnswers },
    answerStates: { ...(currentSummary.answerStates || {}), user: nextAnswerStates },
    ...(shouldRegenerate
      ? {
          needsCharacterRegeneration: true,
          status: YEAR_END_SUMMARY_STATUS.USER_SUBMITTED,
        }
      : {}),
  });
};

export const submitUserAnswers = async (summary) =>
  summary?.status === YEAR_END_SUMMARY_STATUS.COMPLETED && !summary.needsCharacterRegeneration
    ? summary
    : updateYearEndSummary(summary.id, {
    status: YEAR_END_SUMMARY_STATUS.USER_SUBMITTED,
    userSubmittedAt: now(),
    needsCharacterRegeneration: Boolean(summary.characterGeneratedAt || summary.characterLetter),
    });

export const saveCharacterDraft = async (
  summary,
  answers,
  characterLetter = '',
  explicitStates = {},
) => {
  const currentSummary = await db.yearEndSummaries.get(summary?.id) || summary;
  assertCharacterWriteAllowed(currentSummary, '保存 TA 的年终总结回答');
  const nextAnswerStates = mergeAnswerStates({
    existingStates: currentSummary?.answerStates?.character,
    answers,
    explicitStates,
    emptyStatus: YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER,
  });

  return updateYearEndSummary(currentSummary.id, {
    status: YEAR_END_SUMMARY_STATUS.CHAR_DRAFT,
    answers: { ...(currentSummary.answers || {}), character: { ...(currentSummary.answers?.character || {}), ...answers } },
    answerStates: { ...(currentSummary.answerStates || {}), character: nextAnswerStates },
    characterLetter,
    characterGeneratedAt: now(),
    needsCharacterRegeneration: false,
  });
};

export const confirmCharacterAnswers = async (
  summary,
  answers,
  characterLetter,
  explicitStates = {},
) => {
  const currentSummary = await db.yearEndSummaries.get(summary?.id) || summary;
  assertCharacterWriteAllowed(currentSummary, '确认 TA 的年终总结回答');
  if (currentSummary.needsCharacterRegeneration) {
    throw new Error('user 修改了回答，请先重新生成 TA 的回答');
  }
  const nextAnswerStates = mergeAnswerStates({
    existingStates: currentSummary?.answerStates?.character,
    answers,
    explicitStates,
    emptyStatus: YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER,
  });

  return updateYearEndSummary(currentSummary.id, {
    status: YEAR_END_SUMMARY_STATUS.COMPLETED,
    answers: { ...(currentSummary.answers || {}), character: { ...(currentSummary.answers?.character || {}), ...answers } },
    answerStates: { ...(currentSummary.answerStates || {}), character: nextAnswerStates },
    confirmedCharacterAnswers: Object.keys(answers || {}),
    characterLetter: characterLetter ?? currentSummary.characterLetter ?? '',
    characterConfirmedAt: now(),
    needsCharacterRegeneration: false,
  });
};
