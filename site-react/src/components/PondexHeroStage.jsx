import React from 'react';
import { assetUrl } from '../i18n';

export function PondexHeroStage({ slides, activeIndex }) {
  const activeSlide = slides[activeIndex % slides.length];

  return (
    <div className="pondex-stage min-w-0 w-full">
      <div className="relative w-full aspect-[16/10] rounded-[16px] sm:rounded-[22px] overflow-hidden border border-[#1c1b18]/14 bg-[#ece9e1] shadow-[0_28px_64px_-32px_rgba(28,27,24,0.28)]">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const src = assetUrl(slide.shot);
          return (
            <article
              key={slide.id}
              className={`pondex-slide ${isActive ? 'is-active' : ''}`}
              aria-hidden={!isActive}
            >
              <img src={src} alt={slide.alt} className="pondex-ink" />
              <img src={src} alt="" className="pondex-wash" />

              {/* Desktop editorial callout overlay */}
              <div className="pondex-callout hidden sm:block absolute bottom-5 left-5 max-w-[340px] rounded-[14px] border border-[#1c1b18]/14 bg-[#f5f2eb]/95 backdrop-blur-md px-4 py-3.5 shadow-[0_16px_38px_rgba(28,27,24,0.18)]">
                <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-[0.1em] text-[#a7531b] font-semibold">
                  <span className="h-1 w-1 rounded-full bg-[#a7531b] inline-block shrink-0" />
                  <span>{slide.tag}</span>
                </div>
                <div className="mt-1 text-[14px] font-semibold leading-snug text-[#1c1b18]">
                  {slide.cardTitle}
                </div>
                <div className="mt-0.5 text-[12px] leading-relaxed text-[#514e47]">
                  {slide.cardNote}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Mobile clean callout below visual (zero overlap on 390px) */}
      <div className="sm:hidden mt-3 rounded-[14px] border border-[#1c1b18]/12 bg-[#ece9e1]/80 px-4 py-3">
        <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-[0.1em] text-[#a7531b] font-semibold">
          <span className="h-1 w-1 rounded-full bg-[#a7531b] inline-block shrink-0" />
          <span>{activeSlide.tag}</span>
        </div>
        <div className="mt-1 text-[14px] font-semibold text-[#1c1b18]">{activeSlide.cardTitle}</div>
        <div className="mt-0.5 text-[12px] leading-relaxed text-[#514e47]">{activeSlide.cardNote}</div>
      </div>
    </div>
  );
}
