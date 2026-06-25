# AUCCT

**AUCCT** is your own direct payment method — merchants create checkout sessions, customers pay with their AUCCT wallet on a hosted page, and funds settle instantly on your ledger.

## Pay with AUCCT flow

1. **Merchant** creates a checkout session (server-side, API key)
2. **Customer** is sent to the hosted checkout URL (`/pay/:sessionId`)
3. **Customer** enters their wallet ID and pays
4. **Merchant** receives funds and the customer is redirected to `successUrl`

No Stripe or card processor required.

## Quick start

```bash
npm install
npm run build
node dist/cli.js seed
npm start
```

Open the demo store: [http://localhost:4242/demo](http://localhost:4242/demo)

Demo wallets after seeding:

| Wallet | Role | Balance |
|--------|------|---------|
| `wallet_a` | Customer | $100.00 |
| `wallet_b` | Merchant | $0.00 |

## Integrate as a payment method

### 1. Create a checkout session (server)

```bash
curl -s -X POST http://localhost:4242/v1/checkout-sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: aucct_dev_key_change_me" \
  -d '{
    "merchantAccountId": "wallet_b",
    "amountCents": 1999,
    "description": "Premium plan",
    "successUrl": "https://yourstore.com/success",
    "cancelUrl": "https://yourstore.com/cancel"
  }'
```

Response includes `checkoutUrl` — send the customer there.

### 2. Redirect the customer (browser)

```html
<script src="http://localhost:4242/assets/aucct.js"></script>
<script>
  // After your server returns checkoutUrl from step 1:
  AUCCT.pay({ checkoutUrl: "http://localhost:4242/pay/<session-id>" });
</script>
```

Or use `AUCCT.redirectToCheckout(sessionId)`.

### 3. Handle success

After payment, the customer is redirected to your `successUrl` with query params:

- `session_id` — checkout session ID
- `status` — `complete`
- `payment_id` — settled ledger payment ID

## API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |
| GET | `/demo` | No | Demo store with Pay with AUCCT button |
| GET | `/pay/:id` | No | Hosted checkout page |
| POST | `/pay/:id` | No | Submit wallet payment |
| GET | `/v1/payment-method` | Yes | Payment method metadata |
| POST | `/v1/checkout-sessions` | Yes | Create checkout session |
| GET | `/v1/checkout-sessions/:id` | Yes | Get session status |
| POST | `/v1/checkout-sessions/:id/pay` | Yes | Pay via API (headless) |
| GET/POST | `/v1/accounts`, `/v1/payments` | Yes | Ledger admin |

## Configuration

See [`.env.example`](.env.example):

| Variable | Default | Purpose |
|----------|---------|---------|
| `AUCCT_PORT` | `4242` | API port |
| `AUCCT_PUBLIC_URL` | `http://localhost:4242` | Base URL for checkout links |
| `AUCCT_API_KEY` | dev key | Merchant API authentication |
| `AUCCT_DATA_DIR` | `./data` | Ledger storage |

## Development

```bash
npm run dev
npm test
./scripts/verify-cursor.sh
```

## Project structure

```
.
├── public/assets/        # aucct.js SDK + checkout UI assets
├── src/
│   ├── payment/          # Ledger, checkout sessions, processor
│   ├── checkout/         # Hosted checkout HTML
│   ├── app.ts            # Routes
│   └── server.ts
└── scripts/verify-cursor.sh
```

## License

MIT
