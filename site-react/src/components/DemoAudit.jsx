import React, { useState } from 'react';
import { ArrowUpRight, Copy, Check, RotateCcw } from 'lucide-react';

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
      'Включаем сбор отзывов: 5* на Яндекс и 2ГИС, негатив лично владельцу.',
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
    tgUrl: `https://t.me/tmv1301?text=${encodeURIComponent(brief)}`,
  };
}

export function DemoAudit() {
  const [niche, setNiche] = useState(null);
  const [pain, setPain] = useState(null);
  const [volume, setVolume] = useState(null);
  const [copied, setCopied] = useState(false);

  const result = computeAudit(niche, pain, volume);
  const step = !niche ? 1 : !pain ? 2 : !volume ? 3 : 4;

  const reset = () => {
    setNiche(null);
    setPain(null);
    setVolume(null);
    setCopied(false);
  };

  const copyBrief = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.brief);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <section id="demo-audit" className="px-5 sm:px-10 py-16 sm:py-24 scroll-mt-20">
      <div className="mx-auto w-full max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1b3bff] mb-2">
              Демо-аудит за 30 секунд
            </p>
            <h2 className="font-[var(--font-display)] text-[32px] sm:text-[50px] font-medium leading-[1.04] tracking-[-0.035em] text-[#0b0c10]">
              Какой бот окупится у тебя быстрее
            </h2>
          </div>
          <p className="max-w-[400px] text-[15px] text-[#0b0c10]/65">
            Выбери 3 пункта: сразу получишь формат бота, честный расчёт экономии часов, вилку цены и готовый бриф для разбора.
          </p>
        </div>

        <div className="rounded-[24px] bg-white border border-black/10 p-6 sm:p-10 shadow-[0_20px_60px_rgba(11,12,16,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-black/10">
            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em]">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`px-3 py-1.5 rounded-full ${
                    step === n
                      ? 'bg-[#1b3bff] text-white'
                      : step > n
                      ? 'bg-[#0b0c10] text-white'
                      : 'bg-[#f0f1fa] text-[#0b0c10]/45'
                  }`}
                >
                  Шаг {n}/3
                </span>
              ))}
            </div>
            {step > 1 && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#0b0c10]/55 hover:text-[#0b0c10] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Начать заново
              </button>
            )}
          </div>

          {step === 1 && (
            <div>
              <h3 className="font-[var(--font-display)] text-[22px] sm:text-[28px] font-medium text-[#0b0c10] mb-5">
                1. Какая у тебя ниша?
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {NICHES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNiche(item.id)}
                    className="text-left rounded-2xl border border-black/12 bg-[#f8f9fd] hover:border-[#1b3bff] hover:bg-[#1b3bff]/5 px-5 py-4 text-[16px] font-medium text-[#0b0c10] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h3 className="font-[var(--font-display)] text-[22px] sm:text-[28px] font-medium text-[#0b0c10] mb-5">
                2. Где сейчас больше всего рутины или потерь?
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAINS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPain(item.id)}
                    className="text-left rounded-2xl border border-black/12 bg-[#f8f9fd] hover:border-[#1b3bff] hover:bg-[#1b3bff]/5 px-5 py-4 text-[16px] font-medium text-[#0b0c10] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h3 className="font-[var(--font-display)] text-[22px] sm:text-[28px] font-medium text-[#0b0c10] mb-5">
                3. Сколько примерно обращений или заявок в день?
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {VOLUMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setVolume(item.id)}
                    className="text-left rounded-2xl border border-black/12 bg-[#f8f9fd] hover:border-[#1b3bff] hover:bg-[#1b3bff]/5 px-5 py-4 text-[16px] font-medium text-[#0b0c10] transition-colors cursor-pointer"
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
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1b3bff] mb-2">
                  Рекомендация под твои вводные
                </div>
                <h3 className="font-[var(--font-display)] text-[26px] sm:text-[34px] font-medium leading-[1.1] tracking-[-0.02em] text-[#0b0c10]">
                  {result.offerTitle}
                </h3>
                <p className="mt-3 text-[15px] text-[#0b0c10]/70">{result.proof}</p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#f0f1fa] p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#0b0c10]/55">
                      Ориентир экономии
                    </div>
                    <div className="mt-1 font-[var(--font-display)] text-[28px] font-medium text-[#0b0c10]">
                      ~{result.savedHours} ч/мес
                    </div>
                    <div className="mt-1 text-[12px] text-[#0b0c10]/60">{result.formula}</div>
                  </div>
                  <div className="rounded-2xl bg-[#f0f1fa] p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#0b0c10]/55">
                      Бюджет и срок
                    </div>
                    <div className="mt-1 font-[var(--font-display)] text-[22px] font-medium text-[#1b3bff]">
                      {result.budget}
                    </div>
                    <div className="mt-1 text-[12px] text-[#0b0c10]/60">Срок: {result.timeline}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#131418] text-white p-6">
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-white/50 mb-4">
                  План запуска (3 шага)
                </div>
                <ol className="space-y-3 text-[14px] text-white/85">
                  {result.steps.map((s, i) => (
                    <li key={s} className="flex gap-3">
                      <span className="font-bold text-[#60a5fa]">0{i + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 flex flex-col gap-2.5">
                  <a
                    href={result.tgUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b3bff] hover:bg-[#1430d8] px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] text-white transition-colors"
                  >
                    Обсудить с Максимом в Telegram
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={copyBrief}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 hover:bg-white/18 px-5 py-3 text-[12px] font-bold uppercase tracking-[0.06em] text-white/90 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Бриф скопирован' : 'Скопировать бриф для чата Авито'}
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
