document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".checkout__form");
  if (!form) return;

  form.addEventListener("submit", () => {
    const button = form.querySelector("button");
    if (button instanceof HTMLButtonElement) {
      button.disabled = true;
      button.textContent = "Processing…";
    }
  });
});
