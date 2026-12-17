import { requestThirdPartyImage } from '../imageGenAdapters';
import { createImageGenProvider } from './imageGenProviderContract';
import { PROVIDER_OPENAI_IMAGES } from './imageGenProviderIds';

export const openAiImagesProvider = createImageGenProvider({
  id: PROVIDER_OPENAI_IMAGES,
  generate: ({ config, positive, referenceImages = [] }) =>
    requestThirdPartyImage({ config, positive, referenceImages }),
});

export default openAiImagesProvider;
