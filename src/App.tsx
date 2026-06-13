import { useEffect, useMemo, useState } from 'react';
import type { AiProvider, Exercise, GradeResult } from './types';
import { generateExercises, generateReplacementExercise, gradeAnswer } from './lib/ai';
import { defaultApiSettings, loadApiSettings, saveApiSettings } from './lib/storage';

type GradeState = {
  loading: boolean;
  result?: GradeResult;
  error?: string;
};

type ReplacementState = {
  loading: boolean;
  error?: string;
};

type ProviderOption = {
  value: AiProvider;
  label: string;
  hint: string;
  placeholder: string;
};

const providerOptions: ProviderOption[] = [
  {
    value: 'openai',
    label: 'OpenAI',
    hint: 'Uses gpt-4o-mini',
    placeholder: 'sk-...',
  },
  {
    value: 'anthropic',
    label: 'Anthropic',
    hint: 'Uses Claude Haiku',
    placeholder: 'sk-ant-...',
  },
  {
    value: 'bailian',
    label: 'Alibaba Bailian',
    hint: 'Uses DashScope qwen-plus',
    placeholder: 'sk-...',
  },
];

const loadingMessages = [
  'Scanning your article...',
  'Hunting useful expressions...',
  'Forging translation quests...',
];

function App() {
  const [provider, setProvider] = useState<AiProvider>(defaultApiSettings.provider);
  const [apiKey, setApiKey] = useState('');
  const [savedProvider, setSavedProvider] = useState<AiProvider>(defaultApiSettings.provider);
  const [savedKey, setSavedKey] = useState('');
  const [article, setArticle] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeState>>({});
  const [replacements, setReplacements] = useState<Record<string, ReplacementState>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    const storedSettings = loadApiSettings();
    setProvider(storedSettings.provider);
    setApiKey(storedSettings.apiKey);
    setSavedProvider(storedSettings.provider);
    setSavedKey(storedSettings.apiKey);
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      setLoadingStep(0);
      return;
    }

    const timer = window.setInterval(() => {
      setLoadingStep((current) => (current + 1) % loadingMessages.length);
    }, 1200);

    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const totalXp = useMemo(
    () =>
      Object.values(grades).reduce((sum, grade) => {
        return sum + (grade.result?.score ?? 0);
      }, 0),
    [grades],
  );

  const activeProvider = providerOptions.find((option) => option.value === provider) ?? providerOptions[0];

  function handleSaveKey() {
    const normalizedKey = normalizeApiKey(apiKey);

    setError('');
    if (!isHeaderSafeApiKey(normalizedKey)) {
      setError('Your API key contains spaces, Chinese punctuation, or hidden characters. Paste the plain key text and save again.');
      return;
    }

    saveApiSettings({ provider, apiKey: normalizedKey });
    setApiKey(normalizedKey);
    setSavedProvider(provider);
    setSavedKey(normalizedKey);
    setSaveMessage(activeProvider.label + ' key saved. Ready for quests.');
    window.setTimeout(() => setSaveMessage(''), 2200);
  }

  async function handleStartQuest() {
    const typedKey = normalizeApiKey(apiKey);
    const storedKey = normalizeApiKey(savedKey);
    const selectedKey = typedKey || storedKey;
    const selectedProvider = typedKey ? provider : savedProvider;
    const trimmedArticle = article.trim();

    setError('');
    if (!selectedKey) {
      setError('Add and save an AI API key before starting a quest.');
      return;
    }

    if (!isHeaderSafeApiKey(selectedKey)) {
      setError('Your API key contains spaces, Chinese punctuation, or hidden characters. Paste the plain key text and save again.');
      return;
    }

    if (trimmedArticle.length < 80) {
      setError('Paste a longer English article so the AI can find useful expressions.');
      return;
    }

    setIsGenerating(true);
    setExercises([]);
    setAnswers({});
    setGrades({});
    setReplacements({});

    try {
      const nextExercises = await generateExercises(trimmedArticle, selectedKey, selectedProvider);
      setExercises(nextExercises);
    } catch (err) {
      setError(getErrorMessage(err, 'Quest forging failed. Please retry in a moment.'));
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleGenerateNewQuest(exercise: Exercise) {
    const typedKey = normalizeApiKey(apiKey);
    const storedKey = normalizeApiKey(savedKey);
    const selectedKey = typedKey || storedKey;
    const selectedProvider = typedKey ? provider : savedProvider;
    const trimmedArticle = article.trim();

    if (!selectedKey) {
      setReplacements((current) => ({
        ...current,
        [exercise.id]: { loading: false, error: 'Add and save an AI API key first.' },
      }));
      return;
    }

    if (!isHeaderSafeApiKey(selectedKey)) {
      setReplacements((current) => ({
        ...current,
        [exercise.id]: {
          loading: false,
          error: 'API key contains spaces, punctuation, or hidden characters. Save a clean key first.',
        },
      }));
      return;
    }

    if (trimmedArticle.length < 80) {
      setReplacements((current) => ({
        ...current,
        [exercise.id]: { loading: false, error: 'Paste a longer article before generating more quests.' },
      }));
      return;
    }

    setReplacements((current) => ({
      ...current,
      [exercise.id]: { loading: true },
    }));

    try {
      const usedExpressions = exercises.map((item) => item.expression);
      const nextExercise = await generateReplacementExercise(
        trimmedArticle,
        exercise,
        usedExpressions,
        selectedKey,
        selectedProvider,
      );

      setExercises((current) => current.map((item) => (item.id === exercise.id ? nextExercise : item)));
      setAnswers((current) => {
        const next = { ...current };
        delete next[exercise.id];
        return next;
      });
      setGrades((current) => {
        const next = { ...current };
        delete next[exercise.id];
        return next;
      });
      setReplacements((current) => {
        const next = { ...current };
        delete next[exercise.id];
        return next;
      });
    } catch (err) {
      setReplacements((current) => ({
        ...current,
        [exercise.id]: {
          loading: false,
          error: getErrorMessage(err, 'Could not generate a new quest. Please retry.'),
        },
      }));
    }
  }

  async function handleCheckAnswer(exercise: Exercise) {
    const answer = answers[exercise.id]?.trim() ?? '';
    const typedKey = normalizeApiKey(apiKey);
    const storedKey = normalizeApiKey(savedKey);
    const selectedKey = typedKey || storedKey;
    const selectedProvider = typedKey ? provider : savedProvider;

    if (!answer) {
      setGrades((current) => ({
        ...current,
        [exercise.id]: { loading: false, error: '请先写下你的英文答案。' },
      }));
      return;
    }

    if (!isHeaderSafeApiKey(selectedKey)) {
      setGrades((current) => ({
        ...current,
        [exercise.id]: {
          loading: false,
          error: 'API key 含有空格、中文标点或隐藏字符，请重新粘贴纯文本 key。',
        },
      }));
      return;
    }

    setGrades((current) => ({
      ...current,
      [exercise.id]: { loading: true },
    }));

    try {
      const result = await gradeAnswer(exercise, answer, selectedKey, selectedProvider);
      setGrades((current) => ({
        ...current,
        [exercise.id]: { loading: false, result },
      }));
    } catch (err) {
      setGrades((current) => ({
        ...current,
        [exercise.id]: {
          loading: false,
          error: getErrorMessage(err, '评分失败，请稍后重试。'),
        },
      }));
    }
  }

  return (
    <main className="app-shell">
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow">Daily language adventure</div>
          <h1>Expression Quest</h1>
          <p>Turn any English article into translation quests.</p>
        </div>
        <div className="hero-badge" aria-label={totalXp + ' total XP'}>
          <span>{totalXp}</span>
          <strong>XP</strong>
        </div>
      </section>

      <section className="quest-setup" aria-label="Quest setup">
        <div className="panel key-panel">
          <div>
            <span className="panel-kicker">AI Key</span>
            <h2>Unlock your quest forge</h2>
          </div>

          <fieldset className="provider-fieldset">
            <legend>Choose provider</legend>
            <div className="provider-grid">
              {providerOptions.map((option) => (
                <label className="provider-option" key={option.value}>
                  <input
                    type="radio"
                    name="provider"
                    value={option.value}
                    checked={provider === option.value}
                    onChange={() => setProvider(option.value)}
                  />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label htmlFor="api-key">{activeProvider.label} API key</label>
          <div className="input-row">
            <input
              id="api-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={activeProvider.placeholder}
              autoComplete="off"
            />
            <button type="button" onClick={handleSaveKey}>
              Save
            </button>
          </div>
          <p className="note">Your provider choice and API key are stored only in your browser.</p>
          <p className="note">Visitors use their own keys; this app has no backend key storage.</p>
          {saveMessage && <p className="success-message">{saveMessage}</p>}
        </div>

        <div className="panel article-panel">
          <div>
            <span className="panel-kicker">Article Scroll</span>
            <h2>Choose today&apos;s source text</h2>
          </div>
          <label htmlFor="article">English article</label>
          <textarea
            id="article"
            value={article}
            onChange={(event) => setArticle(event.target.value)}
            placeholder="Paste your English article here..."
          />
          <button
            type="button"
            className="start-button"
            onClick={handleStartQuest}
            disabled={isGenerating}
          >
            {isGenerating ? loadingMessages[loadingStep] : 'Start Quest'}
          </button>
        </div>
      </section>

      {error && <div className="error-banner">{error} This is safe to retry.</div>}

      {isGenerating && (
        <section className="loading-card" aria-live="polite">
          <div className="spinner" />
          <p>{loadingMessages[loadingStep]}</p>
        </section>
      )}

      {exercises.length > 0 && (
        <section className="quest-board" aria-label="Generated quests">
          <div className="board-heading">
            <span className="panel-kicker">Quest Board</span>
            <h2>{exercises.length} translation challenges</h2>
          </div>

          <div className="quest-list">
            {exercises.map((exercise, index) => {
              const grade = grades[exercise.id];
              const replacement = replacements[exercise.id];
              const answerId = 'answer-' + exercise.id;

              return (
                <article className="quest-card" key={exercise.id}>
                  <div className="quest-card-top">
                    <span className="quest-number">Quest {index + 1}</span>
                    {grade?.result && <span className="xp-pill">{grade.result.score} XP</span>}
                  </div>

                  <h3>{exercise.expression}</h3>
                  <p className="meaning">{exercise.meaningZh}</p>

                  <div className="source-box">
                    <span>Source clue</span>
                    <p>{exercise.sourceExample}</p>
                  </div>

                  <div className="prompt-box">
                    <span>Translate this</span>
                    <p>{exercise.chinesePrompt}</p>
                  </div>

                  <label htmlFor={answerId}>Your English answer</label>
                  <textarea
                    id={answerId}
                    className="answer-box"
                    value={answers[exercise.id] ?? ''}
                    onChange={(event) =>
                      setAnswers((current) => ({
                        ...current,
                        [exercise.id]: event.target.value,
                      }))
                    }
                    placeholder="Type your best translation..."
                  />

                  <div className="quest-actions">
                    <button
                      type="button"
                      className="check-button"
                      onClick={() => handleCheckAnswer(exercise)}
                      disabled={grade?.loading || replacement?.loading}
                    >
                      {grade?.loading ? 'Checking...' : 'Check Answer'}
                    </button>
                    <button
                      type="button"
                      className="new-quest-button"
                      onClick={() => handleGenerateNewQuest(exercise)}
                      disabled={replacement?.loading || grade?.loading}
                    >
                      {replacement?.loading ? 'Forging...' : 'Generate New Quest'}
                    </button>
                  </div>

                  {replacement?.error && <p className="card-error">{replacement.error} This is safe to retry.</p>}

                  {grade?.error && <p className="card-error">{grade.error} 可以重试。</p>}

                  {grade?.result && (
                    <div className="feedback-panel">
                      <div>
                        <span>Feedback</span>
                        <p>{grade.result.feedbackZh}</p>
                      </div>
                      <div>
                        <span>Corrected answer</span>
                        <p>{grade.result.correctedAnswer}</p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}

function normalizeApiKey(value: string): string {
  return value.normalize('NFKC').replace(/[​-‍﻿]/g, '').trim();
}

function isHeaderSafeApiKey(value: string): boolean {
  return /^[!-~]+$/.test(value);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export default App;
