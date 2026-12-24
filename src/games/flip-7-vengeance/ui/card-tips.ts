/**
 * One floating description bubble for every element with `data-card-tip`: hover, click/tap, or keyboard focus.
 * It lives on <body>, so overlapping rows and `overflow: hidden` cards never clip it.
 */
let installed = false;

export function installCardTips() {
  if (installed) return;
  installed = true;
  const bubble = document.createElement("div");
  bubble.className = "f7c-tip";
  bubble.setAttribute("aria-hidden", "true"); // the card already carries the text in aria-description
  bubble.hidden = true;
  const title = document.createElement("b");
  const body = document.createElement("span");
  bubble.append(title, body);
  document.body.append(bubble);

  let anchor: Element | null = null;
  let watch = 0;
  const hide = () => { anchor = null; bubble.hidden = true; window.clearInterval(watch); };
  const show = (card: Element) => {
    anchor = card;
    title.textContent = card.getAttribute("aria-label");
    body.textContent = card.getAttribute("data-card-tip");
    bubble.hidden = false;
    const box = card.getBoundingClientRect();
    const left = Math.min(Math.max(8, box.left + box.width / 2 - bubble.offsetWidth / 2), document.documentElement.clientWidth - bubble.offsetWidth - 8);
    const above = box.top - bubble.offsetHeight - 8;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${above >= 8 ? above : box.bottom + 8}px`;
    window.clearInterval(watch);
    watch = window.setInterval(() => { if (!anchor?.isConnected) hide(); }, 500); // the table re-renders under it
  };
  const cardAt = (target: EventTarget | null) => (target instanceof Element ? target.closest("[data-card-tip]") : null);

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    const card = cardAt(event.target);
    if (card) show(card);
    else if (anchor) hide();
  });
  document.addEventListener("click", (event) => { const card = cardAt(event.target); if (card) show(card); else hide(); });
  // Focusing a picker button describes the card inside it.
  document.addEventListener("focusin", (event) => {
    const card = cardAt(event.target) ?? (event.target instanceof HTMLButtonElement ? event.target.querySelector("[data-card-tip]") : null);
    if (card) show(card);
  });
  document.addEventListener("focusout", hide);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); });
  window.addEventListener("scroll", hide, { capture: true, passive: true });
  window.addEventListener("resize", hide);
  document.documentElement.addEventListener("pointerleave", hide);
  // iOS Safari does not always send a document click for a tap on plain background; pointerdown always fires.
  document.addEventListener("pointerdown", (event) => { if (!cardAt(event.target)) hide(); });
}
