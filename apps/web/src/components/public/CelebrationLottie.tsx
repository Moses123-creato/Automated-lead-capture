"use client";

import { useEffect, useRef } from "react";
import type { AnimationItem } from "lottie-web";
import celebrationData from "./celebrationFloaters.json";

interface CelebrationLottieProps {
  className?: string;
  speed?: number;
}

export function CelebrationLottie({
  className,
  speed = 0.85,
}: CelebrationLottieProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let animation: AnimationItem | null = null;
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    import("lottie-web").then(({ default: lottie }) => {
      if (cancelled) return;
      animation = lottie.loadAnimation({
        container,
        renderer: "svg",
        loop: true,
        autoplay: !reduceMotion,
        animationData: celebrationData,
        rendererSettings: {
          preserveAspectRatio: "xMidYMid slice",
          className: "public-lottie-svg",
        },
      });
      animation.setSpeed(speed);
      if (reduceMotion) animation.goToAndStop(60, true);
    });

    return () => {
      cancelled = true;
      animation?.destroy();
    };
  }, [speed]);

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden="true"
      data-lottie="celebration"
    />
  );
}
