export const PRIVACY_VERSION = '2026-12-29';

export function privacyCopy(lang, standaloneEn) {
  const metrikaEn = standaloneEn ? 'Yandex Metrica' : 'Yandex Metrica (115068171)';
  const ga = standaloneEn ? 'Google Analytics 4 (G-1N39KVF7VY)' : 'Google Analytics 4';
  return lang === 'ru' ? {
    title: 'Персональные данные и cookies',
    effective: `Редакция от 29.12.2026, версия ${PRIVACY_VERSION}`,
    region: 'Российская Федерация, Краснодарский край, г. Усть-Лабинск',
    intro: 'Данные из формы нужны, чтобы ответить на обращение и рассчитать стоимость проекта. Отправить заявку можно и без аналитических cookies.',
    sections: [
      ['Что попадает в заявку',
        'Вы указываете имя, контакт для ответа и описание задачи. Не присылайте пароли, документы или данные других людей.',
        `При отправке сайт добавляет язык интерфейса и адрес страницы. Сервер фиксирует дату и время заявки, её номер, отметку о согласии, время получения согласия и версию текста (${PRIVACY_VERSION}). Для защиты от спама сервер ограничивает частоту запросов по IP и записывает в журнал хеш IP-адреса по алгоритму SHA-256.`],
      ['Как обрабатываем и храним данные',
        'Основание для работы с заявкой по Федеральному закону № 152-ФЗ «О персональных данных» составляет ваше согласие. Вы даёте его отдельно, когда ставите отметку в форме и отправляете заявку.',
        'До отправки уведомления сервер отдельно сохраняет номер заявки, язык, отметку о согласии, её время и версию текста. Затем он сохраняет заявку в журнале вместе со статусом доставки и кодом ошибки при сбое. Уведомление с именем, контактом, задачей, языком и адресом страницы поступает в закрытый рабочий чат студии в Telegram через интерфейс api.telegram.org.',
        'Данные хранятся до завершения переписки и расчёта стоимости проекта или до отзыва согласия. По достижении цели обработки или при отзыве согласия оператор прекращает обработку и уничтожает данные из журнала и рабочего чата в срок до 30 дней (ч. 4 и ч. 5 ст. 21 152-ФЗ), если иное не требуется по закону. По запросу о сведениях и доступе оператор отвечает в течение 10 рабочих дней (с возможным продлением до 5 рабочих дней с мотивированным уведомлением). Уточнение недостоверных данных или уничтожение незаконно полученных сведений по подтверждению заявителя выполняется до 7 рабочих дней (ч. 3 ст. 20 152-ФЗ), а при подтверждении неправомерной обработки она прекращается за 3 рабочих дня с уничтожением до 10 рабочих дней (ч. 3 ст. 21 152-ФЗ).'],
      ['Локализация и трансграничная передача данных',
        'Статические страницы tmvlabs.ru (включая версию /en/) размещены на GitHub Pages (GitHub, Inc., за пределами РФ) и не хранят содержимое заявок. Приёмник заявок POST /api/lead для обоих доменов (tmvlabs.ru и labs.tmvshot.app) работает на сервере labs.tmvshot.app, расположенном за пределами РФ: там записываются журналы заявок и подтверждений согласия. Уведомления по заявкам передаются в рабочий чат студии через сервис Telegram (api.telegram.org, за пределами РФ).',
        `Передача имени, контакта, задачи, языка и адреса страницы на сервер labs.tmvshot.app и через api.telegram.org, а также работа ${ga} на labs.tmvshot.app (только с вашего согласия) относятся к трансграничной передаче персональных данных в смысле ст. 12 152-ФЗ. Требование о локализации первичной базы данных персональных данных граждан РФ на территории РФ установлено ч. 5 ст. 18 152-ФЗ. На tmvlabs.ru аналитика Яндекс.Метрика (115068171) обрабатывает данные на территории РФ и подключается только с вашего согласия. Если вы не готовы передавать заявку через зарубежную инфраструктуру и Telegram, не отправляйте форму на сайте.`],
      ['Как работают cookies',
        'Технические данные в браузере (localStorage) работают всегда и нужны, чтобы запомнить ваш выбор cookies и обеспечить работу формы. Выбор сохраняется отдельно для каждого домена. Если очистить данные сайта, баннер появится снова.',
        `Только с вашего согласия на tmvlabs.ru, включая английскую версию, подключается Яндекс.Метрика (115068171), а на labs.tmvshot.app подключается ${ga}. Сервисы могут использовать cookies, сведения об устройстве, посещённых страницах и действиях, включая переходы в Telegram и отправку формы, чтобы оценить, как посетители пользуются сайтом. Маркетинговые cookies и рекламные трекеры на сайте не используются.`,
        'Изменить выбор можно в разделе «Настройки cookies» внизу любой страницы. Отключение аналитики останавливает дальнейший сбор событий. Уже сохранённые cookies можно удалить в настройках браузера.'],
      ['Ваши права и отзыв согласия',
        'Вы вправе узнать, какие данные обрабатывает оператор, получить к ним доступ, потребовать уточнения, блокирования или уничтожения данных по основаниям, предусмотренным 152-ФЗ. Действия оператора можно обжаловать в Роскомнадзоре или в суде.',
        'Чтобы отозвать согласие или запросить удаление, напишите оператору по одному из контактов ниже. Укажите дату заявки и оставленный контакт. При необходимости оператор уточнит, как подтвердить вашу личность. При отзыве удаление выполняется в срок до 30 дней, если нет другого законного основания для хранения.'],
    ],
  } : {
    title: 'Privacy and cookie policy',
    effective: `Effective date: December 29, 2026, version ${PRIVACY_VERSION}`,
    region: 'Ust-Labinsk, Krasnodar Krai, Russia',
    intro: 'We use your inquiry to reply and estimate the cost of your project. You can send it without accepting analytics cookies.',
    sections: [
      ['What the form collects',
        'You provide your name, contact details and a description of the project. Please leave out passwords, identity documents and other people’s personal data.',
        `The form includes the interface language and page address. The server records the inquiry ID, submission time, consent status, consent timestamp and wording version (${PRIVACY_VERSION}). To prevent spam, it limits requests by IP address and logs a SHA-256 hash of the IP address.`],
      ['How we use and store inquiries',
        'We process inquiries on the basis of your consent under Russian Federal Law No. 152-FZ on Personal Data. You give consent separately by ticking the box and submitting the form.',
        'Before sending a notification, the server saves a separate consent record with the inquiry ID, language, consent status, timestamp and wording version. It then records each inquiry in a log with its delivery status and any error code. We use Telegram (api.telegram.org) to send your name, contact details, project description, language and page address to the studio’s private work chat.',
        'We keep this information until we finish the discussion and estimate or you withdraw consent. When the purpose is achieved or consent is withdrawn, the operator stops processing and deletes the data from the log and work chat within 30 days (Art. 21(4) and 21(5) of Federal Law No. 152-FZ), unless another legal basis requires retention. Access requests receive a response within 10 business days (extendable by up to 5 business days with notice). Verified corrections or deletion of unlawfully obtained data take up to 7 business days (Art. 20(3)); unlawful processing is halted within 3 business days and deleted within 10 business days (Art. 21(3)).'],
      ['Hosting location and cross-border transfers',
        'Static pages for tmvlabs.ru (including /en/) are hosted on GitHub Pages (GitHub, Inc., outside Russia) and do not store form submissions. The POST /api/lead receiver used by both tmvlabs.ru and labs.tmvshot.app runs on the labs.tmvshot.app server outside Russia, where inquiry and consent logs are stored. Inquiry notifications are delivered to the studio’s work chat via Telegram (api.telegram.org, outside Russia).',
        `Sending your name, contact details, project description, language and page address to labs.tmvshot.app and through api.telegram.org, as well as loading ${ga} on labs.tmvshot.app (only with your consent), involves cross-border transfer of personal data under Art. 12 of Federal Law No. 152-FZ. Art. 18(5) of Federal Law No. 152-FZ sets localization requirements for primary databases of Russian citizens’ personal data inside the Russian Federation. On tmvlabs.ru, ${metrikaEn} processes analytics data in Russia and loads only after your consent. If you prefer not to send data through Telegram or foreign infrastructure, please do not submit the form.`],
      ['Cookies and analytics',
        'Essential browser storage (localStorage) is always active to remember your cookie choice and keep the inquiry form working. Each domain saves your preference separately. Clearing site data resets the choice.',
        `Only with your consent, tmvlabs.ru and its English pages load ${metrikaEn}, and labs.tmvshot.app loads ${ga}. These services may use cookies, device details, page views and actions such as Telegram clicks and form submissions to help us understand how people use the site. Marketing cookies and advertising trackers are not used on this site.`,
        'Use Cookie settings at the bottom of any page to change your choice. Turning analytics off stops further collection. You can clear existing cookies in your browser settings.'],
      ['Your rights and how to withdraw consent',
        'Under Federal Law No. 152-FZ you can ask what information we process, access it and request correction, blocking or deletion where the law provides. You can file a complaint with Roskomnadzor or take the matter to court.',
        'To withdraw consent or request deletion, contact the operator below. Include the inquiry date and the contact you used. We may need to confirm your identity. Deletion after withdrawal takes up to 30 days unless another legal basis applies.'],
    ],
  };
}
