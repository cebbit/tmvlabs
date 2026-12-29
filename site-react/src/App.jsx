import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cancelLenisFrames, useMotion, watchModalVideo } from './motion';
import Lenis from 'lenis';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { CONTACTS, CONTENT } from './data/content';
import blogIndex from './data/blogIndex.json';
import { assetUrl, getInitialLang, privacyPath } from './i18n';
import { EngineeringFieldCanvas } from './components/EngineeringFieldCanvas';
import { PondexHeroStage } from './components/PondexHeroStage';
import { SpotlightMedia } from './components/SpotlightMedia';
import { DemoAudit } from './components/DemoAudit';
import { TmvLogo } from './components/TmvLogo';

const NAV_HREFS = ['#work', '#bots', '#demo-audit', '#prices', '#about', './blog/'];
const BOT_IDS = ['all', 'sales', 'ops', 'content'];
const SOCIAL_LABELS = { linkedin: 'LinkedIn', upwork: 'Upwork', x: 'X' };
const LEAD_ENDPOINT = import.meta.env.VITE_LEAD_ENDPOINT || 'https://labs.tmvshot.app/api/lead';

function LiveDot({ className }) {
  const ref = useRef(null);
  const active = useMotion(ref);
  return (
    <span ref={ref} data-motion={active} aria-hidden="true"
      className={`live-dot h-1.5 w-1.5 rounded-full ${className}`} />
  );
}

function AnimatedStat({ value, decimals, suffix }) {
  const ref = useRef(null);
  const [display, setDisplay] = useState(value);
  const animatedRef = useRef(null);
  const active = useMotion(ref);
  useLayoutEffect(() => {
    if (!active || animatedRef.current === value) {
      setDisplay(value);
      return;
    }
    animatedRef.current = value;
    const start = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - start) / 1250);
      setDisplay(value * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, active]);

  const formatted = decimals ? display.toFixed(decimals) : Math.round(display);
  return (
    <span ref={ref} data-motion={active} className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}

function handleMagneticMove(e) {
  if (window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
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
  const [initialLang] = useState(getInitialLang);
  const lang = __EN_ONLY__ ? 'en' : initialLang;
  const [contactOpen, setContactOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [botCat, setBotCat] = useState('all');
  const [openBot, setOpenBot] = useState(null);
  const [selectedCase, setSelectedCase] = useState(null);
  const heroRef = useRef(null);
  const pageMotion = useMotion();
  const heroMotion = useMotion(heroRef) && !selectedCase;
  const caseVideoRef = useRef(null);
  const [heroIdx, setHeroIdx] = useState(0);
  const [consent, setConsent] = useState(false);
  const privacyHref = privacyPath(lang, __EN_ONLY__);
  const [formMsg, setFormMsg] = useState('');
  const [formState, setFormState] = useState('idle');
  const contactRef = useRef(null);
  const progressBarRef = useRef(null);
  const coordReadoutRef = useRef(null);

  const handlePointerCoord = useCallback((x, y) => {
    if (coordReadoutRef.current) {
      coordReadoutRef.current.textContent = `${String(x).padStart(4, '0')} × ${String(y).padStart(4, '0')}`;
    }
  }, []);

  const copy = CONTENT[lang];
  const blogPosts = (blogIndex?.[lang] || []).slice(0, 2);
  const closeCase = useCallback(() => {
    const video = caseVideoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    setSelectedCase(null);
  }, []);
  const activeSocials = Object.entries(CONTACTS.socials).filter(([, url]) => Boolean(url));
  const filteredBots = botCat === 'all' ? copy.bots : copy.bots.filter((b) => b.cat === botCat);

  // Sync html lang and document title
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = copy.title;
    const description = lang === 'en'
      ? 'Battle-tested websites, 24/7 AI bots, and custom CRM systems built by a business operator. Prototype in 3 days, fixed scope, full ownership.'
      : 'TMV Labs: сайты, ИИ-боты и CRM для бизнеса. Реальные системы, проверенные в магазине и сервисе ПроГаджет.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', copy.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:locale"]')?.setAttribute('content', lang === 'en' ? 'en_US' : 'ru_RU');
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', window.location.origin + window.location.pathname);
    document.querySelector('meta[property="og:image"]')?.setAttribute(
      'content', new URL(assetUrl(lang === 'en' ? 'assets/shots/en/tmvhub.jpg' : 'assets/shots/tmvhub.jpg'), window.location.href).href
    );
  }, [lang, copy.title]);

  useLayoutEffect(() => {
    const video = caseVideoRef.current;
    if (selectedCase?.video && video) return watchModalVideo(video);
  }, [selectedCase]);

  useLayoutEffect(() => {
    const sync = () => { document.documentElement.dataset.docHidden = String(document.hidden); };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  // Smooth Lenis scroll
  useLayoutEffect(() => {
    if (!pageMotion) return;
    // Lenis' built-in resize debounce survives destroy(). Use our cancellable frame instead.
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true, autoResize: false });
    let needsResize = false;
    const onResize = () => { needsResize = true; };
    const observer = new ResizeObserver(onResize);
    observer.observe(document.documentElement);
    window.addEventListener('resize', onResize);
    let rafId;
    const raf = (time) => {
      if (needsResize) {
        needsResize = false;
        lenis.resize();
      }
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      lenis.destroy();
      cancelLenisFrames();
    };
  }, [pageMotion]);

  // Reading progress hairline in sticky header
  useLayoutEffect(() => {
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
      if (document.hidden) return;
      if (!pageMotion) updateProgress();
      else if (!rafId) rafId = requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pageMotion]);

  // Calm automatic dissolve cycle for Hero stage (first switch at 6.0s after mosaic reveal, then every 5.5s)
  useLayoutEffect(() => {
    if (!heroMotion || copy.heroSlides.length < 2) return undefined;
    let timerId = 0;
    const scheduleNext = (delayMs) => {
      timerId = window.setTimeout(() => {
        setHeroIdx((prev) => (prev + 1) % copy.heroSlides.length);
        scheduleNext(5500);
      }, delayMs);
    };
    scheduleNext(6000);
    return () => window.clearTimeout(timerId);
  }, [copy.heroSlides.length, lang, heroMotion]);

  // Close overlays on Escape or outside click
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setContactOpen(false);
        setMobileMenuOpen(false);
        closeCase();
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
  }, [closeCase]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formState === 'submitting') return;
    const form = e.currentTarget;
    if (!consent || !form.elements.consent.checked) {
      setFormState('error');
      setFormMsg(copy.consentRequired);
      form.elements.consent.focus();
      return;
    }
    const values = Object.fromEntries(new FormData(form));
    const name = values.name.trim();
    const contact = values.contact.trim();
    const task = values.task.trim();
    const invalidField = [[form.elements.name, name, 1, 120], [form.elements.contact, contact, 2, 160], [form.elements.task, task, 3, 2000]]
      .find(([field, value, min, max]) => value.length < min || value.length > max || !field.checkValidity())?.[0];
    if (invalidField) {
      setFormState('error');
      setFormMsg(copy.formInvalid);
      invalidField.focus();
      invalidField.reportValidity();
      return;
    }
    setFormState('submitting');
    setFormMsg('');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    let shouldTrackForm = false;
    try {
      const response = await fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, contact, task, consent, lang, page: window.location.origin + window.location.pathname, website: values.website || '' }),
        signal: controller.signal,
      });
      if (response.status === 429) {
        setFormState('error');
        setFormMsg(copy.formRateLimit);
        return;
      }
      if (response.status === 504) {
        setFormState('error');
        setFormMsg(copy.formTimeout);
        return;
      }
      const result = await response.json();
      if (result?.error === 'form_blocked' || (values.website && result?.ok === true && !result.id && !result.duplicate)) {
        form.elements.website.value = '';
        setFormState('error');
        setFormMsg(copy.formBlocked);
        return;
      }
      if (result?.error === 'consent_required') {
        setConsent(false);
        setFormState('error');
        setFormMsg(copy.consentRequired);
        form.elements.consent.focus();
        return;
      }
      const confirmed = typeof result?.id === 'string' && result.id.trim() !== '';
      if (!response.ok || result?.ok !== true || (!confirmed && result.duplicate !== true)) throw new Error('Lead delivery failed');
      form.reset();
      setConsent(false);
      setFormState('success');
      setFormMsg(copy.formSuccess);
      shouldTrackForm = confirmed && !result.duplicate;
    } catch (error) {
      setFormState('error');
      setFormMsg(error.name === 'AbortError' ? copy.formTimeout : copy.formError);
      return;
    } finally {
      window.clearTimeout(timeout);
    }
    if (shouldTrackForm) window.reachGoal?.('form');
  };

  return (
    <div className="carto-canvas min-h-screen text-[var(--ink)]">
      <EngineeringFieldCanvas active={heroMotion} onPointerCoord={handlePointerCoord} />
      <div className="relative z-10">
      {/* STUDIO HEADER + LIVE TELEMETRY + SCROLL HAIRLINE */}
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
              <span className="inline-flex items-center gap-1.5 text-[var(--telemetry-muted)] tabular-nums">
                <span>{lang === 'en' ? 'BENCH' : 'СТЕНД'}</span>
                <span ref={coordReadoutRef} className="text-[var(--telemetry-ink)]">0000 × 0000</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <LiveDot className="bg-[var(--accent-on-dark)]" />
                <span>{copy.telemetryRight}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#top"
            aria-label="TMV Labs"
            className="inline-flex items-center gap-2 sm:gap-2.5 shrink-0"
          >
            <TmvLogo className="h-[18px] sm:h-[21px] w-auto text-[var(--ink)]" />
            <span className="h-[17px] sm:h-[19px] w-px bg-[var(--border)]" aria-hidden="true" />
            <span className="font-telemetry text-[10px] sm:text-[11px] font-medium tracking-[0.22em] uppercase text-[var(--ink-soft)] leading-none translate-y-[1px]">LABS</span>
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
                  className="py-2.5 font-editorial text-[22px] text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  {copy.nav[idx]}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* 1. HERO - SLOW DIAGONAL PIECE-BY-PIECE ENTRANCE */}
      <section ref={heroRef} id="top" data-motion={heroMotion} className="overflow-x-clip px-4 sm:px-10 pt-8 pb-14 sm:pt-14 sm:pb-24">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-8 lg:gap-14 items-center">
          <div className="min-w-0">
            <p
              className="hero-mosaic-piece inline-flex items-center gap-2 font-telemetry text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[var(--accent)]"
              style={{ '--hx-off': '-16px', '--hy-off': '-8px', '--m-delay': '140ms', '--h-dur': '1100ms' }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
              <span>{copy.heroKicker}</span>
            </p>
            <h1 className="mt-3 sm:mt-4 font-editorial text-[36px] sm:text-[58px] lg:text-[64px] font-normal leading-[1.05] tracking-[-0.03em] text-[var(--ink)]">
              {copy.hero.split(' ').map((word, wIdx, arr) => (
                <React.Fragment key={`${lang}-${wIdx}`}>
                  <span className="hero-word-mask">
                    <span
                      className="hero-word-inner"
                      style={{ '--w-delay': `${340 + wIdx * 145}ms` }}
                    >
                      {word}
                    </span>
                  </span>
                  {wIdx < arr.length - 1 ? ' ' : ''}
                </React.Fragment>
              ))}
            </h1>
            <div
              className="hero-mosaic-piece mt-5 sm:mt-6 grid grid-cols-1 grid-rows-1 max-w-[520px]"
              style={{ '--hx-off': '-14px', '--hy-off': '18px', '--m-delay': '1120ms', '--h-dur': '1250ms' }}
            >
              {copy.heroSlides.map((slide, idx) => {
                const isActive = idx === heroIdx % copy.heroSlides.length;
                return (
                  <p
                    key={slide.id}
                    aria-hidden={!isActive}
                    className={`col-start-1 row-start-1 text-[17px] sm:text-[20px] leading-[1.52] text-[var(--ink-soft)] transition-opacity ease-in-out ${
                      isActive
                        ? 'opacity-100 duration-[950ms] delay-[280ms] hero-lead-active'
                        : 'opacity-0 duration-[600ms] delay-0 pointer-events-none select-none'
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
              style={{ '--hx-off': '-10px', '--hy-off': '20px', '--m-delay': '1620ms', '--h-dur': '1150ms' }}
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

          <PondexHeroStage active={heroMotion} slides={copy.heroSlides} activeIndex={heroIdx % copy.heroSlides.length} />
        </div>
      </section>

      {/* 2. EDITORIAL STATEMENT */}
      <section className="map-crosshair px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)]">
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

      {/* 3. FEATURED WORK - CLEAN MODULAR STUDIO BOARD + CASE MODAL */}
      <section id="work" className="map-crosshair overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)] scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-12 pb-6 border-b border-[var(--border)]">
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

          <div className="studio-board grid grid-cols-1 md:grid-cols-2">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.cases.map((c) => (
              <div
                key={c.name}
                className="studio-slot bg-[var(--surface)]/65 hover:bg-[var(--surface)]"
              >
                <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                <div
                  onClick={() => setSelectedCase(c)}
                  className="group block w-full h-full p-5 sm:p-7 lg:p-8 text-left cursor-pointer"
                >
                  <SpotlightMedia
                    suspended={Boolean(selectedCase)}
                    pauseLabel={copy.pause}
                    resumeLabel={copy.resume}
                    shot={c.shot}
                    video={c.video}
                    alt={c.name}
                    fallback={{ tag: copy.fallback[0], title: copy.fallback[1], sub: copy.fallback[2] }}
                  />

                  <button type="button" className="mt-4 w-full cursor-pointer text-left" aria-haspopup="dialog">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{c.kind}</span>
                        <span className="h-1 w-1 rounded-full bg-[var(--ink-muted)] inline-block" />
                        <span>{c.res}</span>
                      </div>
                      {c.video && (
                        <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
                          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
                            <path d="M5.5 3.5L12 8l-6.5 4.5v-9Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                          </svg>
                          {lang === 'en' ? 'Demo' : 'Демо'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 font-editorial text-[26px] sm:text-[32px] font-normal tracking-[-0.02em] text-[var(--ink)]">
                      <span className="case-title">
                        <ArrowUpRight className="case-arrow text-[var(--accent)]" aria-hidden="true" />
                        <span className="case-title-text">{c.name}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)] max-w-[540px]">
                      {[c.task, c.did].filter(Boolean).join(' ')}
                    </p>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* PONDEX + Utilities modular strip */}
          <div className="studio-board mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            <div className="studio-slot bg-[var(--surface)]/65">
              <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
              <div className="p-5 sm:p-6">
                <div className="inline-flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--accent)]">
                  <LiveDot className="bg-[var(--accent)]" />
                  <span>{copy.pondexLabel}</span>
                </div>
                <div className="mt-2 font-editorial text-[24px] font-normal text-[var(--ink)]">PONDEX</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)]">{copy.pondex}</p>
              </div>
            </div>
            {copy.tools.map((t) => (
              <div key={t.name} className="studio-slot bg-[var(--surface)]/65">
                <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                <div className="p-5 sm:p-6">
                  <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    {copy.utilityLabel}
                  </div>
                  <div className="mt-2 font-editorial text-[24px] font-normal text-[var(--ink)]">{t.name}</div>
                  <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-soft)]">{t.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 11 BOTS ARCHITECTURAL INDEX - INLINE EXPAND (NO TELEGRAM SPAM) */}
      <section id="bots" className="map-crosshair px-5 sm:px-10 py-16 sm:py-24 border-t border-[var(--border)] scroll-mt-24">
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
                        className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--accent)] hover:text-[var(--ink)]"
                      >
                        {lang === 'en' ? 'Estimate in 30-sec audit' : 'Рассчитать в демо-аудите'}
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
      <div>
        <DemoAudit lang={lang} />
      </div>

      {/* 5. ECONOMICS + PRICES + STEPS */}
      <section id="prices" className="overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="rounded-[22px] bg-[var(--dark-bg)] border border-[var(--dark-border)] text-[var(--dark-ink)] p-8 sm:p-14 mb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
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

          <div>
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
                  className={`grid grid-cols-1 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1.25fr)_165px_150px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.35fr)_175px_156px] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[var(--border)] px-3 sm:px-5 transition-colors ${
                    p.featured
                      ? 'bg-[var(--accent-soft)]'
                      : 'hover:bg-[var(--row-hover)]'
                  }`}
                >
                  <div className="font-editorial text-[22px] sm:text-[24px] font-normal text-[var(--ink)]">
                    {p.title}
                  </div>
                  <div className="text-[15px] text-[var(--ink-soft)]">{p.desc}</div>
                  <div className={`font-editorial text-[22px] sm:text-[26px] font-medium whitespace-nowrap tabular-nums md:text-right ${p.featured ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                    {p.price}
                  </div>
                  <div className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)] whitespace-nowrap tabular-nums md:text-right">
                    {p.term}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Steps (clean modular studio grid) */}
          <div className="studio-board mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.steps.map((s) => (
              <div key={s.short} className="studio-slot bg-[var(--surface)]/65">
                <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                <div className="p-5 sm:p-6">
                  <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  <div className="mt-3 font-editorial text-[21px] font-normal text-[var(--ink)]">
                    {s.short}
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--ink-soft)]">{s.full}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ABOUT & TRUST */}
      <section id="about" className="overflow-x-clip px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] border-t border-[var(--border)] pt-14 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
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

          <div className="studio-board grid grid-cols-1 sm:grid-cols-3 self-end">
            <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
            <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
            {copy.stats.map((st) => (
              <div key={st.label} className="studio-slot bg-[var(--surface)]/65">
                <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                <div className="p-5 sm:p-6">
                  <div className="font-editorial text-[44px] sm:text-[52px] font-normal leading-none tracking-[-0.03em] text-[var(--ink)]">
                    <AnimatedStat value={st.value} decimals={st.decimals} suffix={st.suffix} />
                  </div>
                  <div className="mt-3 text-[13px] font-medium text-[var(--ink-soft)]">{st.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6.5 BLOG PREVIEW */}
      {blogPosts.length > 0 && (
        <section id="blog" className="map-crosshair overflow-x-clip px-5 sm:px-10 py-14 sm:py-20 border-t border-[var(--border)] scroll-mt-24">
          <div className="mx-auto w-full max-w-[1360px]">
            <div className="flex flex-wrap items-end justify-between gap-6 mb-10 pb-6 border-b border-[var(--border)]">
              <div>
                <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span>{copy.blogEyebrow}</span>
                </p>
                <h2 className="font-editorial text-[34px] sm:text-[48px] font-normal leading-[1.06] tracking-[-0.028em] text-[var(--ink)]">
                  {copy.blogTitle}
                </h2>
              </div>
              <div className="flex flex-col sm:items-end gap-3 max-w-[440px]">
                <p className="text-[15px] leading-relaxed text-[var(--ink-soft)] sm:text-right">
                  {copy.blogSub}
                </p>
                <a
                  href="./blog/"
                  className="inline-flex items-center gap-1.5 font-telemetry text-[11px] uppercase tracking-[0.1em] text-[var(--accent)] hover:text-[var(--ink)]"
                >
                  <span>{copy.blogAll}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="studio-board grid grid-cols-1 md:grid-cols-2">
              <span className="board-cross -top-[6px] -right-[4px]" aria-hidden="true">+</span>
              <span className="board-cross -bottom-[6px] -left-[4px]" aria-hidden="true">+</span>
              <span className="board-cross -bottom-[6px] -right-[4px]" aria-hidden="true">+</span>
              {blogPosts.map((post) => (
                <article key={post.slug} className="studio-slot bg-[var(--surface)]/65 hover:bg-[var(--surface)]">
                  <span className="board-cross -top-[6px] -left-[4px]" aria-hidden="true">+</span>
                  <a href={`./blog/${post.slug}/`} className="group flex flex-col justify-between h-full p-6 sm:p-8 gap-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        <span className="text-[var(--accent)]">{post.category}</span>
                        <span className="h-1 w-1 rounded-full bg-[var(--ink-muted)] inline-block" />
                        <span>{post.readingTime} {copy.blogMin}</span>
                      </div>
                      <h3 className="mt-3 font-editorial text-[24px] sm:text-[28px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                        {post.title}
                      </h3>
                      <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
                        {post.tldr}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink)] group-hover:text-[var(--accent)]">
                      <span>{copy.blogRead}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. FINAL CONTACT + FOOTER */}
      <section id="contact" className="px-5 sm:px-10 pt-6 pb-12 scroll-mt-24">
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
                className="font-telemetry text-[12px] opacity-75 hover:opacity-100 hover:text-[var(--accent-on-dark)]"
              >
                {CONTACTS.email}
              </a>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="grid min-w-0 gap-4 ym-disable-keys">
            <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" hidden data-lpignore="true" data-1p-ignore="true" />
            <input
              name="name"
              required
              maxLength={120}
              autoComplete="name"
              readOnly={formState === 'submitting'}
              placeholder={copy.placeholders[0]}
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <input
              name="contact"
              required
              minLength={2}
              maxLength={160}
              autoComplete="tel"
              readOnly={formState === 'submitting'}
              placeholder={copy.placeholders[1]}
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <textarea
              name="task"
              required
              minLength={3}
              maxLength={2000}
              rows={3}
              readOnly={formState === 'submitting'}
              placeholder={copy.placeholders[2]}
              className="w-full rounded-xl border border-[var(--dark-border)] bg-[var(--dark-surface)] px-4 py-3.5 text-[16px] text-[var(--dark-ink)] placeholder:opacity-45 outline-none focus:border-[var(--accent-on-dark)]"
            />
            <div className="text-[14px] leading-relaxed">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                <input
                  type="checkbox" name="consent" required autoComplete="off"
                  checked={consent} onChange={(event) => {
                    setConsent(event.target.checked);
                    if (formMsg === copy.consentRequired) setFormMsg('');
                  }}
                  aria-describedby={formMsg === copy.consentRequired ? 'lead-status' : undefined}
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--accent)]"
                />
                {copy.consent}
              </label>
              <a href={privacyHref} target="_blank" rel="noopener noreferrer"
                className="ml-8 inline-flex min-h-11 items-center text-[var(--accent-on-dark)] hover:text-white">
                {copy.privacy}
              </a>
            </div>
            <button
              type="submit"
              disabled={formState === 'submitting'}
              onPointerMove={handleMagneticMove}
              onPointerLeave={handleMagneticLeave}
              className="editorial-btn w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-3.5 text-[14px] font-semibold text-white cursor-pointer disabled:cursor-wait disabled:opacity-70"
            >
              {formState === 'submitting' ? copy.sending : copy.send}
            </button>
            {formMsg && (
              <p className={`text-[13px] ${formState === 'success' ? 'text-emerald-300' : 'text-[var(--accent-on-dark)]'}`} id="lead-status" role="status" aria-live="polite">
                {formMsg}
              </p>
            )}
          </form>
        </div>

        <footer className="mx-auto w-full max-w-[1360px] mt-8 flex flex-wrap items-center justify-between gap-4 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-2.5">
            <TmvLogo className="h-[13px] w-auto text-[var(--ink)]" />
            <span>{copy.footerName}</span>
          </span>
          <a href="./blog/" className="hover:text-[var(--ink)]">
            {copy.footerBlog.toUpperCase()}
          </a>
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
          <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 font-sans text-[13px] normal-case tracking-normal">
            <span>{copy.operator}<br />{copy.registration}</span>
            <a href={privacyHref} className="text-[var(--accent)] hover:text-[var(--ink)]">{copy.privacy}</a>
            <button type="button" data-cookie-settings className="min-h-11 cursor-pointer text-[var(--accent)] hover:text-[var(--ink)]">
              {copy.cookies}
            </button>
          </div>
        </footer>
      </section>

      {/* CASE DETAIL MODAL (Replaces unexpected Telegram redirect on project cards) */}
      {selectedCase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedCase.name}
          onClick={closeCase}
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
                onClick={closeCase}
                aria-label={copy.close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {selectedCase.video ? (
                <video
                  ref={caseVideoRef}
                  src={assetUrl(selectedCase.video)}
                  poster={selectedCase.shot ? assetUrl(selectedCase.shot) : undefined}
                  playsInline
                  controls
                  preload="metadata"
                  className="w-full aspect-video object-contain rounded-[14px] border border-[var(--border)] bg-black"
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
                  onClick={closeCase}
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
