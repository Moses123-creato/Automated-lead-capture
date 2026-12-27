"use client";

import { useEffect, useRef } from "react";

const FADE_SECONDS = 0.4;

interface MediaVideoProps {
  src: string;
  poster: string;
  ariaLabel: string;
}

export function MediaVideo({ src, poster, ariaLabel }: MediaVideoProps) {
  const aRef = useRef<HTMLVideoElement | null>(null);
  const bRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const a = aRef.current;
    const b = bRef.current;
    if (!a || !b) return;

    const videos: [HTMLVideoElement, HTMLVideoElement] = [a, b];
    videos.forEach((video) => {
      video.muted = true;
      video.defaultMuted = true;
      video.playbackRate = 1;
    });

    let active = a;
    let next = b;
    let fading = false;
    let disposed = false;
    let raf = 0;
    let swapTimer = 0;

    a.style.transition = "none";
    b.style.transition = "none";
    a.style.opacity = "1";
    b.style.opacity = "0";

    const safePlay = (video: HTMLVideoElement) => {
      void video.play().catch(() => {
        // Autoplay blocked; poster remains until the next attempt.
      });
    };

    const beginFade = () => {
      if (disposed || fading) return;
      const duration = active.duration;
      if (!Number.isFinite(duration) || duration <= FADE_SECONDS * 2) return;
      if (active.currentTime < duration - FADE_SECONDS) return;

      fading = true;
      next.currentTime = 0;
      next.style.transition = "none";
      next.style.opacity = "0";
      // Force style flush so the fade transitions from 0.
      void next.offsetWidth;
      next.style.transition = `opacity ${FADE_SECONDS}s linear`;
      active.style.transition = `opacity ${FADE_SECONDS}s linear`;
      safePlay(next);
      next.style.opacity = "1";
      active.style.opacity = "0";

      swapTimer = window.setTimeout(() => {
        const finished = active;
        finished.pause();
        finished.currentTime = 0;
        finished.style.transition = "none";
        finished.style.opacity = "0";
        active = next;
        next = finished;
        fading = false;
      }, FADE_SECONDS * 1000 + 40);
    };

    const tick = () => {
      if (disposed) return;
      beginFade();
      raf = window.requestAnimationFrame(tick);
    };

    const tryPlay = () => {
      if (active.paused && active.readyState >= 2) safePlay(active);
    };

    const handleEnded = (event: Event) => {
      const video = event.currentTarget as HTMLVideoElement;
      if (video === active && !fading) {
        video.currentTime = 0;
        safePlay(video);
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) tryPlay();
    };

    const handleCanPlay = () => tryPlay();

    a.addEventListener("ended", handleEnded);
    b.addEventListener("ended", handleEnded);
    a.addEventListener("canplay", handleCanPlay);
    b.addEventListener("canplay", handleCanPlay);
    document.addEventListener("visibilitychange", handleVisibility);

    tryPlay();
    raf = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(swapTimer);
      a.removeEventListener("ended", handleEnded);
      b.removeEventListener("ended", handleEnded);
      a.removeEventListener("canplay", handleCanPlay);
      b.removeEventListener("canplay", handleCanPlay);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return (
    <>
      <video
        ref={aRef}
        className="public-media-video"
        autoPlay
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        controls={false}
        poster={poster}
        aria-label={ariaLabel}
      >
        <source src={src} type="video/mp4" />
      </video>
      <video
        ref={bRef}
        className="public-media-video public-media-video-ghost"
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        controls={false}
        aria-hidden="true"
        tabIndex={-1}
      >
        <source src={src} type="video/mp4" />
      </video>
    </>
  );
}
