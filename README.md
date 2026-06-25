# AUCCT

Repository for the AUCCT project.

## Development

This repo is set up for use with [Cursor](https://cursor.com) and Cursor Cloud Agents. Cloud-specific setup lives in:

- [`AGENTS.md`](AGENTS.md) — instructions for Cloud Agents (VM environment, commands, verification)
- [`.cursor/environment.json`](.cursor/environment.json) — Cloud Agent environment configuration

### Verify Cursor Cloud Agent setup

From the repo root:

```bash
./scripts/verify-cursor.sh
```

A successful run prints `Cursor Cloud Agent environment OK`.

### Working with Cloud Agents

1. Open the repo in Cursor or start a Cloud Agent from [cursor.com/agents](https://cursor.com/agents).
2. Cloud Agents read `AGENTS.md` automatically for environment-specific guidance.
3. Commit changes on feature branches (for example `cursor/<description>-6642`) and open pull requests against `main`.

## Project structure

```
.
├── AGENTS.md                 # Cloud Agent instructions
├── README.md                 # This file
├── .cursor/
│   └── environment.json      # Cloud environment config
└── scripts/
    └── verify-cursor.sh      # Sanity check for Cloud Agent VMs
```

## License

Add your license here.
