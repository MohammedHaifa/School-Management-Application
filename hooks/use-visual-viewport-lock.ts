"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Pins a full-screen chat frame to the visual viewport and locks page
 * scroll. On iOS/Android the keyboard shrinks the visual viewport; without
 * this the overlay stays at layout-viewport height and the user can pan
 * through to the dashboard underneath.
 */
export function useVisualViewportLock(
  frameRef: RefObject<HTMLElement | null>,
  enabled = true
) {
  useLayoutEffect(() => {
    if (!enabled) return;
    const frame = frameRef.current;
    if (!frame) return;

    const html = document.documentElement;
    const body = document.body;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    const prev = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
    };

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = `-${scrollX}px`;
    body.style.right = "0";
    body.style.width = "100%";

    const syncFrame = () => {
      const vv = window.visualViewport;
      const top = vv?.offsetTop ?? 0;
      const left = vv?.offsetLeft ?? 0;
      const width = vv?.width ?? window.innerWidth;
      const height = vv?.height ?? window.innerHeight;
      frame.style.position = "fixed";
      frame.style.top = `${top}px`;
      frame.style.left = `${left}px`;
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      frame.style.right = "auto";
      frame.style.bottom = "auto";
      frame.style.maxHeight = `${height}px`;
    };

    syncFrame();

    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncFrame);
    vv?.addEventListener("scroll", syncFrame);
    window.addEventListener("resize", syncFrame);
    window.addEventListener("orientationchange", syncFrame);

    const onTouchMove = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) {
        event.preventDefault();
        return;
      }
      if (target.closest("textarea")) return;
      const scroller = target.closest("[data-zai-scroll]") as HTMLElement | null;
      if (scroller && scroller.scrollHeight > scroller.clientHeight) return;
      event.preventDefault();
    };

    frame.addEventListener("touchmove", onTouchMove, { passive: false });

    return () => {
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      body.style.overflow = prev.bodyOverflow;
      body.style.overscrollBehavior = prev.bodyOverscroll;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      window.scrollTo(scrollX, scrollY);
      vv?.removeEventListener("resize", syncFrame);
      vv?.removeEventListener("scroll", syncFrame);
      window.removeEventListener("resize", syncFrame);
      window.removeEventListener("orientationchange", syncFrame);
      frame.removeEventListener("touchmove", onTouchMove);
    };
  }, [enabled, frameRef]);
}
