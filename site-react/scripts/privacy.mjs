export function privacyCopy(lang, standaloneEn) {
  const metrika = standaloneEn ? 'Yandex Metrica' : 'Yandex Metrica (115068171)';
  const ga = standaloneEn ? 'Google Analytics 4 (G-1N39KVF7VY)' : 'Google Analytics 4';
  return lang === 'ru' ? {
    title: 'Персональные данные и cookies',
    intro: 'Данные из формы нужны, чтобы ответить на обращение и рассчитать стоимость проекта. Отправить заявку можно и без аналитических cookies.',
    sections: [
      ['Что попадает в заявку',
        'Вы указываете имя, контакт для ответа и описание задачи. Не присылайте пароли, документы или данные других людей.',
        'При отправке сайт добавляет язык интерфейса и адрес страницы. Сервер фиксирует дату и время заявки, её номер, отметку о согласии, время получения согласия и версию текста. Для защиты от спама сервер ограничивает частоту запросов по IP и записывает в журнал хеш IP-адреса по алгоритму SHA-256.'],
      ['Как обрабатываем и храним данные',
        'Основание для работы с заявкой по Федеральному закону № 152-ФЗ «О персональных данных» составляет ваше согласие. Вы даёте его отдельно, когда ставите отметку в форме и отправляете заявку.',
        'До отправки уведомления сервер отдельно сохраняет номер заявки, язык, отметку о согласии, её время и версию текста. Затем он сохраняет заявку в журнале вместе со статусом доставки и кодом ошибки при сбое. Уведомление с именем, контактом, задачей, языком и адресом страницы поступает в закрытый рабочий чат студии в Telegram. Для доставки этих сведений используется сервис Telegram.',
        'Данные нужны до завершения переписки и расчёта или до отзыва согласия. Когда оснований для обработки больше нет, оператор прекращает её и удаляет данные из журнала и рабочего чата в сроки, предусмотренные законом.'],
      ['Как работают cookies',
        'Техническое хранилище доступно независимо от согласия на аналитику. Сайт запоминает выбор в localStorage этого браузера отдельно для каждого домена. Если очистить данные сайта, он спросит снова.',
        'Только с вашего разрешения на tmvlabs.ru, включая английскую версию, подключается Яндекс.Метрика (115068171). На labs.tmvshot.app используется Google Analytics 4. Сервисы могут использовать cookies, сведения об устройстве, посещённых страницах и действиях, включая переходы в Telegram и отправку формы, чтобы оценить, как посетители пользуются сайтом.',
        'Изменить выбор можно в разделе «Настройки cookies» внизу любой страницы. Отказ отключает дальнейший сбор аналитики. Уже сохранённые cookies можно удалить в настройках браузера.'],
      ['Ваши права и отзыв согласия',
        'Вы вправе узнать, какие данные обрабатывает оператор, получить к ним доступ, потребовать уточнения, блокирования или уничтожения данных по основаниям, предусмотренным 152-ФЗ. Действия оператора можно обжаловать в Роскомнадзоре или в суде.',
        'Чтобы отозвать согласие или запросить удаление, напишите оператору по одному из контактов ниже. Укажите дату заявки и оставленный контакт. При необходимости оператор уточнит, как подтвердить вашу личность. После отзыва обработка может продолжаться только при наличии другого законного основания.'],
    ],
  } : {
    title: 'Privacy and cookie policy',
    intro: 'We use your inquiry to reply and estimate the cost of your project. You can send it without accepting analytics cookies.',
    sections: [
      ['What the form collects',
        'You provide your name, contact details and a description of the project. Please leave out passwords, identity documents and other people’s personal data.',
        'The form includes the interface language and page address. The server records the inquiry ID, submission time, consent status, consent timestamp and wording version. To prevent spam, it limits requests by IP address and logs a SHA-256 hash of the IP address.'],
      ['How we use and store inquiries',
        'We process inquiries on the basis of your consent under Russian Federal Law No. 152-FZ on Personal Data. You give consent separately by ticking the box and submitting the form.',
        'Before sending a notification, the server saves a separate consent record with the inquiry ID, language, consent status, timestamp and wording version. It then records each inquiry in a log with its delivery status and any error code. We use Telegram to send your name, contact details, project description, language and page address to the studio’s private work chat.',
        'We need this information until we finish the discussion and estimate or you withdraw consent. Once there is no legal basis to keep processing it, the operator stops processing and deletes the data from the log and work chat within the time limits set by law.'],
      ['Cookies and analytics',
        'Essential storage remains available regardless of your analytics choice. Each domain saves your preference separately in this browser’s localStorage. Clearing site data resets the choice.',
        `With your permission, tmvlabs.ru and its English pages use ${metrika}. The site at labs.tmvshot.app uses ${ga}. These services may use cookies, device details, page views and actions such as Telegram clicks and form submissions to help us understand how people use the site.`,
        'Use Cookie settings at the bottom of any page to change your choice. Opting out stops further analytics collection. You can clear existing cookies in your browser settings.'],
      ['Your rights and how to withdraw consent',
        'Under Federal Law No. 152-FZ you can ask what information we process, access it and request correction, blocking or deletion where the law provides. You can file a complaint with Roskomnadzor or take the matter to court.',
        'To withdraw consent or request deletion, contact the operator below. Include the inquiry date and the contact you used. We may need to confirm your identity. After withdrawal we can continue processing only if another legal basis applies.'],
    ],
  };
}
