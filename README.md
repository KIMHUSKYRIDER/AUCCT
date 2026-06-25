# AUCCT

**AUCCT** is your own payment system — a self-hosted ledger and REST API for accounts, payments, confirmations, and refunds. No Stripe or third-party processor required for the core flow.

## Features

- Account ledger with balances in cents
- Payment lifecycle: `pending` → `completed` / `failed` → `refunded`
- REST API with API key auth
- JSON file persistence (local `data/` directory)
- CLI helpers for seeding and quick transfers

## Quick start

```bash
npm install
npm run build
cp .env.example .env

# Seed demo wallets
node dist/cli.js seed

# Start the API
npm start
```

The API listens on `http://0.0.0.0:4242` by default.

### Create and confirm a payment

```bash
# Create a pending payment (2500 cents = $25.00)
curl -s -X POST http://localhost:4242/v1/payments \
  -H "Content-Type: application/json" \
  -H "x-api-key: aucct_dev_key_change_me" \
  -d '{
    "fromAccountId": "wallet_a",
    "toAccountId": "wallet_b",
    "amountCents": 2500,
    "description": "Order #1001"
  }'

# Confirm with the returned payment id
curl -s -X POST http://localhost:4242/v1/payments/<payment-id>/confirm \
  -H "x-api-key: aucct_dev_key_change_me"
```

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check (no auth) |
| GET | `/v1/accounts` | List accounts |
| POST | `/v1/accounts` | Create account |
| GET | `/v1/accounts/:id` | Get account balance |
| GET | `/v1/payments` | List payments |
| POST | `/v1/payments` | Create pending payment |
| GET | `/v1/payments/:id` | Get payment |
| POST | `/v1/payments/:id/confirm` | Settle payment |
| POST | `/v1/payments/:id/refund` | Refund completed payment |

All `/v1/*` routes require header: `x-api-key: <AUCCT_API_KEY>`.

## Configuration

See [`.env.example`](.env.example):

| Variable | Default | Purpose |
|----------|---------|---------|
| `AUCCT_PORT` | `4242` | API port |
| `AUCCT_HOST` | `0.0.0.0` | Bind address |
| `AUCCT_API_KEY` | dev key | API authentication |
| `AUCCT_DATA_DIR` | `./data` | Ledger storage |

## Development

```bash
npm run dev      # watch mode
npm test         # unit tests
./scripts/verify-cursor.sh
```

## Cursor Cloud Agents

- [`AGENTS.md`](AGENTS.md) — Cloud Agent instructions
- [`.cursor/environment.json`](.cursor/environment.json) — install and startup config

## Project structure

```
.
├── src/
│   ├── payment/          # Ledger, processor, types
│   ├── app.ts            # Express routes
│   ├── server.ts         # HTTP bootstrap
│   └── cli.ts            # seed / balance / pay commands
├── scripts/
│   └── verify-cursor.sh
├── AGENTS.md
└── .cursor/environment.json
```

## License

MIT — add your own terms if needed.
