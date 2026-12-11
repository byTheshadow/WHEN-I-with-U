export const RIFT_DEV_PREVIEW_HASH = '#/world-rift-preview';

export const isRiftDevPreviewLocation = () => (
  import.meta.env.DEV
  && typeof window !== 'undefined'
  && window.location.hash === RIFT_DEV_PREVIEW_HASH
);

export const clearRiftDevPreviewLocation = () => {
  if (typeof window === 'undefined' || window.location.hash !== RIFT_DEV_PREVIEW_HASH) return;
  window.history.replaceState(window.history.state, document.title, `${window.location.pathname}${window.location.search}`);
};
