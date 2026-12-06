import React, { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../i18n';

const GRID_COLS = 4;
const GRID_ROWS = 3;
const TILES = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, index) => {
  const row = Math.floor(index / GRID_COLS);
  const col = index % GRID_COLS;
  // Diagonal wave from top-left (0,0) to bottom-right (2,3)
  const waveStep = row + col;
  return {
    id: `${row}-${col}`,
    row,
    col,
    delayMs: 360 + waveStep * 270,
  };
});

export function PondexHeroStage({ slides, activeIndex }) {
  const [leavingIndex, setLeavingIndex] = useState(null);
  const [hasSwitched, setHasSwitched] = useState(false);
  const [shutterDone, setShutterDone] = useState(false);
  const prevIndexRef = useRef(activeIndex);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShutterDone(true);
      return undefined;
    }
    // Remove shutter overlay after diagonal mosaic reveal fully finishes
    const doneTimer = window.setTimeout(() => {
      setShutterDone(true);
    }, 3000);
    return () => window.clearTimeout(doneTimer);
  }, []);

  useEffect(() => {
    setLeavingIndex(null);
    prevIndexRef.current = activeIndex;
  }, [slides]);

  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev !== activeIndex) {
      setHasSwitched(true);
      setLeavingIndex(prev);
      prevIndexRef.current = activeIndex;
      const timer = window.setTimeout(() => {
        setLeavingIndex((curr) => (curr === prev ? null : curr));
      }, 1800);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeIndex]);

  return (
    <div className="pondex-stage min-w-0 w-full">
      <div className="relative w-full aspect-[16/10] rounded-[16px] sm:rounded-[22px] overflow-hidden border border-[var(--border)] bg-[var(--surface-2)] shadow-[0_28px_64px_-32px_rgba(var(--shadow-color),0.26)]">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const isLeaving = idx === leavingIndex && !isActive;
          const src = assetUrl(slide.shot);
          const stateClass = isActive
            ? `is-active ${hasSwitched ? 'is-crossfade' : ''}`
            : isLeaving
              ? 'is-leaving'
              : '';

          return (
            <article
              key={slide.id}
              className={`pondex-slide ${stateClass}`}
              aria-hidden={!isActive}
            >
              <img src={src} alt={slide.alt} loading="eager" decoding="async" className="pondex-ink" />
              <img src={src} alt="" loading="eager" decoding="async" className="pondex-wash" />

              {/* Desktop editorial callout overlay */}
              <div className="pondex-callout hidden sm:block absolute bottom-5 left-5 max-w-[340px] rounded-[14px] border border-[var(--border)] bg-[var(--callout-bg)] backdrop-blur-md px-4 py-3.5 shadow-[0_16px_38px_rgba(var(--shadow-color),0.18)]">
                <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-[0.1em] text-[var(--accent)] font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] inline-block shrink-0" />
                  <span>{slide.tag}</span>
                </div>
                <div className="mt-1 text-[14px] font-semibold leading-snug text-[var(--ink)]">
                  {slide.cardTitle}
                </div>
                <div className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">
                  {slide.cardNote}
                </div>
              </div>
            </article>
          );
        })}

        {/* Diagonal corner-to-corner mosaic shutter (top-left -> bottom-right) */}
        {!shutterDone && (
          <div className="hero-shutter-grid" aria-hidden="true">
            {TILES.map((tile) => (
              <div
                key={tile.id}
                className="hero-shutter-tile"
                style={{ '--tile-delay': `${tile.delayMs}ms` }}
              >
                <span className="hero-shutter-tick">+</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile clean callout below visual */}
      <div className="sm:hidden mt-3 grid grid-cols-1 grid-rows-1 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`col-start-1 row-start-1 transition-opacity ease-in-out ${
                isActive
                  ? 'opacity-100 duration-[950ms] delay-[280ms]'
                  : 'opacity-0 duration-[550ms] delay-0 pointer-events-none select-none'
              }`}
            >
              <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-[0.1em] text-[var(--accent)] font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] inline-block shrink-0" />
                <span>{slide.tag}</span>
              </div>
              <div className="mt-1 text-[14px] font-semibold text-[var(--ink)]">{slide.cardTitle}</div>
              <div className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">{slide.cardNote}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
