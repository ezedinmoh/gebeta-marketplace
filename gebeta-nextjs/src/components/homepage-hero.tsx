"use client";



import { useEffect, useRef, useState } from "react";
import { Link} from "@/lib/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Sparkles,
  } from "lucide-react";







const slides = [
  {
    eyebrow: "GEBETA MARKETPLACE · MADE IN ADDIS",
    title: (
      <>
        A whole city of flavour.
        <br />
        <em>One place to order.</em>
      </>
    ),
    description: "Discover independent kitchens, cafés and fresh-press favourites. Our delivery team brings it home.",
    image: "/assets/marketplace-discovery.webp",
    alt: "Clay neighbourhood storefront with a burger, salad and fresh juice",
    tone: "peach",
    cta: "Explore the marketplace",
  },
  {
    eyebrow: "FRESH PICKS FROM LOCAL STORES",
    title: (
      <>
        More to taste.
        <br />
        <em>More to love.</em>
      </>
    ),
    description: "Juices, lunch, coffee and something sweet — discover your next favourite from stores across Addis.",
    image: "/assets/hero-market.webp",
    alt: "Fresh produce, juice, coffee and pastries at a local market",
    tone: "mint",
    cta: "Find your favourite",
  },
  {
    eyebrow: "GEBETA DELIVERY TEAM",
    title: (
      <>
        You choose it.
        <br />
        <em>We bring it.</em>
      </>
    ),
    description: "Order from the stores you love and follow your delivery from accepted to your doorstep.",
    image: "/assets/hero-rider.webp",
    alt: "A fictional Gebeta rider delivering an order on a purple scooter",
    tone: "lavender",
    cta: "Start an order",
  },
];

export function HeroCarousel() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(Boolean(reduced));
  const [onScreen, setOnScreen] = useState(true);
  const heroRef = useRef<HTMLElement>(null);
  const touchStart = useRef<number | null>(null);
  const lockedUntil = useRef(0);
  const [previous, setPrevious] = useState(0);

  useEffect(()=>{if(reduced)setPaused(true);},[reduced]);

  // Rest the carousel while it is scrolled away or the tab is hidden.
  useEffect(() => {
    const element = heroRef.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true), {
      threshold: 0.15,
    });
    observer.observe(element);
    const visibility = () => setOnScreen(!document.hidden && element.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // Download and decode every banner once, so no slide ever paints its picture late.
  useEffect(() => {
    for (const item of slides) {
      const image = new Image();
      image.decoding = "async";
      image.src = item.image;
      void image.decode?.().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (paused || !onScreen) return;
    const timer = window.setTimeout(() => {setPrevious(active);lockedUntil.current=Date.now()+(reduced?200:700);setActive((active+1)%slides.length);}, 5500);
    return () => window.clearTimeout(timer);
  }, [active, paused, onScreen, reduced]);

  const slide = slides[active] ?? slides[0]!;
  const choose = (index: number) => {
    const next = (index + slides.length) % slides.length;
    if (Date.now() < lockedUntil.current || next === active) return;
    setPrevious(active);
    lockedUntil.current = Date.now() + (reduced ? 200 : 700);
    setActive(next);
  };
  const ease = [0.22, 1, 0.36, 1] as const;
  const line = {
    enter: { opacity: 0, y: 0 },
    show: { opacity: 1, y: 0, transition: { duration: reduced ? 0.1 : 0.25, ease } },
  };
  return (
    <section
      ref={heroRef}
      className={`market-hero hero-v11 ${paused || !onScreen ? "is-paused" : ""}`}
      aria-label="Marketplace highlights"
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const end = event.changedTouches[0]?.clientX;
        if (touchStart.current !== null && end !== undefined && Math.abs(end - touchStart.current) > 50) choose(active + (end < touchStart.current ? 1 : -1));
        touchStart.current = null;
      }}
    >
      {/* Every banner picture stays mounted and decoded; only its opacity and position change,
          so a picture can never blink in late. */}
      {slides.map((item, index) => {
        const isActive = index === active;
        return (
          <motion.div
            key={item.image}
            className={`market-hero-slide hero-art-layer tone-${item.tone}`}
            aria-hidden={!isActive}
            initial={false}
            style={{ zIndex: isActive ? 2 : index === previous ? 1 : 0 }}
            animate={{ opacity: isActive ? 1 : 0 }}
            transition={{
              duration: reduced ? 0.2 : 0.7,
              ease,
              opacity: { duration: reduced ? 0.2 : isActive ? 0.7 : 0.4, ease: "easeInOut", delay: !isActive && !reduced ? 0.25 : 0 },
            }}
          >
            <div className="market-hero-illustration hero-still-art">
              <img
                className="market-hero-photo"
                src={item.image}
                alt={isActive ? item.alt : ""}
                width={1200}
                height={900}
                decoding={index === 0 ? "sync" : "async"}
                loading="eager"
                fetchPriority={index === 0 ? "high" : "low"}
                draggable={false}
              />
            </div>
          </motion.div>
        );
      })}
      {/* The words leave first, then the new words rise in, so the two never sit on top of
          each other. The heading keeps its space, so nothing below it jumps. */}
      <div className="market-hero-slide hero-copy-layer">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={active}
            className="market-hero-copy"
            initial="enter"
            animate="show"
            exit="leave"
            variants={{
              enter: {},
              show: { transition: { staggerChildren: 0, delayChildren: 0 } },
              leave: { opacity: 0, transition: { duration: reduced ? 0.1 : 0.12, ease: "easeIn" } },
            }}
          >
            <motion.span className="hero-market-label" variants={line}>
              <Sparkles size={14} />
              {slide.eyebrow}
            </motion.span>
            <motion.h1 variants={line}>{slide.title}</motion.h1>
            <motion.p variants={line}>{slide.description}</motion.p>
            <motion.div className="hero-cta-line" variants={line}>
              <Link to="/menu" className="market-primary">
                {slide.cta}
                <ArrowRight size={19} />
              </Link>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="market-hero-controls">
        <button aria-label="Previous marketplace banner" onClick={() => choose(active - 1)}>
          <ChevronLeft size={18} />
        </button>
        <div>
          {slides.map((_, index) => (
            <button
              key={index}
              className={index === active ? "active" : ""}
              aria-label={`Show marketplace banner ${index + 1}`}
              aria-pressed={index === active}
              onClick={() => choose(index)}
            />
          ))}
        </div>
        <button aria-label="Next marketplace banner" onClick={() => choose(active + 1)}>
          <ChevronRight size={18} />
        </button>
        <button className="hero-pause" aria-label={paused ? "Play banner carousel" : "Pause banner carousel"} onClick={() => setPaused((value) => !value)}>
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </section>
  );
}

