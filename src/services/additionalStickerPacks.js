// 原始图片保持不变；作者与许可证见 public/sticker-assets/credits.html。
const ENTRIES = [
  {
    "name": "小恐龙·跳舞转圈",
    "pack": "blobzaurusu",
    "file": "blobzaurusudancer.gif"
  },
  {
    "name": "小恐龙·凑近亲亲",
    "pack": "blobzaurusu",
    "file": "blobzaurusumooch.gif"
  },
  {
    "name": "小恐龙·飞奔过来",
    "pack": "blobzaurusu",
    "file": "blobzaurusurun.gif"
  },
  {
    "name": "小恐龙·游泳扑腾",
    "pack": "blobzaurusu",
    "file": "blobzaurususwim.gif"
  },
  {
    "name": "小恐龙·冰霜吐息",
    "pack": "blobzaurusu",
    "file": "blobzaurusuicebreath.gif"
  },
  {
    "name": "小恐龙·钻进被窝",
    "pack": "blobzaurusu",
    "file": "blobzaurusuofuton.gif"
  },
  {
    "name": "小恐龙·火焰旺盛",
    "pack": "blobzaurusu",
    "file": "blobzaurusufiremid.gif"
  },
  {
    "name": "小恐龙·横着趴平",
    "pack": "blobzaurusu",
    "file": "blobzaurusuhorizontal.png"
  },
  {
    "name": "小恐龙·端杯咖啡",
    "pack": "blobzaurusu",
    "file": "blobzaurusucoffee.png"
  },
  {
    "name": "小恐龙·忙碌做饭",
    "pack": "blobzaurusu",
    "file": "blobzaurusucook.gif"
  },
  {
    "name": "小恐龙·甜甜圈",
    "pack": "blobzaurusu",
    "file": "blobzaurusudonut.gif"
  },
  {
    "name": "小恐龙·乖巧摸头",
    "pack": "blobzaurusu",
    "file": "blobzaurusucutefloofpat.gif"
  },
  {
    "name": "小恐龙·喝咖啡动画",
    "pack": "blobzaurusu",
    "file": "blobzaurusucoffeeanim.gif"
  },
  {
    "name": "小恐龙·吓得发抖",
    "pack": "blobzaurusu",
    "file": "blobzaurususcared.gif"
  },
  {
    "name": "小恐龙·准备喷火",
    "pack": "blobzaurusu",
    "file": "blobzaurusufirebegin.gif"
  },
  {
    "name": "小恐龙·疑惑问号",
    "pack": "blobzaurusu",
    "file": "blobzaurusuquestion.gif"
  },
  {
    "name": "小恐龙·软团小龙",
    "pack": "blobzaurusu",
    "file": "blebzaurusu.png"
  },
  {
    "name": "小恐龙·吃冰棍",
    "pack": "blobzaurusu",
    "file": "blobzaurusupopsicle.gif"
  },
  {
    "name": "小恐龙·洗澡泡泡",
    "pack": "blobzaurusu",
    "file": "blobzaurusubath.gif"
  },
  {
    "name": "小恐龙·打碟摇摆",
    "pack": "blobzaurusu",
    "file": "blobzaurusudj.gif"
  },
  {
    "name": "小恐龙·呼呼喷火",
    "pack": "blobzaurusu",
    "file": "blobzaurusufire.gif"
  },
  {
    "name": "小恐龙·日常小龙",
    "pack": "blobzaurusu",
    "file": "blobzaurusu.png"
  },
  {
    "name": "小恐龙·火焰收尾",
    "pack": "blobzaurusu",
    "file": "blobzaurusufireend.gif"
  },
  {
    "name": "小恐龙·趴着睡觉",
    "pack": "blobzaurusu",
    "file": "blobzaurusuhorizontalsleep.png"
  },
  {
    "name": "小恐龙·端杯热茶",
    "pack": "blobzaurusu",
    "file": "blobzaurusutea.png"
  },
  {
    "name": "小恐龙·美味满足",
    "pack": "blobzaurusu",
    "file": "blobzaurusuyummy.gif"
  },
  {
    "name": "小恐龙·犯困迷糊",
    "pack": "blobzaurusu",
    "file": "blobzaurususleepy.png"
  },
  {
    "name": "minwlf小狼·天使光环",
    "pack": "minwlf",
    "file": "minwlfAngel.png"
  },
  {
    "name": "minwlf小狼·气呼呼",
    "pack": "minwlf",
    "file": "minwlfAngry.png"
  },
  {
    "name": "minwlf小狼·空白脸",
    "pack": "minwlf",
    "file": "minwlfBlank.png"
  },
  {
    "name": "minwlf小狼·吐舌卖萌",
    "pack": "minwlf",
    "file": "minwlfBlep.png"
  },
  {
    "name": "minwlf小狼·喝咖啡",
    "pack": "minwlf",
    "file": "minwlfCofe.png"
  },
  {
    "name": "minwlf小狼·酷酷墨镜",
    "pack": "minwlf",
    "file": "minwlfCool.png"
  },
  {
    "name": "minwlf小狼·泪汪汪",
    "pack": "minwlf",
    "file": "minwlfCry.png"
  },
  {
    "name": "minwlf小狼·害羞脸红",
    "pack": "minwlf",
    "file": "minwlfFlush.png"
  },
  {
    "name": "minwlf小狼·爱心示意",
    "pack": "minwlf",
    "file": "minwlfHeart.png"
  },
  {
    "name": "minwlf小狼·仰头嗷呜",
    "pack": "minwlf",
    "file": "minwlfHowl.png"
  },
  {
    "name": "minwlf小狼·伸手抱抱",
    "pack": "minwlf",
    "file": "minwlfHug.png"
  },
  {
    "name": "minwlf小狼·兴奋过头",
    "pack": "minwlf",
    "file": "minwlfHyper.png"
  },
  {
    "name": "minwlf小狼·紧张不安",
    "pack": "minwlf",
    "file": "minwlfNervous.png"
  },
  {
    "name": "minwlf小狼·啊呜开吃",
    "pack": "minwlf",
    "file": "minwlfNom.png"
  },
  {
    "name": "minwlf小狼·突然注意到",
    "pack": "minwlf",
    "file": "minwlfNotice.png"
  },
  {
    "name": "minwlf小狼·轻轻摸头",
    "pack": "minwlf",
    "file": "minwlfPat.png"
  },
  {
    "name": "minwlf小狼·低落沉思",
    "pack": "minwlf",
    "file": "minwlfPensive.png"
  },
  {
    "name": "minwlf小狼·可怜巴巴",
    "pack": "minwlf",
    "file": "minwlfPlead.png"
  },
  {
    "name": "minwlf小狼·日常小狼",
    "pack": "minwlf",
    "file": "minwlf.png"
  },
  {
    "name": "minwlf小狼·张嘴尖叫",
    "pack": "minwlf",
    "file": "minwlfScream.png"
  },
  {
    "name": "minwlf小狼·眯眼笑笑",
    "pack": "minwlf",
    "file": "minwlfSmile.png"
  },
  {
    "name": "minwlf小狼·得意坏笑",
    "pack": "minwlf",
    "file": "minwlfSmug.png"
  },
  {
    "name": "minwlf小狼·闪闪发亮",
    "pack": "minwlf",
    "file": "minwlfSparkle.png"
  },
  {
    "name": "minwlf小狼·认真思考",
    "pack": "minwlf",
    "file": "minwlfThink.png"
  },
  {
    "name": "minwlf小狼·疲惫困倦",
    "pack": "minwlf",
    "file": "minwlfTired.png"
  },
  {
    "name": "minwlf小狼·软乎乎卖萌",
    "pack": "minwlf",
    "file": "minwlfUwu.png"
  },
  {
    "name": "minwlf小狼·晕头转向",
    "pack": "minwlf",
    "file": "minwlfWoozy.png"
  }
];
export const createAdditionalStickers = (baseUrl) => ENTRIES.map(({ name, pack, file }) => ({
  name,
  url: `${baseUrl}sticker-assets/${pack}/${file}`,
  category: 'preset',
}));
