import React, { useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useMotion } from '../motion';
import { assetUrl } from '../i18n';

function ViewfinderOverlay() {
  return (
    <>
      <span className="spotlight-lens" aria-hidden="true" />
      <span className="vf-tick vf-tl" aria-hidden="true" />
      <span className="vf-tick vf-tr" aria-hidden="true" />
      <span className="vf-tick vf-bl" aria-hidden="true" />
      <span className="vf-tick vf-br" aria-hidden="true" />
    </>
  );
}

export function SpotlightMedia({ shot, video, alt, fallback, suspended, pauseLabel, resumeLabel }) {
  const frameRef = useRef(null);
  const targetRef = useRef({ x: 50, y: 50 });
  const currentRef = useRef({ x: 50, y: 50 });
  const rafRef = useRef(0);
  const [lit, setLit] = useState(false);

  const videoRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const active = useMotion(frameRef) && !paused && !suspended;

  useLayoutEffect(() => {
    const player = videoRef.current;
    let cancelled = false;
    if (active) {
      player?.play().catch(() => {
        if (!cancelled) setPaused(true);
      });
    } else {
      player?.pause();
      setLit(false);
    }
    return () => {
      cancelled = true;
      player?.pause();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [active, video]);

  const stepSpotlight = () => {
    const el = frameRef.current;
    if (!el || !active) {
      rafRef.current = 0;
      return;
    }
    const dx = targetRef.current.x - currentRef.current.x;
    const dy = targetRef.current.y - currentRef.current.y;
    currentRef.current.x += dx * 0.085;
    currentRef.current.y += dy * 0.085;
    el.style.setProperty('--mx', `${currentRef.current.x.toFixed(2)}%`);
    el.style.setProperty('--my', `${currentRef.current.y.toFixed(2)}%`);

    if (Math.abs(dx) > 0.08 || Math.abs(dy) > 0.08) {
      rafRef.current = window.requestAnimationFrame(stepSpotlight);
    } else {
      rafRef.current = 0;
    }
  };

  const readCoords = (e) => {
    const el = frameRef.current;
    if (!active || !el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  const handleEnter = (e) => {
    const pos = readCoords(e);
    if (!pos) return;
    if (frameRef.current) {
      targetRef.current = pos;
      currentRef.current = { ...pos };
      frameRef.current.style.setProperty('--mx', `${pos.x.toFixed(2)}%`);
      frameRef.current.style.setProperty('--my', `${pos.y.toFixed(2)}%`);
    }
    setLit(true);
  };

  const handleMove = (e) => {
    const pos = readCoords(e);
    if (!pos) return;
    targetRef.current = pos;
    if (!lit) setLit(true);
    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(stepSpotlight);
    }
  };

  const handleLeave = () => {
    setLit(false);
  };

  if (!shot && !video) {
    return (
      <div
        ref={frameRef}
        onPointerEnter={handleEnter}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`spotlight-frame rounded-[16px] border border-[var(--border)] bg-[var(--dark-bg)] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
      >
        <div className="h-full w-full p-7 sm:p-9 text-[var(--dark-ink)] flex flex-col justify-between relative z-10">
          <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[var(--accent-on-dark)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-on-dark)]" />
            <span>{fallback.tag}</span>
          </div>
          <div className="font-editorial text-[25px] sm:text-[32px] font-normal leading-[1.14] tracking-[-0.02em]">
            {fallback.title}
          </div>
          <div className="flex items-center justify-between text-[13px] opacity-75 border-t border-[var(--dark-border)] pt-4">
            <span>{fallback.sub}</span>
            <span className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--accent-on-dark)]">24/7</span>
          </div>
        </div>
        <span className="vf-tick vf-tl" aria-hidden="true" />
        <span className="vf-tick vf-tr" aria-hidden="true" />
        <span className="vf-tick vf-bl" aria-hidden="true" />
        <span className="vf-tick vf-br" aria-hidden="true" />
      </div>
    );
  }

  if (video) {
    const videoSrc = assetUrl(video);
    const posterSrc = assetUrl(shot);
    return (
      <div
        ref={frameRef}
        onPointerEnter={handleEnter}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`spotlight-frame rounded-[16px] border border-[var(--border)] bg-[#14171a] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
      >
        <video
          ref={videoRef}
          src={videoSrc}
          poster={posterSrc}
          loop
          muted
          playsInline
          preload="none"
          aria-hidden="true"
          className="spotlight-video"
        />
        <span aria-hidden="true" className="spotlight-shade" />
        <button
          type="button"
          className="spotlight-toggle"
          aria-label={paused ? resumeLabel : pauseLabel}
          onClick={event => {
            event.stopPropagation();
            setPaused(value => !value);
          }}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
        <ViewfinderOverlay />
      </div>
    );
  }

  const imgSrc = assetUrl(shot);
  return (
    <div
      ref={frameRef}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`spotlight-frame rounded-[16px] border border-[var(--border)] bg-[var(--surface-2)] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
    >
      <img src={imgSrc} alt={alt} loading="lazy" className="spotlight-bw" />
      <img src={imgSrc} alt="" aria-hidden="true" loading="lazy" className="spotlight-color" />
      <ViewfinderOverlay />
    </div>
  );
}
