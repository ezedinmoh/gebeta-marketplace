"use client";
import { useEffect, useRef } from "react";
import { Link } from "@/lib/navigation";
import { prefersReducedMotion, subscribeScroll } from "@/lib/scroll-motion";

type GebetaLogoProps = {
  ride?: "once" | "loop" | "arrive" | "delivered";
  variant?: "color" | "white" | "dark";
  symbolOnly?: boolean;
  tagline?: boolean;
  linked?: boolean;
  className?: string;
};

/*
 * Scroll ride: the symbol leans, bobs and trails speed lines in proportion to
 * how fast the page is moving, then eases back to rest. Everything is driven by
 * one spring loop writing CSS variables, so the motion is continuous in both
 * directions and never restarts or snaps the way class-toggled keyframes did.
 */
const rideElements = new Set<HTMLElement>();
let unsubscribe: (() => void) | null = null;
let loop = 0;
let energyTarget = 0;
let energy = 0;
let lean = 0;
let leanTarget = 0;
let phase = 0;
let lastTick = 0;

function writeRide(bob: number, hat: number, streak: number) {
  for (const element of rideElements) {
    const style = element.style;
    style.setProperty("--ride-bob", `${bob.toFixed(2)}px`);
    style.setProperty("--ride-lean", `${lean.toFixed(2)}deg`);
    style.setProperty("--ride-hat", `${hat.toFixed(2)}deg`);
    style.setProperty("--ride-streak", streak.toFixed(3));
    style.setProperty("--ride-shift", `${(lean * 0.45).toFixed(2)}px`);
  }
}

function tick(now: number) {
  const delta = Math.min(48, now - lastTick || 16);
  lastTick = now;
  const ease = 1 - Math.pow(0.001, delta / 420);
  energy += (energyTarget - energy) * ease;
  lean += (leanTarget - lean) * ease;
  // Scrolling stopped: let the targets glide back to rest.
  const decay = Math.pow(0.001, delta / 520);
  energyTarget *= decay;
  leanTarget *= decay;
  phase += delta * (0.007 + energy * 0.012);
  writeRide(Math.sin(phase) * -3.2 * energy, Math.sin(phase + 1.1) * -6 * energy, energy);
  if (energy < 0.004 && energyTarget < 0.004 && Math.abs(lean) < 0.03) {
    energy = 0;
    lean = 0;
    writeRide(0, 0, 0);
    loop = 0;
    return;
  }
  loop = requestAnimationFrame(tick);
}

function push(amount: number, direction: number) {
  energyTarget = Math.max(energyTarget, Math.min(1, amount));
  leanTarget = direction * Math.min(1, amount) * 7;
  if (!loop) {
    lastTick = performance.now();
    loop = requestAnimationFrame(tick);
  }
}

function registerRideElement(element: HTMLElement | null, greet: boolean) {
  if (!element || prefersReducedMotion()) return () => undefined;
  rideElements.add(element);
  unsubscribe ??= subscribeScroll(({ velocity }) => {
    const speed = Math.abs(velocity);
    if (speed > 0.02) push(0.25 + speed * 0.6, velocity > 0 ? 1 : -1);
  });
  // A short ride-in when the header logo first appears.
  if (greet) push(0.9, 1);
  return () => {
    rideElements.delete(element);
    if (!rideElements.size) {
      unsubscribe?.();
      unsubscribe = null;
      cancelAnimationFrame(loop);
      loop = 0;
      energy = energyTarget = lean = leanTarget = 0;
    }
  };
}

export function GebetaLogo({ ride, variant = "color", symbolOnly = false, tagline = false, linked = false, className = "" }: GebetaLogoProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // Splash and order screens keep their own scripted rides; everywhere else follows scroll.
  const scrollDriven = !ride || ride === "once";
  useEffect(
    () => (scrollDriven ? registerRideElement(ref.current, ride === "once") : undefined),
    [scrollDriven, ride],
  );
  const content = (
    <span ref={ref} className={`gebeta-brand-lockup ${scrollDriven ? "logo-scroll-driven" : ""} ${symbolOnly ? "is-symbol" : ""} ${ride ? `logo-ride logo-ride-${ride}` : ""} ${className}`}>
      <span className={`animated-logo-lockup ${symbolOnly ? "symbol-lockup" : ""}`}><RidingSymbol />{!symbolOnly && <strong className={`animated-logo-word logo-word-${variant}`}>Gebeta</strong>}</span>
      {ride && symbolOnly && <span className="logo-road" aria-hidden="true" />}
      {(ride === "arrive" || ride === "delivered") && <span className="logo-arrival-check" aria-label="Complete">✓</span>}
      {tagline && !symbolOnly && <span className="gebeta-brand-tagline">Good Food. Closer to You.</span>}
    </span>
  );
  return linked ? <Link to="/" aria-label="Gebeta home">{content}</Link> : content;
}

function RidingSymbol() {
  return <svg className="gebeta-logo-image riding-symbol" viewBox="0 0 110 110" role="img" aria-label="Gebeta G with a chef hat"><g strokeLinecap="round" strokeLinejoin="round">
    <path className="logo-speed" d="M8 52 H29 M4 64 H25 M12 76 H31" fill="none" stroke="#FF8A24" strokeWidth="5" />
    <g className="logo-rider"><path d="M740 -30Q604 -30 481.0 18.5Q358 67 263.5 162.0Q169 257 114.5 397.0Q60 537 60 720Q60 959 151.5 1126.5Q243 1294 397.5 1382.0Q552 1470 740 1470Q1018 1470 1177.0 1341.0Q1336 1212 1390 976L1112 936Q1073 1062 984.5 1137.5Q896 1213 758 1214Q621 1216 530.0 1155.0Q439 1094 393.5 982.0Q348 870 348 720Q348 570 393.5 460.0Q439 350 530.0 289.0Q621 228 758 226Q851 224 926.5 258.0Q1002 292 1054.0 365.0Q1106 438 1128 552H900V762H1418Q1420 749 1421.0 716.0Q1422 683 1422 678Q1422 471 1338.0 311.0Q1254 151 1101.0 60.5Q948 -30 740 -30Z" fill="#FF8A24" transform="translate(34.000 94) scale(0.038000 -0.038000)" />
      <g className="logo-hat"><path d="M53 43 C46 43 41 38 42 31 C43 24 48 20 55 21 C57 13 63 9 70 10 C77 10 81 14 82 21 C89 19 96 24 96 31 C96 37 91 42 85 43 L83 49 H55 Z" fill="#FFF9F0" stroke="#42104F" strokeWidth="3.6" /><path d="M55 42 H84" fill="none" stroke="#42104F" strokeWidth="3.6" /></g>
    </g>
  </g></svg>;
}
