import { applyHeartlineDirective } from './heartlineDirective';
import { buildHeartlineContextBlock } from './heartlineContextService';
import { parseHeartlineResponse } from './heartlineResponseParser';
import { runHeartlineSession } from './heartlineSession';

export const heartlineIntegration = Object.freeze({
  applyDirective: applyHeartlineDirective,
  buildContext: buildHeartlineContextBlock,
  parseResponse: parseHeartlineResponse,
  runSession: runHeartlineSession,
});

