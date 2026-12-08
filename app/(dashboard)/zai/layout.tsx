"use client";

import type React from "react";

/**
 * ZAI Chat Layout — Full-height immersive layout
 *
 * Auth and permissions already wrap the dashboard tree. A second
 * PermissionProvider here reset isLoaded on every /zai mount, which made
 * PagePermissionGate unmount this layout and spin forever.
 */
export default function ZaiLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-0 min-w-0 flex-col overflow-hidden">
      {children}
    </div>
  );
}
