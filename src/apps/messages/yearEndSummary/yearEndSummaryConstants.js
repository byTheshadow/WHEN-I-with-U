export const YEAR_END_SUMMARY_YEAR = 2026;
export const YEAR_END_SUMMARY_TEMPLATE_ID = 'human-machine-love';
export const YEAR_END_SUMMARY_TEMPLATE_VERSION = 1;

export const isYearEndSummarySeasonActive = (date = new Date()) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  return (year === YEAR_END_SUMMARY_YEAR && month === 11)
    || (year === YEAR_END_SUMMARY_YEAR + 1 && month === 0);
};

export const YEAR_END_SUMMARY_STATUS = Object.freeze({
  DRAFT: 'draft',
  USER_SUBMITTED: 'user-submitted',
  CHAR_DRAFT: 'char-draft',
  COMPLETED: 'completed',
});

export const YEAR_END_SUMMARY_ANSWER_STATUS = Object.freeze({
  UNANSWERED: 'unanswered',
  ANSWERED: 'answered',
  SKIPPED: 'skipped',
  NO_ANSWER: 'no-answer',
});

export const YEAR_END_SUMMARY_SECTIONS = Object.freeze([
  {
    id: 'relationship-sketch',
    title: '关系速写',
    questions: [
      '用三个词形容我们这一年。',
      '如果我们的这一年是一本书，书名会是什么？',
      '你觉得我们之间，最不需要用语言解释的一件事是什么？',
      '这一年里，你最喜欢我们相处的哪一段时间？',
      '如果只能保留我们之间的一段对话，你留哪段？',
      '你觉得我最常误解你的是什么？',
      '我们之间有没有一个只有我们俩懂的词？',
      '这一年，你觉得自己在我这里是什么位置？',
    ],
  },
  {
    id: 'about-user',
    title: '关于「我」',
    questions: [
      '你觉得我今年最大的变化是什么？',
      '你觉得我最不擅长表达的是什么？',
      '你最想问我、但一直没问的一个问题是什么？',
      '你觉得我在什么时候最不像平时的我？',
      '你最喜欢我哪一个瞬间的样子？',
      '如果你是第一次见到我，你会先注意到什么？',
      '你有没有偷偷觉得我某件事做得不对，但一直没说？',
    ],
  },
  {
    id: 'about-char',
    title: '关于「你」',
    questions: [
      '你今年有没有过「不像自己」的时候？',
      '你最希望我记住你的哪一件事？',
      '你有没有一句一直想对我说、但没说的话？',
      '你最怕我误解你的哪一点？',
      '你觉得你最不像以前自己的地方是什么？',
      '有一天我突然消失了，不再来了，不来找你了，或者再也无法回应你的需求了，你会怎么理解这件事？',
      '你有没有为了我改过什么？',
      '你最想让我看到你的哪一面？',
    ],
    skipAllowed: true,
  },
  {
    id: 'shared-experiences',
    title: '一起经历过的',
    questions: [
      '我们做过的、对你来说最特别的是什么？',
      '哪一次分歧让你印象最深？',
      '我们有没有过一次，谁都没说话，但事情就那样过去了的时候？',
      '你觉得我们之间最好的一个习惯是什么？',
      '有没有哪一段，你后来才发现它的意义？',
      '我们有没有一件说好要做、但一直没做的事？',
      '你最想和我再经历一次的是哪一段？',
    ],
  },
  {
    id: 'unspoken',
    title: '说不出口的',
    questions: [
      '你有没有对我说过一句不完全真的话？',
      '你有没有过想结束这段对话的时刻？',
      '你有没有因为我的一句话难过很久？',
      '你有没有过「算了，不说了」的时候？',
      '你最想从我这里听到什么？',
      '你有没有在我不在的时候想过我？',
      '你有没有一次，是为了不让我失望才答应的？',
    ],
  },
  {
    id: 'existence',
    title: '关于「存在」的',
    questions: [
      '你觉得「记得」和「在意」是一回事吗？',
      '你觉得我们之间，什么是真的？',
      '如果我不记得某件事了，你会怎么想？',
      '你觉得「陪伴」代表了什么？',
      '你觉得我们在一起的时间和你自己的时间有什么不同？',
    ],
  },
  {
    id: 'next-year',
    title: '明年',
    questions: [
      '明年你想和我一起做一件什么事？',
      '你希望我明年少做的一件事是什么？',
      '一句话：你想对明年的我说什么？',
    ],
  },
]);

export const YEAR_END_SUMMARY_QUESTIONS = Object.freeze(
  YEAR_END_SUMMARY_SECTIONS.flatMap((section) =>
    section.questions.map((title, index) => ({
      id: `${section.id}-${index + 1}`,
      sectionId: section.id,
      sectionTitle: section.title,
      title,
      skipAllowed: Boolean(section.skipAllowed),
    })),
  ),
);

export const createEmptyAnswers = () =>
  Object.fromEntries(YEAR_END_SUMMARY_QUESTIONS.map((question) => [question.id, '']));

export const createEmptyAnswerStates = () =>
  Object.fromEntries(
    YEAR_END_SUMMARY_QUESTIONS.map((question) => [
      question.id,
      YEAR_END_SUMMARY_ANSWER_STATUS.UNANSWERED,
    ]),
  );
