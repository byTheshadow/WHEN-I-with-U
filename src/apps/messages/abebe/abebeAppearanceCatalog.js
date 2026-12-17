// 阿贝贝外观衣橱：昨天制作的成品图清单。
// 这里仅描述可展示的素材，不负责数据库读写。

export const ABEBE_APPEARANCE_OPTIONS = [
  { id: 'hedgehog-berry', label: '莓果刺猬', search: '珊瑚 红色', note: '围着暖红围巾的软刺小客人', kind: 'hedgehog', fabric: 'coral', asset: '/abebe-assets/abebe-hedgehog-berry-variant.png', tone: '#d9878e' },
  { id: 'hedgehog-sage', label: '鼠尾草刺猬', search: '薄荷 绿色', note: '清清爽爽的薄荷布料', kind: 'hedgehog', fabric: 'mint', asset: '/abebe-assets/abebe-hedgehog-sage-variant.png', tone: '#8fb9a1' },
  { id: 'hedgehog-honey', label: '蜂蜜刺猬', search: '蜜桃 黄色', note: '像刚晒过太阳的小点心', kind: 'hedgehog', fabric: 'peach', asset: '/abebe-assets/abebe-hedgehog-honey-variant.png', tone: '#d9aa68' },
  { id: 'hedgehog-powder-blue', label: '云蓝刺猬', search: '丁香 蓝色', note: '安静地靠在窗边', kind: 'hedgehog', fabric: 'lilac', asset: '/abebe-assets/abebe-hedgehog-powder-blue-variant.png', tone: '#9bb9d0' },
  { id: 'cat-cocoa-rose', label: '可可玫瑰猫', search: '珊瑚 红色', note: '带着一点玫瑰色的撒娇', kind: 'cat', fabric: 'coral', asset: '/abebe-assets/abebe-cat-cocoa-rose-variant.png', tone: '#bb817d' },
  { id: 'cat-sage', label: '鼠尾草猫', search: '薄荷 绿色', note: '尾巴轻轻扫过窗台', kind: 'cat', fabric: 'mint', asset: '/abebe-assets/abebe-cat-sage-variant.png', tone: '#8dad9a' },
  { id: 'cat-oatmeal', label: '燕麦猫', search: '蜜桃 米色', note: '适合放在枕头边的颜色', kind: 'cat', fabric: 'peach', asset: '/abebe-assets/abebe-cat-oatmeal-variant.png', tone: '#c9aa8a' },
  { id: 'cat-powder-blue', label: '云蓝猫', search: '丁香 蓝色', note: '把夜晚缝成一小块柔光', kind: 'cat', fabric: 'lilac', asset: '/abebe-assets/abebe-cat-powder-blue-variant.png', tone: '#9cb8d0' },
  { id: 'bear-mint-scarf', label: '薄荷围巾熊', note: '抱起来很稳的暖绒款', kind: 'bear', fabric: 'mint', asset: '/abebe-assets/abebe-bear-mint-scarf.png', tone: '#9ebfae' },
  { id: 'bunny-blush', label: '腮红小兔', note: '耳朵会把心事藏起来', kind: 'bunny', fabric: 'peach', asset: '/abebe-assets/abebe-bunny-blush.png', tone: '#e6a5aa' },
  { id: 'default-bear', label: '奶油小熊', note: '玩偶铺的常驻款', kind: 'bear', fabric: 'coral', asset: '/abebe-assets/abebe-default-bear-plush.png', tone: '#d7b08c' },
  { id: 'default-bunny', label: '软绵小兔', note: '轻轻一碰就会靠过来', kind: 'bunny', fabric: 'lilac', asset: '/abebe-assets/abebe-default-bunny-plush.png', tone: '#c9b8dc' },
];

export const getAbebeAppearance = (id) =>
  ABEBE_APPEARANCE_OPTIONS.find((item) => item.id === id) || null;
