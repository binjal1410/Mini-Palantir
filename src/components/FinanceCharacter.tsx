"use client";

import { Alignment, Fit, Layout, RuntimeLoader, useRive } from "@rive-app/react-canvas";
import { useEffect, useRef, useState } from "react";
import type { RiveMood } from "@/lib/reaction-engine";

RuntimeLoader.setWasmUrl("/rive.wasm");
RuntimeLoader.setWasmFallbackUrl(null);
const MACHINE = "State Machine 1";
const moodValues: Record<RiveMood, number> = { idle: 0, happy: 1, panic: 2, sleepy: 3, detective: 4, warning: 5, sync: 6 };

export default function FinanceCharacter({ artboard, mood = "idle", eventId = "idle", label, className = "" }: {
  artboard: string; mood?: RiveMood; eventId?: string; label: string; className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const reducedMotion = useRef(false);
  const onScreen = useRef(true);
  const { rive, RiveComponent } = useRive({
    src: "/finance-character.riv", artboard, stateMachine: MACHINE, autoplay: true,
    enableRiveAssetCDN: false,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter }),
    onLoad: () => setLoadState("ready"), onLoadError: () => setLoadState("error"),
  }, { shouldResizeCanvasToContainer: true, useDevicePixelRatio: true });

  useEffect(() => {
    if (!rive) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePlayback = () => {
      reducedMotion.current = media.matches;
      if (document.hidden || !onScreen.current || media.matches) rive.pause();
      else rive.play(MACHINE);
    };
    const observer = new IntersectionObserver(([entry]) => { onScreen.current = entry.isIntersecting; updatePlayback(); });
    if (container.current) observer.observe(container.current);
    updatePlayback();
    document.addEventListener("visibilitychange", updatePlayback);
    media.addEventListener("change", updatePlayback);
    return () => {
      observer.disconnect(); document.removeEventListener("visibilitychange", updatePlayback);
      media.removeEventListener("change", updatePlayback);
    };
  }, [rive]);

  useEffect(() => {
    if (!rive) return;
    const inputs = rive.stateMachineInputs(MACHINE);
    const moodInput = inputs?.find(input => input.name === "mood");
    const sleepyInput = inputs?.find(input => input.name === "isSleepy");
    const big = inputs?.find(input => input.name === "triggerBig");
    const happy = inputs?.find(input => input.name === "triggerHappy");
    const warn = inputs?.find(input => input.name === "triggerWarn");
    if (!moodInput || !sleepyInput) return;
    // Leave the previous state so a new event can replay the same reaction.
    moodInput.value = 0; sleepyInput.value = false;
    if (!document.hidden && onScreen.current) rive.play(MACHINE);
    const apply = window.setTimeout(() => {
      sleepyInput.value = mood === "sleepy"; moodInput.value = moodValues[mood];
      if (mood === "panic") big?.fire();
      if (mood === "happy") happy?.fire();
      if (mood === "warning") warn?.fire();
    }, 40);
    const settle = window.setTimeout(() => {
      if (reducedMotion.current || document.hidden || !onScreen.current) rive.pause();
    }, 140);
    return () => { window.clearTimeout(apply); window.clearTimeout(settle); };
  }, [rive, mood, eventId]);

  return <div ref={container} className={`finance-character ${className}`} role="img" aria-label={label}>
    <RiveComponent aria-hidden="true" />
    {loadState !== "ready" && <span className="rive-status" role="status">{loadState === "error" ? "Animasi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi." : "Menyiapkan temanmu..."}</span>}
  </div>;
}
