/** Cards in flight between two places on a game screen (Web Animations API), shared by the games. */

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Point { x: number; y: number }

/** An element's middle in viewport coordinates; `visible` is false when it takes no space. */
export function centerOf(element: Element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, visible: rect.width > 0 && rect.height > 0 };
}

/** A viewport point in a flight layer's own box (the layer covers the screen; in the /dev bench that is one device frame). */
export function pointIn(host: Element, point: Point): Point {
  const box = host.getBoundingClientRect();
  return { x: point.x - box.left, y: point.y - box.top };
}

/** Arcs `node` (absolutely positioned inside `host`) from one viewport point to another. */
export function fly(host: Element, node: HTMLElement, start: Point, end: Point, options: { duration: number; delay?: number; spin?: number; endScale?: number; endOpacity?: number }) {
  const { duration, delay = 0, spin = 0, endScale = 1, endOpacity = 1 } = options;
  const from = pointIn(host, start);
  const to = pointIn(host, end);
  node.style.left = `${from.x}px`;
  node.style.top = `${from.y}px`;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return node.animate([
    { transform: "translate(-50%, -50%) scale(.6) rotate(0deg)", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.15 },
    { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - 50}px)) scale(1.05) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${endScale}) rotate(${spin}deg)`, opacity: endOpacity },
  ], { duration, delay, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
}
