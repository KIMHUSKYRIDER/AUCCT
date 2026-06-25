# AGENTS.md

Instructions for Cursor Cloud Agents working in this repository.

## Cursor Cloud specific instructions

### Environment

- **OS:** Ubuntu (Cloud Agent VM)
- **Runtime:** Node.js 20+
- **Workspace:** Repository root is `/workspace`
- **Install:** `npm install` (runs automatically via `.cursor/environment.json`)
- **Start:** Payment API on port `4242` (started via environment `start` command)

### Verify the environment

```bash
./scripts/verify-cursor.sh
npm test
```

### Run the payment API locally

```bash
npm install
npm run build
node dist/cli.js seed
npm start
```

Health check (no auth):

```bash
curl -s http://localhost:4242/health
```

Authenticated example:

```bash
curl -s http://localhost:4242/v1/accounts \
  -H "x-api-key: aucct_dev_key_change_me"
```

Copy `.env.example` to `.env` if you need to override defaults. For production secrets, use the Cursor Cloud Agents **Secrets** tab — do not commit real API keys.

### Git workflow

- Base branch: `main`
- Feature branches: `cursor/<descriptive-name>-6642`
- Push with: `git push -u origin <branch-name>`
- Open pull requests against `main` when work is ready for review.

### Common commands

| Task | Command |
|------|---------|
| Install dependencies | `npm install` |
| Build | `npm run build` |
| Run tests | `npm test` |
| Start API | `npm start` |
| Seed demo wallets | `node dist/cli.js seed` |
| Verify Cloud Agent setup | `./scripts/verify-cursor.sh` |

### Long-running processes

Use tmux for the dev server if you need it running while doing other work:

```bash
npm start
```

The Cloud environment `start` command already launches the API in the background.
