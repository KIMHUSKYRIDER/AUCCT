# AGENTS.md

Instructions for Cursor Cloud Agents working in this repository.

## Cursor Cloud specific instructions

### Environment

- **Runtime:** Node.js 20+
- **Install:** `npm install && npm run build`
- **Start:** seeds wallets and starts the payment method API on port `4242`

### Verify

```bash
./scripts/verify-cursor.sh
npm test
curl -s http://localhost:4242/health
```

### Demo the payment method

```bash
node dist/cli.js seed
npm start
```

Then open `/demo` and pay with wallet `wallet_a`.

### Merchant checkout API

```bash
curl -s -X POST http://localhost:4242/v1/checkout-sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: aucct_dev_key_change_me" \
  -d '{
    "merchantAccountId": "wallet_b",
    "amountCents": 500,
    "successUrl": "http://localhost:4242/demo/success",
    "cancelUrl": "http://localhost:4242/demo"
  }'
```

### Git workflow

- Base branch: `main`
- Feature branches: `cursor/<descriptive-name>-6642`
