// Provider 只负责把统一生图请求转换成统一结果：{ blob, remoteUrl }。
// 提示词拼接、落库和画廊逻辑仍由 imagestudio 主流程负责。
export const createImageGenProvider = ({ id, generate }) => {
  if (!id || typeof generate !== 'function') {
    throw new Error('生图 Provider 必须提供 id 和 generate 函数。');
  }

  return Object.freeze({ id, generate });
};
