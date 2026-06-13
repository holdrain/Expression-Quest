import type { AiProvider, Exercise, GradeResult } from '../types';
import { buildGenerateExercisesPrompt, buildGenerateReplacementExercisePrompt, buildGradeAnswerPrompt } from './prompts';

const systemPrompt =
  'You are a careful English tutor for Chinese learners. Return only valid JSON and no Markdown.';

type OpenAiCompatibleResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
};

type AnthropicResponse = {
  content?: Array<{
    type?: string;
    text?: string;
  }>;
  error?: {
    message?: string;
  };
};

type OpenAiCompatibleConfig = {
  apiUrl: string;
  model: string;
};

const openAiCompatibleConfigs: Record<Exclude<AiProvider, 'anthropic'>, OpenAiCompatibleConfig> = {
  openai: {
    apiUrl: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
  },
  bailian: {
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-plus',
  },
};

async function requestJson(prompt: string, apiKey: string, provider: AiProvider): Promise<unknown> {
  const safeApiKey = getHeaderSafeApiKey(apiKey);

  if (provider === 'anthropic') {
    return requestJsonFromAnthropic(prompt, safeApiKey);
  }

  return requestJsonFromOpenAiCompatible(prompt, safeApiKey, openAiCompatibleConfigs[provider]);
}

function getHeaderSafeApiKey(apiKey: string): string {
  const normalizedKey = apiKey.normalize('NFKC').replace(/[​-‍﻿]/g, '').trim();

  if (!/^[!-~]+$/.test(normalizedKey)) {
    throw new Error('API key contains spaces, Chinese punctuation, or hidden characters. Paste the plain key text and try again.');
  }

  return normalizedKey;
}

async function requestJsonFromOpenAiCompatible(
  prompt: string,
  apiKey: string,
  config: OpenAiCompatibleConfig,
): Promise<unknown> {
  const response = await fetch(config.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.35,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
    }),
  });

  const data = (await response.json().catch(() => null)) as OpenAiCompatibleResponse | null;

  if (!response.ok) {
    throw new Error(data?.error?.message || 'AI request failed. Please check your API key and try again.');
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI returned an empty response. Please try again.');
  }

  return parseJsonContent(content);
}

async function requestJsonFromAnthropic(prompt: string, apiKey: string): Promise<unknown> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-latest',
      max_tokens: 1800,
      temperature: 0.35,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  const data = (await response.json().catch(() => null)) as AnthropicResponse | null;

  if (!response.ok) {
    throw new Error(data?.error?.message || 'Anthropic request failed. Please check your API key and try again.');
  }

  const content = data?.content?.find((item) => item.type === 'text')?.text;
  if (!content) {
    throw new Error('AI returned an empty response. Please try again.');
  }

  return parseJsonContent(content);
}

function parseJsonContent(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    const arrayMatch = content.match(/\[[\s\S]*\]/);
    const objectMatch = content.match(/\{[\s\S]*\}/);
    const jsonCandidate = arrayMatch?.[0] ?? objectMatch?.[0];

    if (!jsonCandidate) {
      throw new Error('AI returned invalid JSON. Please retry the quest.');
    }

    try {
      return JSON.parse(jsonCandidate);
    } catch {
      throw new Error('AI returned invalid JSON. Please retry the quest.');
    }
  }
}

function isExercise(value: unknown): value is Exercise {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const exercise = value as Record<string, unknown>;
  return (
    typeof exercise.id === 'string' &&
    typeof exercise.expression === 'string' &&
    typeof exercise.meaningZh === 'string' &&
    typeof exercise.sourceExample === 'string' &&
    typeof exercise.chinesePrompt === 'string' &&
    typeof exercise.referenceAnswer === 'string'
  );
}

function normalizeExercise(value: Exercise, index: number): Exercise {
  return {
    ...value,
    id: value.id.trim() || 'quest-' + (index + 1),
  };
}

function isGradeResult(value: unknown): value is GradeResult {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const result = value as Record<string, unknown>;
  return (
    typeof result.score === 'number' &&
    typeof result.feedbackZh === 'string' &&
    typeof result.correctedAnswer === 'string'
  );
}

export async function generateExercises(
  article: string,
  apiKey: string,
  provider: AiProvider = 'openai',
): Promise<Exercise[]> {
  const result = await requestJson(buildGenerateExercisesPrompt(article), apiKey, provider);
  const exercises = Array.isArray(result)
    ? result
    : Array.isArray((result as { exercises?: unknown }).exercises)
      ? (result as { exercises: unknown[] }).exercises
      : null;

  if (!exercises) {
    throw new Error('AI did not return a quest list. Please try again.');
  }

  const validExercises = exercises.filter(isExercise).slice(0, 10).map(normalizeExercise);
  if (validExercises.length === 0) {
    throw new Error('AI did not return usable quests. Please try again with a longer article.');
  }

  return validExercises;
}

export async function generateReplacementExercise(
  article: string,
  currentExercise: Exercise,
  usedExpressions: string[],
  apiKey: string,
  provider: AiProvider = 'openai',
): Promise<Exercise> {
  const result = await requestJson(
    buildGenerateReplacementExercisePrompt(article, currentExercise, usedExpressions),
    apiKey,
    provider,
  );
  const exercise = Array.isArray(result) ? result[0] : result;

  if (!isExercise(exercise)) {
    throw new Error('AI did not return a usable replacement quest. Please try again.');
  }

  return {
    ...normalizeExercise(exercise, Date.now()),
    id: 'quest-' + Date.now(),
  };
}

export async function gradeAnswer(
  exercise: Exercise,
  userAnswer: string,
  apiKey: string,
  provider: AiProvider = 'openai',
): Promise<GradeResult> {
  const result = await requestJson(buildGradeAnswerPrompt(exercise, userAnswer), apiKey, provider);

  if (!isGradeResult(result)) {
    throw new Error('AI did not return a valid grade. Please retry this answer.');
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(result.score))),
    feedbackZh: result.feedbackZh,
    correctedAnswer: result.correctedAnswer,
  };
}
