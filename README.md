# Expression Quest

A pure frontend Vite + React + TypeScript app that turns an English article into Chinese-to-English expression quests. Users bring their own AI API key, which is stored only in their browser with `localStorage`.

## Supported AI providers

- OpenAI: `gpt-4o-mini` through `https://api.openai.com/v1/chat/completions`
- Anthropic: `claude-3-5-haiku-latest` through `https://api.anthropic.com/v1/messages`
- Alibaba Bailian / DashScope: `qwen-plus` through OpenAI-compatible mode at `https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy to GitHub Pages

1. Create a GitHub repository and push this project to the `main` branch.
2. In the repository, open Settings > Pages.
3. Under Build and deployment, set Source to GitHub Actions.
4. Push to `main`, or run the `Deploy to GitHub Pages` workflow manually from the Actions tab.
5. GitHub will publish the app at the Pages URL shown by the workflow, usually `https://YOUR_USERNAME.github.io/YOUR_REPOSITORY/`.

The Vite config uses `base: ./`, so the built app works under a repository subpath such as GitHub Pages.
