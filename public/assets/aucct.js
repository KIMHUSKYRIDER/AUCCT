(function (global) {
  function resolveBaseUrl(baseUrl) {
    if (baseUrl) return baseUrl.replace(/\/$/, "");
    if (typeof global.location !== "undefined") return global.location.origin;
    return "";
  }

  function redirectToCheckout(target, baseUrl) {
    const resolvedBase = resolveBaseUrl(baseUrl);
    if (typeof target === "string" && target.startsWith("http")) {
      global.location.href = target;
      return;
    }
    if (typeof target === "string" && target.startsWith("/pay/")) {
      global.location.href = `${resolvedBase}${target}`;
      return;
    }
    global.location.href = `${resolvedBase}/pay/${target}`;
  }

  global.AUCCT = {
    paymentMethod: "aucct",
    redirectToCheckout,
    pay(options) {
      if (!options || !options.checkoutUrl) {
        throw new Error("checkoutUrl is required");
      }
      redirectToCheckout(options.checkoutUrl, options.baseUrl);
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
