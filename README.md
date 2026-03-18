# AI Predictive Search

This repo includes **lint rules + Git hooks** that target common AI-assisted coding failure modes:

- Deprecated APIs (e.g. `crypto.createCipher`, `request`)
- Insecure dynamic code execution (e.g. `eval`, `new Function`, timer string arguments)
- Deprecated/insecure CSS patterns (e.g. `@import`, `expression()`, `progid:` filters, legacy `behavior` URLs)

## Setup

```bash
npm install
```

## Lint

```bash
npm run lint
```

## Git hooks (Husky)

Hooks are installed automatically on `npm install` via the `prepare` script.

- **pre-commit**: runs `lint-staged` (auto-fixes where possible)
- **pre-push**: runs `npm run lint`
