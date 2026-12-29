import re

# Match the task in the posting. The last example is the category default.
OFFERS = {
    "ai_agents": [
        (r"\b(?:анализ\w*|запис[ьи]|записей)\s+звонк|\bзвонк\w*\s+с\s+клиент|"
         r"\b(?:транскриб|transcri|call\s+recording|sales\s+calls?\b)|^calls$",
         "Агент разберёт запись звонка и выпишет договорённости для CRM.",
         "An AI assistant can turn sales calls into CRM notes and follow-up tasks."),
        (r"сч[её]т|накладн|invoice|ocr\b",
         "Агент сверит суммы в счетах с заказами и отметит расхождения.",
         "We can flag invoice totals that don't match the original orders."),
        (r"поддержк|тикет|саппорт|support|ticket",
         "Агент подготовит ответ по истории обращения. Оператор проверит текст перед отправкой клиенту.",
         "An assistant can draft replies from past tickets for your team to review."),
        (r"лид[а-я]*\b|заявк|заявок\b|sales|leads\b",
         "Агент разберёт входящие заявки и подскажет, кому перезвонить сначала.",
         "We can rank incoming leads and explain which ones to call first."),
        ("",
         "Агент найдёт ответ в ваших документах и покажет нужный фрагмент.",
         "We can build an assistant that answers questions and cites your documents."),
    ],
    "bots_messengers": [
        (r"запис[ьи]|брон|booking|appointment",
         "Бот предложит свободное время и сразу внесёт запись в календарь.",
         "A booking bot can offer open slots and update your calendar."),
        (r"заказ|доставк|order|delivery",
         "Бот проверит номер заказа и сообщит клиенту дату доставки.",
         "Customers can check delivery dates in chat using their order number."),
        (r"поддержк|support|ticket",
         "Бот уточнит проблему и передаст оператору всю переписку.",
         "A support bot can collect details and pass the conversation to an agent."),
        (r"оплат|подписк|payment|subscription",
         "Бот проверит оплату подписки и откроет доступ в закрытый канал.",
         "A bot can verify payments and grant access to your private channel."),
        ("",
         "Бот уточнит запрос клиента и передаст менеджеру заявку с контактами.",
         "A chat bot can collect contact details and send requests to sales."),
    ],
    "crm_automation": [
        (r"дубл|дубликат|duplicate",
         "Отметим дубли в CRM, чтобы менеджеры не звонили клиенту дважды.",
         "We can flag duplicate leads before two sales reps call the same customer."),
        (r"оплат|сч[её]т|invoice|payment",
         "Свяжем оплату счёта с карточкой сделки в CRM.",
         "We can update the deal in your CRM when an invoice clears."),
        (r"просроч|напомин|follow.up|reminder",
         "CRM напомнит менеджеру о сделках, где клиент ждёт ответа.",
         "We can alert sales reps when a customer is waiting for a reply."),
        (r"распредел|маршрутиз|routing|assign",
         "Настроим распределение заявок между менеджерами по региону клиента.",
         "We can assign leads to sales reps by region as they arrive."),
        ("",
         "Перенесём заявки с сайта в CRM вместе с источником рекламы.",
         "We can send website leads to your CRM with the original campaign details."),
    ],
    "parsers_analytics": [
        (r"цен[аы]|прайс|pric",
         "Соберём цены конкурентов и покажем, какие товары подешевели за день.",
         "We can track competitor prices and send a daily list of changes."),
        (r"остатк|наличи|inventor|stock\b",
         "Сверим остатки у поставщиков и отметим товары, которых нет в наличии.",
         "We can check supplier feeds and flag products that went out of stock."),
        (r"отзыв|review|feedback",
         "Соберём отзывы по товарам и выделим частые причины возвратов.",
         "We can group product reviews by the reasons customers mention for returns."),
        (r"реклам|кампани|campaign|ad spend",
         "Сведём расходы на рекламу и продажи по каждой кампании.",
         "We can match ad spend to sales for each campaign."),
        ("",
         "Настроим сбор данных с одного сайта и покажем изменения за день.",
         "We can track one site and report which records changed each day."),
    ],
    "sites_mvp": [
        (r"каталог|магазин|catalog|shop|store\b",
         "Соберём каталог с фильтрами и проверим путь до первого заказа.",
         "We can build a searchable catalog and test the checkout flow."),
        (r"кабинет|portal|dashboard",
         "Соберём личный кабинет, где клиент увидит статус своего заказа.",
         "We can build a customer portal that shows live order status."),
        (r"брон|запис[ьи]|booking|appointment",
         "Сделаем страницу записи с выбором времени и подтверждением по почте.",
         "We can build a booking page with available times and email confirmations."),
        (r"\bmvp\b|прототип|prototype",
         "Соберём один сценарий продукта и проверим его с первыми пользователями.",
         "We can build one core feature and test it with early users."),
        ("",
         "Соберём страницу услуги и проверим, доходят ли заявки до менеджера.",
         "We can build a landing page and trace each inquiry through to sales."),
    ],
}


def generate_pitch(v, lang=None):
    english = lang == "en" if lang else v.source in ("wwr", "hirify")
    *offers, default = OFFERS[v.category]
    _, ru, en = next(
        (offer for text in (v.title, v.description_snippet, " ".join(v.tags))
         for offer in offers if re.search(offer[0], text, re.I)),
        default,
    )
    title = " ".join(v.title.split()).replace("—", "-").replace("–", "-")
    if len(title) > 80 or len(title.split()) > 8 or re.search(
            r"пульт|leverage|seamless|game.changer|в рамках данного предложения", title, re.I):
        title = ""
    if english:
        intro = f"I saw your posting for {title}." if title else "I saw your team's job posting."
        lines = [intro + " " + en, "We can have a pilot ready in 1-2 weeks.",
                 "TMV Labs · https://labs.tmvshot.app · @cebbit",
                 "Would a pilot like this be useful to your team?"]
    else:
        intro = f"Пишу вам по поводу вакансии «{title}»." if title else "Увидел вашу вакансию и хочу предложить пилот."
        lines = [intro + " " + ru, "Подготовим пилот за 1-2 недели и покажем результат.",
                 "TMV Labs · https://tmvlabs.ru · @cebbit",
                 "Хотите проверить это на одном вашем примере?"]
    return "\n".join(lines)
