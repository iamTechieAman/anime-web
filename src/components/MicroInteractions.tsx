"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";

/** Indicator stays with the active, real control and follows changes in layout. */
export function PillGlide({ activeKey }: { activeKey: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const indicator = ref.current;
    const parent = indicator?.parentElement;
    if (!indicator || !parent) return;
    const active = parent.querySelector<HTMLElement>("[data-pill-active=true]");
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!active?.offsetWidth || !active.offsetHeight) {
          delete parent.dataset.pillReady;
          return;
        }
        indicator.style.transform = `translate3d(${active.offsetLeft}px,${active.offsetTop}px,0)`;
        indicator.style.width = `${active.offsetWidth}px`;
        indicator.style.height = `${active.offsetHeight}px`;
        parent.dataset.pillReady = "true";
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    if (active) observer.observe(active);
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [activeKey]);
  return <span aria-hidden="true" ref={ref} className="tp-pill-indicator" />;
}

/** Only touches opted-in controls when a precise pointer is actually over one. */
export function PointerMicroInteractions({ route }: { route: string }) {
  useEffect(() => {
    const motion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let target: HTMLElement | null = null;
    let lastX = 0;
    let lastTime = 0;
    function reset() {
      if (!target) return;
      target.style.removeProperty("--tp-mx");
      target.style.removeProperty("--tp-my");
      target.style.removeProperty("--tp-tilt");
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerleave", reset);
      target = null;
    }
    function move(event: PointerEvent) {
      if (!target || event.pointerType !== "mouse") return;
      const rect = target.getBoundingClientRect();
      const clamp = (value: number, max: number) => Math.max(-max, Math.min(max, value));
      const now = performance.now();
      const velocity = lastTime ? (event.clientX - lastX) / Math.max(now - lastTime, 8) : 0;
      lastTime = now;
      lastX = event.clientX;
      target.style.setProperty("--tp-mx", `${clamp((event.clientX - rect.left - rect.width / 2) * 0.06, 3)}px`);
      target.style.setProperty("--tp-my", `${clamp((event.clientY - rect.top - rect.height / 2) * 0.06, 3)}px`);
      target.style.setProperty("--tp-tilt", `${clamp(velocity * 4, 8)}deg`);
    }
    function enter(event: PointerEvent) {
      if (document.documentElement.dataset.tpReducedMotion === "true" || !motion.matches || event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>("[data-tp-magnetic]");
      if (!next || target === next) return;
      reset();
      target = next;
      lastTime = 0;
      target.addEventListener("pointermove", move, { passive: true });
      target.addEventListener("pointerleave", reset, { passive: true });
    }
    document.addEventListener("pointerover", enter, { passive: true });
    window.addEventListener("blur", reset);
    motion.addEventListener("change", reset);
    return () => { reset(); document.removeEventListener("pointerover", enter); window.removeEventListener("blur", reset); motion.removeEventListener("change", reset); };
  }, [route]);
  return null;
}

/** A pointer must hold and release in bounds; keyboard/AT users can explicitly activate twice. */
export function HoldConfirmButton({ children, onConfirm, className }: { children: React.ReactNode; onConfirm: () => void; className: string }) {
  const start = useRef(0);
  const permitted = useRef(false);
  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  const id = useId();
  const cancel = () => { start.current = 0; permitted.current = false; setHolding(false); setArmed(false); };
  return (
    <button type="button" className={`tp-hold-confirm ${className}`} data-holding={holding} data-armed={armed}
      aria-describedby={id}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        cancel();
        start.current = performance.now();
        event.currentTarget.setPointerCapture(event.pointerId);
        setHolding(true);
      }}
      onPointerMove={event => {
        if (!start.current) return;
        const r = event.currentTarget.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) cancel();
      }}
      onPointerCancel={cancel}
      onPointerUp={() => {
        permitted.current = !!start.current && performance.now() - start.current >= 800;
        start.current = 0;
        setHolding(false);
      }}
      onBlur={cancel}
      onKeyDown={event => { if (event.key === "Escape") cancel(); if (event.repeat) event.preventDefault(); }}
      onClick={event => {
        if (event.detail === 0) {
          if (armed) { cancel(); onConfirm(); }
          else setArmed(true);
        } else if (permitted.current) { cancel(); onConfirm(); }
      }}
    >
      <span className="relative z-10">{armed ? "Activate again" : children}</span>
      <span id={id} className="sr-only" aria-live="polite">{armed ? "Activate again to confirm." : "Hold for a moment and release to confirm, or activate twice with the keyboard."}</span>
    </button>
  );
}

export function LiquidHeart({ saved }: { saved: boolean }) {
  return (
    <span className="tp-liquid-heart" data-saved={saved} aria-hidden="true">
      <Heart className="w-full h-full" />
      {saved && <Heart className="tp-heart-fill w-full h-full" fill="currentColor" />}
    </span>
  );
}
