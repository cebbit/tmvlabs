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

export default function App() {
  const [lang, setLang] = useState(getInitialLang);
  const [contactOpen, setContactOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [botCat, setBotCat] = useState('all');
  const [heroIdx, setHeroIdx] = useState(0);
  const [formMsg, setFormMsg] = useState('');
  const contactRef = useRef(null);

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
    if (reduce) return;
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

  // Calm automatic cycle for PONDEX Hero wave (no pause buttons, no dot controls)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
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
    <div className="min-h-screen bg-[#f5f2eb] text-[#1c1b18]">
      {/* PONDEX EDITORIAL HEADER + TELEMETRY */}
      <header className="sticky top-0 z-50 bg-[#f5f2eb]/92 backdrop-blur-md border-b border-[#1c1b18]/12">
        <div className="hidden md:block border-b border-[#1c1b18]/10">
          <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-10 h-8 flex items-center justify-between font-telemetry text-[11px] tracking-[0.05em] text-[#77736b]">
            <div className="flex items-center gap-6">
              {copy.telemetry.map(([k, v]) => (
                <span key={k}>
                  <span>{k}</span>
                  <strong className="ml-1.5 font-medium text-[#1c1b18]">{v}</strong>
                </span>
              ))}
            </div>
            <span>{copy.telemetryRight}</span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#top"
            className="font-[var(--font-sans)] text-[15px] sm:text-[18px] font-bold tracking-[0.08em] sm:tracking-[0.1em] uppercase text-[#1c1b18] shrink-0"
          >
            TMV LABS
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-[14px] font-medium text-[#514e47]" aria-label={copy.menu}>
            {NAV_HREFS.map((href, idx) => (
              <a
                key={href}
                href={href}
                className="hover:text-[#1c1b18] transition-colors"
              >
                {copy.nav[idx]}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Compact RU / EN switcher */}
            <div
              className="inline-flex items-center rounded-full border border-[#1c1b18]/14 bg-[#ece9e1]/80 p-0.5 font-telemetry text-[11px] font-medium uppercase"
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
                      ? 'bg-[#1c1b18] text-[#f5f2eb]'
                      : 'text-[#514e47] hover:text-[#1c1b18]'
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
                aria-expanded={contactOpen}
                aria-haspopup="menu"
                className="editorial-btn inline-flex items-center gap-1.5 rounded-full bg-[#1c1b18] px-3.5 sm:px-5 py-2 sm:py-2.5 text-[12px] sm:text-[13px] font-medium text-[#f5f2eb] hover:bg-[#1c425c] cursor-pointer"
              >
                <span>{copy.headerCta}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${contactOpen ? 'rotate-180' : ''}`} />
              </button>

              {contactOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#1c1b18]/14 bg-[#f5f2eb] p-2 shadow-[0_18px_40px_rgba(28,27,24,0.16)]"
                >
                  <a
                    role="menuitem"
                    href={CONTACTS.tg}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#1c1b18] hover:bg-[#ece9e1]"
                  >
                    <span>{copy.contactTg}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#77736b]" />
                  </a>
                  <a
                    role="menuitem"
                    href={`mailto:${CONTACTS.email}`}
                    onClick={() => setContactOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#1c1b18] hover:bg-[#ece9e1]"
                  >
                    <span>{copy.contactEmail}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#77736b]" />
                  </a>
                  {activeSocials.map(([key, url]) => (
                    <a
                      key={key}
                      role="menuitem"
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setContactOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium text-[#1c1b18] hover:bg-[#ece9e1]"
                    >
                      <span>{SOCIAL_LABELS[key]}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#77736b]" />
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
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-full border border-[#1c1b18]/14 bg-[#ece9e1] text-[#1c1b18] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-[#1c1b18]/10 bg-[#f5f2eb] px-5 py-4" aria-label={copy.menu}>
            <div className="grid gap-1">
              {NAV_HREFS.map((href, idx) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 font-editorial text-[22px] text-[#1c1b18] border-b border-[#1c1b18]/8 last:border-b-0"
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
            <p className="font-telemetry text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#a7531b]">
              {copy.heroKicker}
            </p>
            <h1 className="mt-3 sm:mt-4 font-editorial text-[36px] sm:text-[58px] lg:text-[64px] font-normal leading-[1.04] tracking-[-0.03em] text-[#1c1b18]">
              {copy.hero}
            </h1>
            <div className="mt-5 sm:mt-6 grid grid-cols-1 grid-rows-1 max-w-[520px]">
              {copy.heroSlides.map((slide, idx) => {
                const isActive = idx === heroIdx % copy.heroSlides.length;
                return (
                  <p
                    key={slide.id}
                    aria-hidden={!isActive}
                    className={`col-start-1 row-start-1 text-[17px] sm:text-[20px] leading-[1.52] text-[#514e47] transition-opacity duration-[2000ms] ease-in-out ${
                      isActive ? 'opacity-100' : 'opacity-0 pointer-events-none select-none'
                    }`}
                  >
                    {slide.leadBefore}
                    <mark className="editorial-mark" data-tone={slide.tone}>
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
                className="editorial-btn inline-flex items-center justify-center rounded-full bg-[#1c1b18] px-7 py-3.5 text-[14px] font-medium text-[#f5f2eb] hover:bg-[#1c425c]"
              >
                {copy.heroCta}
              </a>
              <span className="font-telemetry text-[11px] tracking-[0.04em] text-[#77736b]">
                {copy.heroMeta}
              </span>
            </div>
          </div>

          <PondexHeroStage slides={copy.heroSlides} activeIndex={heroIdx} />
        </div>
      </section>

      {/* 2. EDITORIAL STATEMENT */}
      <section className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#1c1b18]/12">
        <div className="mx-auto w-full max-w-[1360px] grid grid-cols-1 lg:grid-cols-[1.18fr_0.82fr] gap-10 lg:gap-16 items-end">
          <h2 className="font-editorial text-[34px] sm:text-[50px] lg:text-[58px] font-normal leading-[1.06] tracking-[-0.028em] text-[#1c1b18]">
            {copy.statementTitle}
          </h2>
          <div className="space-y-4">
            <p className="text-[17px] sm:text-[18px] leading-[1.6] text-[#514e47]">
              {copy.statementBody}
            </p>
            <p className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#77736b]">
              {copy.statementMeta}
            </p>
          </div>
        </div>
      </section>

      {/* 3. FEATURED WORK WITH CURSOR COLOR SPOTLIGHT */}
      <section id="work" className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#1c1b18]/12 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-12 pb-6 border-b border-[#1c1b18]/12">
            <div>
              <p className="font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#a7531b] mb-2">
                {copy.workEyebrow}
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#1c1b18]">
                {copy.workTitle}
              </h2>
            </div>
            <p className="max-w-[400px] text-[15px] leading-relaxed text-[#514e47]">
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
                  <div className="flex items-center gap-2 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#77736b]">
                    <span>{c.kind}</span>
                    <span className="h-1 w-1 rounded-full bg-[#77736b] inline-block" />
                    <span>{c.res}</span>
                  </div>
                  <div className="mt-1.5 font-editorial text-[26px] sm:text-[32px] font-normal tracking-[-0.02em] text-[#1c1b18]">
                    <span className="case-title">
                      <span className="case-arrow text-[#1c425c]">→</span>
                      <span>{c.name}</span>
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] leading-relaxed text-[#514e47] max-w-[540px]">
                    {[c.task, c.did].filter(Boolean).join(' ')}
                  </p>
                </div>
              </a>
            ))}
          </div>

          {/* PONDEX + Utilities strip */}
          <div className="mt-16 pt-10 border-t border-[#1c1b18]/12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#a7531b]">
                {copy.pondexLabel}
              </div>
              <div className="mt-2 font-editorial text-[24px] font-normal text-[#1c1b18]">PONDEX</div>
              <p className="mt-1 text-[14px] leading-relaxed text-[#514e47]">{copy.pondex}</p>
            </div>
            {copy.tools.map((t) => (
              <div key={t.name}>
                <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] text-[#77736b]">
                  {copy.utilityLabel}
                </div>
                <div className="mt-2 font-editorial text-[24px] font-normal text-[#1c1b18]">{t.name}</div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#514e47]">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 11 BOTS EDITORIAL INDEX (zero decorative 01/02 numbers per maxim-design) */}
      <section id="bots" className="px-5 sm:px-10 py-16 sm:py-24 border-t border-[#1c1b18]/12 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#a7531b] mb-2">
                {copy.botsEyebrow}
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#1c1b18]">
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
                      ? 'bg-[#1c1b18] text-[#f5f2eb]'
                      : 'bg-[#ece9e1] text-[#514e47] hover:bg-white hover:text-[#1c1b18]'
                  }`}
                >
                  {copy.tabs[idx]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#1c1b18]/14">
            {filteredBots.map((b) => (
              <a
                key={b.title}
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                className="group grid grid-cols-1 md:grid-cols-[1.15fr_1.45fr_auto] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[#1c1b18]/12 transition-colors hover:bg-[#ece9e1]/65 px-2 sm:px-4"
              >
                <span className="flex items-center gap-3 font-editorial text-[22px] sm:text-[25px] font-normal tracking-[-0.015em] text-[#1c1b18] group-hover:text-[#1c425c] transition-colors">
                  <span className="h-1 w-1 rounded-full bg-[#a7531b] shrink-0" />
                  <span>{b.title}</span>
                </span>
                <span className="text-[15px] text-[#514e47]">{b.text}</span>
                <span className="inline-flex items-center gap-1.5 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#77736b] group-hover:text-[#1c425c]">
                  {b.tag}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 4.5 DEMO AUDIT */}
      <DemoAudit lang={lang} />

      {/* 5. ECONOMICS + PRICES + STEPS */}
      <section id="prices" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px]">
          <div className="rounded-[22px] bg-[#1c1b18] text-[#f5f2eb] p-8 sm:p-14 mb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="font-telemetry text-[11px] uppercase tracking-[0.12em] text-[#d0dde8] mb-3">
                {copy.econEyebrow}
              </p>
              <h2 className="font-editorial text-[32px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em]">
                {copy.econTitle}
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-[#f5f2eb]/70">
                {copy.econSub}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 lg:justify-end">
              <div className="rounded-2xl bg-[#f5f2eb]/6 border border-[#f5f2eb]/12 p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider text-[#f5f2eb]/55">
                  {copy.econCards[0][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[0][1]}
                </div>
                <div className="mt-1 text-[13px] text-[#f5f2eb]/60">{copy.econCards[0][2]}</div>
              </div>
              <div className="rounded-2xl bg-[#1c425c] p-6 flex-1">
                <div className="font-telemetry text-[11px] uppercase tracking-wider text-[#f5f2eb]/80">
                  {copy.econCards[1][0]}
                </div>
                <div className="mt-3 font-editorial text-[32px] font-normal">
                  {copy.econCards[1][1]}
                </div>
                <div className="mt-1 text-[13px] text-[#f5f2eb]/85">{copy.econCards[1][2]}</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#a7531b] mb-2">
                {copy.pricesEyebrow}
              </p>
              <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.04] tracking-[-0.028em] text-[#1c1b18]">
                {copy.pricesTitle}
              </h2>
            </div>
            <p className="max-w-[390px] text-[15px] text-[#514e47]">{copy.pricesSub}</p>
          </div>

          <div className="border-t border-[#1c1b18]/14">
            {copy.prices.map((p) => (
              <div
                key={p.title}
                className={`grid grid-cols-1 md:grid-cols-[1.2fr_1.3fr_auto_auto] gap-2.5 md:gap-8 items-baseline py-5 border-b border-[#1c1b18]/12 px-2 sm:px-4 ${
                  p.featured ? 'bg-[#d0dde8]/35' : ''
                }`}
              >
                <div className="font-editorial text-[22px] sm:text-[24px] font-normal text-[#1c1b18]">
                  {p.title}
                </div>
                <div className="text-[15px] text-[#514e47]">{p.desc}</div>
                <div className="font-editorial text-[22px] sm:text-[26px] font-medium text-[#1c425c] whitespace-nowrap">
                  {p.price}
                </div>
                <div className="font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#77736b] whitespace-nowrap">
                  {p.term}
                </div>
              </div>
            ))}
          </div>

          {/* 5 Steps (clean typography, zero decorative 01/02 numbers) */}
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 pt-10 border-t border-[#1c1b18]/12">
            {copy.steps.map((s) => (
              <div key={s.short}>
                <div className="h-1.5 w-1.5 rounded-full bg-[#a7531b]" />
                <div className="mt-3 font-editorial text-[21px] font-normal text-[#1c1b18]">
                  {s.short}
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-[#514e47]">{s.full}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ABOUT & TRUST */}
      <section id="about" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] border-t border-[#1c1b18]/14 pt-14 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <p className="font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[#a7531b] mb-3">
              {copy.aboutEyebrow}
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[46px] font-normal leading-[1.08] tracking-[-0.025em] text-[#1c1b18]">
              {copy.aboutTitle}
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-[#514e47]">{copy.aboutBody}</p>
            <p className="mt-4 text-[13px] text-[#77736b]">{copy.aboutDisclaimer}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 self-end">
            {copy.stats.map((st) => (
              <div key={st.label} className="border-t border-[#1c1b18]/20 pt-5">
                <div className="font-editorial text-[44px] sm:text-[52px] font-normal leading-none tracking-[-0.03em] text-[#1c425c]">
                  {st.decimals ? st.value.toFixed(st.decimals) : st.value}
                  {st.suffix}
                </div>
                <div className="mt-3 text-[13px] font-medium text-[#514e47]">{st.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FINAL CONTACT + FOOTER */}
      <section id="contact" className="px-5 sm:px-10 pt-6 pb-12 scroll-mt-24">
        <div className="mx-auto w-full max-w-[1360px] rounded-[22px] bg-[#1c1b18] text-[#f5f2eb] p-8 sm:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div>
            <p className="font-telemetry text-[11px] uppercase tracking-[0.12em] text-[#d0dde8] mb-4">
              {copy.contactEyebrow}
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[52px] font-normal leading-[1.06] tracking-[-0.028em]">
              {copy.contactTitle}
            </h2>
            <p className="mt-5 max-w-[460px] text-[16px] leading-relaxed text-[#f5f2eb]/72">
              {copy.contactSub}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href={CONTACTS.tg}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-btn inline-flex items-center gap-2.5 rounded-full bg-[#f5f2eb] px-7 py-3.5 text-[14px] font-semibold text-[#1c1b18] hover:bg-white"
              >
                {copy.contactCta}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${CONTACTS.email}`}
                className="font-telemetry text-[12px] text-[#f5f2eb]/75 hover:text-[#f5f2eb] underline underline-offset-4"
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
              className="w-full rounded-xl border border-[#f5f2eb]/16 bg-[#f5f2eb]/6 px-4 py-3.5 text-[16px] text-[#f5f2eb] placeholder:text-[#f5f2eb]/42 outline-none focus:border-[#d0dde8]"
            />
            <input
              name="contact"
              required
              autoComplete="tel"
              placeholder={copy.placeholders[1]}
              className="w-full rounded-xl border border-[#f5f2eb]/16 bg-[#f5f2eb]/6 px-4 py-3.5 text-[16px] text-[#f5f2eb] placeholder:text-[#f5f2eb]/42 outline-none focus:border-[#d0dde8]"
            />
            <textarea
              name="task"
              required
              rows={3}
              placeholder={copy.placeholders[2]}
              className="w-full rounded-xl border border-[#f5f2eb]/16 bg-[#f5f2eb]/6 px-4 py-3.5 text-[16px] text-[#f5f2eb] placeholder:text-[#f5f2eb]/42 outline-none focus:border-[#d0dde8]"
            />
            <button
              type="submit"
              className="editorial-btn w-full rounded-full bg-[#1c425c] hover:bg-[#255575] py-3.5 text-[14px] font-semibold text-[#f5f2eb] cursor-pointer"
            >
              {copy.send}
            </button>
            {formMsg && (
              <p className="text-[13px] text-[#d0dde8]" role="status" aria-live="polite">
                {formMsg}
              </p>
            )}
          </form>
        </div>

        <footer className="mx-auto w-full max-w-[1360px] mt-8 flex flex-wrap items-center justify-between gap-4 font-telemetry text-[11px] uppercase tracking-[0.08em] text-[#77736b]">
          <span>{copy.footerName}</span>
          <a href={CONTACTS.tg} target="_blank" rel="noopener noreferrer" className="hover:text-[#1c1b18]">
            TELEGRAM {CONTACTS.tgHandle.toUpperCase()}
          </a>
          <a href={`mailto:${CONTACTS.email}`} className="hover:text-[#1c1b18]">
            {CONTACTS.email.toUpperCase()}
          </a>
          {activeSocials.map(([key, url]) => (
            <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="hover:text-[#1c1b18]">
              {SOCIAL_LABELS[key].toUpperCase()}
            </a>
          ))}
          <span>© 2026</span>
        </footer>
      </section>
    </div>
  );
}
