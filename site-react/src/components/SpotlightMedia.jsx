import React, { useRef, useState } from 'react';
import { assetUrl } from '../i18n';

export function SpotlightMedia({ shot, video, alt, fallback }) {
  const frameRef = useRef(null);
  const [lit, setLit] = useState(false);

  const handleMove = (e) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
    const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
    el.style.setProperty('--mx', `${x}%`);
    el.style.setProperty('--my', `${y}%`);
    if (!lit) setLit(true);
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
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`spotlight-frame rounded-[16px] border border-[#1c1b18]/12 bg-[#ece9e1] aspect-[16/10] ${lit ? 'is-lit' : ''}`}
    >
      <img src={imgSrc} alt={alt} loading="lazy" className="spotlight-bw" />
      <img src={imgSrc} alt="" aria-hidden="true" loading="lazy" className="spotlight-color" />
    </div>
  );
}
