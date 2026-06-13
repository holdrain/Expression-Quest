export type Exercise = {
  id: string;
  expression: string;
  meaningZh: string;
  sourceExample: string;
  chinesePrompt: string;
  referenceAnswer: string;
};

export type GradeResult = {
  score: number;
  feedbackZh: string;
  correctedAnswer: string;
};

export type AiProvider = 'openai' | 'anthropic' | 'bailian';

export type ApiSettings = {
  provider: AiProvider;
  apiKey: string;
};
