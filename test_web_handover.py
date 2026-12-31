"""07A: opening OPS in its own browser tab from inside Shopify. One code, one use, two minutes, one store, one account."""
import time
from types import SimpleNamespace

import pytest

import main
import web_handover
from test_store_link import A, B, C, HOME_B, OWNER, shop, w  # noqa: F401  (the same two real-looking stores)


def ask(w, domain=B, session_shop=None, **body):
    main.app.dependency_overrides[main.verify_shopify_session_token] = lambda: {"shop": session_shop or domain, "sub": "1"}
    return w.c.post("/shopify/app/web-code", json={"shop": domain, **body})


def parts(url):
    from urllib.parse import parse_qsl
    head, tail = url.split("#")
    return head, dict(parse_qsl(tail))


def enter(w, code, domain=B):
    return w.c.post("/auth/handover", json={"code": code, "shop": domain})


@pytest.fixture(autouse=True)
def fresh():
    main._WEB_SHOP_OPEN.clear()


def test_the_new_tab_enters_the_same_account_once(w):
    before = w.user(HOME_B)
    head, p = parts(ask(w, section="finance", lang="de", currency="EUR", theme="dark").json()["url"])
    assert head == f"{main.FRONTEND_PUBLIC_URL}/app.html"
    assert (p["section"], p["lang"], p["currency"], p["theme"], p["shop"]) == ("finance", "de", "EUR", "dark", B)
    answer = enter(w, p["handover"])
    d = answer.json()
    assert answer.headers["cache-control"] == "no-store" and d["user"]["email"] == HOME_B and "access_token" not in answer.text
    assert d["shopify_url"].startswith("https://admin.shopify.com/store/ikinci-magaza")
    me = w.c.get("/auth/me", headers={"Authorization": f"Bearer {d['token']}"}).json()["user"]
    assert me["email"] == HOME_B and [s["domain"] for s in me["stores"]] == [B]
    claims = main.verify_token(SimpleNamespace(credentials=d["token"]))
    assert claims["exp"] - time.time() < 12.1 * 3600
    after = w.user(HOME_B)
    assert {k: after[k] for k in ("plan", "stores", "analyses_this_month")} == {k: before[k] for k in ("plan", "stores", "analyses_this_month")}
    assert len(w.db.table("users").select("email").execute().data) == 2
    assert enter(w, p["handover"]).status_code == 401  # used


def test_the_code_is_stored_only_as_a_hash_and_ends_after_two_minutes(w, monkeypatch):
    code = parts(ask(w).json()["url"])[1]["handover"]
    assert code not in str(w.db.table("ops_user_state").select("*").execute().data)
    now = time.time()
    monkeypatch.setattr(web_handover, "time", SimpleNamespace(time=lambda: now + 121))
    assert enter(w, code).status_code == 401


def test_a_code_opens_no_other_store(w):
    code = parts(ask(w).json()["url"])[1]["handover"]
    assert enter(w, code, A).status_code == 401 and enter(w, "", B).status_code == 401 and enter(w, "x" * 43, B).status_code == 401
    assert enter(w, code, "kotu.example.com").status_code == 401
    assert enter(w, code).status_code == 200  # the wrong attempts did not use it up


def test_only_shopifys_own_session_for_this_store_gets_a_code(w):
    assert ask(w, session_shop=C).status_code == 401
    assert ask(w, domain=C).status_code == 409  # not connected: no account is made for it
    assert len(w.db.table("users").select("email").execute().data) == 2
    main.app.dependency_overrides.pop(main.verify_shopify_session_token, None)
    assert w.c.post("/shopify/app/web-code", json={"shop": B}).status_code in (401, 403)
    assert w.c.post("/shopify/app/web-code", json={"shop": B}, headers=w.auth(HOME_B)).status_code in (401, 500)  # an OPS session is not enough


def test_a_store_that_left_or_moved_since_gets_nobody_in(w):
    code = parts(ask(w).json()["url"])[1]["handover"]
    w.put(HOME_B, stores=[{**shop(B), "status": "uninstalled"}])
    assert enter(w, code).status_code == 401
    w.put(HOME_B, stores=[shop(B)])
    code = parts(ask(w).json()["url"])[1]["handover"]
    w.put(HOME_B, stores=[]); w.put(OWNER, stores=[shop(A, "growth"), shop(B)])
    assert enter(w, code).status_code == 401


def test_a_disabled_account_gets_nobody_in(w):
    code = parts(ask(w).json()["url"])[1]["handover"]
    w.put(HOME_B, is_active=False)
    assert enter(w, code).status_code == 401


def test_the_session_ends_when_the_store_is_removed(w):
    token = enter(w, parts(ask(w).json()["url"])[1]["handover"]).json()["token"]
    head = {"Authorization": f"Bearer {token}"}
    assert w.c.get("/auth/me", headers=head).status_code == 200
    w.put(HOME_B, stores=[{**shop(B), "status": "uninstalled"}])
    main._WEB_SHOP_OPEN.clear()  # a minute later
    assert w.c.get("/auth/me", headers=head).status_code == 401
    assert w.c.post("/workspace/store-link-code", headers=head).status_code == 401
    assert w.c.get("/auth/me", headers=w.auth(HOME_B)).status_code == 200  # an ordinary session is not touched


def test_nothing_sent_can_change_where_the_code_goes(w):
    head, p = parts(ask(w, section="https://evil.example/#x", lang="xx", currency="<b>", theme="//evil").json()["url"])
    assert head == f"{main.FRONTEND_PUBLIC_URL}/app.html" and set(p) == {"handover", "shop"}
