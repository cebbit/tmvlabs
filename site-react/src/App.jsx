import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { CONTACTS, CONTENT } from './data/content';
import { getInitialLang } from './i18n';
import { PondexHeroStage } from './components/PondexHeroStage';
import { SpotlightMedia } from './components/SpotlightMedia';
import { DemoAudit } from './components/DemoAudit';

const NAV_HREFS = ['#work', '#bots', '#demo-audit', '#prices', '#about'];
const BOT_IDS = ['all', 'sales', 'ops', 'content'];
const SOCIAL_LABELS = { linkedin: 'LinkedIn', upwork: 'Upwork', x: 'X' };

function AnimatedStat({ value, decimals, suffix }) {
  const ref = useRef(null);
  const [display, setDisplay] = useState(value);
  const animatedRef = useRef(false);

  useEffect(() => {
    setDisplay(value);
    animatedRef.current = false;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !animatedRef.current) {
            animatedRef.current = true;
            const start = performance.now();
            const duration = 1250;
            const tick = (now) => {
              const p = Math.min(1, (now - start) / duration);
              const eased = 1 - Math.pow(1 - p, 3);
              setDisplay(value * eased);
              if (p < 1) {
                requestAnimationFrame(tick);
              } else {
                setDisplay(value);
              }
            };
            requestAnimationFrame(tick);
            io.disconnect();
          }
        });
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);

  const formatted = decimals ? display.toFixed(decimals) : Math.round(display);
  return (
    <span ref={ref} className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}

function handleMagneticMove(e) {
  if (window.matchMedia('(hover: none)').matches) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
  const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
  el.style.transform = `translate3d(${(dx * 4).toFixed(2)}px, ${(dy * 2.5 - 1).toFixed(2)}px, 0)`;
}

function handleMagneticLeave(e) {
  e.currentTarget.style.transform = '';
}

export default function App() {
  const [lang, setLang] = useState(getInitialLang);
  const [contactOpen, setContactOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [botCat, setBotCat] = useState('all');
  const [heroIdx, setHeroIdx] = useState(0);
  const [formMsg, setFormMsg] = useState('');
  const contactRef = useRef(null);
  const progressBarRef = useRef(null);

  const copy = CONTENT[lang];
  const activeSocials = Object.entries(CONTACTS.socials).filter(([, url]) => Boolean(url));
  const filteredBots = botCat === 'all' ? copy.bots : copy.bots.filter((b) => b.cat === botCat);

  // Sync html lang and document title
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = copy.title;
    setFormMsg('');
  }, [lang, copy.title]);

  // Smooth Lenis scroll
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    let rafId;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Reading progress hairline in sticky header
  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Whisper-quiet editorial scroll reveal for below-the-fold sections
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.setAttribute('data-reveal', 'visible'));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [lang]);

  // Calm automatic cycle for PONDEX Hero wave (no pause buttons, no dot controls)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;
    const id = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % copy.heroSlides.length);
    }, 16500);
    return () => window.clearInterval(id);
  }, [copy.heroSlides.length]);

  // Close overlays on Escape or outside click
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setContactOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (contactRef.current && !contactRef.current.contains(e.target)) {
        setContactOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      setFormMsg(copy.formInvalid);
      form.reportValidity();
      return;
    }
    setFormMsg(copy.formUnavailable);
    form.reset();
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#0c0e10]">
      {/* EDITORIAL HEADER + TELEMETRY + SCROLL HAIRLINE */}
      <header className="sticky top-0 z-50 bg-[#f7f7f5]/92 backdrop-blur-md border-b border-[#0c0e10]/10">
        <div className="hidden md:block border-b border-[#0c0e10]/8">
          <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-10 h-8 flex items-center justify-between font-telemetry text-[11px] tracking-[0.05em] text-[#767b84]">
            <div className="flex items-center gap-6">
              {copy.telemetry.map(([k, v]) => (
                <span key={k}>
                  <span>{k}</span>
                  <strong className="ml-1.5 font-medium text-[#0c0e10]">{v}</strong>
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-2">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
              <span>{copy.telemetryRight}</span>
            </span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#top"
            className="font-[var(--font-sans)] text-[15px] sm:text-[18px] font-bold tracking-[0.08em] sm:tracking-[0.1em] uppercase text-[#0c0e10] shrink-0"
          >
            TMV LABS
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-[14px] font-medium text-[#474b52]" aria-label={copy.menu}>
            {NAV_HREFS.map((href, idx) => (
              <a
                key={href}
                href={href}
                className="hover:text-[#0c0e10] transition-colors"
              >
                {copy.nav[idx]}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Compact RU / EN switcher */}
            <div
              className="inline-flex items-center rounded-full border border-[#0c0e10]/12 bg-[#ecece9]/90 p-0.5 font-telemetry text-[11px] font-medium uppercase"
              role="group"
              aria-label="Language"
            >
              {['ru', 'en'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-[#0c0e10] text-[#f7f7f5]'
                      : 'text-[#474b52] hover:text-[#0c0e10]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Single Contact Dropdown (1 meaning, 1 CTA per maxim-design) */}
            <div className="relative" ref={contactRef}>
              <button
                type="button"
                onClick={() => setContactOpen((v) => !v)}
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                aria-expanded={contactOpen}
                aria-haspopup="menu"
                className="editorial-btn inline-flex items-center gap-1.5 rounded-full bg-[#0c0e10] px-3.5 sm:px-5 py-2 sm:py-2.5 text-[12px] sm:text-[13px] font-medium text-[#f7f7f5] hover:bg-[#14533c] cursor-pointer"
              >
                <span>{copy.headerCta}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${contactOpen ? 'rotate-180' : ''}`} />
              </button>

              {contactOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#0c0e10]/12 bg-[#ffffff] p-2 shadow-[0_18px_40px_rgba(12,14,16,0.14)]"
                >
                  <a
                    role="menuitem"
                    href={CONTACTS.tg}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#0c0e10] hover:bg-[#f7f7f5]"
                  >
                    <span>{copy.contactTg}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#767b84]" />
                  </a>
                  <a
                    role="menuitem"
                    href={`mailto:${CONTACTS.email}`}
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#0c0e10] hover:bg-[#f7f7f5]"
                  >
                    <span>{copy.contactEmail}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#767b84]" />
                  </a>
                  {activeSocials.map(([key, url]) => (
                    <a
                      key={key}
                      role="menuitem"
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setContactOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#0c0e10] hover:bg-[#f7f7f5]"
                    >
                      <span>{SOCIAL_LABELS[key]}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#767b84]" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? copy.close : copy.menu}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-full border border-[#0c0e10]/12 bg-[#ecece9] text-[#0c0e10] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Reading progress hairline */}
        <div className="scroll-progress-track" aria-hidden="true">
          <div ref={progressBarRef} className="scroll-progress-bar" />
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-[#0c0e10]/10 bg-[#f7f7f5] px-5 py-4" aria-label={copy.menu}>
            <div className="grid gap-1">
              {NAV_HREFS.map((href, idx) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 font-editorial text-[22px] text-[#0c0e10] border-b border-[#0c0e10]/8 last:border-b-0"
                >
                  {copy.nav[idx]}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* 1. PONDEX HERO: Editorial Left + Softly Appearing B&W-to-Color Wave Right */}
      <section id="top" className="px-4 sm:px-10 pt-8 pb-14 sm:pt-14 sm:pb-24">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-8 lg:gap-14 items-center">
          <div className="hero-copy-enter min-w-0">
            <p className="inline-flex items-center gap-2 font-telemetry text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#14533c]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
              <span>{copy.heroKicker}</span>
            </p>
            <h1 className="mt-3 sm:mt-4 font-editorial text-[36px] sm:text-[58px] lg:text-[64px] font-normal leading-[1.04] tracking-[-0.03em] text-[#0c0e10]">
              {copy.hero}
            </h1>
            <div className="mt-5 sm:mt-6 grid grid-cols-1 grid-rows-1 max-w-[520px]">
              {copy.heroSlides.map((slide, idx) => {
                const isActive = idx === heroIdx % copy.heroSlides.length;
                return (
                  <p
                    key={slide.id}
                    aria-hidden={!isActive}
                    className={`col-start-1 row-start-1 text-[17px] sm:text-[20px] leading-[1.52] text-[#474b52] transition-opacity ease-in-out ${
                      isActive
                        ? 'opacity-100 duration-[1100ms] delay-[520ms] hero-lead-active'
                        : 'opacity-0 duration-[500ms] delay-0 pointer-events-none select-none'
                    }`}
                  >
                    {slide.leadBefore}
                    <mark className="editorial-mark">
                      {slide.leadMark}
                    </mark>
                    {slide.leadAfter}
                  </p>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <a
                href="#contact"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                className="editorial-btn inline-flex items-center justify-center rounded-full bg-[#0c0e10] px-7 py-3.5 text-[14px] font-medium text-[#f7f7f5] hover:bg-[#14533c]"
              >
                {copy.heroCta}
              </a>
              <span className="font-telemetry text-[11px] tracking-[0.04em] text-[#767b84]">
                {copy.heroMeta}
              </span>
            </div>
          </div>

          <PondexHeroStage slides={copy.heroSlides} activeIndex={heroIdx} />
        </div>
      </section>

      {/* 2. EDITORIAL STATEMENT */}
      <section data-reveal="hidden" className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#0c0e10]/10">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[1.18fr_0.82fr] gap-10 lg:gap-16 items-end">
          <h2 className="font-editorial text-[34px] sm:text-[50px] lg:text-[58px] font-normal leading-[1.06] tracking-[-0.028em] text-[#0c0e10]">
            {copy.statementTitle}
          </h2>
          <div className="space-y-4">
            <p className="text-[17px] sm:text-[18px] leading-[1.6] text-[#474b52]">
              {copy.statementBody}
            </p>
            <p className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#767b84]">
              {copy.statementMeta}
            </p>
          </div>
        </div>
      </section>

      {/* 3. FEATURED WORK WITH CURSOR COLOR SPOTLIGHT + VIEWFINDER */}
      <section id="work" data-reveal="hidden" className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#0c0e10]/10 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-12 pb-6 border-b border-[#0c0e10]/10">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#14533c] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
                <span>{copy.workEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#0c0e10]">
                {copy.workTitle}
              </h2>
            </div>
            <p className="max-w-[400px] text-[15px] leading-relaxed text-[#474b52]">
              {copy.workSub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-14">
            {copy.cases.map((c) => (
              <a
                key={c.name}
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                className="group block"
              >
                <SpotlightMedia
                  shot={c.shot}
                  video={c.video}
                  alt={c.name}
                  fallback={{ tag: copy.fallback[0], title: copy.fallback[1], sub: copy.fallback[2] }}
                />

                <div className="mt-4">
                  <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#767b84]">
                    <span>{c.kind}</span>
                    <span className="h-1 w-1 rounded-full bg-[#767b84] inline-block" />
                    <span>{c.res}</span>
                  </div>
                  <div className="mt-1.5 font-editorial text-[26px] sm:text-[32px] font-normal tracking-[-0.02em] text-[#0c0e10]">
                    <span className="case-title">
                      <span className="case-arrow text-[#14533c]">→</span>
                      <span>{c.name}</span>
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] leading-relaxed text-[#474b52] max-w-[540px]">
                    {[c.task, c.did].filter(Boolean).join(' ')}
                  </p>
                </div>
              </a>
            ))}
          </div>

          {/* PONDEX + Utilities strip */}
          <div className="mt-16 pt-10 border-t border-[#0c0e10]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#14533c]">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
                <span>{copy.pondexLabel}</span>
              </div>
              <div className="mt-2 font-editorial text-[24px] font-normal text-[#0c0e10]">PONDEX</div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#474b52]">{copy.pondex}</p>
            </div>
            {copy.tools.map((t) => (
              <div key={t.name}>
                <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#767b84]">
                  {copy.utilityLabel}
                </div>
                <div className="mt-2 font-editorial text-[24px] font-normal text-[#0c0e10]">{t.name}</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#474b52]">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 11 BOTS ARCHITECTURAL INDEX (zero decorative 01/02 numbers per maxim-design) */}
      <section id="bots" data-reveal="hidden" className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#0c0e10]/10 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#14533c] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
                <span>{copy.botsEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#0c0e10]">
                {copy.botsTitle}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {BOT_IDS.map((id, idx) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBotCat(id)}
                  className={`editorial-btn rounded-full px-4 py-2 text-[12px] font-medium cursor-pointer ${
                    botCat === id
                      ? 'bg-[#0c0e10] text-[#f7f7f5]'
                      : 'bg-[#ecece9] text-[#474b52] hover:bg-[#ffffff] hover:text-[#0c0e10]'
                  }`}
                >
                  {copy.tabs[idx]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#0c0e10]/12">
            {filteredBots.map((b) => (
              <a
                key={b.title}
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                className="index-row group grid grid-cols-1 md:grid-cols-[1.15fr_1.45fr_auto] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[#0c0e10]/10 px-3 sm:px-5 hover:pl-5 sm:hover:pl-7"
              >
                <span className="flex items-center gap-3 font-editorial text-[22px] sm:text-[25px] font-normal tracking-[-0.015em] text-[#0c0e10] group-hover:text-[#14533c] transition-colors">
                  <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${b.live ? 'bg-[#14533c]' : 'bg-[#767b84]/55'}`} />
                  <span>{b.title}</span>
                </span>
                <span className="text-[15px] text-[#474b52]">{b.text}</span>
                <span className="inline-flex items-center gap-1.5 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#767b84] group-hover:text-[#14533c]">
                  {b.tag}
                  <ArrowUpRight className="index-row-arrow h-3.5 w-3.5" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 4.5 DEMO AUDIT */}
      <div data-reveal="hidden">
        <DemoAudit lang={lang} />
      </div>

      {/* 5. ECONOMICS + PRICES + STEPS */}
      <section id="prices" data-reveal="hidden" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="rounded-[22px] bg-[#0c0e10] text-[#f7f7f5] p-8 sm:p-14 mb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[#7fd3b0] mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7fd3b0]" aria-hidden="true" />
                <span>{copy.econEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[32px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em]">
                {copy.econTitle}
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-[#f7f7f5]/68">
                {copy.econSub}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 lg:justify-end">
              <div className="rounded-2xl bg-[#ffffff]/[0.05] border border-[#ffffff]/10 p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider text-[#f7f7f5]/52">
                  {copy.econCards[0][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[0][1]}
                </div>
                <div className="mt-1 text-[13px] text-[#f7f7f5]/60">{copy.econCards[0][2]}</div>
              </div>
              <div className="rounded-2xl bg-[#14533c] p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider text-[#f7f7f5]/80">
                  {copy.econCards[1][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[1][1]}
                </div>
                <div className="mt-1 text-[13px] text-[#f7f7f5]/85">{copy.econCards[1][2]}</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#14533c] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
                <span>{copy.pricesEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#0c0e10]">
                {copy.pricesTitle}
              </h2>
            </div>
            <p className="max-w-[390px] text-[15px] text-[#474b52]">{copy.pricesSub}</p>
          </div>

          <div className="border-t border-[#0c0e10]/12">
            {copy.prices.map((p) => (
              <div
                key={p.title}
                className={`grid grid-cols-1 md:grid-cols-[1.2fr_1.3fr_auto_auto] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[#0c0e10]/10 px-3 sm:px-5 transition-colors ${
                  p.featured
                    ? 'bg-[#e5efea]/65 border-l-2 border-l-[#14533c]'
                    : 'hover:bg-[#ffffff]/70'
                }`}
              >
                <div className="font-editorial text-[22px] sm:text-[24px] font-normal text-[#0c0e10]">
                  {p.title}
                </div>
                <div className="text-[15px] text-[#474b52]">{p.desc}</div>
                <div className={`font-editorial text-[22px] sm:text-[26px] font-medium whitespace-nowrap ${p.featured ? 'text-[#14533c]' : 'text-[#0c0e10]'}`}>
                  {p.price}
                </div>
                <div className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#767b84] whitespace-nowrap">
                  {p.term}
                </div>
              </div>
            ))}
          </div>

          {/* 5 Steps (clean typography, zero decorative 01/02 numbers) */}
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 pt-10 border-t border-[#0c0e10]/10">
            {copy.steps.map((s) => (
              <div key={s.short}>
                <div className="h-1.5 w-1.5 rounded-full bg-[#14533c]" />
                <div className="mt-3 font-editorial text-[21px] font-normal text-[#0c0e10]">
                  {s.short}
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-[#474b52]">{s.full}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ABOUT & TRUST */}
      <section id="about" data-reveal="hidden" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] border-t border-[#0c0e10]/12 pt-14 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#14533c] mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14533c]" aria-hidden="true" />
              <span>{copy.aboutEyebrow}</span>
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em] text-[#0c0e10]">
              {copy.aboutTitle}
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-[#474b52]">{copy.aboutBody}</p>
            <p className="mt-4 text-[13px] text-[#767b84]">{copy.aboutDisclaimer}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 self-end">
            {copy.stats.map((st) => (
              <div key={st.label} className="border-t border-[#0c0e10]/18 pt-5">
                <div className="font-editorial text-[44px] sm:text-[52px] font-normal leading-none tracking-[-0.03em] text-[#0c0e10]">
                  <AnimatedStat value={st.value} decimals={st.decimals} suffix={st.suffix} />
                </div>
                <div className="mt-3 text-[13px] font-medium text-[#474b52]">{st.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FINAL CONTACT + FOOTER */}
      <section id="contact" data-reveal="hidden" className="px-5 sm:px-10 pt-6 pb-12 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] rounded-[22px] bg-[#0c0e10] text-[#f7f7f5] p-8 sm:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[#7fd3b0] mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7fd3b0]" aria-hidden="true" />
              <span>{copy.contactEyebrow}</span>
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.06] tracking-[-0.028em]">
              {copy.contactTitle}
            </h2>
            <p className="mt-5 max-w-[460px] text-[16px] leading-relaxed text-[#f7f7f5]/70">
              {copy.contactSub}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                className="editorial-btn inline-flex items-center gap-2.5 rounded-full bg-[#f7f7f5] px-7 py-3.5 text-[14px] font-semibold text-[#0c0e10] hover:bg-white"
              >
                {copy.contactCta}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${CONTACTS.email}`}
                className="font-telemetry text-[12px] text-[#f7f7f5]/72 hover:text-[#f7f7f5] underline underline-offset-4"
              >
                {CONTACTS.email}
              </a>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            <input
              name="name"
              required
              autoComplete="name"
              placeholder={copy.placeholders[0]}
              className="w-full rounded-xl border border-[#f7f7f5]/14 bg-[#ffffff]/[0.05] px-4 py-3.5 text-[16px] text-[#f7f7f5] placeholder:text-[#f7f7f5]/42 outline-none focus:border-[#7fd3b0]"
            />
            <input
              name="contact"
              required
              autoComplete="tel"
              placeholder={copy.placeholders[1]}
              className="w-full rounded-xl border border-[#f7f7f5]/14 bg-[#ffffff]/[0.05] px-4 py-3.5 text-[16px] text-[#f7f7f5] placeholder:text-[#f7f7f5]/42 outline-none focus:border-[#7fd3b0]"
            />
            <textarea
              name="task"
              required
              rows={3}
              placeholder={copy.placeholders[2]}
              className="w-full rounded-xl border border-[#f7f7f5]/14 bg-[#ffffff]/[0.05] px-4 py-3.5 text-[16px] text-[#f7f7f5] placeholder:text-[#f7f7f5]/42 outline-none focus:border-[#7fd3b0]"
            />
            <button
              type="submit"
              onPointerMove={handleMagneticMove}
              onPointerLeave={handleMagneticLeave}
              className="editorial-btn w-full rounded-full bg-[#14533c] hover:bg-[#19684b] py-3.5 text-[14px] font-semibold text-[#f7f7f5] cursor-pointer"
            >
              {copy.send}
            </button>
            {formMsg && (
              <p className="text-[13px] text-[#7fd3b0]" role="status" aria-live="polite">
                {formMsg}
              </p>
            )}
          </form>
        </div>

        <footer className="mx-auto w-full max-w-[1360px] mt-8 flex flex-wrap items-center justify-between gap-4 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#767b84]">
          <span>{copy.footerName}</span>
          <a href={CONTACTS.tg} target="_blank" rel="noopener noreferrer" className="hover:text-[#0c0e10]">
            TELEGRAM {CONTACTS.tgHandle.toUpperCase()}
          </a>
          <a href={`mailto:${CONTACTS.email}`} className="hover:text-[#0c0e10]">
            {CONTACTS.email.toUpperCase()}
          </a>
          {activeSocials.map(([key, url]) => (
            <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="hover:text-[#0c0e10]">
              {SOCIAL_LABELS[key].toUpperCase()}
            </a>
          ))}
          <span>© 2026</span>
        </footer>
      </section>
    </div>
  );
}
