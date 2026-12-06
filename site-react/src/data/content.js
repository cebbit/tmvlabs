export const TG = 'https://t.me/tmv1301';

export const LIVE_FEED = [
  { id: 1, tag: 'Авито · 03:12', title: 'ИИ-бот ответил клиенту за 4 сек', sub: 'iPhone 15 128 ГБ · рассрочка · заявка в Telegram' },
  { id: 2, tag: 'Автопрайс', title: 'Витрина обновлена автоматически', sub: 'Прайс поставщика разобран, наценка применена' },
  { id: 3, tag: 'TMV Hub', title: 'Заказ #1842 готов к выдаче', sub: 'Клиент получил статус сам, без звонка мастеру' },
  { id: 4, tag: 'Пульс', title: 'Карточка согласования в 1 клик', sub: 'Утвердить, переделать или отклонить из Telegram' },
  { id: 5, tag: 'Valyx', title: 'Пересчитана чистая прибыль WB', sub: 'С учётом комиссий, логистики и эквайринга' },
  { id: 6, tag: 'Content Hub', title: 'Ролик запланирован в 5 площадок', sub: 'Telegram, MAX, Instagram, YouTube, ВК' },
];

export const TICKER_ITEMS = [
  ['ИИ-бот 24/7', 'Авито отвечает клиентам даже ночью'],
  ['Автопрайс', 'Обновление витрины 3 раза в день'],
  ['TMV Hub', 'Заказы, склад и касса сервиса'],
  ['Valyx', 'Чистая прибыль Wildberries'],
  ['Пульс', 'Согласование задач одной кнопкой'],
  ['Content Hub', 'Автопубликация в 5 площадок'],
  ['SEO-конвейер', 'Регулярные статьи для Яндекса'],
];

export const SHOWCASE_TABS = [
  {
    id: 'bots',
    num: '01',
    label: 'ИИ-боты 24/7',
    title: 'Бот отвечает клиенту за секунды, даже в 03:12 ночи',
    text: 'Принимает вопросы с Авито, Telegram и сайта, проверяет наличие и цену, а готовую заявку сразу отправляет тебе в Telegram.',
    works: 'Авито и бот памяток ПроГаджет',
    screenTitle: 'Входящий диалог · 03:12',
    status: 'Онлайн 24/7',
    rows: [
      { left: 'Клиент (Авито)', sub: '«iPhone 15 128 ГБ есть в наличии? Можно в рассрочку?»', right: '03:12' },
      { left: 'ИИ-бот TMV Labs', sub: '«Да, в наличии, цена сверена с сайтом. Рассрочка за 10 минут.»', right: '03:12', accent: true },
      { left: 'Карточка в Telegram владельцу', sub: 'Контакт, модель, интерес к рассрочке', right: 'Отправлено' },
    ],
  },
  {
    id: 'prices',
    num: '02',
    label: 'Прайсы и витрина',
    title: 'Каталог и цены всегда свежие, без ручной работы',
    text: 'Бот забирает прайс поставщика, применяет твою наценку и обновляет витрину 3 раза в день. Старая цена больше не уходит клиенту.',
    works: 'бот продаж телефонов ПроГаджет',
    screenTitle: 'Прайс поставщика → витрина',
    status: '09:00 · 14:00 · 19:00',
    rows: [
      { left: 'iPhone 15, 128 ГБ', sub: 'Наценка применена автоматически', right: 'Обновлено' },
      { left: 'Galaxy S24, 256 ГБ', sub: 'Сверено с сайтом и Авито', right: 'Обновлено' },
      { left: 'Статус витрины', sub: 'Продаж в минус по старому прайсу нет', right: 'Синхронно', accent: true },
    ],
  },
  {
    id: 'crm',
    num: '03',
    label: 'CRM TMV Hub',
    title: 'Заказы, клиенты, склад и касса в одном окне',
    text: 'Вместо тетрадей и разрозненных чатов вся работа сервиса видна в реальном времени. Клиент сам проверяет статус заказа по номеру.',
    works: 'TMV Hub в сервисе ПроГаджет',
    screenTitle: 'app.tmvhub.ru · живой экран',
    status: 'В работе каждый день',
    shot: './assets/shots/tmvhub.jpg',
  },
  {
    id: 'valyx',
    num: '04',
    label: 'Аналитика Valyx',
    title: 'Видно чистую прибыль, а не просто выручку',
    text: 'Система собирает продажи, комиссии, эквайринг и расходы, чтобы владелец видел реальный остаток денег по каждому товару.',
    works: 'Valyx для продавцов Wildberries',
    screenTitle: 'valyx.ru · реальный интерфейс',
    status: 'Живые данные',
    shot: './assets/shots/valyx-real.jpg',
  },
  {
    id: 'content',
    num: '05',
    label: 'Контент-конвейер',
    title: 'Записал ролик один раз, система выложила везде',
    text: 'Подготовка черновиков, согласование кнопкой в Telegram и публикация по расписанию сразу в Telegram, MAX, Instagram, YouTube и ВК.',
    works: 'Content Hub',
    screenTitle: 'Content Hub · автопостинг',
    status: '5 площадок',
    shot: './assets/shots/content-hub.jpg',
  },
];

export const MAP_INPUTS = [
  { id: 0, label: 'Авито', outIdx: [0, 2], tag: 'Авито 24/7', desc: 'Клиент пишет ночью на Авито: бот сверяет цену с сайтом, отвечает за секунды и присылает заявку в Telegram.' },
  { id: 1, label: 'Telegram', outIdx: [0, 1], tag: 'Telegram-бот', desc: 'Диалог с клиентом превращается в готовую карточку заявки и сразу фиксируется в CRM без ручного копирования.' },
  { id: 2, label: 'Instagram / Reels', outIdx: [0, 3], tag: 'Кодовое слово', desc: 'Человек пишет кодовое слово под роликом, получает полезный материал в личку, а база лидов копится сама.' },
  { id: 3, label: 'Сайт и Яндекс', outIdx: [0, 1], tag: 'Поиск + заявки', desc: 'Статьи приводят клиентов из Яндекса, форма или квиз передают заявку в Telegram и CRM с источником.' },
  { id: 4, label: 'Прайсы поставщика', outIdx: [2, 3], tag: 'Автопрайс', desc: 'Прайс загружается автоматически, считается наценка, витрина обновляется, а утром приходит короткая сводка.' },
];

export const MAP_OUTPUTS = [
  { id: 0, label: 'Заявка в Telegram' },
  { id: 1, label: 'Заказ в CRM' },
  { id: 2, label: 'Свежая витрина' },
  { id: 3, label: 'Утренняя сводка' },
];

export const SIM_SCENARIOS = [
  {
    label: 'Ночной вопрос с Авито (03:12)',
    user: 'Привет! iPhone 15 128 ГБ есть в наличии? Можно в рассрочку?',
    bot: 'Да, есть в наличии. Цена сверена с сайтом, рассрочка оформляется за 10 минут. Оставить телефон в резерв до утра?',
    tg: 'Авито → Заявка в Telegram: iPhone 15 + рассрочка',
  },
  {
    label: 'Обновление прайса поставщика',
    user: 'Пришёл новый прайс-лист. Пересчитай наценку и обнови витрину.',
    bot: 'Прайс разобран, применена твоя наценка, обновлены витрина, бот и объявления на Авито. Расхождений нет.',
    tg: 'Автопрайс → Витрина и Авито синхронизированы',
  },
  {
    label: 'Статус ремонта по номеру заказа',
    user: 'Подскажите, заказ #1842 уже готов?',
    bot: 'Заказ #1842 (замена дисплея) готов к выдаче. Можно забирать сегодня до 19:00.',
    tg: 'TMV Hub → Клиент узнал статус сам, без звонка мастеру',
  },
  {
    label: 'Утренняя сводка в Пульс',
    user: 'Что важного требует моего решения сегодня?',
    bot: 'Собрал 3 пункта: новые лоты на торгах, пост ждёт утверждения кнопкой, все заказы в CRM в сроке.',
    tg: 'Пульс → Карточка «Утвердить / Переделать / Отклонить»',
  },
];

export const ALL_BOTS = [
  { title: 'Выдача по кодовому слову', text: 'Написал слово под Reels, получил гайд в личку.', tag: 'бот памяток ПроГаджет (555)', cat: 'content', live: true, icon: 'zap' },
  { title: 'Авито без рутины', text: 'Объявления и цены сверяются с сайтом, ИИ отвечает клиентам даже ночью.', tag: 'В бою', cat: 'sales', live: true, icon: 'message' },
  { title: 'Статус заказа по номеру', text: 'Клиент сам видит, готов ли заказ.', tag: 'TMV Hub', cat: 'ops', live: true, icon: 'box' },
  { title: 'Утренняя сводка', text: '3-5 вещей, на которые стоит посмотреть: лоты на торгах, цены конкурентов, просрочки.', tag: 'В бою', cat: 'ops', live: true, icon: 'bell' },
  { title: 'Согласование одной кнопкой', text: 'Бот присылает карточку: утвердить, переделать или отклонить.', tag: 'Пульс', cat: 'ops', live: true, icon: 'check' },
  { title: 'Показания счётчиков по фото', text: 'Арендатор присылает фото, бот считает коммуналку и делит по помещениям.', tag: 'В бою', cat: 'ops', live: true, icon: 'camera' },
  { title: 'Онлайн-запись с напоминанием', text: 'Клиент выбирает время, бот напоминает за день и за час.', tag: 'Под задачу', cat: 'sales', live: false, icon: 'calendar' },
  { title: 'Квиз и калькулятор', text: 'Клиент отвечает на 4-5 вопросов, видит цену, ты получаешь готовую заявку.', tag: 'Под задачу', cat: 'sales', live: false, icon: 'sliders' },
  { title: 'Автовыдача после оплаты', text: 'Книга, курс, доступ в канал сразу после СБП.', tag: 'Под задачу', cat: 'sales', live: false, icon: 'tag' },
  { title: 'Сбор отзывов', text: 'После покупки бот просит оценку, хорошие отправляет на Карты, плохие тебе.', tag: 'Под задачу', cat: 'content', live: false, icon: 'star' },
  { title: 'Рассылка по своей базе', text: 'Акция или новинка постоянным клиентам в Telegram и MAX.', tag: 'Под задачу', cat: 'content', live: false, icon: 'send' },
];

export const CASES = [
  { name: 'TMV Hub', kind: 'CRM-система', task: 'Ремонты, клиенты и касса сервиса жили в тетради и мессенджерах.', did: 'CRM под процесс сервиса: приём, статусы, запчасти, деньги.', res: 'Прибыль, заказы и склад сервиса в одном окне', shot: './assets/shots/tmvhub.jpg' },
  { name: 'Бот продаж ПроГаджет', kind: 'ИИ-бот и прайсы', task: 'Цены поставщика менялись чаще, чем успевали руками.', did: 'Бот берёт прайс, ставит наценку и обновляет витрину 3 раза в день.', res: 'Витрина без ручной работы', shot: './assets/shots/progadget-bot.jpg' },
  { name: 'Авито-автоматизация', kind: 'ИИ-бот 24/7', task: 'Объявления расходились с сайтом, вопросы ночью оставались без ответа.', did: 'Сверка объявлений и цен с сайтом, ИИ-ответы клиентам.', res: 'Актуальные цены и ответы 24/7 без ручной сверки', shot: null },
  { name: 'Valyx', kind: 'Аналитика WB', task: 'Продавец Wildberries видел выручку, но не прибыль.', did: 'Аналитика прибыли после комиссий, эквайринга и расходов.', res: 'Чистая прибыль по каждому каналу', shot: './assets/shots/valyx-real.jpg' },
  { name: 'Гаджет Про', kind: 'Сайт и боты', task: 'Магазину техники нужны продажи в мессенджерах и опт без ручной рассылки.', did: 'Боты в Telegram и MAX, опт-фид, автопостинг.', res: 'Сайт и витрина магазина техники', shot: './assets/shots/gadget-pro.jpg' },
  { name: 'Аксинья Про', kind: 'Сайт уроков', task: 'Онлайн-урокам нужен свой сайт.', did: 'Сайт онлайн-уроков aksinyapro.ru.', res: 'Живой сайт онлайн-уроков', shot: './assets/shots/aksinya.jpg', video: './assets/videos/aksinya.mp4' },
  { name: 'Сайты ПроГаджет и ProService (TMV Repair)', kind: 'Сайты и SEO', task: 'Клиенты искали сервис в поиске и на картах.', did: 'Сайты магазина и сервиса proserviceul.ru со статьями для Яндекса.', res: 'Клиенты из поиска, а не только из рекламы', shot: './assets/shots/tmv-repair.jpg', video: './assets/videos/proservice.mp4' },
  { name: 'Контент-конвейер', kind: 'Контент-бот', task: 'Ролики снимались, но выходили нерегулярно.', did: 'Записал видео за 15 минут, система публикует везде по расписанию.', res: 'Telegram, MAX, Instagram, YouTube, ВК', shot: './assets/shots/content-hub.jpg' },
];

export const TOOLS = [
  { name: 'TMV Voice', text: 'Говоришь, на Mac печатается текст.', icon: 'mic' },
  { name: 'TMV Switcher', text: 'Набрал текст не в той раскладке, дважды нажал Shift, и он исправился.', icon: 'swap' },
  { name: 'TMV Shot', text: 'Скриншоты для инструкций и заявок в пару кликов.', icon: 'camera' },
];

export const PRICES = [
  { title: 'Сайт-визитка', desc: 'Кнопка звонка и уведомление в Telegram', price: 'от 15 000 ₽', term: '3-5 дней' },
  { title: 'Лендинг с приёмом заявок', desc: 'Форма или квиз, заявки в Telegram и CRM, Яндекс Метрика', price: 'от 30 000 ₽', term: '5-10 дней' },
  { title: 'Бот, который отвечает клиентам', desc: 'Приём вопросов и заявок 24/7 в Telegram, Авито или на сайте', price: 'от 20 000 ₽', term: '3-5 дней' },
  { title: 'Бот с ИИ, прайсами и CRM', desc: 'Поддержка от 5 000 ₽ в месяц', price: 'от 45 000 ₽', term: 'Срок на разборе' },
  { title: 'SEO и статьи для Яндекса', desc: 'Сбор запросов из Вордстата и регулярные статьи по кейсам', price: 'от 10 000 ₽', term: 'в месяц' },
  { title: 'Пакет «сайт + Авито + бот»', desc: 'Единая система заявок, цен и ответов под ключ', price: 'от 45 000 ₽', term: 'Выгодный пакет', featured: true },
];

export const STEPS = [
  { short: 'Разбор 15 минут', full: 'Ты присылаешь прайс, сайт или описание. Разбираю за 15 минут.' },
  { short: 'Срок и цена', full: 'Фиксируем, что делаю, срок и цену.' },
  { short: 'Прототип от 3 дней', full: 'Прототип и разработка, от 3 дней.' },
  { short: 'Доступы на тебя', full: 'Сдаю: домен, сервер и доступы оформлены на тебя.' },
  { short: 'Поддержка', full: 'Поддержка и правки после запуска.' },
];

export const TRUST_STATS = [
  { value: 150, suffix: '+', label: 'отзывов на Яндекс Картах' },
  { value: 5.0, decimals: 1, suffix: '', label: 'рейтинг на Яндекс Картах' },
  { value: 30, suffix: '+', label: 'отзывов на Авито' },
];

export const CONTACTS = {
  tg: 'https://t.me/tmv1301', tgHandle: '@tmv1301', email: 'cebbittmv@gmail.com',
  socials: { linkedin: '', upwork: '', x: '' },
};

const EN_CASE_DETAILS = [
  ['TMV Hub', 'Custom CRM / SaaS', 'Repair orders, inventory, and cashflow in one workspace', 'Replaced messy spreadsheets and chat threads with a custom operations CRM: intake, live repair statuses, parts tracking, and real-time profit.'],
  ['ProGadget Pricing & Sales Bot', 'AI Bot & Price Sync', 'Zero manual catalog updates', 'Supplier prices changed faster than staff could update listings. Built an automated bot that parses price sheets, applies margin rules, and syncs the storefront 3x daily.'],
  ['24/7 Classifieds AI Agent', 'AI Lead Automation', 'Live pricing & instant replies 24/7', 'Marketplace listings drifted out of sync and night inquiries went cold. Built price-sync automation and an AI agent that answers buyer questions in seconds.'],
  ['Valyx Analytics', 'E-commerce SaaS', 'True net profit per SKU and channel', 'Marketplace sellers saw revenue, not net margin. Built an analytics platform tracking real profit after commissions, logistics, ads, and fees.'],
  ['Gadget Pro', 'Web Store & Bots', 'Automated retail & wholesale sales', 'Electronics retailer needed messenger sales and wholesale distribution without manual broadcasts. Delivered storefront, automated wholesale feed, and sales bots.'],
  ['Aksinya Pro', 'EdTech Web App', 'Live online lessons platform', 'Built a fast, clean web platform for structured online lessons with smooth playback and mobile-first UX.'],
  ['ProGadget & ProService', 'Websites & SEO', 'Organic search leads, not just paid ads', 'Built high-converting retail and repair service websites paired with an automated SEO content pipeline.'],
  ['Content Hub', 'Automation Pipeline', '1 video -> 5 platforms on schedule', "Recording was easy, publishing consistently wasn't. Built a Telegram-approved workflow that schedules and publishes across 5 social channels."],
];

const EN_CASE_SHOTS = [
  'assets/shots/en/tmvhub.jpg',
  'assets/shots/en/progadget-bot.jpg',
  null,
  'assets/shots/en/valyx-real.jpg',
  'assets/shots/en/gadget-pro.jpg',
  'assets/shots/en/aksinya.jpg',
  'assets/shots/en/tmv-repair.jpg',
  'assets/shots/en/content-hub.jpg',
];
const EN_BOTS = [
  ['Keyword DM Funnel', 'Turn a comment keyword into a guide delivered by DM and an opted-in lead.', 'sales'],
  ['24/7 Marketplace AI Agent', 'Keep listing prices aligned and answer buyer questions around the clock.', 'sales'],
  ['Self-Serve Order Status', 'Let customers check repair or order progress without calling staff.', 'ops'],
  ['Executive Morning Digest', 'Get a concise daily view of orders, deadlines, and decisions.', 'ops'],
  ['One-Click Approval Bot', 'Approve, request edits, or reject work directly in Telegram.', 'ops'],
  ['Photo OCR & Utility Billing', 'Read meter photos and calculate utility bills by unit.', 'ops'],
  ['Online Booking & Reminders', 'Offer open slots and send timely appointment reminders.', 'sales'],
  ['Interactive Quote Calculator', 'Collect requirements and prepare a lead with an indicative quote.', 'sales'],
  ['Instant Digital Delivery', 'Deliver a paid guide, course, or access automatically.', 'sales'],
  ['Smart Review Routing', 'Ask for feedback and route issues to the owner for a direct response.', 'content'],
  ['Owned Audience Broadcasts', 'Share updates with an opted-in customer audience.', 'content'],
];
const EN_PRICES = [
  ['Business Website', 'Fast responsive site with instant Telegram/email lead alerts', 'from $800', '3-5 days'],
  ['Lead-Gen Landing + CRM', 'High-converting page, quiz/form, CRM sync, and analytics', 'from $1,200', '5-10 days'],
  ['24/7 AI Support & Lead Bot', 'Answers client questions and qualifies leads around the clock', 'from $1,000', '3-5 days'],
  ['AI Agent + Price Sync + APIs', 'Custom integrations, catalog sync; optional support from $300/mo', 'from $1,800', 'Scope on call'],
  ['Custom CRM / SaaS MVP', 'Tailored internal tools, dashboards, and client portals', 'from $2,500', '2-4 weeks'],
  ['Turnkey Bundle: Site + AI Bot + CRM', 'Unified lead capture, live pricing, and 24/7 automation', 'from $2,500', 'Best value'],
];
export const CONTENT = {
  ru: {
    title: 'TMV Labs | Сайты, ИИ-боты и автоматизация бизнеса',
    menu: 'Меню', close: 'Закрыть', headerCta: 'Написать', nav: ['Кейсы', '11 ИИ-ботов', 'Демо-аудит (30 сек)', 'Цены', 'О подходе', 'Связаться'],
    hero: 'Делаем сайты, ИИ-ботов и CRM, которые отвечают клиентам, даже когда ты спишь', scroll: 'Листай вниз',
    statementTitle: 'Сначала проверяю системы на своём бизнесе, потом внедряю тебе', statementBody: '21 год в технике, собственный магазин и сервис ПроГаджет. Каждый бот, CRM и сайт сначала отработали вживую на реальных заявках, прайсах и клиентах.', statementCta: 'Обсудить проект', statementMeta: 'Запуск от 3 дней · цена до старта',
    workEyebrow: 'Избранные проекты', workTitle: 'Сделано и работает', workSub: 'Реальные скриншоты сайтов, CRM, аналитики и ботов. Без выдуманных мокапов.',
    fallback: ['Авито · 24/7', 'Сверка цен с сайтом и ИИ-ответы клиентам ночью', 'Актуальные цены без ручной сверки'],
    pondexLabel: 'Сейчас в работе', pondex: 'Бюро земельных решений: сайт, заявки в одном месте и утренняя сводка лотов.', utilityLabel: 'Утилита · macOS',
    botsEyebrow: 'Автоматизация', botsTitle: '11 форматов ботов', tabs: ['Все (11)', 'Продажи и Авито', 'Сервис и CRM', 'Контент и база'],
    econEyebrow: 'Бот или сотрудник', econTitle: 'Менеджер стоит от 45 000 ₽ каждый месяц. Бот от 20 000 ₽ один раз.', econSub: 'Готов за 3-5 дней, работает ночью и в выходные. Мне автоматизация каждый день возвращает часы.', econCards: [['Менеджер', 'от 45 000 ₽', 'каждый месяц, без ночных смен'], ['ИИ-бот TMV Labs', 'от 20 000 ₽', 'один раз, 24/7 без пауз']],
    pricesEyebrow: 'Прозрачные цены', pricesTitle: 'Цены до старта', pricesSub: 'Точную цену называю после разбора за 15 минут. Она фиксируется до старта и не меняется.', stepLabel: 'Шаг',
    aboutEyebrow: 'Реальный бизнес', aboutTitle: 'Меня знают как предпринимателя', aboutBody: 'Мой магазин и сервис ПроГаджет в Усть-Лабинске. Каждый проект веду лично, от разбора до запуска. Под объём подключаю проверенных людей, за результат отвечаю я.', aboutDisclaimer: 'Цифры справа относятся к магазину и сервису ПроГаджет. Отзывы о разработке появятся после первых клиентов.',
    contactEyebrow: 'Быстрый старт', contactTitle: 'Разберём твой процесс за 15 минут', contactSub: 'Пришли прайс, ссылку на сайт или расскажи голосом, что сейчас забирает время. Отвечу в тот же день со схемой и ценой.', contactCta: 'Написать в Telegram', placeholders: ['Как тебя зовут', 'Telegram или телефон', 'Коротко о задаче'], send: 'Отправить заявку', formInvalid: 'Заполни имя, контакт и задачу.', formUnavailable: 'Форма пока не подключена. Напиши напрямую в Telegram или на почту.', footerName: 'TMV LABS · МАКСИМ',
    cases: CASES, bots: ALL_BOTS, prices: PRICES, steps: STEPS, tools: TOOLS, stats: TRUST_STATS,
  },
  en: {
    title: 'TMV Labs | Websites, AI Agents & Custom CRM Systems',
    menu: 'Menu', close: 'Close', headerCta: "Let's talk", nav: ['Work', '11 AI formats', '30-sec audit', 'Pricing', 'About', 'Contact'],
    hero: 'We build websites, AI agents, and custom CRMs that answer leads while you sleep', scroll: 'Scroll to explore',
    statementTitle: 'Battle-tested on my own business before I ship it to yours', statementBody: '21 years in consumer tech, running my own retail and repair business. Every AI bot, CRM, and web app here runs daily on real customer requests, supplier price feeds, and live orders.', statementCta: 'Discuss a project', statementMeta: 'Launch from 3 days · fixed scope upfront',
    workEyebrow: 'Featured Work', workTitle: 'Built and running', workSub: 'Real screenshots from websites, CRMs, analytics, and bots. No invented mockups.',
    fallback: ['Classifieds · 24/7', 'Live pricing and AI replies to buyer questions at night', 'Up-to-date prices, no manual checks'],
    pondexLabel: 'In progress', pondex: 'Land & auction intelligence platform: web portal, centralized lead intake, and automated daily lot digests.', utilityLabel: 'macOS Utility',
    botsEyebrow: 'AI Automation', botsTitle: '11 automation formats', tabs: ['All (11)', 'Sales & Leads', 'Ops & CRM', 'Content & Retention'],
    econEyebrow: 'AI Bot vs Full-Time Hire', econTitle: 'An ops manager costs $2,500+ every month. An AI bot starts at $1,000 once.', econSub: 'Shipped in 3-5 days, works nights and weekends without burnout. Automation gives me back hours every single day.', econCards: [['Full-Time Manager', '$2,500+/mo', 'recurring salary, no night shifts'], ['TMV Labs AI Bot', 'from $1,000', 'one-time build, 24/7 uptime']],
    pricesEyebrow: 'Transparent Pricing', pricesTitle: 'Fixed scope upfront', pricesSub: 'We agree on the exact scope and price after a 15-minute call, before work begins.', stepLabel: 'Step',
    aboutEyebrow: 'Operator-led studio', aboutTitle: 'Built by an operator, not an agency middleman', aboutBody: 'I run my own electronics retail and repair business. Every project is led directly by me from architecture to launch. For larger scopes I bring in vetted engineers, while staying personally accountable for delivery.', aboutDisclaimer: 'Verified stats on the right reflect my retail and repair business. Software client reviews are being added as new international engagements launch.',
    contactEyebrow: 'Fast start', contactTitle: "Let's audit your workflow in 15 minutes", contactSub: "Send your website, catalog, or a quick voice note about what eats your team's time. I'll reply the same day with a clear architecture and fixed estimate.", contactCta: 'Message on Telegram', placeholders: ['Your name', 'Telegram, WhatsApp, or Email', 'Briefly describe your project or bottleneck'], send: 'Send inquiry', formInvalid: 'Please enter your name, contact, and project details.', formUnavailable: 'The form is not connected yet. Please contact me by Telegram or email.', footerName: 'TMV LABS · MAXIM',
    cases: EN_CASE_DETAILS.map(([name, kind, res, did], i) => ({ name, kind, res, task: '', did, shot: EN_CASE_SHOTS[i] })),
    bots: EN_BOTS.map(([title, text, cat], i) => ({ ...ALL_BOTS[i], title, text, cat, tag: ALL_BOTS[i].live ? 'Live' : 'On request' })),
    prices: EN_PRICES.map(([title, desc, price, term], i) => ({ title, desc, price, term, featured: i === 5 })),
    steps: [
      { short: '15-min audit', full: 'Send your site, catalog, or workflow. We identify the bottleneck together.' },
      { short: 'Fixed scope & price', full: 'Agree on deliverables, timeline, and price before development.' },
      { short: 'Prototype in 3 days', full: 'See the first working version and give direct feedback.' },
      { short: '100% ownership', full: 'Your code, domain, server, and access stay under your control.' },
      { short: 'Post-launch support', full: 'Get fixes and improvements after release.' },
    ],
    tools: [
      { name: 'TMV Voice', text: 'Speak naturally, type anywhere on macOS.' },
      { name: 'TMV Switcher', text: 'Typed in the wrong keyboard layout? Double-tap Shift to fix it instantly.' },
      { name: 'TMV Shot', text: 'Clean annotated screenshots for specs and support in two clicks.' },
    ],
    stats: [
      { value: 150, suffix: '+', label: 'verified client reviews' },
      { value: 5.0, decimals: 1, suffix: '', label: 'average customer rating' },
      { value: 21, suffix: '', label: 'years in consumer tech' },
    ],
  },
};
