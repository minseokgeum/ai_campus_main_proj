"""브라우저 시각을 바꿔 가며 원래 버전(/orig/)을 확인한다: 주말·휴장일·늦어진 아침·개장 뒤 다시 받기·예상 없는 날.

12/26에 고친 것: ① 토요일에 하루 전 종가로 계산하던 보유 금액 ② 날짜를 빼고 센 남은 시간 ③ 휴장일 아침을 안내하던 것
④ 같은 화면을 열어 두면 새 값을 받지 않던 것 ⑤ 예상을 만들지 못한 날이 '개장 전에 고정한 기록'으로 나오던 것.

실행(서버가 떠 있어야 함): python tests/smoke_clock.py [http://127.0.0.1:8520]
기대값은 화면이 아니라 API 자료와 휴장일 목록으로 여기서 따로 계산한다.
"""
import datetime as dt
import json
import sys
import urllib.request

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8520"
KST = dt.timezone(dt.timedelta(hours=9))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
bad, n = [], 0


def api(path, body=None):
    req = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), headers={"content-type": "application/json"})
    return json.load(urllib.request.urlopen(req))


def check(name, ok, got=""):
    global n
    n += 1
    if not ok:
        bad.append((name, str(got)[:300]))


meta = api("/api/meta")
off = set(meta["holidays"])
last = meta["default"]                                   # 자료가 있는 마지막 거래일
won = lambda v: f"{round(v):,}원"
md = lambda T: f"{int(T[4:6])}/{int(T[6:])}({'월화수목금토일'[dt.date(int(T[:4]), int(T[4:6]), int(T[6:])).weekday()]})"


def at(T, hhmm):
    return dt.datetime.strptime(f"{T} {hhmm}", "%Y%m%d %H:%M").replace(tzinfo=KST)


def next_open(T, include=False):
    d = dt.datetime.strptime(T, "%Y%m%d").date() + dt.timedelta(days=0 if include else 1)
    while d.weekday() > 4 or d.strftime("%Y%m%d") in off:
        d += dt.timedelta(days=1)
    return d.strftime("%Y%m%d")


def left(now, T):
    m = int((at(T, "06:30") - now).total_seconds() // 60)
    return f"{m // 60}시간 {m % 60}분" if m >= 60 else f"{m}분"


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True)

    def page(now, hash_="", route=None):
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        ctx.add_init_script("try { localStorage.setItem('ob.intro', '1'); localStorage.setItem('ob.coach', '1'); } catch (e) {}")
        pg = ctx.new_page()
        pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.clock.install(time=now)
        if route:
            route(pg)
        pg.goto(f"{BASE}/orig/#{hash_}", wait_until="networkidle")
        pg.wait_for_function("!document.querySelector('#screen .skel')")
        return pg

    # ① ② 장이 끝난 다음 날(마지막 거래일 다음 날) 14:55 — 마지막 종가로 계산하고, 다음 거래일 06:30까지 날짜를 넣어 센다
    next_day = (at(last, "14:55") + dt.timedelta(days=1)).strftime("%Y%m%d")
    for now in (at(next_day, "14:55"), at(next_day, "22:10") + dt.timedelta(days=1)):
        T = next_open(now.strftime("%Y%m%d"), include=now.hour < 18)
        for a in [x["id"] for x in api("/api/accounts")]:
            pf = api("/api/portfolio", dict(T=last, account_id=a))
            hs = [h for h in pf["account"]["holdings"] if h["code"] in pf["stocks"]]
            tot = sum(h["q"] * (pf["stocks"][h["code"]].get("last") or [pf["stocks"][h["code"]]["pc"]])[0] for h in hs)
            pg = page(now, f"T=live&acct={a}&tab=brief")
            txt = pg.inner_text("#screen")
            check(f"{now:%m/%d %H:%M} {a} 남은 시간", left(now, T) in txt.replace("\n", ""), txt[:200])
            check(f"{now:%m/%d %H:%M} {a} 다음 아침", f"{int(T[4:6])}월 {int(T[6:])}일" in txt, txt[:200])
            pg.click("[data-act=tab][data-tab=mine]")
            txt = pg.inner_text("#screen .hold-card")
            check(f"{now:%m/%d %H:%M} {a} 내 종목 금액", won(tot) in txt and f"{md(last)} 종가 기준" in txt, f"기대 {won(tot)} / {txt}")
            check(f"{now:%m/%d %H:%M} {a} 지난 예상을 오늘 예상으로 부르지 않음", "오늘 예상 +" not in pg.inner_text("#screen") and "오늘 예상 −" not in pg.inner_text("#screen"))
            pg.click("[data-act=hosthome]")
            txt = pg.inner_text("#screen")
            check(f"{now:%m/%d %H:%M} {a} 증권사 홈 금액", won(tot) in txt and "어제 종가" not in txt and f"{md(last)} 종가 기준" in txt, f"기대 {won(tot)} / {txt[:300]}")
            check(f"{now:%m/%d %H:%M} {a} 오류 없음", not pg.errs, pg.errs)
            pg.context.close()

    # 06:30이 지났는데 카드가 없는 아침, 개장까지 안 나온 아침
    T = next_open(last)
    for hm, word in (("06:45", "늦어지고 있어요"), ("09:30", "나오지 않았어요")):
        pg = page(at(T, hm), "T=live&acct=A&tab=brief")
        txt = pg.inner_text("#screen")
        check(f"{T} {hm} {word}", word in txt and "시간 " not in pg.inner_text("#screen .hero .big"), txt[:200])
        pg.context.close()

    # ③ 휴장일 전날 저녁: 다음 아침이 휴장일이 아니라 그다음 거래일
    for h in sorted(x for x in off if x > last)[:4]:
        eve = (dt.datetime.strptime(h, "%Y%m%d") - dt.timedelta(days=1)).strftime("%Y%m%d")
        T = next_open(eve)
        pg = page(at(eve, "19:00"), "T=live&acct=A&tab=brief")
        txt = pg.inner_text("#screen")
        check(f"{eve} 19:00 다음 아침 {T}", f"{int(T[4:6])}월 {int(T[6:])}일" in txt and left(at(eve, "19:00"), T) in txt.replace("\n", ""), txt[:200])
        pg.context.close()

    # ④ 개장 직후 연 화면: 같은 탭에서 5분 뒤 새 시작가로 바뀌고, 바꿔 본 수량은 남는다
    pf = api("/api/portfolio", dict(T=last, account_id="A"))
    code = next(h["code"] for h in pf["account"]["holdings"] if pf["stocks"].get(h["code"], {}).get("y") is not None)
    fresh = {"on": False}

    def stale(pg):                                      # 처음에는 한 종목 시작가를 전일 종가(0%)로 준다(12/1에 실제로 있었던 일)
        def go(route):
            body = route.fetch().json()
            if not fresh["on"]:
                body["stocks"][code]["y"] = 0
            route.fulfill(json=body)
        pg.route("**/api/portfolio", go)
    pg = page(at(last, "09:02"), "T=live&acct=A&tab=brief", stale)
    row = f"#screen [data-row='{code}']"
    check("09:02 시작가 0%", "0.00%" in pg.inner_text(f"{row} [data-f=pct]"), pg.inner_text(row))
    pg.click(f"{row} [data-step='1']")
    q = pg.inner_text(f"{row} [data-f=q]")
    fresh["on"] = True
    with pg.expect_response("**/api/portfolio"):
        pg.clock.fast_forward("05:05")
    y = pf["stocks"][code]["y"]
    want = f"{abs(y) * 100:.2f}%"
    pg.wait_for_function("([s, w]) => document.querySelector(s).textContent.includes(w)", arg=[f"{row} [data-f=pct]", want], timeout=5000)
    check("5분 뒤 새 시작가", want in pg.inner_text(f"{row} [data-f=pct]"), pg.inner_text(row))
    check("바꿔 본 수량 유지", pg.inner_text(f"{row} [data-f=q]") == q, q)
    check("④ 오류 없음", not pg.errs, pg.errs)
    pg.context.close()

    # ⑤ 발행 기록: 예상을 만든 카드가 없는 날은 '개장 전' 기록이라고 하지 않는다
    pg = page(at(next_day, "14:55"))
    for d in meta["days"]:
        r = api(f"/api/day/{d['T']}?slot=0811")["record"]
        pg.evaluate(f"location.hash = 'T={d['T']}&slot=0811&acct=A&tab=brief'")
        pg.wait_for_function(f"document.querySelector('#ctl-day').value === '{d['T']}' && !document.querySelector('#screen .skel')")
        rec, foot = pg.inner_text("#record"), pg.inner_text("#screen .foot")
        before = any(v["before_open"] for v in r["sealed"].values())
        check(f"{d['T']} 발행 기록", before or not any(w in rec + foot for w in ("장 전 고정 기록", "개장 전에 고정", "(개장 전)에")), rec + foot[-120:])
        if r["kind"] == "live" and not r["sealed"]:
            check(f"{d['T']} 예상 없음", "예상을 만들지 않았어요" in rec and "예상을 만들지 않았어요" in foot, rec)
    pg.context.close()
    b.close()

print(json.dumps(dict(checked=n, bad=len(bad)), ensure_ascii=False))
for x in bad:
    print(x)
sys.exit(1 if bad else 0)
