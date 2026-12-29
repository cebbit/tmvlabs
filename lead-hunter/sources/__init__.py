from sources import facancy, geekjob, habr, public_cards, telegram, wwr

SOURCES = {"habr": habr.fetch, "geekjob": geekjob.fetch, "facancy": facancy.fetch, "wwr": wwr.fetch,
           "telegram": telegram.fetch}
OPTIONAL = {"budu": public_cards.budu, "hirify": public_cards.hirify}
ALL = {**SOURCES, **OPTIONAL}
