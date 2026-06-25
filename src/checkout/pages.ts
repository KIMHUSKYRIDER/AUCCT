import type { CheckoutSession } from "../payment/types.js";

export function renderCheckoutPage(session: {
  id: string;
  formattedAmount: string;
  description: string;
  merchantLabel: string;
  status: CheckoutSession["status"];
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
      </form>`
      }
    </section>

    <footer class="checkout__footer">
      <p>Secured by your own AUCCT ledger — no card processor required.</p>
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

export function renderDemoPage(baseUrl: string): string {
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
      <button id="pay-with-aucct" class="checkout__pay-button" type="button">Pay with AUCCT</button>
      <p id="demo-status" class="checkout__status" hidden></p>
    </section>
  </main>
  <script src="/assets/aucct.js"></script>
  <script>
    const button = document.getElementById("pay-with-aucct");
    const status = document.getElementById("demo-status");
    button.addEventListener("click", async () => {
      button.disabled = true;
      status.hidden = false;
      status.textContent = "Creating checkout…";
      try {
        const response = await fetch("/demo/create-checkout", { method: "POST" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not start checkout");
        AUCCT.redirectToCheckout(data.checkoutUrl);
      } catch (error) {
        status.textContent = error.message;
        button.disabled = false;
      }
    });
  </script>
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
