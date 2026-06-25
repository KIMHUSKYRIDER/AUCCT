(function (global) {
  function buildPaymentLink(baseUrl, params) {
    const base = (baseUrl || (typeof global.location !== "undefined" ? global.location.origin : "")).replace(/\/$/, "");
    const search = new URLSearchParams({
      to: params.to,
      amount: String(params.amountCents),
      success: params.successUrl,
      cancel: params.cancelUrl,
    });
    if (params.description) search.set("description", params.description);
    return base + "/pay?" + search.toString();
  }

  function redirectToCheckout(target, baseUrl) {
    if (typeof target === "string" && (target.startsWith("http") || target.startsWith("/pay"))) {
      global.location.href = target;
      return;
    }
    const base = (baseUrl || (typeof global.location !== "undefined" ? global.location.origin : "")).replace(/\/$/, "");
    global.location.href = base + "/pay/" + target;
  }

  global.AUCCT = {
    paymentMethod: "aucct",
    buildPaymentLink,
    redirectToCheckout,
    pay(options) {
      if (!options || !options.to || !options.amountCents) {
        throw new Error("to and amountCents are required");
      }
      const link = options.checkoutUrl || buildPaymentLink(options.baseUrl, options);
      global.location.href = link;
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
