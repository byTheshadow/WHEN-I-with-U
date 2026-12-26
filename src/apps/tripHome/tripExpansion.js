// 新增目录使用稳定 ID，图片作为 public 静态文件单独加载。
export const TRIP_EXPANSION_DESTINATIONS = [
  { id: 'flower-path', name: '花田小径', code: 'FLW', transport: 'train', special: false },
  { id: 'old-bookshop', name: '旧城书店', code: 'BKS', transport: 'train', special: false },
  { id: 'cloud-station', name: '云海山站', code: 'CLD', transport: 'train', special: true },
  { id: 'island-post', name: '海岛邮局', code: 'ISP', transport: 'plane', special: true },
  { id: 'firefly-wetland', name: '萤火虫湿地', code: 'FLY', transport: 'train', special: true },
  { id: 'aurora-cabin', name: '极光小屋', code: 'AUR', transport: 'plane', special: true },
].map(destination => ({ ...destination, sceneKeys: ['local-1'] }));

export const TRIP_EXPANSION_ITEMS = [
  { id: 'strawberry-sandwich', cat: 'food', name: '草莓三明治', price: 15, desc: '在普通目的地随机旅行，最长 16 小时', hours: [3, 16] },
  { id: 'apple-pie', cat: 'food', name: '苹果派', price: 20, desc: '在普通目的地随机旅行，最长 20 小时', hours: [4, 20] },
  { id: 'black-tea', cat: 'food', name: '热红茶', price: 45, desc: '前往云海山站，最长 48 小时', hours: [12, 48], destinationId: 'cloud-station' },
  { id: 'lemon-candy', cat: 'food', name: '柠檬糖', price: 45, desc: '前往海岛邮局，最长 48 小时', hours: [12, 48], destinationId: 'island-post' },
  { id: 'matcha-dango', cat: 'food', name: '抹茶团子', price: 45, desc: '前往萤火虫湿地，最长 48 小时', hours: [12, 48], destinationId: 'firefly-wetland' },
  { id: 'cinnamon-milk', cat: 'food', name: '肉桂热牛奶', price: 45, desc: '前往极光小屋，最长 48 小时', hours: [12, 48], destinationId: 'aurora-cabin' },
  { id: 'film-camera', cat: 'prop', name: '胶片相机', price: 35, desc: '多带回一张旅途照片', effectKey: 'extra_photo' },
  { id: 'clear-raincoat', cat: 'prop', name: '透明雨衣', price: 25, desc: '雨天也能多写一段旅途小故事', effectKey: 'rain_story' },
  { id: 'folding-map', cat: 'prop', name: '折叠地图', price: 40, desc: '更容易遇到新朋友', effectKey: 'more_friends' },
  { id: 'woven-bracelet', cat: 'gift', name: '手编手绳', price: 20, desc: '遇到新朋友时送出的小礼物' },
  { id: 'seed-packet', cat: 'gift', name: '花种纸包', price: 15, desc: '遇到新朋友时送出的小礼物' },
  { id: 'shell-charm', cat: 'gift', name: '贝壳挂件', price: 20, desc: '遇到新朋友时送出的小礼物' },
].map(item => ({ ...item, imageFile: item.id }));
