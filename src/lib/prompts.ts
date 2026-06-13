import type { Exercise } from '../types';

export function buildGenerateExercisesPrompt(article: string): string {
  return `Analyze the English article and extract 5 to 10 useful expressions, phrases, or sentence patterns for Chinese learners.
For each expression, create one Chinese-to-English translation challenge.
Return valid JSON only:
[
  {
    "id": "string",
    "expression": "string",
    "meaningZh": "string",
    "sourceExample": "string",
    "chinesePrompt": "string",
    "referenceAnswer": "string"
  }
]

English article:
${article}`;
}

export function buildGradeAnswerPrompt(exercise: Exercise, userAnswer: string): string {
  return `Evaluate the user's English translation.
Return valid JSON only:
{
  "score": number,
  "feedbackZh": "string",
  "correctedAnswer": "string"
}

Target expression: ${exercise.expression}
Meaning in Chinese: ${exercise.meaningZh}
Source example: ${exercise.sourceExample}
Chinese prompt: ${exercise.chinesePrompt}
Reference answer: ${exercise.referenceAnswer}
User answer: ${userAnswer}`;
}
