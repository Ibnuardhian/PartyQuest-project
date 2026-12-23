"use client";

import { useLayoutEffect, useRef, type HTMLAttributes } from "react";

const TIMING: KeyframeAnimationOptions = { duration: 240, easing: "ease-out" };

/**
 * The content under a mode switch or tabs. When `swapKey` changes, the new content drops in from the switch above it
 * while the panel grows or shrinks to its height, so the card does not jump. Still on first load and with reduced motion.
 * `className` styles the element that directly holds the children.
 */
export function SwapPanel({ swapKey, className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { swapKey: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const shownKey = useRef(swapKey);
  /** The height last painted, also halfway through an animation, so a quick second tap continues from there. */
  const paintedHeight = useRef(0);

  useLayoutEffect(() => {
    const element = panel.current!;
    paintedHeight.current = element.offsetHeight;
    const observer = new ResizeObserver(() => { paintedHeight.current = element.offsetHeight; });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (shownKey.current === swapKey) return;
    shownKey.current = swapKey;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = paintedHeight.current;
    const to = body.current!.offsetHeight;
    // Clip only the overflow below; focus rings and button shadows stay visible on the other sides.
    const clipPath = "inset(-40px -40px -16px)";
    const resize = panel.current!.animate([{ height: `${from}px`, clipPath }, { height: `${to}px`, clipPath }], TIMING);
    const drop = body.current!.animate([{ opacity: 0, transform: "translateY(-14px)" }, { opacity: 1, transform: "none" }], TIMING);
    return () => { resize.cancel(); drop.cancel(); };
  }, [swapKey]);

  return <div {...rest} ref={panel}><div ref={body} className={className}>{children}</div></div>;
}
