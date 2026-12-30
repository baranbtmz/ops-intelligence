"""Hand-entered records in different currencies are never added up, and the total says what it leaves out."""
import analytics_ie_engine as ie
import ops_hq_v2

TRY = {"type": "income", "amount": 1000, "currency": "TRY"}
USD = {"type": "income", "amount": 50, "currency": "USD"}
OUT = {"type": "expense", "amount": 20, "currency": "USD"}


def test_only_one_currency_is_added_up():
    assert ie.ledger_one_currency([TRY, USD], "TRY") == ([TRY], "TRY", 1)
    assert ie.ledger_one_currency([USD, OUT], "TRY") == ([USD, OUT], "USD", 0)
    assert ie.ledger_one_currency([], "EUR") == ([], "EUR", 0)


def _kpis(ledger):
    b = ops_hq_v2.build_experience_2_bundle(None, email="fx@example.com", ledger_items=ledger, lang="en")
    return b["currency"], b["kpis"]


def test_the_overview_states_the_currency_of_the_records():
    cur, k = _kpis([USD, OUT])
    assert (cur, k["revenue"], k["net_profit"], k["records_left_out"]) == ("USD", 50, 30, 0)
    cur, k = _kpis([TRY, USD, OUT])
    assert (cur, k["revenue"], k["net_profit"], k["records_left_out"]) == ("TRY", 1000, 1000, 2)
