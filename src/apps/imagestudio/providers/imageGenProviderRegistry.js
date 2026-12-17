import { createImageGenProvider } from './imageGenProviderContract';
import { openAiImagesProvider } from './openAiImagesProvider';
import { PROVIDER_OPENAI_IMAGES } from './imageGenProviderIds';

const providers = new Map([[openAiImagesProvider.id, openAiImagesProvider]]);

export const registerImageGenProvider = (provider) => {
  const normalized = createImageGenProvider(provider);
  providers.set(normalized.id, normalized);
  return normalized;
};

export const getImageGenProvider = (providerId = PROVIDER_OPENAI_IMAGES) => {
  const provider = providers.get(providerId);
  if (!provider) throw new Error(`未注册的生图 Provider：${providerId}`);
  return provider;
};

export const listImageGenProviders = () => [...providers.values()];

export default {
  registerImageGenProvider,
  getImageGenProvider,
  listImageGenProviders,
};
