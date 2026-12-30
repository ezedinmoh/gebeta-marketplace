 /** Shared motion tokens for Gebeta Super Admin (transform & opacity only, no bounce). */
export const SA_EASE = [0.22, 1, 0.36, 1] as const;

export const SA_DURATION = {
  fast: 0.14,
  base: 0.19,
  overlay: 0.24,
} as const;

export const saFadeTransition = {
  duration: SA_DURATION.fast,
  ease: SA_EASE,
} as const;

export const saPanelTransition = {
  duration: SA_DURATION.base,
  ease: SA_EASE,
} as const;

export const saOverlayTransition = {
  duration: SA_DURATION.overlay,
  ease: SA_EASE,
} as const;
