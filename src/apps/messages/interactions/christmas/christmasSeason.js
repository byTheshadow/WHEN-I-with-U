const CHRISTMAS_KEYWORDS = [
  '圣诞快乐',
  '聖誕快樂',
  '圣诞老人',
  '聖誕老人',
  'merry christmas',
  'santa claus',
  'santa',
  'christmas',
  'xmas',
];

export const isChristmasSeasonActive = (date = new Date()) => (
  date.getMonth() === 11
);

export const containsChristmasKeyword = (text = '') => {
  const normalized = String(text).toLowerCase();
  return CHRISTMAS_KEYWORDS.some((keyword) => (
    normalized.includes(keyword.toLowerCase())
  ));
};
