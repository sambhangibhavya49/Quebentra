"use client";

import dynamic from "next/dynamic";
import React from "react";

const HeroScene3D = dynamic(() => import("./HeroScene3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-2xl border border-cyan-500/20 bg-[#0A0F24]/60">
      <div className="flex flex-col items-center gap-2 text-xs font-mono text-cyan-300/80">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        Initializing 3D Vault...
      </div>
    </div>
  ),
});

export function HeroCanvasWrapper() {
  return (
    <div className="relative h-[360px] w-full overflow-hidden rounded-2xl border border-cyan-500/20 bg-[#050816]/60 shadow-cyan-glow sm:h-[420px]">
      <HeroScene3D />
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-slate-700/60 bg-[#050816]/75 px-3 py-2 text-[11px] font-mono text-slate-300 backdrop-blur-md">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          3-Way Verification Vault
        </span>
        <span className="text-cyan-300">KFS ↔ Accepted ↔ Agreement</span>
      </div>
    </div>
  );
}
