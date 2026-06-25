# AGENTS.md

## Cursor Cloud specific instructions

### Run

```bash
npm install && npm run build
node dist/cli.js seed
npm start
```

### No API mode

AUCCT uses **payment links only**. Do not integrate via REST API.

- Link builder: `/`
- Demo store: `/demo`
- Pay URL pattern: `/pay?to=<wallet>&amount=<cents>&success=<path>&cancel=<path>`

### Generate a link

```bash
node dist/cli.js link wallet_b 1999 "Premium plan"
```

### Verify

```bash
npm test
./scripts/verify-cursor.sh
curl -s http://localhost:4242/health
```

Pay in the demo with wallet `wallet_a`.
