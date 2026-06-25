# AUCCT

**AUCCT** is a direct payment method using **links only** — no API keys, no server integration, no JSON calls.

Share a payment link. Customer opens it, enters their wallet ID, and pays.

## How it works

1. **Create a payment link** (web form, CLI, or hand-built URL)
2. **Share the link** on your site, in chat, or by email
3. **Customer pays** on the hosted checkout page with their wallet ID

## Quick start

```bash
npm install
npm run build
node dist/cli.js seed
npm start
```

Open **http://localhost:4242** to build links, or try **http://localhost:4242/demo**.

Demo wallets:

| Wallet | Role | Balance |
|--------|------|---------|
| `wallet_a` | Customer | $100.00 |
| `wallet_b` | Merchant | $0.00 |

## Payment link format

No API — just a URL:

```
http://localhost:4242/pay?to=wallet_b&amount=1999&description=Premium&success=/demo/success&cancel=/demo
```

| Parameter | Meaning |
|-----------|---------|
| `to` | Merchant wallet that receives payment |
| `amount` | Price in cents (`1999` = $19.99) |
| `description` | Optional label shown at checkout |
| `success` | Page to open after payment (path or full URL) |
| `cancel` | Page to open if customer cancels |

### Put a Pay button on your site

```html
<a href="http://localhost:4242/pay?to=wallet_b&amount=1999&description=Premium&success=https://yourstore.com/thanks&cancel=https://yourstore.com/cart">
  Pay with AUCCT
</a>
```

Or use the helper script (still no API):

```html
<script src="http://localhost:4242/assets/aucct.js"></script>
<a id="pay" href="#">Pay with AUCCT</a>
<script>
  document.getElementById("pay").href = AUCCT.buildPaymentLink(location.origin, {
    to: "wallet_b",
    amountCents: 1999,
    description: "Premium",
    successUrl: "/thanks",
    cancelUrl: "/cart",
  });
</script>
```

## Create links from the terminal

```bash
node dist/cli.js link wallet_b 1999 "Premium plan"
```

Prints a ready-to-share payment URL.

## Configuration

See [`.env.example`](.env.example):

| Variable | Default | Purpose |
|----------|---------|---------|
| `AUCCT_PORT` | `4242` | Server port |
| `AUCCT_PUBLIC_URL` | `http://localhost:4242` | Base URL in generated links |
| `AUCCT_DATA_DIR` | `./data` | Ledger storage |

## Development

```bash
npm test
./scripts/verify-cursor.sh
```

## License

MIT
