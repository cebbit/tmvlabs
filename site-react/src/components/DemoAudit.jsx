import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, Copy, Check, RotateCcw } from 'lucide-react';
import { canAnimate, subscribeMotion } from '../motion';

const NICHES = [
  { id: 'shop', label: 'Магазин / розница' },
  { id: 'service', label: 'Сервис / автосервис' },
  { id: 'salon', label: 'Услуги / салон / студия' },
  { id: 'mp', label: 'Селлер WB / Ozon' },
  { id: 'other', label: 'Другой малый бизнес' },
];

const PAINS = [
  { id: 'night', label: 'Ночные заявки и медленный ответ' },
  { id: 'prices', label: 'Ручное обновление прайсов и Авито' },
  { id: 'booking', label: 'Запись, статусы заказов и отзывы' },
  { id: 'crm', label: 'Хаос в заявках и нет мини-CRM' },
  { id: 'max_tg', label: 'Нужен бот в MAX + Telegram' },
];

const VOLUMES = [
  { id: 'low', label: 'До 10 обращений в день', daily: 7 },
  { id: 'mid', label: '10-50 обращений в день', daily: 25 },
  { id: 'high', label: '50+ обращений в день', daily: 65 },
];

const EN_NICHES = [
  { id: 'shop', label: 'Retail store' }, { id: 'service', label: 'Repair or service business' },
  { id: 'salon', label: 'Local services or studio' }, { id: 'mp', label: 'Marketplace seller' },
  { id: 'other', label: 'Other small business' },
];
const EN_PAINS = [
  { id: 'night', label: 'After-hours leads and slow replies' },
  { id: 'prices', label: 'Manual catalog and price updates' },
  { id: 'booking', label: 'Bookings, order updates, and reviews' },
  { id: 'crm', label: 'Scattered leads and no CRM' },
  { id: 'max_tg', label: 'Messages spread across channels' },
];
const EN_VOLUMES = [
  { id: 'low', label: 'Under 10 inquiries a day', daily: 7 },
  { id: 'mid', label: '10-50 inquiries a day', daily: 25 },
  { id: 'high', label: '50+ inquiries a day', daily: 65 },
];
const AUDIT_UI = {
  ru: {
    eyebrow: 'Демо-аудит за 30 секунд', title: 'Какой бот окупится у тебя быстрее', intro: 'Выбери 3 пункта: сразу получишь формат бота, честный расчёт экономии часов, вилку цены и готовый бриф для разбора.',
    step: 'Шаг', reset: 'Начать заново', questions: ['1. Какая у тебя ниша?', '2. Где сейчас больше всего рутины или потерь?', '3. Сколько примерно обращений или заявок в день?'], recommendation: 'Рекомендация под твои вводные', savings: 'Ориентир экономии', budget: 'Бюджет и срок', time: 'Срок', plan: 'План запуска (3 шага)', cta: 'Обсудить с Максимом в Telegram', copied: 'Бриф скопирован', copy: 'Скопировать бриф для чата Авито', hours: 'ч/мес',
  },
  en: {
    eyebrow: '30-second workflow audit', title: 'Which automation fits your business?', intro: 'Pick three answers to get a suggested solution, an illustrative time-saving estimate, a starting budget, and a brief to share.',
    step: 'Step', reset: 'Start over', questions: ['1. What kind of business do you run?', '2. Where do you lose the most time or leads?', '3. Roughly how many inquiries arrive each day?'], recommendation: 'Suggested approach', savings: 'Illustrative time savings', budget: 'Budget and timeline', time: 'Timeline', plan: 'Launch plan (3 steps)', cta: 'Discuss on Telegram', copied: 'Brief copied', copy: 'Copy brief for Upwork / LinkedIn', hours: 'hrs/mo',
  },
};
function computeEnAudit(nicheId, painId, volumeId) {
  const niche = EN_NICHES.find((n) => n.id === nicheId);
  const pain = EN_PAINS.find((p) => p.id === painId);
  const volume = EN_VOLUMES.find((v) => v.id === volumeId);
  if (!niche || !pain || !volume) return null;
  const solutions = {
    night: ['24/7 AI support and lead bot', 'from $1,000', '3-5 days', 'Give the bot your FAQs, prices, and lead criteria.', 'Connect the chat to Telegram or email alerts.', 'Escalate complex requests to a person.'],
    prices: ['AI agent with catalog and price sync', 'from $1,800', 'Scope on call', 'Connect supplier feeds or your existing catalog.', 'Set margin rules and anomaly checks.', 'Sync prices and send a daily summary.'],
    booking: ['Online booking and order-status bot', 'from $1,000', '3-5 days', 'Set up service options and available slots.', 'Connect order status and appointment reminders.', 'Route questions that need a person to your team.'],
    crm: ['Custom CRM and lead workflow', 'from $2,500', '2-4 weeks', 'Map your lead sources and order stages.', 'Build one workspace for the team.', 'Add alerts and a manager dashboard.'],
    max_tg: ['Unified messaging and lead capture', 'from $1,800', 'Scope on call', 'Map the channels your customers use.', 'Bring leads into one tracked pipeline.', 'Route each inquiry to the right team member.'],
  };
  const key = volumeId === 'high' && painId === 'night' ? 'crm' : painId;
  const [offerTitle, budget, timeline, ...steps] = solutions[key];
  const mins = key === 'prices' ? (volumeId === 'low' ? 45 : volumeId === 'mid' ? 90 : 150) : key === 'booking' || key === 'crm' ? volume.daily * 5 : volume.daily * 4;
  const savedHours = Math.round(mins * 26 / 60);
  const formula = `${Math.round(mins)} min/day x 26 working days. Estimate only; actual results depend on your workflow.`;
  const proof = 'Based on workflows running in my own retail and repair business. Final scope and results depend on your systems.';
  const brief = [
    'Hi Maxim, I completed the TMV Labs workflow audit:',
    `- Business: ${niche.label}`, `- Main bottleneck: ${pain.label}`, `- Daily inquiries: ${volume.label}`,
    `- Suggested solution: ${offerTitle}`, `- Starting budget: ${budget}`, `- Timeline: ${timeline}`,
    'Could we discuss the scope and a fixed estimate?',
  ].join('\n');
  return { niche: niche.label, pain: pain.label, volume: volume.label, offerTitle, budget, timeline, savedHours, formula, proof, steps, brief, tgUrl: `https://t.me/cebbit?text=${encodeURIComponent(brief)}` };
}

function computeAudit(nicheId, painId, volumeId) {
  const niche = NICHES.find((n) => n.id === nicheId);
  const pain = PAINS.find((p) => p.id === painId);
  const volume = VOLUMES.find((v) => v.id === volumeId);
  if (!niche || !pain || !volume) return null;

  let offerTitle = 'ИИ-бот для Авито, Telegram и MAX: ответы клиентам 24/7';
  let proof = 'Каждый день работает в магазине и сервисе ПроГаджет: ночные заявки не уходят конкурентам.';
  let budget = 'от 4 880 ₽ за прототип, запуск от 19 880 ₽';
  let timeline = 'прототип 1-2 дня, запуск 3-5 дней';
  let savedHours = Math.max(8, Math.round((volume.daily * 4 * 26) / 60));
  let formula = `${volume.daily} обращений/день x 4 мин на первичный ответ x 26 дней`;
  let steps = [
    'Загружаем твой прайс, условия, адрес и частые вопросы клиентов.',
    'Настраиваем мгновенный черновик ответа и уведомление тебе в Telegram.',
    'Сложные и спорные вопросы бот не выдумывает, а переводит на человека.',
  ];

  if (painId === 'prices') {
    const mins = volumeId === 'low' ? 45 : volumeId === 'mid' ? 90 : 150;
    offerTitle = 'Автообновление цен на Авито и сайте из прайса поставщика';
    proof = 'Работает каждый час в магазине ПроГаджет по API Авито с защитой от ошибок в прайсе.';
    budget = 'от 24 880 ₽';
    timeline = 'от 5 дней';
    savedHours = Math.round((mins * 26) / 60);
    formula = `~${mins} мин/день ручной сверки цен x 26 рабочих дней`;
    steps = [
      'Подключаем прайс поставщика (Excel, Google Таблицы, Telegram или API).',
      'Настраиваем формулу наценки, округление и защиту от аномалий.',
      'Включаем автообновление цен и утреннюю сводку в Telegram.',
    ];
  } else if (painId === 'max_tg') {
    offerTitle = 'Связка чат-ботов для MAX и Telegram в одном окне';
    proof = 'Работает вживую в ПроГаджет: заявки из MAX и Telegram падают в единый чат без потерь.';
    budget = 'от 19 880 ₽ (с ИИ от 44 880 ₽)';
    timeline = '3-5 дней';
    savedHours = Math.max(8, Math.round((volume.daily * 4 * 26) / 60));
    formula = `${volume.daily} обращений/день x 4 мин на типовой ответ x 26 дней`;
    steps = [
      'Собираем каталог, ответы по прайсу и приём заявок для MAX и Telegram.',
      'Настраиваем единый чат сотрудников со статусами заявок.',
      'Передаём сервер, код и все доступы на тебя.',
    ];
  } else if (painId === 'booking' || (painId === 'night' && (nicheId === 'service' || nicheId === 'salon') && volumeId !== 'high')) {
    offerTitle = 'Бот для сервиса и записи: прайс, статусы и умные отзывы';
    proof = 'Опыт собственного сервисного центра и CRM (TMV Hub): клиенты сами видят цену и статус.';
    budget = 'от 19 880 ₽ (с ИИ и базой от 44 880 ₽)';
    timeline = '3-5 дней';
    savedHours = Math.max(10, Math.round((volume.daily * 5 * 26) / 60));
    formula = `${volume.daily} обращений/день x 5 мин на расчёт и запись x 26 дней`;
    steps = [
      'Загружаем прайс-калькулятор по услугам и слоты онлайн-записи.',
      'Подключаем напоминания о визите и проверку статуса заказа.',
      'Включаем сбор отзывов: 5 баллов на Яндекс и 2ГИС, негатив лично владельцу.',
    ];
  } else if (painId === 'crm' || volumeId === 'high') {
    offerTitle = 'Комплексная система: ИИ-бот + прайсы + мини-CRM + сводка владельцу';
    proof = 'Аналогичная система работает в ПроГаджет: приём заявок, учёт и утренняя сводка в Telegram.';
    budget = 'от 44 880 ₽ (прототип от 4 880 ₽)';
    timeline = 'от 7 дней';
    savedHours = Math.max(18, Math.round((volume.daily * 5 * 26) / 60));
    formula = `${volume.daily} обращений/день x 5 мин на обработку и учёт x 26 дней`;
    steps = [
      'Объединяем заявки с сайта, Авито, Telegram и MAX в единый поток.',
      'Настраиваем ИИ-помощника по прайсу и лёгкую мини-CRM по заказам.',
      'Запускаем утреннюю сводку владельцу с кнопками согласования в Telegram.',
    ];
  }

  const brief = [
    'Привет! Прошёл демо-аудит TMV Labs:',
    `- Ниша: ${niche.label}`,
    `- Главная боль: ${pain.label}`,
    `- Объём: ${volume.label}`,
    `- Подходящий формат: ${offerTitle} (${budget}, ${timeline})`,
    'Хочу разобрать схему под мой бизнес.',
  ].join('\n');

  return {
    niche: niche.label,
    pain: pain.label,
    volume: volume.label,
    offerTitle,
    proof,
    budget,
    timeline,
    savedHours,
    formula,
    steps,
    brief,
    tgUrl: `https://t.me/cebbit?text=${encodeURIComponent(brief)}`,
  };
}

export function DemoAudit({ lang: pageLang = 'ru' }) {
  const lang = __EN_ONLY__ ? 'en' : pageLang;
  const ui = __EN_ONLY__ ? AUDIT_UI.en : AUDIT_UI[lang];
  const niches = lang === 'en' ? EN_NICHES : NICHES;
  const pains = lang === 'en' ? EN_PAINS : PAINS;
  const volumes = lang === 'en' ? EN_VOLUMES : VOLUMES;
  const [niche, setNiche] = useState(null);
  const [pain, setPain] = useState(null);
  const [volume, setVolume] = useState(null);
  const [copied, setCopied] = useState(false);
  const sectionRef = useRef(null);
  const [active, setActive] = useState(false);
  const inView = useRef(!window.IntersectionObserver);
  const copyTimer = useRef(null);
  const copyVersion = useRef(0);
  const canTimeFeedback = useCallback(() => inView.current && canAnimate(), []);

  const cancelCopyFeedback = useCallback(() => {
    // Invalidate clipboard writes that may resolve after leaving the audit.
    copyVersion.current++;
    window.clearTimeout(copyTimer.current);
    copyTimer.current = null;
  }, []);

  useLayoutEffect(() => {
    const syncMotion = (reset = false) => {
      const enabled = canTimeFeedback();
      setActive(enabled);
      if (reset || !enabled) {
        cancelCopyFeedback();
        setCopied(false);
      }
    };
    const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
      inView.current = entries[entries.length - 1].isIntersecting;
      syncMotion();
    });
    observer?.observe(sectionRef.current);
    syncMotion();
    const unsubscribe = subscribeMotion(() => syncMotion(true));
    return () => {
      observer?.disconnect();
      unsubscribe();
      cancelCopyFeedback();
    };
  }, [cancelCopyFeedback, canTimeFeedback]);

  const result = lang === 'en' ? computeEnAudit(niche, pain, volume) : computeAudit(niche, pain, volume);
  const step = !niche ? 1 : !pain ? 2 : !volume ? 3 : 4;

  const reset = () => {
    cancelCopyFeedback();
    setNiche(null);
    setPain(null);
    setVolume(null);
    setCopied(false);
  };

  const copyBrief = async () => {
    if (!result) return;
    const timed = canTimeFeedback();
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(result.brief);
      if (version !== copyVersion.current || document.hidden || !inView.current) return;
      window.clearTimeout(copyTimer.current);
      setCopied(true);
      if (!timed || !canTimeFeedback()) return;
      copyTimer.current = window.setTimeout(() => {
        copyTimer.current = null;
        setCopied(false);
      }, 2500);
    } catch {}
  };

  return (
    <section ref={sectionRef} data-motion={active} id="demo-audit" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-24">
      <div className="mx-auto w-full max-w-[1360px]">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p className="inline-flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)] mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span>{ui.eyebrow}</span>
            </p>
            <h2 className="font-editorial text-[34px] sm:text-[50px] font-normal leading-[1.06] tracking-[-0.025em] text-[var(--ink)]">
              {ui.title}
            </h2>
          </div>
          <p className="max-w-[400px] text-[15px] text-[var(--ink-soft)]">
            {ui.intro}
          </p>
        </div>

        <div className="rounded-[20px] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-10 shadow-[0_20px_54px_rgba(var(--shadow-color),0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-[var(--border)]">
            <div className="flex items-center gap-2 font-telemetry text-[11px] font-medium uppercase tracking-[0.08em]">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`px-3 py-1.5 rounded-full transition-colors ${
                    step === n
                      ? 'bg-[var(--accent)] text-white'
                      : step > n
                      ? 'bg-[var(--btn-bg)] text-[var(--btn-ink)]'
                      : 'bg-[var(--surface-2)] text-[var(--ink-muted)]'
                  }`}
                >
                  {ui.step} {n}/3
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`https://t.me/tmvlabs_demo_bot?start=${lang === 'en' ? 'en' : 'ru'}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-telemetry text-[11px] font-medium text-[var(--ink-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {lang === 'en' ? 'Try in Telegram bot' : 'Открыть в Telegram-боте'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              {step > 1 && (
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1.5 font-telemetry text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {ui.reset}
                </button>
              )}
            </div>
          </div>

          {step === 1 && (
            <div>
              <h3 className="font-editorial text-[24px] sm:text-[30px] font-normal text-[var(--ink)] mb-5">
                {ui.questions[0]}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {niches.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNiche(item.id)}
                    className="text-left rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] px-5 py-4 text-[16px] font-medium text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h3 className="font-editorial text-[24px] sm:text-[30px] font-normal text-[var(--ink)] mb-5">
                {ui.questions[1]}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {pains.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPain(item.id)}
                    className="text-left rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] px-5 py-4 text-[16px] font-medium text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h3 className="font-editorial text-[24px] sm:text-[30px] font-normal text-[var(--ink)] mb-5">
                {ui.questions[2]}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {volumes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setVolume(item.id)}
                    className="text-left rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] px-5 py-4 text-[16px] font-medium text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {result && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-8 items-start">
              <div>
                <div className="font-telemetry text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--accent)] mb-2">
                  {ui.recommendation}
                </div>
                <h3 className="font-editorial text-[28px] sm:text-[34px] font-normal leading-[1.12] tracking-[-0.02em] text-[var(--ink)]">
                  {result.offerTitle}
                </h3>
                <p className="mt-3 text-[15px] text-[var(--ink-soft)]">{result.proof}</p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4">
                    <div className="font-telemetry text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      {ui.savings}
                    </div>
                    <div className="mt-1 font-editorial text-[28px] font-normal text-[var(--ink)]">
                      ~{result.savedHours} {ui.hours}
                    </div>
                    <div className="mt-1 text-[12px] text-[var(--ink-soft)]">{result.formula}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4">
                    <div className="font-telemetry text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      {ui.budget}
                    </div>
                    <div className="mt-1 font-editorial text-[22px] font-medium text-[var(--accent)]">
                      {result.budget}
                    </div>
                    <div className="mt-1 text-[12px] text-[var(--ink-soft)]">{ui.time}: {result.timeline}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--dark-bg)] border border-[var(--dark-border)] text-[var(--dark-ink)] p-6">
                <div className="font-telemetry text-[11px] uppercase tracking-[0.1em] opacity-60 mb-4">
                  {ui.plan}
                </div>
                <ul className="space-y-3 text-[14px] opacity-90">
                  {result.steps.map((s) => (
                    <li key={s} className="flex items-start gap-3">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--accent-on-dark)] shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-2.5">
                  <a
                    href={result.tgUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-btn inline-flex items-center justify-center gap-2 rounded-full bg-[var(--dark-ink)] hover:opacity-90 px-5 py-3.5 text-[13px] font-semibold text-[var(--dark-bg)]"
                  >
                    {ui.cta}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={copyBrief}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--dark-border)] hover:bg-white/10 px-5 py-3 text-[12px] font-medium opacity-85 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4 text-[var(--accent-on-dark)]" /> : <Copy className="h-4 w-4" />}
                    {copied ? ui.copied : ui.copy}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
