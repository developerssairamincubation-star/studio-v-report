import { config } from '../../config/app.config';
import type { AIEvaluationProvider } from './types';
import { GeminiProvider } from './providers/geminiProvider';
import { LocalProvider } from './providers/localProvider';

let provider: AIEvaluationProvider | null = null;

export function getAIProvider() {
  if (provider) {
    return provider;
  }

  switch (config.AI_PROVIDER) {
    case 'gemini':
      provider = new GeminiProvider();
      return provider;
    case 'local':
      provider = new LocalProvider();
      return provider;
    default:
      throw new Error(`Unknown AI_PROVIDER: ${config.AI_PROVIDER}`);
  }
}
