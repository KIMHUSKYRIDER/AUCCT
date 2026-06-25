# AGENTS.md

Instructions for Cursor Cloud Agents working in this repository.

## Cursor Cloud specific instructions

### Environment

- **OS:** Ubuntu (Cloud Agent VM)
- **Workspace:** Repository root is `/workspace`
- **Dependencies:** None required for this repo. The install step in `.cursor/environment.json` is a no-op.

### Verify the environment

After checkout or when validating setup, run:

```bash
./scripts/verify-cursor.sh
```

Expected output ends with: `Cursor Cloud Agent environment OK`

### Git workflow

- Base branch: `main`
- Feature branches: `cursor/<descriptive-name>-6642`
- Push with: `git push -u origin <branch-name>`
- Open pull requests against `main` when work is ready for review.

### Common commands

| Task | Command |
|------|---------|
| Verify Cloud Agent setup | `./scripts/verify-cursor.sh` |
| Check git status | `git status` |
| Run shell in tmux (long-running) | Use tmux sessions for dev servers and background processes |

### Secrets

This repo has no required secrets. If you add services that need API keys or credentials, configure them in the Cursor Cloud Agents dashboard under **Secrets** rather than committing them to the repo.
