"use client";

import { useLayoutEffect, useRef, useState, type HTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useVisualViewportLock } from "@/hooks/use-visual-viewport-lock";

interface ZaiMobileFrameProps extends HTMLAttributes<HTMLDivElement> {
  /** Only lock to the visual viewport at or below this width (px). 0 = always. */
  lockBelow?: number;
}

/**
 * Full-screen mobile chat chrome. Sized to the visual viewport so the
 * composer stays docked above the keyboard (WhatsApp / ChatGPT style)
 * and the dashboard cannot be panned into view.
 *
 * Portaled to document.body so ancestor overflow/transform cannot clip it
 * or let the sidebar peek through.
 */
export function ZaiMobileFrame({
  className,
  children,
  lockBelow = 0,
  ...props
}: ZaiMobileFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [shouldLock, setShouldLock] = useState(lockBelow === 0);

  useLayoutEffect(() => {
    if (lockBelow === 0) {
      setShouldLock(true);
      return;
    }
    const mq = window.matchMedia(`(max-width: ${lockBelow}px)`);
    const apply = () => setShouldLock(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [lockBelow]);

  useVisualViewportLock(frameRef, shouldLock);

  const node = (
    <div
      ref={frameRef}
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden overscroll-none bg-background",
        shouldLock && "fixed inset-0 z-[100] flex-none",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );

  if (shouldLock && typeof document !== "undefined") {
    return createPortal(node, document.body);
  }

  return node;
}
