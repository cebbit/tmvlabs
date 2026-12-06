"""Unit tests for TMV Labs 30-second demo audit engine."""
import pytest
from audit_engine import NICHES, PAINS, VOLUMES, build_audit, format_telegram_report


def test_all_75_combinations_valid_and_clean():
    for n_key, _ in NICHES:
        for p_key, _ in PAINS:
            for v_key, _, _ in VOLUMES:
                res = build_audit(n_key, p_key, v_key)
                report = format_telegram_report(res)
                assert "\u2014" not in report, "Em-dash forbidden in copy"
                assert "\u2014" not in res.brief_text, "Em-dash forbidden in brief"
                assert res.saved_hours_month >= 8
                assert len(res.steps) == 3
                assert res.tg_url.startswith("https://t.me/tmv1301?text=")
                assert len(report) < 1200


def test_specific_offer_routing():
    r_price = build_audit("shop", "prices", "mid")
    assert "Автообновление цен" in r_price.offer_title
    assert "24 880" in r_price.budget

    r_max = build_audit("other", "max_tg", "low")
    assert "MAX" in r_max.offer_title
    assert "19 880" in r_max.budget

    r_srv = build_audit("service", "booking", "mid")
    assert "сервиса" in r_srv.offer_title.lower()

    r_crm = build_audit("shop", "crm", "high")
    assert "44 880" in r_crm.budget


def test_invalid_keys_raise():
    with pytest.raises(ValueError):
        build_audit("unknown", "night", "low")
    with pytest.raises(ValueError):
        build_audit("shop", "unknown", "low")
    with pytest.raises(ValueError):
        build_audit("shop", "night", "unknown")
