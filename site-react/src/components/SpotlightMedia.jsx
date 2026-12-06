import React, { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../i18n';

export function SpotlightMedia({ shot, video, alt, fallback }) {
  const frameRef = useRef(null);
  const targetRef = useRef({ x: 50, y: 50 });
  const currentRef = useRef({ x: 50, y: 50 });
  const rafRef = useRef(0);
  const [lit, setLit] = useState(false);

  useEffect(() => () => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
  }, []);

  const stepSpotlight = () => {
    const el = frameRef.current;
    if (!el) {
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
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  const handleEnter = (e) => {
    const pos = readCoords(e);
    if (pos && frameRef.current) {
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
      <div className="overflow-hidden rounded-[16px] border border-[#1c1b18]/12 bg-[#1c1b18] aspect-[16/10]">
        <div className="h-full w-full p-7 sm:p-9 text-[#f5f2eb] flex flex-col justify-between">
          <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[#d0dde8]">
            <span className="h-1 w-1 rounded-full bg-[#d0dde8]" />
            <span>{fallback.tag}</span>
          </div>
          <div className="font-editorial text-[25px] sm:text-[32px] font-normal leading-[1.14] tracking-[-0.02em]">
            {fallback.title}
          </div>
          <div className="flex items-center justify-between text-[13px] text-[#f5f2eb]/65 border-t border-[#f5f2eb]/15 pt-4">
            <span>{fallback.sub}</span>
            <span className="font-telemetry text-[11px] uppercase tracking-[0.08em]">Telegram</span>
          </div>
        </div>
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
        className={`spotlight-frame rounded-[16px] border border-[#1c1b18]/12 bg-[#1c1b18] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
      >
        <video
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          loop
          muted
          playsInline
          className="spotlight-bw"
        />
        <video
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className="spotlight-color"
        />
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
      className={`spotlight-frame rounded-[16px] border border-[#1c1b18]/12 bg-[#ece9e1] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
    >
      <img src={imgSrc} alt={alt} loading="lazy" className="spotlight-bw" />
      <img src={imgSrc} alt="" aria-hidden="true" loading="lazy" className="spotlight-color" />
    </div>
  );
}
