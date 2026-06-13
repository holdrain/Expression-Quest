import type { Exercise } from '../types';

export function buildGenerateExercisesPrompt(article: string): string {
  return [
    'Analyze the English article and extract 5 to 10 useful expressions, phrases, or sentence patterns for Chinese learners.',
    'For each expression, create one Chinese-to-English translation challenge.',
    'Return valid JSON only:',
    '[',
    '  {',
    '    "id": "string",',
    '    "expression": "string",',
    '    "meaningZh": "string",',
    '    "sourceExample": "string",',
    '    "chinesePrompt": "string",',
    '    "referenceAnswer": "string"',
    '  }',
    ']',
    '',
    'English article:',
    article,
  ].join('\n');
}

export function buildGenerateReplacementExercisePrompt(
  article: string,
  currentExercise: Exercise,
  usedExpressions: string[],
): string {
  return [
    'Analyze the English article and create one new Chinese-to-English translation challenge for extra practice.',
    'Choose a useful expression, phrase, or sentence pattern that is different from the current challenge and not already used if possible.',
    'Return valid JSON only:',
    '{',
    '  "id": "string",',
    '  "expression": "string",',
    '  "meaningZh": "string",',
    '  "sourceExample": "string",',
    '  "chinesePrompt": "string",',
    '  "referenceAnswer": "string"',
    '}',
    '',
    'Current challenge to replace:',
    JSON.stringify(currentExercise),
    '',
    'Expressions already on the quest board:',
    usedExpressions.join(', '),
    '',
    'English article:',
    article,
  ].join('\n');
}

export function buildGradeAnswerPrompt(exercise: Exercise, userAnswer: string): string {
  return [
    "Evaluate the user's English translation.",
    'Return valid JSON only:',
    '{',
    '  "score": number,',
    '  "feedbackZh": "string",',
    '  "correctedAnswer": "string"',
    '}',
    '',
    'Target expression: ' + exercise.expression,
    'Meaning in Chinese: ' + exercise.meaningZh,
    'Source example: ' + exercise.sourceExample,
    'Chinese prompt: ' + exercise.chinesePrompt,
    'Reference answer: ' + exercise.referenceAnswer,
    'User answer: ' + userAnswer,
  ].join('\n');
}
