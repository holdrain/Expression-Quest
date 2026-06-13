import type { AiProvider, ApiSettings } from '../types';

const API_SETTINGS_STORAGE_KEY = 'expression-quest-api-settings';
const LEGACY_API_KEY_STORAGE_KEY = 'expression-quest-api-key';

export const defaultApiSettings: ApiSettings = {
  provider: 'openai',
  apiKey: '',
};

export function loadApiSettings(): ApiSettings {
  const storedSettings = localStorage.getItem(API_SETTINGS_STORAGE_KEY);

  if (storedSettings) {
    try {
      const parsed = JSON.parse(storedSettings) as Partial<ApiSettings>;
      return {
        provider: isAiProvider(parsed.provider) ? parsed.provider : defaultApiSettings.provider,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      };
    } catch {
      return defaultApiSettings;
    }
  }

  const legacyApiKey = localStorage.getItem(LEGACY_API_KEY_STORAGE_KEY);
  if (legacyApiKey) {
    return {
      provider: 'openai',
      apiKey: legacyApiKey,
    };
  }

  return defaultApiSettings;
}

export function saveApiSettings(settings: ApiSettings): void {
  localStorage.setItem(API_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

function isAiProvider(value: unknown): value is AiProvider {
  return value === 'openai' || value === 'anthropic' || value === 'bailian';
}
