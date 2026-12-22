export const TAGS = ['温柔', '思念', '欢欣', '坚定'];
export const THEMES = [
  ['久别重逢', 1, 2], ['悄悄守候', 0, 3], ['未寄出的信', 0, 1],
  ['直到明天', 1, 3], ['春日来信', 0, 2], ['漫长的晴天', 2, 3],
].map(([name, a, b], id) => ({ id, name, tags: [a, b] }));

const dictionary = 'https://www.gutenberg.org/files/31591/31591-h/31591-h.htm';
const rows = [
  ['rosemary','迷迭香','Rosemary','Salvia rosmarinus',1,'回忆','457138-1','格林纳韦把迷迭香列为回忆的象征。莎士比亚笔下的奥菲莉娅也将它与记忆相连。它的芳香枝叶让花语跨越了戏剧与花束。'],
  ['violet','香堇菜','Sweet Violet','Viola odorata',0,'谦逊','868828-1','格林纳韦将香堇菜写作谦逊的象征。同一部辞典又把蓝色堇菜与忠贞相连。名称与颜色的细微区别，常会改变花束传达的意思。'],
  ['bellflower','风铃草','Peach-leaved Bellflower','Campanula persicifolia',3,'恒常','140828-1','格林纳韦为塔形风铃草配上恒常的含义。她也记录小白风铃草代表感激。本图选用桃叶风铃草作为形态参考，历史条目名称有所不同。'],
  ['rose','法国蔷薇','French Rose','Rosa gallica',0,'爱','732569-1','在格林纳韦的辞典里，玫瑰泛指爱意。白玫瑰与黄玫瑰又各有不同解释。花的颜色和搭配，曾经是读懂一束花的重要线索。'],
  ['tulip','红郁金香','Red Tulip','Tulipa gesneriana',2,'爱的宣告','urn:lsid:ipni.org:names:542923-1','格林纳韦把红郁金香解释为爱的宣告，黄色则被赋予无望的爱。同一种花因颜色不同，可能传出截然不同的讯息。'],
  ['peony','芍药','Peony','Paeonia officinalis',0,'羞怯','711836-1','格林纳韦的芍药条目写着羞怯与羞愧。这与今天人们熟悉的富贵意象很不一样。阅读花语时，时代与文化背景都值得留意。'],
  ['wallflower','桂竹香','Wallflower','Erysimum × cheiri',3,'逆境中的忠贞','urn:lsid:ipni.org:names:283703-1','格林纳韦将桂竹香写作逆境中的忠贞。Thame 博物馆收藏的旧花语日历也记下类似含义。花朵可以替送花者表达不易说出口的心意。'],
  ['forget-me-not','勿忘我','Forget-me-not','Myosotis sylvatica',1,'真爱与勿忘','urn:lsid:ipni.org:names:119282-1','格林纳韦在勿忘我条目中并列真爱与勿忘。花名本身像一句轻声叮嘱，很容易记住。这里采用她的解释，供花束中的私语参考。'],
  ['jasmine','素馨花','Common Jasmine','Jasminum officinale',2,'和善','609672-1','格林纳韦为茉莉写下和善一意。她也分别记录其他带茉莉之名的植物。相似的俗名容易令人混淆，查阅时需要结合具体条目。'],
  ['lavender','薰衣草','Lavender','Lavandula angustifolia',1,'不信任','449008-1','格林纳韦的薰衣草条目意为不信任，与今天常见的宁静印象不同。花语辞典会随编者和时代变化，值得带着出处来阅读。'],
  ['iris','鸢尾','Iris','Iris × germanica',3,'讯息','438637-1','格林纳韦将鸢尾与讯息相连，另为德国鸢尾记录火焰。本图采用德国鸢尾的形态参考。寄花时，选择哪一条释义也会影响读法。'],
  ['daisy','雏菊','Daisy','Bellis perennis',2,'纯真','184409-1','格林纳韦将雏菊写作纯真，花园雏菊又代表回应你的心意。她把不同称呼分列，留给读者一张可以细细辨认的花语地图。'],
];
export const FLOWERS = rows.map(([id, name, en, latin, tag, meaning, kew, story]) => ({
  id, name, en, latin, tag, meaning, story, source: dictionary,
  botanySource: 'https://powo.science.kew.org/taxon/' + kew,
  image: (import.meta.env?.BASE_URL || '/') + 'secret-bouquet/flowers/' + id + '.webp',
}));
export const FLOWER_BY_ID = Object.fromEntries(FLOWERS.map(f => [f.id, f]));
export const CHAPTERS = ['相识', '通信', '赠花'];
export const CHAPTER_EN = ['First Encounter', 'Correspondence', 'The Bouquet'];