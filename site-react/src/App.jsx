import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { CONTACTS, CONTENT } from './data/content';
import { assetUrl, getInitialLang } from './i18n';
import { PondexHeroStage } from './components/PondexHeroStage';
import { SpotlightMedia } from './components/SpotlightMedia';
import { DemoAudit } from './components/DemoAudit';

const NAV_HREFS = ['#work', '#bots', '#demo-audit', '#prices', '#about'];
const BOT_IDS = ['all', 'sales', 'ops', 'content'];
const SOCIAL_LABELS = { linkedin: 'LinkedIn', upwork: 'Upwork', x: 'X' };

function TopoBackdrop() {
  return (
    <div className="carto-topo-layer" aria-hidden="true">
      <svg className="carto-topo-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <g strokeWidth="1">
          <path d="M-80 170 C 160 110, 310 250, 560 190 C 810 130, 990 40, 1240 120 C 1360 160, 1440 130, 1520 90" />
          <path d="M-60 225 C 180 165, 340 315, 600 245 C 860 175, 1020 95, 1280 175 C 1390 210, 1455 185, 1520 145" />
          <path d="M-40 285 C 210 225, 380 380, 650 305 C 910 230, 1060 160, 1320 235 C 1410 262, 1465 245, 1520 210" />
          <path d="M860 -60 C 940 80, 1140 140, 1260 280 C 1360 395, 1310 560, 1490 650" />
          <path d="M930 -60 C 1010 70, 1190 120, 1305 245 C 1400 348, 1365 495, 1510 570" />
          <path d="M-90 610 C 110 560, 260 660, 440 740 C 620 820, 810 760, 1030 690 C 1220 630, 1350 720, 1520 790" />
          <path d="M-90 675 C 120 625, 290 725, 470 800 C 650 875, 845 815, 1070 745 C 1255 688, 1375 785, 1520 855" />
          <path d="M-90 740 C 140 695, 320 790, 505 860 C 690 930, 880 870, 1110 805 C 1290 755, 1400 845, 1520 910" />
          <ellipse cx="1185" cy="420" rx="220" ry="118" transform="rotate(-14 1185 420)" />
          <ellipse cx="1185" cy="420" rx="155" ry="78" transform="rotate(-14 1185 420)" />
          <ellipse cx="1185" cy="420" rx="92" ry="44" transform="rotate(-14 1185 420)" />
          <ellipse cx="210" cy="470" rx="185" ry="96" transform="rotate(18 210 470)" />
          <ellipse cx="210" cy="470" rx="115" ry="56" transform="rotate(18 210 470)" />
        </g>
        <g strokeWidth="1" opacity="0.65">
          {[180, 540, 900, 1260].map((cx) =>
            [180, 460, 740].map((cy) => (
              <g key={`${cx}-${cy}`}>
                <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} />
                <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} />
              </g>
            ))
          )}
        </g>
      </svg>
    </div>
  );
}

const MOSAIC_OFFSETS = [
  { x: '-36px', y: '24px' },
  { x: '36px', y: '24px' },
  { x: '-26px', y: '34px' },
  { x: '26px', y: '34px' },
  { x: '-34px', y: '28px' },
  { x: '34px', y: '28px' },
  { x: '-24px', y: '36px' },
  { x: '24px', y: '36px' },
];

const STRIP_OFFSETS = [
  { x: '-26px', y: '18px' },
  { x: '-10px', y: '26px' },
  { x: '10px', y: '26px' },
  { x: '26px', y: '18px' },
];

const STEP_OFFSETS = [
  { x: '-24px', y: '18px' },
  { x: '-12px', y: '26px' },
  { x: '0px', y: '30px' },
  { x: '12px', y: '26px' },
  { x: '24px', y: '18px' },
];

const STAT_OFFSETS = [
  { x: '-24px', y: '20px' },
  { x: '0px', y: '28px' },
  { x: '24px', y: '20px' },
];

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
  const [openBot, setOpenBot] = useState(null);
  const [selectedCase, setSelectedCase] = useState(null);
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
    setSelectedCase(null);
    setOpenBot(null);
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

  // Editorial section reveal + progressive mosaic-board assembly
  useEffect(() => {
    const attrs = ['data-reveal', 'data-mosaic', 'data-board', 'data-slot-ready'];
    const selector = attrs.map((a) => `[${a}]`).join(', ');
    const nodes = Array.from(document.querySelectorAll(selector));
    if (!nodes.length) return undefined;
    const revealNode = (el) => {
      attrs.forEach((a) => {
        if (el.hasAttribute(a)) el.setAttribute(a, 'visible');
      });
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      nodes.forEach(revealNode);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealNode(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px -24px 0px' }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [lang, botCat]);

  // Calm automatic cycle for Hero wave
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
        setSelectedCase(null);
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
    <div className="carto-canvas min-h-screen text-[var(--ink)]">
      <TopoBackdrop />
      <div className="relative z-10">
      {/* CARTOGRAPHIC HEADER + SCALE TELEMETRY + SCROLL HAIRLINE */}
      <header className="sticky top-0 z-40 bg-[var(--header-bg)] backdrop-blur-md border-b border-[var(--border)]">
        <div className="hidden md:block bg-[var(--telemetry-bg)] text-[var(--telemetry-ink)] border-b border-[var(--border)]">
          <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-10 h-8 flex items-center justify-between font-telemetry text-[10.5px] tracking-[0.06em]">
            <div className="flex items-center gap-6">
              {copy.telemetry.map(([k, v]) => (
                <span key={k}>
                  <span className="text-[var(--telemetry-muted)]">{k}</span>
                  <strong className="ml-1.5 font-normal text-[var(--telemetry-ink)]">{v}</strong>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-5">
              <span className="inline-flex items-center gap-2 text-[var(--telemetry-muted)]">
                <span className="map-scale-bar" aria-hidden="true" />
                <span>1:1 LIVE</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--accent-on-dark)]" aria-hidden="true" />
                <span>{copy.telemetryRight}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#top"
            className="font-[var(--font-sans)] text-[15px] sm:text-[18px] font-bold tracking-[0.08em] sm:tracking-[0.1em] uppercase text-[var(--ink)] shrink-0"
          >
            TMV LABS
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-[14px] font-medium text-[var(--ink-soft)]" aria-label={copy.menu}>
            {NAV_HREFS.map((href, idx) => (
              <a
                key={href}
                href={href}
                className="hover:text-[var(--ink)] transition-colors"
              >
                {copy.nav[idx]}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Compact RU / EN switcher */}
            <div
              className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-0.5 font-telemetry text-[11px] font-medium uppercase"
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
                      ? 'bg-[var(--btn-bg)] text-[var(--btn-ink)]'
                      : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Single Contact Dropdown */}
            <div className="relative" ref={contactRef}>
              <button
                type="button"
                onClick={() => setContactOpen((v) => !v)}
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                aria-expanded={contactOpen}
                aria-haspopup="menu"
                className="editorial-btn inline-flex items-center gap-1.5 rounded-full bg-[var(--btn-bg)] px-3.5 sm:px-5 py-2 sm:py-2.5 text-[12px] sm:text-[13px] font-medium text-[var(--btn-ink)] hover:bg-[var(--btn-hover-bg)] hover:text-[var(--btn-hover-ink)] cursor-pointer"
              >
                <span>{copy.headerCta}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${contactOpen ? 'rotate-180' : ''}`} />
              </button>

              {contactOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[0_18px_40px_rgba(var(--shadow-color),0.18)]"
                >
                  <a
                    role="menuitem"
                    href={CONTACTS.tg}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>{copy.contactTg}</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" />
                  </a>
                  <a
                    role="menuitem"
                    href={`mailto:${CONTACTS.email}`}
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <span>{copy.contactEmail}</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" />
                  </a>
                  {activeSocials.map(([key, url]) => (
                    <a
                      key={key}
                      role="menuitem"
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setContactOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
                    >
                      <span>{SOCIAL_LABELS[key]}</span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" />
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
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="scroll-progress-track" aria-hidden="true">
          <div ref={progressBarRef} className="scroll-progress-bar" />
        </div>

        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-[var(--border)] bg-[var(--bg)] px-5 py-4" aria-label={copy.menu}>
            <div className="grid gap-1">
              {NAV_HREFS.map((href, idx) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 font-editorial text-[22px] text-[var(--ink)] border-b border-[var(--border-subtle)] last:border-b-0"
                >
                  {copy.nav[idx]}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* 1. HERO */}
      <section id="top" className="overflow-x-clip px-4 sm:px-10 pt-8 pb-14 sm:pt-14 sm:pb-24">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-8 lg:gap-14 items-center">
          <div className="min-w-0">
            <p
              className="hero-mosaic-piece inline-flex items-center gap-2 font-telemetry text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[var(--accent)]"
              style={{ '--mx-off': '-20px', '--my-off': '-10px', '--m-delay': '40ms' }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              <span>{copy.heroKicker}</span>
            </p>
            <h1
              className="hero-mosaic-piece mt-3 sm:mt-4 font-editorial text-[36px] sm:text-[58px] lg:text-[64px] font-normal leading-[1.04] tracking-[-0.03em] text-[var(--ink)]"
              style={{ '--mx-off': '-28px', '--my-off': '16px', '--m-delay': '130ms' }}
            >
              {copy.hero}
            </h1>
            <div
              className="hero-mosaic-piece mt-5 sm:mt-6 grid grid-cols-1 grid-rows-1 max-w-[520px]"
              style={{ '--mx-off': '-18px', '--my-off': '24px', '--m-delay': '240ms' }}
            >
              {copy.heroSlides.map((slide, idx) => {
                const isActive = idx === heroIdx % copy.heroSlides.length;
                return (
                  <p
                    key={slide.id}
                    aria-hidden={!isActive}
                    className={`col-start-1 row-start-1 text-[17px] sm:text-[20px] leading-[1.52] text-[var(--ink-soft)] transition-opacity ease-in-out ${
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
            <div
              className="hero-mosaic-piece mt-8 flex flex-wrap items-center gap-5"
              style={{ '--mx-off': '0px', '--my-off': '26px', '--m-delay': '340ms' }}
            >
              <a
                href="#work"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                className="editorial-btn inline-flex items-center justify-center rounded-full bg-[var(--btn-bg)] px-7 py-3.5 text-[14px] font-medium text-[var(--btn-ink)] hover:bg-[var(--btn-hover-bg)] hover:text-[var(--btn-hover-ink)]"
              >
                {lang === 'en' ? 'Explore live systems' : 'Смотреть системы'}
              </a>
              <span className="font-telemetry text-[11px] tracking-[0.04em] text-[var(--ink-muted)]">
                {copy.heroMeta}
              </span>
            </div>
          </div>

          <PondexHeroStage slides={copy.heroSlides} activeIndex={heroIdx} />
        </div>
      </section>

      {/* 2. EDITORIAL STATEMENT */}
      <section data-reveal="hidden" className="map-crosshair px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)]">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[1.18fr_0.82fr] gap-10 lg:gap-16 items-end">
          <h2 className="font-editorial text-[34px] sm:text-[50px] lg:text-[58px] font-normal leading-[1.06] tracking-[-0.028em] text-[var(--ink)]">
            {copy.statementTitle}
          </h2>
          <div className="space-y-4">
            <p className="text-[17px] sm:text-[18px] leading-[1.6] text-[var(--ink-soft)]">
              {copy.statementBody}
            </p>
            <p className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              {copy.statementMeta}
            </p>
          </div>
        </div>
      </section>

      {/* 3. FEATURED WORK - MOSAIC BOARD ASSEMBLY + CASE MODAL (NO TELEGRAM REDIRECT) */}
      <section id="work" className="map-crosshair overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)] scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div data-reveal="hidden" className="flex flex-wrap items-end justify-between gap-6 mb-12 pb-6 border-b border-[var(--border)]">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                <span>{copy.workEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[var(--ink)]">
                {copy.workTitle}
              </h2>
            </div>
            <p className="max-w-[400px] text-[15px] leading-relaxed text-[var(--ink-soft)]">
              {copy.workSub}
            </p>
          </div>

          <div data-board="hidden" className="mosaic-board grid grid-cols-1 md:grid-cols-2">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.cases.map((c, idx) => {
              const offset = MOSAIC_OFFSETS[idx % MOSAIC_OFFSETS.length];
              const delay = `${(idx % 2) * 140}ms`;
              return (
                <div
                  key={c.name}
                  data-slot-ready="hidden"
                  style={{ '--m-delay': delay }}
                  className="mosaic-slot bg-[var(--surface)]/55 hover:bg-[var(--surface)]"
                >
                  <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                  <button
                    type="button"
                    data-mosaic="hidden"
                    style={{
                      '--mx-off': offset.x,
                      '--my-off': offset.y,
                      '--m-delay': delay,
                    }}
                    onClick={() => setSelectedCase(c)}
                    className="group block w-full h-full p-5 sm:p-7 lg:p-8 text-left cursor-pointer"
                  >
                    <SpotlightMedia
                      shot={c.shot}
                      video={c.video}
                      alt={c.name}
                      fallback={{ tag: copy.fallback[0], title: copy.fallback[1], sub: copy.fallback[2] }}
                    />

                    <div className="mt-4">
                      <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        <span>{c.kind}</span>
                        <span className="h-1 w-1 rounded-full bg-[var(--ink-muted)] inline-block" />
                        <span>{c.res}</span>
                      </div>
                      <div className="mt-1.5 font-editorial text-[26px] sm:text-[32px] font-normal tracking-[-0.02em] text-[var(--ink)]">
                        <span className="case-title">
                          <span className="case-arrow text-[var(--accent)]" aria-hidden="true">→</span>
                          <span className="case-title-text">{c.name}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)] max-w-[540px]">
                        {[c.task, c.did].filter(Boolean).join(' ')}
                      </p>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* PONDEX + Utilities modular mosaic strip */}
          <div data-board="hidden" className="mosaic-board mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            <div data-slot-ready="hidden" style={{ '--m-delay': '0ms' }} className="mosaic-slot bg-[var(--surface)]/55">
              <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
              <div
                data-mosaic="hidden"
                style={{ '--mx-off': STRIP_OFFSETS[0].x, '--my-off': STRIP_OFFSETS[0].y, '--m-delay': '0ms' }}
                className="p-5 sm:p-6"
              >
                <div className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--accent)]">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span>{copy.pondexLabel}</span>
                </div>
                <div className="mt-2 font-editorial text-[24px] font-normal text-[var(--ink)]">PONDEX</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)]">{copy.pondex}</p>
              </div>
            </div>
            {copy.tools.map((t, i) => {
              const offset = STRIP_OFFSETS[(i + 1) % STRIP_OFFSETS.length];
              const delay = `${(i + 1) * 95}ms`;
              return (
                <div key={t.name} data-slot-ready="hidden" style={{ '--m-delay': delay }} className="mosaic-slot bg-[var(--surface)]/55">
                  <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                  <div
                    data-mosaic="hidden"
                    style={{ '--mx-off': offset.x, '--my-off': offset.y, '--m-delay': delay }}
                    className="p-5 sm:p-6"
                  >
                    <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      {copy.utilityLabel}
                    </div>
                    <div className="mt-2 font-editorial text-[24px] font-normal text-[var(--ink)]">{t.name}</div>
                    <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)]">{t.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. 11 BOTS ARCHITECTURAL INDEX - INLINE EXPAND (NO TELEGRAM SPAM) */}
      <section id="bots" data-reveal="hidden" className="map-crosshair px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)] scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                <span>{copy.botsEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[var(--ink)]">
                {copy.botsTitle}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {BOT_IDS.map((id, idx) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setBotCat(id);
                    setOpenBot(null);
                  }}
                  className={`editorial-btn rounded-full px-4 py-2 text-[12px] font-medium cursor-pointer ${
                    botCat === id
                      ? 'bg-[var(--btn-bg)] text-[var(--btn-ink)]'
                      : 'bg-[var(--surface-2)] text-[var(--ink-soft)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
                  }`}
                >
                  {copy.tabs[idx]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border)]">
            {filteredBots.map((b) => {
              const isExpanded = openBot === b.title;
              return (
                <div key={b.title} className="border-b border-[var(--border)]">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setOpenBot(isExpanded ? null : b.title)}
                    className="index-row group w-full text-left py-5 px-3 sm:px-5 cursor-pointer"
                  >
                    <div className="index-row-inner grid grid-cols-1 md:grid-cols-[1.15fr_1.45fr_auto] gap-2.5 md:gap-8 items-baseline">
                      <span className="flex items-center gap-3 font-editorial text-[22px] sm:text-[25px] font-normal tracking-[-0.015em] text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${b.live ? 'bg-[var(--accent)]' : 'bg-[var(--ink-muted)]/55'}`} />
                        <span>{b.title}</span>
                      </span>
                      <span className="text-[15px] text-[var(--ink-soft)]">{b.text}</span>
                      <span className="inline-flex items-center gap-1.5 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)] group-hover:text-[var(--accent)]">
                        {b.tag}
                        <ChevronDown className="index-row-chevron h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="px-5 sm:px-9 pb-5 pt-1 text-[14px] text-[var(--ink-soft)] bg-[var(--row-hover)] flex flex-wrap items-center justify-between gap-4">
                      <p className="max-w-[680px] leading-relaxed">
                        {lang === 'en'
                          ? `${b.text} Deployed with your own server, credentials, and escalation rules to a human whenever edge cases happen.`
                          : `${b.text} Запускается на твоём сервере с передачей всех доступов и переводом сложных вопросов на человека.`}
                      </p>
                      <a
                        href="#demo-audit"
                        className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--accent)] hover:underline underline-offset-4"
                      >
                        {lang === 'en' ? 'Estimate in 30-sec audit →' : 'Рассчитать в демо-аудите →'}
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4.5 DEMO AUDIT */}
      <div data-reveal="hidden">
        <DemoAudit lang={lang} />
      </div>

      {/* 5. ECONOMICS + PRICES + STEPS */}
      <section id="prices" className="overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div data-reveal="hidden" className="rounded-[22px] bg-[var(--dark-bg)] border border-[var(--dark-border)] text-[var(--dark-ink)] p-8 sm:p-14 mb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[var(--accent-on-dark)] mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-on-dark)]" aria-hidden="true" />
                <span>{copy.econEyebrow}</span>
              </p>
              <h2 className="font-editorial text-[32px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em]">
                {copy.econTitle}
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed opacity-72">
                {copy.econSub}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 lg:justify-end">
              <div className="rounded-2xl bg-[var(--dark-surface)] border border-[var(--dark-border)] p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider opacity-60">
                  {copy.econCards[0][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[0][1]}
                </div>
                <div className="mt-1 text-[13px] opacity-65">{copy.econCards[0][2]}</div>
              </div>
              <div className="rounded-2xl bg-[var(--accent)] text-white p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider text-white/80">
                  {copy.econCards[1][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[1][1]}
                </div>
                <div className="mt-1 text-[13px] text-white/85">{copy.econCards[1][2]}</div>
              </div>
            </div>
          </div>

          <div data-reveal="hidden">
            <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
              <div>
                <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span>{copy.pricesEyebrow}</span>
                </p>
                <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[var(--ink)]">
                  {copy.pricesTitle}
                </h2>
              </div>
              <p className="max-w-[390px] text-[15px] text-[var(--ink-soft)]">{copy.pricesSub}</p>
            </div>

            <div className="border-t border-[var(--border)]">
              {copy.prices.map((p) => (
                <div
                  key={p.title}
                  className={`grid grid-cols-1 md:grid-cols-[1.2fr_1.3fr_auto_auto] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[var(--border)] px-3 sm:px-5 transition-colors ${
                    p.featured
                      ? 'bg-[var(--accent-soft)]'
                      : 'hover:bg-[var(--row-hover)]'
                  }`}
                >
                  <div className="font-editorial text-[22px] sm:text-[24px] font-normal text-[var(--ink)]">
                    {p.title}
                  </div>
                  <div className="text-[15px] text-[var(--ink-soft)]">{p.desc}</div>
                  <div className={`font-editorial text-[22px] sm:text-[26px] font-medium whitespace-nowrap ${p.featured ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                    {p.price}
                  </div>
                  <div className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)] whitespace-nowrap">
                    {p.term}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Steps (modular mosaic board assembly) */}
          <div data-board="hidden" className="mosaic-board mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.steps.map((s, i) => {
              const offset = STEP_OFFSETS[i % STEP_OFFSETS.length];
              const delay = `${i * 85}ms`;
              return (
                <div key={s.short} data-slot-ready="hidden" style={{ '--m-delay': delay }} className="mosaic-slot bg-[var(--surface)]/55">
                  <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                  <div
                    data-mosaic="hidden"
                    style={{ '--mx-off': offset.x, '--my-off': offset.y, '--m-delay': delay }}
                    className="p-5 sm:p-6"
                  >
                    <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    <div className="mt-3 font-editorial text-[21px] font-normal text-[var(--ink)]">
                      {s.short}
                    </div>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--ink-soft)]">{s.full}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. ABOUT & TRUST */}
      <section id="about" className="overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] border-t border-[var(--border)] pt-14 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div data-reveal="hidden">
            <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              <span>{copy.aboutEyebrow}</span>
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em] text-[var(--ink)]">
              {copy.aboutTitle}
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-[var(--ink-soft)]">{copy.aboutBody}</p>
            <p className="mt-4 text-[13px] text-[var(--ink-muted)]">{copy.aboutDisclaimer}</p>
          </div>

          <div data-board="hidden" className="mosaic-board grid grid-cols-1 sm:grid-cols-3 self-end">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.stats.map((st, i) => {
              const offset = STAT_OFFSETS[i % STAT_OFFSETS.length];
              const delay = `${i * 110}ms`;
              return (
                <div key={st.label} data-slot-ready="hidden" style={{ '--m-delay': delay }} className="mosaic-slot bg-[var(--surface)]/60">
                  <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                  <div
                    data-mosaic="hidden"
                    style={{ '--mx-off': offset.x, '--my-off': offset.y, '--m-delay': delay }}
                    className="p-5 sm:p-6"
                  >
                    <div className="font-editorial text-[44px] sm:text-[52px] font-normal leading-none tracking-[-0.03em] text-[var(--ink)]">
                      <AnimatedStat value={st.value} decimals={st.decimals} suffix={st.suffix} />
                    </div>
                    <div className="mt-3 text-[13px] font-medium text-[var(--ink-soft)]">{st.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FINAL CONTACT + FOOTER */}
      <section id="contact" data-reveal="hidden" className="px-5 sm:px-10 pt-6 pb-12 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] rounded-[22px] bg-[var(--dark-bg)] border border-[var(--dark-border)] text-[var(--dark-ink)] p-8 sm:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.12em] text-[var(--accent-on-dark)] mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-on-dark)]" aria-hidden="true" />
              <span>{copy.contactEyebrow}</span>
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.06] tracking-[-0.028em]">
              {copy.contactTitle}
            </h2>
            <p className="mt-5 max-w-[460px] text-[16px] leading-relaxed opacity-72">
              {copy.contactSub}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                onPointerMove={handleMagneticMove}
                onPointerLeave={handleMagneticLeave}
                className="editorial-btn inline-flex items-center gap-2.5 rounded-full bg-[var(--dark-ink)] px-7 py-3.5 text-[14px] font-semibold text-[var(--dark-bg)] hover:opacity-90"
              >
                {copy.contactCta}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${CONTACTS.email}`}
                className="font-telemetry text-[12px] opacity-75 hover:opacity-100 underline underline-offset-4"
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
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <input
              name="contact"
              required
              autoComplete="tel"
              placeholder={copy.placeholders[1]}
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <textarea
              name="task"
              required
              rows={3}
              placeholder={copy.placeholders[2]}
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <button
              type="submit"
              onPointerMove={handleMagneticMove}
              onPointerLeave={handleMagneticLeave}
              className="editorial-btn w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-3.5 text-[14px] font-semibold text-white cursor-pointer"
            >
              {copy.send}
            </button>
            {formMsg && (
              <p className="text-[13px] text-[var(--accent-on-dark)]" role="status" aria-live="polite">
                {formMsg}
              </p>
            )}
          </form>
        </div>

        <footer className="mx-auto w-full max-w-[1360px] mt-8 flex flex-wrap items-center justify-between gap-4 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span>{copy.footerName}</span>
          <a href={CONTACTS.tg} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink)]">
            TELEGRAM {CONTACTS.tgHandle.toUpperCase()}
          </a>
          <a href={`mailto:${CONTACTS.email}`} className="hover:text-[var(--ink)]">
            {CONTACTS.email.toUpperCase()}
          </a>
          {activeSocials.map(([key, url]) => (
            <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink)]">
              {SOCIAL_LABELS[key].toUpperCase()}
            </a>
          ))}
          <span>© 2026</span>
        </footer>
      </section>

      {/* CASE DETAIL MODAL (Replaces unexpected Telegram redirect on project cards) */}
      {selectedCase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedCase.name}
          onClick={() => setSelectedCase(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="case-modal-panel relative w-full max-w-[820px] max-h-[90vh] overflow-y-auto rounded-[22px] border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] shadow-[0_32px_90px_rgba(0,0,0,0.38)]"
          >
            <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-5 border-b border-[var(--border)]">
              <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--accent)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                <span>{selectedCase.kind}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                aria-label={copy.close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {selectedCase.video ? (
                <video
                  src={assetUrl(selectedCase.video)}
                  poster={selectedCase.shot ? assetUrl(selectedCase.shot) : undefined}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  className="w-full aspect-[16/10] object-cover rounded-[14px] border border-[var(--border)] bg-black"
                />
              ) : selectedCase.shot ? (
                <img
                  src={assetUrl(selectedCase.shot)}
                  alt={selectedCase.name}
                  className="w-full aspect-[16/10] object-cover rounded-[14px] border border-[var(--border)]"
                />
              ) : null}

              <h3 className="mt-6 font-editorial text-[30px] sm:text-[38px] font-normal leading-[1.08] tracking-[-0.02em] text-[var(--ink)]">
                {selectedCase.name}
              </h3>
              <p className="mt-2 font-telemetry text-[12px] uppercase tracking-[0.06em] text-[var(--accent)]">
                {selectedCase.res}
              </p>
              <p className="mt-4 text-[16px] leading-relaxed text-[var(--ink-soft)]">
                {[selectedCase.task, selectedCase.did].filter(Boolean).join(' ')}
              </p>

              <div className="mt-7 pt-5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
                <span className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  {lang === 'en' ? 'Production system · TMV Labs' : 'Работает в бою · TMV Labs'}
                </span>
                <a
                  href="#contact"
                  onClick={() => setSelectedCase(null)}
                  className="editorial-btn inline-flex items-center gap-2 rounded-full bg-[var(--btn-bg)] px-5 py-2.5 text-[13px] font-medium text-[var(--btn-ink)] hover:bg-[var(--btn-hover-bg)] hover:text-[var(--btn-hover-ink)]"
                >
                  <span>{lang === 'en' ? 'Build similar system' : 'Хочу такую же систему'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
