"use client";
import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/navigation";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { GebetaLogo } from "./gebeta-logo";
import { usePreferences } from "./preferences-store";
const marketplaceArt = { url: "/assets/welcome-discover.webp" };
const businessArt = { url: "/assets/local-business-handoff.webp" };
const deliveryArt = { url: "/assets/delivery-partner.webp" };
const splashArt = { url: "/assets/splash-food.webp" };

const steps = [
  {
    title: (
      <>
        Discover Delicious Food
        <br />
        Near You
      </>
    ),
    description: "Explore a wide variety of foods and drinks from local businesses.",
    image: marketplaceArt.url,
    alt: "A local restaurant with a burger, fresh salad and orange juice",
  },
  {
    title: (
      <>
        Support Local
        <br />
        Businesses
      </>
    ),
    description: "Order from trusted food owners and help them grow.",
    image: businessArt.url,
    alt: "A customer receiving a takeaway order from an independent food owner",
  },
  {
    title: (
      <>
        Fast & Reliable
        <br />
        Delivery
      </>
    ),
    description: "Our Gebeta Partners bring your order safely.",
    image: deliveryArt.url,
    alt: "A Gebeta delivery partner riding a purple scooter",
  },
];

export function OnboardingExperience() {
  const [phase, setPhase] = useState<"splash" | number>("splash");
  const { update } = usePreferences();
  const [caption, setCaption] = useState(0);
  const [direction, setDirection] = useState(1);
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();

  useEffect(() => {
    if (phase !== "splash") return;
    const timer = window.setTimeout(() => setPhase(0), reducedMotion ? 150 : 3000);
    const kitchen = window.setTimeout(() => setCaption(1), 1100);
    const ready = window.setTimeout(() => setCaption(2), 2400);
    return () => { window.clearTimeout(timer); window.clearTimeout(kitchen); window.clearTimeout(ready); };
  }, [reducedMotion, phase]);

  // Decode every welcome picture up front so no step waits on the network.
  useEffect(() => {
    const warm = steps.map((step) => {
      const image = new Image();
      image.src = step.image;
      void image.decode?.().catch(() => undefined);
      return image;
    });
    return () => { warm.length = 0; };
  }, []);

  function finish() {
    update({ onboardingComplete: true });
    void navigate({ to: "/login", replace: true });
  }

  function move(next: number) {
    setDirection(next > Number(phase) ? 1 : -1);
    setPhase(next);
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="entry-viewport">
        <AnimatePresence initial={false}>
          {phase === "splash" ? (
            <motion.section
              key="splash"
              className="splash-screen"
              aria-label="Gebeta is loading"
              onClick={() => setPhase(0)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: reducedMotion ? 1 : 1.2, clipPath: reducedMotion ? "circle(100% at 50% 50%)" : "circle(0% at 50% 50%)" }}
              transition={{ duration: reducedMotion ? 0.1 : 0.45 }}
            >
              <div className="splash-city" aria-hidden="true" />
              <div className="splash-orb splash-orb-one" aria-hidden="true" />
              <div className="splash-orb splash-orb-two" aria-hidden="true" />
              <motion.div
                className="splash-brand"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reducedMotion ? 0 : 0.15, duration: 0.65 }}
              >
                <GebetaLogo symbolOnly ride="arrive" className="splash-scooter" />
                <div className="splash-wordmark" aria-label="Gebeta"><strong>Gebeta</strong><svg viewBox="0 0 250 80" aria-hidden="true"><defs><mask id="splash-word-mask"><text x="0" y="63" fill="white" fontFamily="Manrope, sans-serif" fontSize="64" fontWeight="800" letterSpacing="-3">Gebeta</text></mask><linearGradient id="splash-gold"><stop stopColor="#ff8a24" stopOpacity="0"/><stop offset=".5" stopColor="#ffe5a0"/><stop offset="1" stopColor="#ff8a24" stopOpacity="0"/></linearGradient></defs><g mask="url(#splash-word-mask)"><rect className="shimmer-band" width="100" height="80" fill="url(#splash-gold)"/></g></svg></div>
                <p className="splash-tagline">Good Food. Closer to You.</p>
              </motion.div>
              <motion.img
                className="splash-food-art"
                src={splashArt.url}
                alt="An ivory serving cloche with an orange rim"
                width={640}
                height={640}
                fetchPriority="high"
                decoding="sync"
                initial={{ opacity: 0, y: 45, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.3,
                  type: "spring",
                  stiffness: 90,
                  damping: 16,
                }}
              />
              <div className="splash-status">
                <div className="splash-loading" aria-hidden="true"><span><i /></span></div>
                <p key={caption}>{["Warming up the kitchen...", "Gathering local favorites...", "Ready"][caption]}</p>
                <button onClick={(event) => { event.stopPropagation(); setPhase(0); }}>Tap to explore</button>
                <button onClick={(event) => { event.stopPropagation(); finish(); }}>Skip intro</button>
              </div>
            </motion.section>
          ) : (
            <motion.section
              key="onboarding"
              className="onboarding-screen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
            >
              <div className="onboarding-topbar">
                {phase > 0 ? (
                  <button
                    className="entry-icon-button"
                    aria-label="Previous onboarding screen"
                    onClick={() => move(phase - 1)}
                  >
                    <ArrowLeft size={22} />
                  </button>
                ) : (
                  <span />
                )}
                <button className="entry-text-button" onClick={finish}>
                  Skip
                </button>
              </div>

              <div className="onboarding-art-area">
                <span className="art-blob art-blob-one" aria-hidden="true" />
                <span className="art-blob art-blob-two" aria-hidden="true" />
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.img
                    key={phase}
                    className={`onboarding-art onboarding-art-${phase + 1}`}
                    src={steps[phase]!.image}
                    alt={steps[phase]!.alt}
                    width={800}
                    height={600}
                    decoding="sync"
                    custom={direction}
                    initial={{ opacity: 0.35, x: direction * 55, scale: 0.97 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: direction * -45, scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 180, damping: 24 }}
                    drag={reducedMotion ? false : "x"}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.14}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -65 && phase < steps.length - 1) move(phase + 1);
                      if (info.offset.x > 65 && phase > 0) move(phase - 1);
                    }}
                  />
                </AnimatePresence>
              </div>

              <div className="onboarding-copy-wrap">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={phase}
                    className="onboarding-copy"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: reducedMotion ? 0.1 : 0.28 }}
                  >
                    <h1>{steps[phase]!.title}</h1>
                    <p>{steps[phase]!.description}</p>
                  </motion.div>
                </AnimatePresence>
                <div
                  className="onboarding-progress"
                  aria-label={`Step ${phase + 1} of ${steps.length}`}
                >
                  {steps.map((_, index) => (
                    <span
                      key={index}
                      className={index === phase ? "active" : ""}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <button
                  className="entry-primary-button"
                  onClick={() => (phase === steps.length - 1 ? finish() : move(phase + 1))}
                >
                  {phase === steps.length - 1 ? "Get Started" : "Continue"}
                  <ArrowRight size={20} />
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
