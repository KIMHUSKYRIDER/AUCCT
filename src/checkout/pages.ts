import type { CheckoutSession } from "../payment/types.js";

export function renderCheckoutPage(session: {
  id: string;
  formattedAmount: string;
  description: string;
  merchantLabel: string;
  status: CheckoutSession["status"];
  cancelUrl?: string;
}): string {
  const disabled = session.status !== "open";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pay with AUCCT</title>
  <link rel="stylesheet" href="/assets/checkout.css" />
</head>
<body>
  <main class="checkout">
    <header class="checkout__brand">
      <span class="checkout__logo">AUCCT</span>
      <span class="checkout__tag">Direct payment method</span>
    </header>

    <section class="checkout__card">
      <p class="checkout__merchant">Pay ${escapeHtml(session.merchantLabel)}</p>
      <p class="checkout__amount">${escapeHtml(session.formattedAmount)}</p>
      ${session.description ? `<p class="checkout__description">${escapeHtml(session.description)}</p>` : ""}

      ${
        disabled
          ? `<p class="checkout__status">This checkout is ${escapeHtml(session.status)}.</p>`
          : `<form class="checkout__form" method="post" action="/pay/${escapeHtml(session.id)}">
        <label for="payerAccountId">Your AUCCT wallet ID</label>
        <input id="payerAccountId" name="payerAccountId" type="text" placeholder="wallet_a" required autocomplete="off" />
        <button type="submit">Pay now with AUCCT</button>
      </form>
      ${session.cancelUrl ? `<a class="checkout__cancel" href="${escapeHtml(session.cancelUrl)}">Cancel payment</a>` : ""}`
      }
    </section>

    <footer class="checkout__footer">
      <p>No API keys. No integration code. Just pay with your wallet.</p>
    </footer>
  </main>
  <script src="/assets/checkout.js" defer></script>
</body>
</html>`;
}

export function renderCheckoutResultPage(options: {
  title: string;
  message: string;
  success: boolean;
  redirectUrl?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(options.title)}</title>
  <link rel="stylesheet" href="/assets/checkout.css" />
  ${options.redirectUrl ? `<meta http-equiv="refresh" content="2;url=${escapeHtml(options.redirectUrl)}" />` : ""}
</head>
<body>
  <main class="checkout">
    <section class="checkout__card checkout__card--${options.success ? "success" : "error"}">
      <h1>${escapeHtml(options.title)}</h1>
      <p>${escapeHtml(options.message)}</p>
      ${options.redirectUrl ? `<p class="checkout__redirect">Redirecting…</p>` : ""}
    </section>
  </main>
</body>
</html>`;
}

export function renderHomePage(options: {
  generatedLink?: string;
  defaults: {
    merchantAccountId: string;
    amountCents: number;
    description: string;
    successUrl: string;
    cancelUrl: string;
  };
}): string {
  const { defaults, generatedLink } = options;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AUCCT — Pay with link</title>
  <link rel="stylesheet" href="/assets/checkout.css" />
</head>
<body>
  <main class="checkout checkout--wide">
    <header class="checkout__brand">
      <span class="checkout__logo">AUCCT</span>
      <span class="checkout__tag">Direct payment links — no API required</span>
    </header>

    <section class="checkout__card">
      <h1>Create a payment link</h1>
      <p class="checkout__description">Build a link, share it anywhere, and customers pay on the hosted checkout page.</p>

      <form class="checkout__form" method="post" action="/create-link">
        <label for="to">Receive payments in wallet</label>
        <input id="to" name="to" type="text" value="${escapeHtml(defaults.merchantAccountId)}" required />

        <label for="amount">Amount in cents</label>
        <input id="amount" name="amount" type="number" min="1" step="1" value="${defaults.amountCents}" required />

        <label for="description">Description</label>
        <input id="description" name="description" type="text" value="${escapeHtml(defaults.description)}" />

        <label for="success">Success page path or URL</label>
        <input id="success" name="success" type="text" value="${escapeHtml(defaults.successUrl)}" required />

        <label for="cancel">Cancel page path or URL</label>
        <input id="cancel" name="cancel" type="text" value="${escapeHtml(defaults.cancelUrl)}" required />

        <button type="submit">Generate payment link</button>
      </form>

      ${
        generatedLink
          ? `<div class="checkout__generated">
        <p>Share this link:</p>
        <input readonly value="${escapeHtml(generatedLink)}" onclick="this.select()" />
        <a class="checkout__pay-button checkout__pay-button--inline" href="${escapeHtml(generatedLink)}">Open checkout</a>
      </div>`
          : ""
      }
    </section>

    <section class="checkout__card checkout__card--muted">
      <h2>Example link format</h2>
      <code class="checkout__code">/pay?to=wallet_b&amp;amount=1999&amp;description=Premium&amp;success=/demo/success&amp;cancel=/demo</code>
      <p class="checkout__description">Paste that link on your site, in chat, or in email. Customers enter their wallet ID and pay.</p>
      <a class="checkout__pay-button checkout__pay-button--inline" href="/demo">Try the demo store</a>
    </section>
  </main>
</body>
</html>`;
}

export function renderDemoPage(paymentLink: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AUCCT Demo Store</title>
  <link rel="stylesheet" href="/assets/checkout.css" />
</head>
<body>
  <main class="checkout checkout--demo">
    <header class="checkout__brand">
      <span class="checkout__logo">Demo Store</span>
      <span class="checkout__tag">Pay with AUCCT</span>
    </header>
    <section class="checkout__card">
      <p class="checkout__merchant">Premium plan</p>
      <p class="checkout__amount">$19.99</p>
      <p class="checkout__description">Monthly subscription</p>
      <a class="checkout__pay-button" href="${escapeHtml(paymentLink)}">Pay with AUCCT</a>
      <p class="checkout__hint">Demo wallet to pay with: <strong>wallet_a</strong></p>
    </section>
    <p class="checkout__footer"><a href="/">Create your own payment link</a></p>
  </main>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
