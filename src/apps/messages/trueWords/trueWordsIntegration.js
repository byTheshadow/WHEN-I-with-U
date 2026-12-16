import { buildTrueWordsPromptBlock } from './trueWordsContextService';
import { parseTrueWordsResponse } from './trueWordsParser';
import { captureTrueWordsFromParsed } from './trueWordsService';

export const trueWordsIntegration = Object.freeze({
  buildContext: buildTrueWordsPromptBlock,
  parseResponse: parseTrueWordsResponse,
  captureFromParsed: captureTrueWordsFromParsed,
});
