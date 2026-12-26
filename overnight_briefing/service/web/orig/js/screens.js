// 화면 다섯 개와 아래에서 올라오는 창의 HTML. 상태는 app.js가 넘겨 준다(m = 지금 계좌·수량으로 만든 값 묶음).
import { gradeText, esc, tone, toneP, pct, pct2, won, num, man, tick, dlabel, avatar, priceShort, I, kst, AI, tradeAmt, dayWord } from "./fmt.js";
import { bandHtml, domain } from "./band.js";
import { spark, miniLine, nightChart, recordBars, histChart, relGraph, acctMap } from "./charts.js";
import { summary, stockNote, nightCaption } from "./llm.js";

const GRADE = { "높음": ["hi", 3], "보통": ["", 2], "낮음": ["lo", 1] };
const meter = (n) => `<span class="meter">${[1, 2, 3].map((i) => `<i class="${i <= n ? "f" : ""}"></i>`).join("")}</span>`;
// 믿을 정도 = 카드의 방향 등급(D08: 8시 장전 흐름이 9시 시가까지 이어질 가능성, 11/24 나은 결정). 1·2차 예측 거리(E107, t08.trust)는 낮음일 때 '07:30 예상과 크게 달라짐'으로만 보인다
const gradeChip = (g) => (g ? `<button class="chip btn ${GRADE[g.level][0]}" data-act="info" data-info="grade">방향 믿을 정도 ${gradeText(g)} ${meter(GRADE[g.level][1])}</button>` : "");
const hhmm = (n, T) => { const [d, t] = n.time.split(" "); const today = +d.split("/")[1] === +T.slice(6); return (today ? "오늘 " : "어제 ") + t; };
export const gist = (n) => { const p = (n.path || "").split(" → "); return n.tier === "AI 판정" && p.length >= 3 ? p[0] : null; };
export const usNode = (d, us) => { const k = us.replace(/\(.+\)/, "").trim(); return d.graph.nodes.find((x) => x.name === us || x.name.replace(/\(.+\)/, "").trim() === k || x.name.startsWith(k) || k.startsWith(x.name)); };
const tierChip = (n) => `<span class="chip ${n.tier === "규칙 확인" ? "yel" : ""}">${n.tier === "규칙 확인" ? "제목에 직접 언급" : "AI가 이은 관계"}</span>`;
const effChip = (e) => (e === "수요 증가 쪽" || e === "수요 감소 쪽" ? `<span class="chip">${e}</span>` : "");

const S_PIN = (r, s) => (r.pin != null ? `<button class="chip btn accent" data-act="unpin" data-code="${s.code}" aria-label="정한 시작가 지우기">시작가 ${pct(r.pin)} 가정 ${I.x.replace('width="14" height="14"', 'width="10" height="10"')}</button>` : "");

export function newsItem(n, m, T) {
  const g = gist(n), mine = n.stocks.filter((s) => m.codes.has(s.code)), rest = n.stocks.length - mine.length;
  return `<button class="news" data-act="news" data-id="${n.id}">
    <div class="meta"><span class="t">${hhmm(n, T)}</span>${tierChip(n)}${effChip(n.effect)}</div>
    <h3 data-llm="2">${esc(g || n.headline)}</h3>${g ? `<div class="en">${esc(n.headline)}</div>` : ""}
    <div class="path"><span class="node us">${esc(short(n.us))}</span><span class="node rel">${I.sm} ${esc(n.relation)} ${I.sm}</span>${mine.slice(0, 3).map((s) => `<span class="node mine">${esc(s.name)}</span>`).join("")}${mine.length > 3 ? `<span class="node mine">+${mine.length - 3}</span>` : ""}${!mine.length && rest > 0 ? `<span class="node">다른 종목 ${rest}</span>` : ""}</div>
  </button>`;
}

/** 종목 줄 맨 위의 가격·금액. 9시 탭은 예상이 아니라 실제 시작가를 보여 준다(12/26: 예상가가 나와서 시초가로 잘못 읽혔다) */
export function rowPrice(r, m) {
  const s = r.s, live = r.pin != null, act = !live && m.showAct && s.y != null, v = live ? r.pin : act ? s.y : s.H;
  return { live, act, v, amt: live ? r.value * v : act ? r.yAmt : r.Hamt, word: live ? "가정" : act ? "시작가" : "예상" };
}
function stockRow(r, m, st, d) {
  const s = r.s, { live, act, v, amt, word } = rowPrice(r, m), watch = r.h.q === 0 && r.q === 0;
  const avgR = r.h.avg > 0 ? r.h.avg / s.pc - 1 : null;
  const news = (m.newsBy[s.code] || 0) + (m.briefBy[s.code] || 0), g = st.slot !== "0730" ? s.grade : null;
  const nxt = st.slot !== "0730" ? s.nxt_g : null;
  const nxtOut = nxt != null && !(s.b80[0] <= nxt && nxt <= s.b80[1]);
  const chips = [S_PIN(r, s), gradeChip(g)];
  s.cautions.forEach((c) => chips.push(`<button class="chip btn lo" data-act="stock" data-code="${s.code}">${I.warn.replace('width="16" height="16"', 'width="12" height="12"')} ${esc(c.title)}</button>`));
  const nxtNote = nxtOut && st.slot === "0811" && !m.showAct;   // 11/20: 08:11엔 아래 흐름 줄에 '그래서 어땠나' 한 줄을 붙이고 칩은 뺀다
  if (nxtOut && !nxtNote) chips.push(`<button class="chip btn lo" data-act="info" data-info="nxtout">개장 전 거래가 07:30 예상 범위보다 ${nxt > s.b80[1] ? "높아요" : "낮아요"}</button>`);
  if (news) chips.push(`<button class="chip btn" data-act="stock" data-code="${s.code}">${I.news} 밤사이 소식 ${news}</button>`);
  if (s.eve && s.eve.r != null) chips.push(`<button class="chip btn" data-act="info" data-info="eve">어제 저녁 거래 <b class="${tone(s.eve.r)}" style="margin-left:3px">${pct(s.eve.r)}</b></button>`);   // 참고용(띠 계산에 넣지 않음)
  if (watch) chips.unshift(`<span class="chip accent">관심 종목</span>`);
  if (avgR != null) { const e = tick(s.pc * (1 + v)) / r.h.avg - 1; chips.push(`<span class="chip" title="평균단가 ${num(r.h.avg)}원">${live ? "정한 " : act ? "9시 " : "예상 "}시작가는 내 평균 단가보다 <b class="${tone(e)}" style="margin-left:3px">${pct(e)}</b></span>`); }
  let flow = "";
  if (m.showAct && s.y != null) {
    flow = `<div class="stock-flow"><span>예상 <b class="${tone(s.H)}">${pct(s.H)}</b></span>${I.sm}${nxt != null ? `<span>개장 전 <b class="${tone(nxt)}">${pct(nxt)}</b></span>${I.sm}` : ""}<span>실제 <b class="${tone(s.y)}">${pct(s.y)}</b></span>
      <span class="chip ${s.inb ? "hi" : "lo"}" style="margin-left:auto">${s.inb ? "예상대로" : s.y > s.b80[1] ? "예상보다 높게" : "예상보다 낮게"}</span></div>`;
  } else if (st.slot === "0811" && nxt != null) {           // 11/17: 07:30 예상과 08:10 개장 전 거래를 한 줄로 잇는다(실시간 시세는 증권사 몫)
    flow = `<div class="stock-flow"><span>07:30 예상 <b class="${tone(s.H0730 ?? s.H)}">${pct(s.H0730 ?? s.H)}</b></span>${I.sm}<span>08:11 2차 예측(NXT) <b class="${tone(nxt)}">${pct(nxt)}</b></span>
      <span class="chip ${nxtOut ? "lo" : "hi"}" style="margin-left:auto">${nxtOut ? (nxt > s.b80[1] ? "07:30 범위 위" : "07:30 범위 아래") : "07:30 범위 안"}</span></div>`
      + (nxtNote ? `<button class="flow-note" data-act="info" data-info="nxtout">지난 1년 기록으로는 이런 날 10번 중 6~7번, 9시 시작가도 ${nxt > s.b80[1] ? "높은" : "낮은"} 쪽으로 벗어났어요 ${I.chev}</button>` : "");
  }
  return `<article class="stock" data-row="${s.code}">
    <button class="stock-top" data-act="stock" data-code="${s.code}">${avatar(s.code, s.name)}
      <span class="nm"><b>${esc(s.name)}</b><span data-f="sub">${dayWord(s.pc_date, d.T)} ${priceShort(s.pc)}원 ${I.sm} ${word} ${priceShort(tick(s.pc * (1 + v)))}원</span></span>
      <span class="amt"><b class="num ${watch ? "" : tone(amt)}" data-f="amt">${watch ? "관심" : won(amt)}</b><span class="num" data-f="pct">${live ? "가정 " : ""}${pct2(v)}</span></span></button>
    ${bandHtml(s, { dom: m.dom, slot: st.slot, showActual: m.showAct, pin: r.pin, avg: avgR })}
    <div class="stock-foot">
      <div><span class="stepper${r.changed ? " changed" : ""}" data-stepper="${s.code}"><button data-step="-1" aria-label="수량 줄이기" ${r.q <= 0 ? "disabled" : ""}>${I.minus}</button><span class="q" data-act="qty" data-code="${s.code}"><span data-f="q">${num(r.q)}</span><small>주</small></span><button data-step="1" aria-label="수량 늘리기">${I.plus}</button></span></div>
      <div class="range"><span data-f="was" class="was" ${r.changed ? "" : "hidden"}>잔고 ${num(r.h.q)}주에서 바꿔 보는 중</span>${watch ? "금액은" : "노란 막대 안이면"} <b data-f="range">${watch ? "수량을 넣으면 보여요" : `${man(r.lo)} ~ ${man(r.hi)}`}</b></div>
    </div>
    ${moreHtml(chips.filter(Boolean), flow, combinedHtml(d, s.code, { s, act: m.showAct, nb: m.newsBy[s.code] || 0 }), news)}
  </article>`;
}

/** 11/22 저녁: 계산을 끝내 준다 — 잠들 때 본 야간선물이 아침에 어떻게 바뀌었는지, 이 계좌는 야간선물 1%에 얼마씩 움직이는지.
    1%당 금액 = 오늘 예상 합 ÷ 야간선물 변화(모델이 쓴 같은 비율). 밤이 작으면(1% 미만) 나눗셈이 흔들려 생략한다 */
function nightLine(m, d, st) {
  const n = d.night, x = d.market && d.market.x;
  if (m.showAct || !n || !n.pts || !n.pts.length || x == null || !m.rows.some((r) => r.q > 0)) return "";
  const bed = st.bed || "00:00", [bh, bm] = bed.split(":").map(Number), t0 = Number(n.t0.slice(11, 13)) * 60 + Number(n.t0.slice(14, 16));
  const mi = ((bh * 60 + bm - t0) % 1440 + 1440) % 1440;
  const p = n.pts.find((q) => q[0] >= mi) || n.pts[n.pts.length - 1], xb = p[1] / n.day_close - 1;
  const k = Math.abs(x) >= 0.01 ? m.H0730sum / (x * 100) : null;
  const a = `잠들 때(${bed}) 야간선물 ${pct2(xb)}${k ? `(이 계좌로 약 ${man(k * xb * 100)})` : ""} → 06:00 마감 ${pct2(x)}`;
  const b = k ? `이 계좌는 야간선물 1%에 약 ${man(Math.abs(k)).replace(/^[+−-]/, "")}씩 움직이는 구성이에요.` : "";
  return `<div class="night-line"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ""}</div>`;
}
export function heroHtml(m, d, st) {
  const sv = m.stockValue, act = m.showAct && m.actSum != null, hypo = m.pinned;
  const main = act ? m.actSum : hypo ? m.hypoSum : m.Hsum;
  const label = act ? "9시 시작가로 본 내 주식 변화" : hypo ? "내가 정한 시작가로 본 내 주식 변화" : "9시에 예상되는 내 주식 변화";
  const now = { "0730": 1, "0811": 2, "0900": 3 }[st.slot];
  const pillOpen = st.slot === "0900" && d.has_open;
  // 11/19: 개장 전 거래가 없는 날(수능일 등, core/extras.py SPECIAL)엔 08:11도 07:30과 같은 값이다. 개장 시각도 그날 값을 쓴다
  const noPre = !!(d.special && d.special.premarket === false), openAt = (d.special && d.special.open) || "09:00";
  const sealed = d.record && d.record.sealed, no730 = !!(sealed && Object.keys(sealed).length && !sealed["0730"]);
  let h = `<div class="when"><span>${d.label}</span><span class="live${pillOpen ? " open" : ""}"><i></i>${st.slot === "0730" ? "07:30 기준 · 장 전" : st.slot === "0811" ? "08:11 기준 · 장 전" : pillOpen ? `${(d.special && d.special.open) || "09:00"} 개장` : "개장 전"}</span></div>`;
  if (d.no_pred) {
    // 12/26: 예측을 만들지 않은 날(선물 만기 다음 날 등)엔 0원 대신 이유를 보여 준다(core/bundle.py no_pred)
    h += `<div class="label">${label}</div><div class="big num flat">예상 없음</div><div class="nopred">${esc(d.no_pred)}</div>`;
  } else {
  h += `
    <div class="label">${label}<button class="eye" data-act="hideamt" aria-label="${st.hideAmt ? "금액 보기" : "금액 가리기"}" aria-pressed="${st.hideAmt ? "true" : "false"}">${st.hideAmt ? I.eyeOff : I.eye}</button></div>
    <div class="big num ${tone(main)}">${won(main)}<small>${pct2(sv ? main / sv : null)}</small></div>
    ${shareHtml(m)}${nightLine(m, d, st)}
    <div class="flow"><div><span>${dayWord(d.D, d.T)} 종가 기준</span><b class="num">${won(sv, false)}</b></div>${I.arrow}<div><span>${act ? "9시 시작가 기준" : hypo ? "정한 시작가 기준" : "예상 시작가 기준"}</span><b class="num">${won(sv + main, false)}</b></div></div>`;
  // 11/22: 종목별 막대는 위 3종목 + 그 외. 금액 옆에 같은 방향 안 몫(%)을 붙이고, 줄을 누르면 그 종목으로 간다
  const cs = m.rows.filter((r) => r.q > 0).map((r) => ({ n: r.s.name, code: r.s.code, v: amtOf(m, r) })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  if (cs.length > 1) {
    const top = cs.slice(0, 3), rest = cs.slice(3), all = rest.length ? [...top, { n: `그 외 ${rest.length}종목`, v: rest.reduce((a, c) => a + c.v, 0) }] : top;
    const mx = Math.max(...all.map((c) => Math.abs(c.v)), 1), sh = sides(m);
    const share = (c) => { const tot = c.v < 0 ? sh.dec : sh.inc; return c.code && tot && c.v ? `<small>${Math.round((Math.abs(c.v) / Math.abs(tot)) * 100)}%</small>` : ""; };
    h += `<div class="contrib"><div class="ch"><span>종목별로 보면</span><span>가운데 = 어제 종가</span></div>${all.map((c) => `<${c.code ? `button class="cr" data-act="jump" data-code="${c.code}"` : 'div class="cr"'}><span class="cn">${esc(c.n)}</span><span class="cb"><i class="${c.v < 0 ? "neg" : "pos"}" style="width:${((Math.abs(c.v) / mx) * 50).toFixed(1)}%"></i></span><b class="num ${tone(c.v)}">${won(c.v)}${share(c)}</b></${c.code ? "button" : "div"}>`).join("")}</div>`;
  }
  const ex = m.account.excluded;
  if (ex.length) h += `<div class="tiny" style="margin-top:8px">${esc(ex.slice(0, 3).map((x) => x.name).join("·"))}${ex.length > 3 ? ` 외 ${ex.length - 3}종목` : ""}은 예상 가격대가 없어 금액 계산에서 빠졌어요.</div>`;
  if (st.slot === "0811" && !act) h += `<div class="tiny" style="margin-top:8px">${noPre ? "오늘은 개장 전 거래가 없어 07:30 예상과 같아요." : `08:10까지 마지막 NXT 체결가를 반영한 2차 예측으로 계좌 예상을 업데이트했어요(07:30 계좌 예상 ${man(m.H0730sum)}). 장전 가격 자료가 없는 종목에는 07:30 예상을 썼어요.`}</div>`;
  if (m.changed || m.pinned) h += `<div class="what-if"><span>${m.changed && m.pinned ? "수량과 시작가를" : m.changed ? "수량을" : "시작가를"} 바꿔서 보는 중이에요</span><button data-act="reset">${I.undo} 되돌리기</button></div>`;
  if (act) {
    const got = m.rows.filter((r) => r.s.y != null), ok = got.filter((r) => r.s.inb).length, dr = got.filter((r) => r.s.dir != null), dok = dr.filter((r) => r.s.dir).length;
    const hs = m.HsumAct != null ? m.HsumAct : m.Hsum;             // 시가를 못 받은 종목이 있으면 같은 종목끼리만 견준다
    h += `<div class="result"><span class="chip">07:30 예상 ${won(hs)}</span><span class="chip">차이 ${won(m.actSum - hs)}</span><span class="chip ${ok === got.length ? "hi" : ""}">예상대로 ${ok}/${got.length}종목</span>${dr.length ? `<span class="chip">개장 전 방향 맞음 ${dok}/${dr.length}</span>` : ""}${m.actMissing ? `<span class="chip lo">시작가를 아직 못 받은 ${m.actMissing}종목은 빠졌어요</span>` : ""}</div>`;
  } else if (st.slot === "0900") {
    h += `<div class="notice info" style="margin-top:12px">${I.info}<div><b>아직 개장 전이에요</b>${openAt} 시작가가 나오면 아침 예상과 나란히 보여 드려요.</div></div>`;
  }
  }
  h += `<div class="steps"><i class="prog" style="width:${(now / 3) * 75}%"></i>${[["06:00", "야간장 마감", ""], ["07:30", no730 ? "예상 · 없음" : "예상", no730 ? "-" : "0730"], ["08:11", noPre ? "개장 전 거래 없음" : "개장 전 거래", "0811"], [openAt, "개장", "0900"]]
    .map(([t, n, sl], i) => `<button class="${i < now ? "done" : i === now ? "now" : ""}" ${sl === "-" ? "disabled" : sl ? `data-act="slot" data-slot="${sl}"` : 'data-act="tab" data-tab="night"'}><b>${t}</b>${n}</button>`).join("")}</div>
    <div class="tiny" style="margin-top:8px;display:flex;justify-content:space-between;gap:8px"><span>브리핑 받는 시각 ${st.notif || "06:30"} · 잠드는 시각 ${st.bed || "00:00"}</span><button class="link" data-act="notif">설정</button></div>`;
  if (st.slot !== "0730" && d.graded && sv) {
    const sh = { "높음": 0, "보통": 0, "낮음": 0, "없음": 0 };
    m.rows.forEach((r) => (sh[r.s.grade ? r.s.grade.level : "없음"] += r.value));
    const seg = [["높음", "g-hi", "var(--ok)"], ["보통", "g-mid", "var(--mute)"], ["낮음", "g-lo", "#F0A23C"], ["없음", "g-none", "var(--line)"]].filter(([k]) => sh[k] > 0);
    h += `<div class="trust"><div class="sub" style="display:flex;justify-content:space-between"><span>방향 등급별 보유 금액 비중 <span class="tiny">· 전일 종가 기준</span></span><button class="tiny" data-act="info" data-info="grade" style="text-decoration:underline">뜻 보기</button></div>
      <div class="bar">${seg.map(([k, c]) => `<i class="${c}" style="width:${(sh[k] / sv) * 100}%"></i>`).join("")}</div>
      <div class="legend">${seg.map(([k, , c]) => `<span style="--c:${c}">${k === "없음" ? "등급 없음" : k} ${Math.round((sh[k] / sv) * 100)}%</span>`).join("")}</div></div>`;
  }
  return h;
}

export function brief(m, d, st) {
  const mine = d.news.filter((n) => n.stocks.some((s) => m.codes.has(s.code)));
  const x = d.market.x;
  const evs = d.events.filter((e) => !(e.codes && e.codes.length) || e.codes.some((c) => m.codes.has(c) || m.account.excluded.some((x) => x.code === c)));
  // 11/22 개인화 첫 화면: 내 계좌 → (시장 전체 주의) → 먼저 확인할 것 → 내 종목 → 소식 더 → 밤사이 시장 → 일정. 시장 이야기는 내 계좌 뒤로
  // 12/26 나은 요청: 밤사이 시장(야간선물 카드·밤사이 한 줄)을 내 계좌 카드 바로 아래로. '얼마나 → 왜(야간선물) → 무엇부터'의 아침 순서이고, 내 계좌보다 앞에는 두지 않는다
  let h = statusHtml(d, st) + `<section class="sec"><div class="hero hero-card" id="hero">${heroHtml(m, d, st)}</div></section>`;
  if (d.market.cautions.length) h += `<section class="sec" style="padding-top:14px;padding-bottom:14px">${d.market.cautions.map((c) => `<div class="notice">${I.warn}<div><b>${esc(c.title)}</b>${esc(c.body)}</div></div>`).join("")}</section>`;
  h += `<section class="sec"><div class="sec-h"><h2>밤사이 시장</h2><button class="more" data-act="tab" data-tab="night">밤 흐름 ${I.chev}</button></div>${idxCards(d)}
    <button class="night-card" data-act="tab" data-tab="night"><div><div class="sub">코스피200 야간선물 · 06:00 마감</div><div class="v num ${tone(x)}">${pct2(x)}</div>
      <div class="tiny">${d.night ? `${dayWord(d.D, d.T)} 낮 종가 ${d.night.day_close.toFixed(2)} ${"→"} ${d.night.last.toFixed(2)}${d.night.lo_at && x < 0 ? ` · 가장 낮았던 때 ${d.night.lo_at}(${pct(d.night.lo_ret)})` : d.night.hi_at && x > 0 ? ` · 가장 높았던 때 ${d.night.hi_at}(${pct(d.night.hi_ret)})` : ""}` : "어제 낮 종가와 비교한 값"}</div></div>${spark(d.night)}</button></section>` + marketHtml(d);
  const fl = firstLook(m, d, st);
  h += fl.html;
  const nw = m.rows.filter((r) => r.h.q === 0).length, own = m.rows.length - nw;
  const hf = nw && own ? st.hold || "all" : "all";                      // 11/17: 보유 | 관심을 나눠 보기(둘 다 있을 때만 단추가 나온다)
  const shown = sortRows(m.rows.filter((r) => hf === "all" || (hf === "watch") === (r.h.q === 0)), m, st, d);
  const fa = d.forward && d.forward.after;
  h += `<section class="sec"><div class="sec-h"><h2>${nw && own ? "내 종목" : nw ? `관심 종목 ${nw}` : `보유 종목 ${own}`}</h2><button class="more" data-act="info" data-info="band">읽는 법 ${I.chev}</button></div>
    <div class="ordrow"><div class="ord" role="group" aria-label="종목 순서"><button class="${(st.ord || "need") === "need" ? "on" : ""}" data-act="ord" data-v="need">먼저 볼 순</button><button class="${st.ord === "value" ? "on" : ""}" data-act="ord" data-v="value">보유 금액 순</button></div></div>
    ${nw && own ? `<div class="filters holdf">${[["all", "전체", m.rows.length], ["own", "보유 종목", own], ["watch", "관심 종목", nw]].map(([v, t, n]) => `<button class="${hf === v ? "on" : ""}" data-act="hold" data-v="${v}">${t}<small>${n}</small></button>`).join("")}</div>` : ""}
    ${fa && fa.in80 != null ? `<button class="trustline" data-act="tab" data-tab="record"><span>규칙을 고정한 11/2 뒤 ${fa.days}거래일 동안, 200종목 가운데 <b>${fa.in80.toFixed(1)}%</b>가 예상대로 시작했어요(목표 80%)</span>${I.chev}</button>` : ""}
    <div class="legend-row"><span><i class="lg-band"></i>예상 가격대</span><span><i class="lg-dot"></i>예상 시작가</span><span><i class="lg-zero"></i>어제 종가(가운데)</span>${m.rows.some((r) => r.h.avg > 0) ? '<span><i class="lg-avg"></i>내 평균 단가</span>' : ""}${st.slot !== "0730" && !m.showAct ? '<span><i class="lg-nxt"></i>개장 전 거래</span>' : ""}${m.showAct ? '<span><i class="lg-act"></i>실제 시작가</span>' : ""}</div>
    ${shown.map((r) => stockRow(r, m, st, d)).join("")}${m.rows.length ? "" : `<div class="empty">예상 가격대를 볼 수 있는 종목이 없어요.</div>`}
    ${excludedHtml(m, d)}
    <div class="tiny" style="margin-top:10px">노란 막대를 누르거나 끌면 그 가격에 시작했을 때 내 금액을 볼 수 있어요. 수량을 바꿔도 실제 주문은 나가지 않아요.${d.brief && m.rows.some((r) => !(d.brief.stocks || {})[r.s.code]) ? " 밤사이 소식 한 줄(AI)은 지금 시험 종목 18개부터 나와요." : ""}</div></section>`;
  h += briefTop(m, d, mine, fl.shown);
  if (evs.length) h += `<section class="sec"><div class="sec-h"><h2>다가오는 일정</h2><span class="more">7일 안</span></div><div class="rows">${evs.slice(0, 5).map((e) => `<div class="rowline"><div><b style="text-align:left;display:block">${e.kind === "earnings" ? '<span class="chip" style="height:20px;margin-right:4px">내 종목과 이어짐</span>' : e.kind === "special" ? '<span class="chip lo" style="height:20px;margin-right:4px">장 시간 변경</span>' : ""}${esc(e.title)}</b><small>${esc(e.note)}</small></div><span class="chip ${e.dday <= 1 ? "accent" : ""}">${e.label} · ${e.dday ? "D-" + e.dday : "오늘"}</span></div>`).join("")}</div></section>`;
  return h + pipeHtml(d) + foot(d);
}

export const foot = (d) => `<div class="foot">예상 가격대는 지난 비슷한 아침들에 실제 시작가가 들어온 폭으로 만든 참고 값이에요. 약속이나 수익 보장이 아니고, 사고팔라는 권유도 아니에요.<br>${esc(recordLine(d))}</div>`;
export function recordLine(d) {
  const r = d.record, s = r.sealed["0811"] || r.sealed["0730"];
  if (r.kind === "live" && !s) return "이 날은 아침 예상을 만들지 않았어요.";
  if (r.kind === "live") return s && s.before_open ? `이 예상은 ${s.issued}(개장 전)에 고정해 둔 기록이에요.` : `이 예상은 ${s ? s.issued : ""}에 발행돼 장 전에 고정한 기록은 아니에요.`;
  if (r.kind === "forward" && s && s.before_open) return r.same_as_sealed ? `이 예상은 ${s.issued}(개장 전)에 고정해 둔 기록과 같은 숫자예요.` : `이 예상은 ${s.issued}(개장 전)에 발행했고, 화면 숫자는 장 마감 뒤 확정된 자료로 같은 규칙을 다시 계산한 값이에요.`;
  if (r.kind === "forward" && s) return `이 예상은 ${s.issued}에 발행돼 장 전에 고정한 기록은 아니에요.${r.same_as_sealed ? " 장 마감 뒤 다시 계산해도 같았어요." : ""}`;
  if (r.kind === "forward") return "이 날 예상은 11/2에 고정한 규칙으로, 그날 이전 자료만 써서 나중에 다시 계산한 값이에요.";
  return "이 날은 과거 자료를 그날 이전 것만 써서 다시 재생한 화면이에요.";
}

export function night(m, d, st) {
  const n = d.night;
  if (!n) return `<section class="sec"><div class="empty">이 날은 야간선물 1분 자료가 없어요.<br>브리핑의 예상 가격대와 뉴스는 그대로 볼 수 있어요.</div></section>${foot(d)}`;
  const inWin = d.news.filter((x) => x.ts >= n.t0);
  const ch = nightChart(n, d.news);
  const h = `<section class="sec" style="padding-top:12px"><div class="sub">코스피200 야간선물 · 18:00 ~ 06:00</div>
    <div class="hero"><div class="big num ${tone(n.last_ret)}" style="margin-top:2px">${pct2(n.last_ret)}<small class="flat" style="color:var(--sub);font-weight:600">${n.last.toFixed(2)}</small></div></div>
    <div class="tiny">어제 주간 종가 ${n.day_close.toFixed(2)} 대비</div>${ch.html}
    <div class="legend-row" style="margin:10px 0 0"><span><svg width="11" height="12"><path d="M5.5 0l5 6-5 6-5-6z" fill="var(--band)" stroke="var(--band-edge)"/></svg>내 종목과 이어진 기사</span><span><svg width="11" height="12"><path d="M5.5 .7l4.4 5.3-4.4 5.3L1.1 6z" fill="var(--card)" stroke="var(--mute)"/></svg>다른 종목과 이어진 기사</span></div>
    <div class="kpis"><div class="kpi"><span>가장 높았던 때</span><b class="${tone(n.hi_ret)}">${pct(n.hi_ret)}</b><small>${n.hi_at}</small></div><div class="kpi"><span>가장 낮았던 때</span><b class="${tone(n.lo_ret)}">${pct(n.lo_ret)}</b><small>${n.lo_at}</small></div><div class="kpi"><span>거래량</span><b>${num(n.volume)}</b><small>계약</small></div></div>
    <p class="sub" style="margin:14px 0 0;font-size:13.5px;color:var(--ink2)" data-llm="5">${esc(nightCaption(n))}</p></section>
    ${mapSection(m, d, "그래서 오늘 아침 내 종목은")}
    <section class="sec"><div class="sec-h"><h2>밤사이 이어진 기사 ${inWin.length}</h2><span class="more">시간순</span></div>
    ${inWin.length ? inWin.map((x) => newsItem(x, m, d.T)).join("") : `<div class="empty">야간장 시간(18:00~06:00)에 이어진 기사가 없어요.</div>`}
    <div class="tiny" style="margin-top:6px">기사가 나온 시각과 가격 움직임이 겹쳐도, 그 기사 때문에 움직였다고 볼 수는 없어요.</div></section>${foot(d)}`;
  return { html: h, bind: ch.bind };
}

/* ───── 뉴스 브리핑(밤사이 처리·프롬프트 결과) ───── */
const STANCE = { aligned: "예상과 같은 쪽", opposite: "예상과 반대쪽", mixed: "방향이 엇갈림", unclear: "방향을 가리기 어려움" };
const LOCAL = ["127.0.0.1", "localhost"].includes(location.hostname);

/** 띠를 말로 옮긴 문장(코드 계산, 화면의 띠와 같은 값). 띠는 야간선물을 넣어 계산한 값이라 그 사실만 말한다(시장의 원인을 단정하지 않는다). */
export function bandWords(s, x, act) {
  const [lo, hi] = s.b80, H = s.H, k = hi <= 0 ? 0 : lo >= 0 ? 1 : H <= -0.003 ? 2 : H >= 0.003 ? 3 : 4;
  const head = x == null ? "예상 가격대는" : `밤사이 야간선물(${pct2(x)})을 반영한 예상 가격대는`;
  if (act && s.y != null) return `${head} ${["전체가 어제 종가보다 아래였고", "전체가 어제 종가보다 위였고", "어제 종가보다 아래쪽으로 치우쳐 있었고", "어제 종가보다 위쪽으로 치우쳐 있었고", "어제 종가를 가운데 두고 위아래로 비슷했고"][k]}, 9시에는 ${s.inb ? "예상대로" : s.y > hi ? "예상보다 높게" : "예상보다 낮게"} 시작했어요(${pct(s.y)}).`;
  return `${head} ${["전체가 어제 종가보다 아래예요", "전체가 어제 종가보다 위예요", "어제 종가보다 아래쪽으로 치우쳐 있어요", "어제 종가보다 위쪽으로 치우쳐 있어요", "어제 종가를 가운데 두고 위아래로 비슷해요"][k]}.`;
}

/** 소식의 방향과 띠를 나란히 읽는 한 문장(코드). 방향은 밤사이 프롬프트가 기사 내용만으로 가린 값(위쪽·아래쪽·엇갈림·불명)이고, 주가 방향이 아니다. */
function readTogether(c, s) {
  const dir = c && c.news_direction;
  if (dir === "위쪽" || dir === "아래쪽") {
    const good = dir === "위쪽" ? "좋은" : "나쁜", tail = " 기사의 방향이 주가 방향을 뜻하지는 않아요.";
    if (!s || Math.abs(s.H) < 0.001) return `기사 내용만 보면 이 종목에 ${good} 쪽 소식이에요.${tail}`;
    return `기사 내용만 보면 이 종목에 ${good} 쪽 소식이고, 예상과는 ${(s.H > 0) === (dir === "위쪽") ? "같은" : "반대"} 방향이에요.${tail}`;
  }
  if (dir === "엇갈림") return "이어진 소식들의 방향이 서로 엇갈려요.";
  return "이 종목에 좋은 쪽인지 나쁜 쪽인지는 기사만으로 가리기 어려워요.";
}

/** 띠·뉴스 같이 읽기(11/17 낮 되살림): 종목 줄의 띠 아래에 ① 띠를 말로 ② 밤사이 소식(AI 한 줄) ③ 둘을 나란히 읽는 문장을 한 묶음으로.
 *  ctx.s를 주면(브리핑의 종목 줄) 소식이 없는 종목에도 띠 문장과 '소식 없음'을 보여 준다. ctx 없이 부르면(뉴스 탭·종목 창) 전처럼 소식 한 줄만. */
export function combinedHtml(d, code, ctx) {
  const b = d.brief, s = ctx && ctx.s, st = b && (b.stocks || {})[code], c = st && st.combined;
  const band = s ? `<b class="cb-h">예상과 밤사이 소식, 같이 읽기</b><p class="cb-band">${esc(bandWords(s, d.market.x, ctx.act))}</p>` : "";
  const box = (cls, body, meta) => `<div class="combined v4${cls}" data-llm="6">${band}${body}${meta ? `<div class="cb-meta">${meta}</div>` : ""}</div>`;
  const NOTE = "예상 가격대는 이 소식을 넣지 않고 계산했어요";
  if (!b) return s && ctx.nb ? box(" plain", `<p>사업 관계로 이어진 미국 기사가 ${ctx.nb}건 있어요.</p>`, NOTE) : "";      // 밤사이 브리핑이 없던 날: 이은 기사가 있을 때만
  if (!st) return s ? box(" plain", `<p class="mute">이 종목의 밤사이 소식 연결은 아직 준비 중이에요.</p>`, "") : "";
  if (!st.news.length) return s ? (thin(d) ? box(" plain", `<p>모은 기사 중에는 이 종목과 이어진 미국 기사가 없었어요.</p>`, "오늘 밤은 뉴스 검색이 자주 막혀 일부만 모았어요")
    : box(" plain", `<p>밤사이 이 종목과 이어진 미국 기사는 없었어요.</p>`, "")) : "";
  const direct = st.news.filter((n) => n.tier !== "업종·테마"), theme = st.news.length - direct.length;
  if (!direct.length && b.prompt_version !== "stub") return s ? box(" plain", `<p>직접 이어진 미국 기사는 없었고, 같은 업종·테마 소식이 ${theme}건 있어요.</p>`, NOTE) : "";
  const top = direct[0] || st.news[0], n = direct.length || st.news.length;
  const meta = `직접 이어진 소식 ${n}건${top.media_count > 1 ? ` · 대표 소식은 매체 ${top.media_count}곳` : ""} · ${NOTE}`;
  if (c && c.line_ko && c.source !== "rule") return box("", `<p>${c.source === "llm" ? AI : ""}${esc(c.line_ko)}</p>${s ? `<p class="cb-read">${esc(readTogether(c, s))}</p>` : ""}`, meta);
  if (top.short_summary_ko) return box("", `<p>직접 이어진 미국 기사가 ${n}건 있어요. 대표 소식: ${esc(top.short_summary_ko)}</p>`, meta);
  return box(" pending", `<p><span class="ai off">AI</span>밤사이 소식을 풀어 쓴 한 줄은 준비 중이에요. 이어진 기사 ${st.news.length}건은 먼저 볼 수 있어요.</p>`, "");
}

/** 밤사이 한 줄이 '몇 시부터 몇 시까지 나온 소식'으로 쓰였는지(11/17: 한 줄 옆에 기준 시각을 적는다). 처리 기록에 적힌 값 그대로 */
export function winText(d) {
  const p = d.pipeline || {}, w = p.window;
  if (w && w.start && w.end) return `${w.start}~${w.end}에 나온 소식 기준`;
  const c = (p.cutoffs || []).filter((x) => x.deadline && x.deadline.slice(0, 5).replace("/", "") === d.T.slice(4)).map((x) => x.deadline.split(" ")[1]).sort().pop();
  return c ? `${c}까지 모은 소식 기준` : "";
}
const winTag = (d) => { const t = winText(d); return t ? `<span class="win">${t}</span>` : ""; };

/** 11/18: 밤새 뉴스 검색이 막혀 일부만 모은 날(core/extras.py _night_coverage). '이어진 기사 없음'을 '모은 기사 안에서 없음'으로 읽게 한다 */
const thin = (d) => !!(d.pipeline && d.pipeline.coverage && d.pipeline.coverage.partial);
const emptyMine = (d) => (thin(d) ? "모은 기사 중에는 내 종목과 이어진 미국 기사가 없어요." : "밤사이 내 종목과 이어진 미국 기사가 없어요.");
function thinHtml(d) {
  if (!thin(d)) return "";
  const c = d.pipeline.coverage;
  return `<details class="thin">
<summary>${I.info}<b>오늘 밤 뉴스는 일부만 반영됐어요</b><small>자세히</small></summary><p>AI 요약에 쓰는 구글 뉴스 검색이 밤새 자주 막혀 검색어 ${num(c.terms)}개 중 ${num(c.terms_ok)}개만 받았어요(끝까지 돈 수집 ${c.rounds}번 중 ${c.full_rounds}번). ‘이어진 기사 없음’은 모은 기사 안에서의 결과예요. 예상 가격대는 뉴스를 쓰지 않아 그대로예요.</p></details>`;
}
/** 11/18: AI 요약(구글 뉴스)이 비어도 사업 관계로 이어진 기사(다른 경로)는 있을 수 있다. 빈 칸에서 그쪽으로 안내 */
const linkedHint = (d, n) => (n ? `<div style="text-align:center;margin-top:-4px"><button style="font-size:12.5px;color:var(--sub);display:inline-flex;align-items:center;gap:2px;font-weight:500" data-act="filter" data-f="linked">사업 관계로 이어진 기사 ${n}건은 따로 있어요${d.news_meta && d.news_meta.articles ? ` · 밤사이 기사 ${num(d.news_meta.articles)}건에서` : ""} ${I.chev}</button></div>` : "");

// 12/26 나은 요청: 야간선물 카드 위 지표 카드 4개. 국내 주식 보유자가 장 전에 보는 순서(나스닥 → 필라델피아 반도체 → 원/달러 → 미국 10년물).
// 값은 한국 아침 T보다 앞선 마지막 미국 마감(extras.us_cards). 색은 화면에 보이는 자릿수로 반올림한 뒤의 방향
function idxCards(d) {
  const u = d.us_cards;
  if (!u || !u.items || !u.items.length) return "";
  const fx = (v, n) => v.toLocaleString("ko-KR", { minimumFractionDigits: n, maximumFractionDigits: n });
  const val = (it) => (it.unit === "bp" ? fx(it.v, 2) + "%" : it.sym === "USD/KRW" ? fx(it.v, 1) + "원" : fx(it.v, 2));
  const chg = (it) => (it.unit === "bp" ? (it.chg > 0 ? "+" : it.chg < 0 ? "−" : "") + Math.abs(it.chg).toFixed(1) + "bp" : pct(it.chg, 2));
  const tn = (it) => (it.unit === "bp" ? tone(it.chg) : toneP(it.chg, 2));
  return `<div class="idx-grid">${u.items.map((it) => `<div class="idx"><div class="k">${esc(it.k)}</div><div><div class="v num">${val(it)}</div><div class="c num ${tn(it)}">${chg(it)}</div></div>${miniLine(it.spark, tn(it))}</div>`).join("")}</div>
    <div class="idx-note"><span>${esc(u.note)}</span><button data-act="info" data-info="idx">지표 설명 ${I.chev}</button></div>`;
}

export function marketHtml(d) {
  const b = d.brief;
  if (!b) return "";
  const line = b.market && b.market.line_ko;
  return `<section class="sec" style="padding-top:4px"><div class="mkt${line ? "" : " pending"}" data-llm="1">${line ? AI : `<span class="ai off">AI</span>`}<div><b>밤사이 한 줄${winTag(d)}</b><p>${line ? esc(line) : "미국 장 마감까지 모은 기사로 쓰는 밤사이 요약은 준비 중이에요."}</p></div></div>${thinHtml(d)}</section>`;
}

const pathChips = (path) => { const p = String(path || "").split(" → "); return p.map((x, i) => `<span class="node ${i === 0 ? "mine" : i === p.length - 1 ? "us" : "rel"}">${i > 0 && i < p.length - 1 ? `${I.sm} ${esc(x)} ${I.sm}` : esc(x)}</span>`).join(""); };
const storyChip = (n) => (n.story === "새 소식" ? `<span class="chip accent">새 소식</span>` : n.story === "이어짐" ? `<span class="chip">이어지는 소식</span>` : "");

export function briefList(m, d) {
  const bs = (d.brief && d.brief.stocks) || {}, out = [];
  m.rows.forEach((r) => { const v = bs[r.s.code]; if (v && v.news.length) out.push({ code: r.s.code, name: r.s.name, out: false, items: v.news }); });
  m.account.excluded.forEach((x) => { const v = bs[x.code]; if (v && v.news.length) out.push({ code: x.code, name: x.name, out: true, items: v.news }); });
  return out;
}

export function briefItem(n, code) {
  const sum = n.short_summary_ko, rel = n.relation || {};
  return `<button class="news bnews" data-act="bnews" data-code="${code}" data-id="${esc(n.id)}">
    <div class="meta">${n.tier === "업종·테마" ? `<span class="chip">같은 업종·테마</span>` : storyChip(n)}${n.media_count > 1 ? `<span class="chip">매체 ${n.media_count}곳</span>` : ""}<span class="t">${esc(n.source || "")}</span><span>${kst(n.published_at)}</span></div>
    ${sum ? `<h3 data-llm="2">${AI}${esc(sum)}</h3><div class="en">${esc(n.title)}</div>` : `<h3 class="orig" data-llm="2" lang="en">${esc(n.title)}</h3><div class="tiny">한 줄 요약 준비 중 · 원문 제목</div>`}
    ${rel.path ? `<div class="path">${pathChips(rel.path)}</div>` : ""}
  </button>`;
}

export function briefSection(d, code) {
  const v = d.brief && (d.brief.stocks || {})[code];
  if (!v || !v.news.length) return "";
  return `<h4>밤사이 이어진 기사 ${v.news.length}</h4>${v.news.slice(0, 5).map((n) => briefItem(n, code)).join("")}`;
}

/** 내 종목과 이어진 소식 더: '먼저 확인할 것'에서 이미 보인 기사(shown = id 모음)는 뺀다(11/22) */
function briefTop(m, d, mine, shown = new Set()) {
  const bl = briefList(m, d), all = bl.flatMap((g) => g.items.map((n) => ({ n, code: g.code })));
  const once = new Set(), top = [...all].filter((x) => !shown.has("b" + x.n.id) && !once.has(x.n.id) && once.add(x.n.id)).sort((a, b) => (b.n.media_count || 0) - (a.n.media_count || 0) || (a.n.story === "새 소식" ? -1 : 1)).slice(0, 3);
  const rel = mine.filter((n) => !shown.has("r" + n.id));
  const h = (n) => `<section class="sec"><div class="sec-h"><h2>내 종목과 이어진 소식 더</h2>${n ? `<button class="more" data-act="tab" data-tab="news">전체 ${n}건 ${I.chev}</button>` : ""}</div>`;
  const tail = `<div class="tiny" style="margin-top:6px">이어졌다는 건 사업 관계가 있다는 뜻이에요. 이 기사 때문에 주가가 움직였다는 뜻은 아니에요.</div></section>`;
  if (d.brief && top.length) return h(all.length) + top.map((x) => briefItem(x.n, x.code)).join("") + tail;
  if (rel.length) return h(mine.length) + rel.slice(-3).reverse().map((n) => newsItem(n, m, d.T)).join("") + tail;
  return "";                                        // 다 보였거나 없으면 이 구역은 쓰지 않는다(없다는 말은 '먼저 확인할 것'에 있다)
}

function excludedHtml(m, d) {
  const ex = m.account.excluded;
  if (!ex.length) return "";
  const bs = (d.brief && d.brief.stocks) || {};
  return `<div class="out-list"><div class="sub" style="margin:14px 0 6px">예상 가격대는 지금 시가총액이 큰 ${d.universe_n || 200}종목에만 나와요. 아래 종목은 아직 예상 가격대를 드리지 않고, 밤사이 뉴스만 보여 드려요.</div>
    ${ex.map((x) => { const n = (bs[x.code] || { news: [] }).news.length; return `<div class="out-row">${avatar(x.code, x.name)}<span class="nm"><b>${esc(x.name)}</b><small>${num(x.q)}주 · ${x.code}</small></span><span class="chip">예상 없음</span>${n ? `<button class="chip btn" data-act="bstock" data-code="${x.code}">${I.news} ${n}</button>` : ""}</div>`; }).join("")}</div>`;
}

export function news(m, d, st) {
  const mine = d.news.filter((n) => n.stocks.some((s) => m.codes.has(s.code)));
  const f = st.filter, bl = briefList(m, d), nb = bl.reduce((a, g) => a + g.items.length, 0);
  const seg = m.rows.map((r) => [r.s, d.segnews[r.s.code]]).filter(([, v]) => v);
  const tabs = [["brief", "내 종목", nb], ["linked", "사업 관계 기사", mine.length], ["graph", "관계 그림", null], ["macro", "시장 전반",((d.brief && d.brief.market && d.brief.market.items) || []).length || d.macro.length], ["live", "방금 들어온", st.liveFeed ? st.liveFeed.items.length : null]];
  const bar = `<div class="filters">${tabs.map(([id, t, n]) => `<button class="${f === id ? "on" : ""}" data-act="filter" data-f="${id}">${t}${n != null ? `<small>${n}</small>` : ""}</button>`).join("")}</div>`;
  if (f === "graph") return `<section class="sec" style="padding-top:12px;padding-bottom:0">${bar}</section>` + graph(m, d, st);
  if (f === "live") return `<section class="sec" style="padding-top:12px">${bar}${liveHtml(st.liveFeed)}</section>`;
  let body;
  const mk = (d.brief && d.brief.market && d.brief.market.items) || [];
  if (f === "macro" && mk.length) body = `${d.brief.market.line_ko ? `<div class="mkt" style="margin-bottom:8px">${AI}<div><b>밤사이 한 줄${winTag(d)}</b><p>${esc(d.brief.market.line_ko)}</p></div></div>` : ""}${mk.map((n) => `<a class="news bnews" ${n.url ? `href="${esc(n.url)}" target="_blank" rel="noopener noreferrer"` : ""}><div class="meta">${(n.topics || []).slice(0, 2).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}${n.media_count > 1 ? `<span class="chip">매체 ${n.media_count}곳</span>` : ""}<span class="t">${esc(n.source || "")}</span></div>${n.short_summary_ko ? `<h3>${AI}${esc(n.short_summary_ko)}</h3><div class="en" lang="en">${esc(n.title)}</div>` : `<h3 lang="en">${esc(n.title)}</h3>`}</a>`).join("")}`;
  else if (f === "macro") body = d.macro.length ? `<div class="rows">${d.macro.map((x) => `<div class="rowline"><span class="tnum" style="flex:none;font-size:12px">${x.time.split(" ")[1]}</span><b style="text-align:left;flex:1;font-weight:500;font-size:13px;line-height:1.45" lang="en">${esc(x.headline)}</b></div>`).join("")}</div>` : `<div class="empty">시장 전반 기사가 없어요.</div>`;
  else if (f === "linked") body = (mine.length ? [...mine].reverse().map((n) => newsItem(n, m, d.T)).join("") : `<div class="empty">사업 관계로 이어진 미국 기사가 없어요.</div>`)
    + (seg.length ? `<h4 class="h4">업종 낱말이 겹친 기사 <span class="tiny">관련성 확인 전</span></h4><div class="rows">${seg.map(([s, v]) => `<div class="rowline"><div style="min-width:0"><b style="text-align:left;display:block">${esc(s.name)} <span class="tiny">· ${esc(v.group)}</span></b><small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">${esc(v.items[v.items.length - 1].headline)}</small></div><span class="chip">${v.n}건</span></div>`).join("")}</div>` : "");
  else if (!d.brief) body = `<div class="empty">이 날은 밤사이 뉴스 브리핑을 만들지 않았어요.<br>‘사업 관계 기사’에서 그날 기사를 볼 수 있어요.</div>`;
  else body = (d.brief.stub ? `<div class="notice info" style="margin-bottom:12px">${I.info}<div><b>요약·해석은 준비 중이에요</b>밤사이 모으고 같은 소식끼리 묶은 기사를 원문 제목 그대로 먼저 보여 드려요.</div></div>` : "")
    + (bl.length ? bl.map((g) => `<div class="bgroup"><div class="bg-h">${avatar(g.code, g.name)}<b>${esc(g.name)}</b>${g.out ? `<span class="chip">예상 없음</span>` : ""}<span class="tiny">${g.items.length}건</span></div>${combinedHtml(d, g.code)}${g.items.map((n) => briefItem(n, g.code)).join("")}</div>`).join("") : `${thinHtml(d)}<div class="empty">${emptyMine(d)}</div>${mine.length ? `<h4 class="h4">대신 사업 관계로 이어진 미국 기사 ${mine.length}건</h4>${[...mine].reverse().map((n) => newsItem(n, m, d.T)).join("")}` : ""}`);
  // 11/18: 08:15 작업이 프롬프트를 캐시로 다시 돌리면 generated_at이 08:22처럼 바뀐다. 수집 마감은 처리 기록의 창 끝(06:00)을 먼저 쓴다
  const wEnd = d.pipeline && d.pipeline.window && d.pipeline.window.end;
  const line = f === "brief" && d.brief ? `밤사이 수집 ${wEnd ? `${d.T.slice(4, 6) * 1}/${d.T.slice(6) * 1} ${wEnd} 마감분` : d.brief.generated_at ? kst(d.brief.generated_at) + " 마감분" : ""}${d.brief.model ? ` · 요약 ${esc(d.brief.model)}` : ""}` : esc(d.news_meta.line);
  return `<section class="sec" style="padding-top:12px">${bar}${body}</section>
    <div class="foot">${line}<br>이어졌다는 건 사업 관계가 있다는 뜻이에요. 기사의 방향은 주가 방향이 아니고, 원인을 단정하거나 매매를 권하지 않아요.</div>`;
}

export function briefSheet(n, code, d) {
  const rel = n.relation || {}, name = ((d.brief.stocks || {})[code] || {}).name || code;
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>밤사이 이어진 기사<small>${esc(name)} · ${kst(n.published_at)} · ${esc(n.source || "")}</small></h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><div class="meta" style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap">${storyChip(n)}${n.media_count ? `<span class="chip">매체 ${n.media_count}곳</span>` : ""}${(n.article_types || []).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div>
    ${n.short_summary_ko ? `<div class="bs-title">${AI}${esc(n.short_summary_ko)}</div><div class="sub" style="margin-top:6px" lang="en">${esc(n.title)}</div>` : `<div class="bs-title" lang="en">${esc(n.title)}</div><div class="tiny" style="margin-top:4px">한국어 한 줄 요약은 준비 중이에요.</div>`}
    <h4>어떻게 이어지나요</h4>
    <div class="edge-card" style="margin-top:0">${rel.path ? `<div class="hd">${pathChips(rel.path)}</div>` : ""}${rel.evidence ? esc(rel.evidence) : "그래프에 적힌 연결 근거가 없어요."}
      ${rel.source_ref ? `<div class="src">근거 출처: ${esc(rel.source_ref)}</div>` : ""}${rel.terms ? `<div class="src">걸린 검색어: ${esc(rel.terms)}</div>` : ""}</div>
    ${n.reason ? `<h4>AI가 본 연결 이유</h4><p class="sub ai-p" style="margin:0">${AI}${esc(n.reason)}</p>` : ""}
    ${(n.other_titles || []).length ? `<h4>같은 소식의 다른 제목</h4>${n.other_titles.map((t) => `<div class="sub" style="margin-bottom:6px" lang="en">${esc(t)}</div>`).join("")}` : ""}
    ${n.url ? `<a class="btn-line" style="margin-top:16px" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">원문 기사 열기 ${I.ext}</a>` : ""}
    <div class="tiny" style="margin-top:18px">이어졌다는 건 그래프의 사업 관계로 검색어가 걸렸다는 뜻이에요. 기사의 방향은 주가 방향이 아니에요.</div></div>`;
}

export function bstockSheet(code, d, name) {
  const v = d.brief && (d.brief.stocks || {})[code];
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h">${avatar(code, name)}<h3>${esc(name)}<small>${code} · 예상 없음</small></h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><p class="sub" style="margin:0 0 4px">예상 가격대는 지금 시가총액이 큰 200종목에만 나와요. 이 종목은 밤사이 이어진 기사만 보여 드려요.</p>${combinedHtml(d, code)}${v ? v.news.map((n) => briefItem(n, code)).join("") : `<div class="empty">밤사이 이어진 기사가 없어요.</div>`}</div>`;
}

/* ───── 내 종목: 예시 계좌 보기 · 내 잔고 넣기 ───── */
export function draftRows(draft) {
  if (!draft.length) return `<div class="empty" style="padding:18px 0">아직 넣은 종목이 없어요. 위에서 종목을 찾아 넣거나, <button class="link" data-act="copyacct" data-id="A">예시 계좌 A를 가져와</button> 고쳐 보세요.</div>`;
  return draft.map((h) => `<div class="drow" data-code="${h.code}"><div class="dn"><b>${esc(h.name)}</b><small>${h.code}${h.in_model ? "" : " · 예상 없음"}</small></div>
    <label><span>수량${h.q === 0 ? " · 관심" : ""}</span><input type="number" inputmode="numeric" min="0" max="10000000" step="1" data-f="q" value="${h.q}" aria-label="${esc(h.name)} 수량(0이면 관심 종목)"></label>
    <label><span>평균단가</span><input type="number" inputmode="numeric" min="0" max="100000000" step="1" data-f="avg" value="${h.avg ?? ""}" placeholder="몰라도 돼요" aria-label="${esc(h.name)} 평균단가"></label>
    <button class="rm" data-act="rmdraft" data-code="${h.code}" aria-label="${esc(h.name)} 빼기">${I.x}</button></div>`).join("");
}

/** 보유 금액에 쓸 [종가, 날짜]. 다음 아침을 준비하는 동안(장 마감 뒤·주말·휴장일)은 마지막 거래일 종가, 아침에는 예상의 기준 종가(12/26: 토요일에 하루 전 종가로 계산하던 문제) */
const closeOf = (r, st) => (st.liveMode && st.pending && r.s.last ? r.s.last : [r.s.pc, r.s.pc_date]);
const closeDay = (m, st) => m.rows.map((r) => closeOf(r, st)[1] || "").sort().pop() || "";
const closeWord = (m, d, st) => `${st.liveMode && st.pending && closeDay(m, st) ? dlabel(closeDay(m, st)) : dayWord(closeDay(m, st), d.T)} 종가 기준`;
function holdingsCard(m, d, st) {
  const day = closeDay(m, st), next = st.liveMode && st.pending, total = m.rows.reduce((a, r) => a + r.h.q * closeOf(r, st)[0], 0);
  const rows = m.rows.map((r) => { const [pc, on] = closeOf(r, st), v = r.h.q * pc, pl = r.h.avg ? (pc - r.h.avg) * r.h.q : null;
    return `<button class="hrow" data-act="stock" data-code="${r.s.code}"><span class="nm"><b>${esc(r.s.name)}</b><small>${num(r.h.q)}주${r.h.avg ? ` · 평균 단가 ${num(r.h.avg)}원` : ""}${on !== day ? ` · ${dlabel(on)} 종가` : ""}</small>${next ? "" : `<small>오늘 예상 <span class="${tone(r.s.H)}">${pct(r.s.H)}</span></small>`}</span>
      <span class="amt"><b>${won(v, false)}</b>${pl != null ? `<small class="${tone(pl)}">${won(pl)} (${pct(pc / r.h.avg - 1)})</small>` : ""}<small>비중 ${total ? Math.round((v / total) * 100) : 0}%</small></span></button>`; }).join("");
  const outs = m.account.excluded.map((x) => `<div class="hrow"><span class="nm"><b>${esc(x.name)}</b><small>${num(x.q)}주${x.avg ? ` · 평균 단가 ${num(x.avg)}원` : ""}</small></span><span class="amt"><span class="chip">예상 없음</span></span></div>`).join("");
  return `<section class="sec"><div class="hold-card"><div class="sub">${closeWord(m, d, st)} 주식</div><div class="big num">${won(total, false)}</div>
    <div class="tiny">예상이 있는 ${m.rows.length}종목 기준${m.account.excluded.length ? ` · 예상이 없는 ${m.account.excluded.length}종목은 금액에서 빠져요` : ""}</div></div>${rows}${outs}</section>`;
}

const mapTitle = (d, st) => (st.liveMode && st.pending ? `한눈에 지도 · ${d.label} 아침` : undefined);   // 준비 중에는 지난 아침 예상이라 날짜를 적는다
export function mine(m, d, st) {
  const cur = st.acct, accts = st.accts || [];
  const pills = [...accts.map((a) => [a.id, `예시 ${a.id}`, a.name]), ["U", "내 잔고", st.draft.length ? `${st.draft.length}종목` : "직접 넣기"]];
  let h = `<section class="sec" style="padding-top:12px"><div class="acct-pills" role="tablist">${pills.map(([id, t, s]) => `<button role="tab" aria-selected="${id === cur}" class="${id === cur ? "on" : ""}" data-act="acct" data-id="${id}"><b>${t}</b><small>${esc(s)}</small></button>`).join("")}</div></section>`;
  if (cur !== "U") {
    return h + mapSection(m, d, mapTitle(d, st)) + holdingsCard(m, d, st) + `<section class="sec"><button class="btn-line" data-act="copyacct" data-id="${cur}">이 계좌를 내 잔고로 가져와 고치기</button>
      <div class="tiny" style="margin-top:10px">예시 계좌의 계좌번호·평균단가는 시연용 가정이에요. 평균단가는 그 종목의 실제 과거 종가 하나를 썼어요.</div></section>`;
  }
  h += `<section class="sec" style="padding-top:4px"><div class="sec-h"><h2>내 잔고 넣기</h2><span class="more">최대 30종목</span></div>
    <div class="notice info" style="margin:-2px 0 12px">${I.info}<div><b>증권사 앱에 들어갈 모듈을 가정한 시연이에요</b>실서비스에서는 증권사 잔고가 자동으로 연결돼요. 여기서는 종목·수량을 직접 넣어 내 계좌처럼 볼 수 있어요. 평균단가는 몰라도 금액이 보이고, 수량을 0으로 두면 금액 없이 예상·뉴스만 보는 관심 종목이 돼요.</div></div>
    <p class="sub" style="margin:-4px 0 12px">넣은 잔고는 이 브라우저에만 저장되고, 브리핑을 만들 때만 서버로 보내요. 서버에는 남기지 않아요. 밤사이 뉴스 브리핑(AI 한 줄)은 지금 시험 종목 18개부터 만들고 있어요.</p>
    <div class="search">${I.search}<input id="stock-q" type="search" placeholder="종목명 또는 코드" autocomplete="off" maxlength="30" aria-label="종목 검색" aria-controls="stock-res"><div id="stock-res" class="search-res" role="listbox" hidden></div></div>
    <details class="bulk"><summary>여러 종목 한 번에 붙여넣기</summary><p class="tiny">증권사 앱 잔고를 보고 한 줄에 한 종목씩 적어 주세요. 종목명(또는 6자리 코드), 수량, 평균단가(없어도 돼요) 순서예요.</p><textarea id="bulk-in" rows="5" placeholder="삼성전자 10 71500&#10;SK하이닉스 5&#10;005380 3" aria-label="여러 종목 붙여넣기"></textarea><button class="btn-line" data-act="bulk">붙여넣은 종목 넣기</button><div class="tiny" id="bulk-msg" role="status"></div></details>
    <div id="draft">${draftRows(st.draft)}</div>
    <button class="btn-primary" data-act="applydraft" ${st.draft.length ? "" : "disabled"}>이 잔고로 브리핑 보기</button><div class="tiny" id="draft-msg" role="status" style="margin-top:8px"></div></section>`;
  if (st.pfUser && m.rows.length + m.account.excluded.length) h += mapSection(m, d, mapTitle(d, st)) + holdingsCard(m, d, st);
  return h;
}

export const short = (nm) => String(nm || "").replace(/\(.+\)/, "").replace(/^미국 /, "").trim();
export function hotMap(m, d) {                       // hot: 관계 줄마다 오늘 밤 기사 수, hotN: 상자마다 기사 수(같은 기사는 한 번만)
  const hot = {}, sets = {};
  d.news.forEach((n) => { const u = usNode(d, n.us); if (!u) return; n.stocks.forEach((s) => { if (!m.codes.has(s.code)) return; hot[u.id + "|" + s.code] = (hot[u.id + "|" + s.code] || 0) + 1; (sets[u.id] = sets[u.id] || new Set()).add(n.id); (sets[s.code] = sets[s.code] || new Set()).add(n.id); }); });
  return { hot, hotN: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.size])) };
}

export function graph(m, d, st) {
  const codes = m.rows.map((r) => r.s.code), edges = d.graph.edges.filter((e) => codes.includes(e.dst));
  const ids = [...new Set(edges.map((e) => e.src))], nodes = d.graph.nodes.filter((n) => ids.includes(n.id));
  const { hot, hotN } = hotMap(m, d), sel = st.sel;
  nodes.forEach((n) => (n.short = short(n.name)));
  const stocks = m.rows.map((r) => r.s), ord = Object.fromEntries(stocks.map((x, i) => [x.code, i]));
  const prim = (n) => Math.min(...edges.filter((e) => e.src === n.id).map((e) => ord[e.dst] ?? 99));     // 이어진 내 종목 순서대로 묶어 선이 덜 엇갈리게
  nodes.sort((a, b) => prim(a) - prim(b) || (hotN[b.id] || 0) - (hotN[a.id] || 0) || edges.filter((e) => e.src === b.id).length - edges.filter((e) => e.src === a.id).length);
  const nm = (id) => short((nodes.find((n) => n.id === id) || {}).name) || (d.stocks[id] || {}).name || id;
  const shown = sel ? edges.filter((e) => e.src === sel || e.dst === sel) : edges.filter((e) => hot[e.src + "|" + e.dst]).sort((a, b) => hot[b.src + "|" + b.dst] - hot[a.src + "|" + a.dst]);
  const seen = new Set(), cards = shown.filter((e) => { const k = e.src + e.dst + e.relation; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, sel ? 12 : 4).map((e) => {
    const tn = d.news.filter((n) => (usNode(d, n.us) || {}).id === e.src && n.stocks.some((s) => s.code === e.dst));
    return `<div class="edge-card"><div class="hd"><span class="node us">${esc(nm(e.src))}</span><span class="node rel">${I.sm} ${esc(e.relation)} ${I.sm}</span><span class="node mine">${esc(nm(e.dst))}</span></div>${esc(e.evidence)}
      ${e.trigger ? `<div class="src">함께 볼 만한 소식: ${esc(e.trigger)}</div>` : ""}<div class="src">${e.strength === "확인" ? "확인된 관계" : "추정 관계"} · 근거 ${esc(e.source)}</div>
      ${tn.length ? `<div style="margin-top:8px;display:grid;gap:4px">${tn.slice(-3).map((n) => `<button class="chip btn yel" style="height:auto;padding:5px 8px;white-space:normal;text-align:left;line-height:1.4" data-act="news" data-id="${n.id}">${I.news} ${esc(gist(n) || n.headline)}</button>`).join("")}</div>` : ""}</div>`;
  }).join("");
  const bySeg = {}; stocks.forEach((s) => (bySeg[s.group || "기타"] = bySeg[s.group || "기타"] || []).push(s));
  return `<section class="sec"><div class="sec-h"><h2>해외 쪽과 이어진 관계</h2></div><div class="sub" style="margin-top:-6px">내 종목이 해외 어느 회사와 사업으로 이어져 있는지예요. 실선은 공시·기사에 적힌 관계, 점선은 같은 제품을 만들거나 사는 회사라 추정한 연결이에요. 상자를 누르면 근거 문장이 나와요.</div>
    ${nodes.length ? relGraph(nodes, edges, stocks, hot, hotN, sel) : `<div class="empty">이 계좌 종목은 아직 해외 쪽 연결이 없어요.</div>`}
    <div class="legend-row" style="margin:8px 0 0"><span><svg width="22" height="6"><path d="M0 3h22" stroke="var(--band-edge)" stroke-width="2.6"/></svg>오늘 밤 기사가 나온 관계</span><span><svg width="22" height="6"><path d="M0 3h22" stroke="var(--mute)" stroke-width="1.5"/></svg>확인</span><span><svg width="22" height="6"><path d="M0 3h22" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="4 3"/></svg>추정</span><span><svg width="22" height="6"><path d="M0 3h22" stroke="var(--miss)" stroke-width="1.5"/></svg>규제·정책 노출</span></div></section>
    <section class="sec"><div class="sec-h"><h2>${sel ? esc(nm(sel)) + " 관계" : "오늘 밤 기사가 나온 관계"}</h2>${sel ? `<button class="more" data-act="gsel" data-id="">선택 풀기 ${I.x.replace('width="14" height="14"', 'width="11" height="11"')}</button>` : ""}</div>
    ${cards || `<div class="empty">${sel ? "이 상자에는 이어진 관계가 없어요." : "오늘 밤에는 내 종목 관계에 붙은 기사가 없어요. 상자를 눌러 관계를 살펴보세요."}</div>`}</section>
    <section class="sec"><div class="sec-h"><h2>업종으로 보면</h2></div><div class="rows">${Object.entries(bySeg).map(([g, ss]) => `<div class="rowline"><span>${esc(g)}</span><b style="font-weight:500;font-size:13px">${ss.map((s) => esc(s.name) + (s.seg && s.seg !== g ? ` <span class="tiny">${esc(s.seg)}</span>` : "")).join(" · ")}</b></div>`).join("")}</div>
    <div class="tiny" style="margin-top:8px">업종은 사업보고서의 매출 구성으로 나눈 묶음이에요.</div></section>
    <div class="foot">관계는 사업보고서·공시·보도에서 확인한 사업 관계예요. 관계가 있다고 주가가 같이 움직인다는 뜻은 아니에요.</div>`;
}

export function record(m, d, st) {
  const w = d.track[m.account.id] || {}, f = d.forward;
  if (!w.days) return `<section class="sec" style="padding-top:12px"><div class="empty">이 날 앞의 20거래일 기록은 이 시연판에 넣지 않았어요.<br>최근 날짜를 고르면 내 종목의 지난 기록을 볼 수 있어요.</div></section>${foot(d)}`;
  const a = f && f.after, v = (x, dg = 1) => (x == null ? "–" : x.toFixed(dg));
  const hi = a && a["dir_높음"];
  return casesHtml(w) + `<section class="sec" style="padding-top:12px"><div class="sec-h"><h2>내 종목, 최근 ${w.days || 0}거래일</h2></div>
    <div class="kpis"><div class="kpi"><span>예상대로 시작</span><b>${v(w.cov_mine)}%</b><small>기준 80%</small></div><div class="kpi"><span>예상과 실제 차이</span><b>${v(w.err_H, 2)}%p</b><small>야간선물만 쓰면 ${v(w.err_x, 2)}</small></div><div class="kpi"><span>‘높음’ 방향 일치</span><b>${v(w.hi_match)}%</b><small>${w.hi_n || 0}건</small></div></div>
    ${w.daily && w.daily.length ? recordBars(w.daily, d.T) : ""}
    <div class="tiny">막대는 날마다 내 종목 가운데 예상대로 시작한 비율이에요. 진한 막대가 이 날, 회색은 규칙을 고정한 11/2 뒤의 날이에요.${w.n_fwd ? ` ${w.days}일 중 ${w.n_after}일이 규칙을 고정한 뒤에 처음 본 날이에요.` : ""}</div></section>
    ${a ? `<section class="sec"><div class="sec-h"><h2>규칙을 고정한 뒤, 200종목</h2><span class="more">${a.days}거래일${f.prov.length ? " · 오늘은 개장 직후 값" : ""}</span></div>
    <div class="kpis"><div class="kpi"><span>예상대로 시작</span><b>${v(a.in80)}%</b><small>기준 80%</small></div><div class="kpi"><span>예상과 실제 차이</span><b>${v(a.mae_H, 2)}%p</b><small>야간선물만 쓰면 ${v(a.mae_x, 2)}</small></div><div class="kpi"><span>‘높음’ 방향 일치</span><b>${hi ? v(hi.rate) : "–"}%</b><small>${hi ? num(hi.n) : 0}건</small></div></div>
    <table class="tbl" style="margin-top:14px"><thead><tr><th>날짜</th><th>야간선물</th><th>예상대로</th><th>예상 오차</th><th>선물만 쓰면</th></tr></thead><tbody>
    ${[...f.per_day].reverse().map((p) => `<tr><td>${dlabel(p.T)}${f.prov.includes(p.T) ? ' <span class="tiny">개장 직후</span>' : ""}</td><td class="${tone(p.x)}">${pct(p.x / 100)}</td><td>${p.in80.toFixed(1)}%</td><td>${p.mae_H.toFixed(2)}</td><td>${p.mae_x.toFixed(2)}</td></tr>`).join("")}</tbody></table>
    <div class="tiny" style="margin-top:10px">11/2 15:17에 규칙을 고정했고, 그 뒤에 온 날은 규칙을 만들 때 보지 않은 날이에요. 날짜가 아직 적어서 판정이 아니라 쌓아 가는 기록이에요. 오차 단위는 %p예요.</div></section>` : ""}
    <section class="sec"><div class="sec-h"><h2>이 기록을 읽는 법</h2></div><div class="rows">
      <div class="rowline"><span>예상대로 시작</span><b style="font-weight:500;font-size:13px;max-width:210px">실제 시작가가 노란 막대 안에 든 비율. 10번 중 8번이 목표예요.</b></div>
      <div class="rowline"><span>예상과 실제 차이</span><b style="font-weight:500;font-size:13px;max-width:210px">예상 시작가와 실제 시작가의 차이 평균. 작을수록 잘 맞았어요.</b></div>
      <div class="rowline"><span>‘높음’ 방향 일치</span><b style="font-weight:500;font-size:13px;max-width:210px">믿을 정도 ‘높음’ 종목에서 개장 전 거래 방향과 9시 시작 방향이 같았던 비율이에요.</b></div></div>
      ${LOCAL ? `<a class="chip btn accent" style="margin-top:12px;height:34px;padding:0 12px;text-decoration:none" href="http://127.0.0.1:8510/track" target="_blank" rel="noopener">검증 기록 전체 보기 ${I.chev}</a>` : ""}</section>${foot(d)}`;
}

/* ───── 아래에서 올라오는 창 ───── */
export function stockSheet(r, m, d, st) {
  const s = r.s, g = st.slot !== "0730" ? s.grade : null, nxt = st.slot !== "0730" ? s.nxt_g : null, P = (v) => num(tick(s.pc * (1 + v)));
  const myNews = d.news.filter((n) => n.stocks.some((x) => x.code === s.code));
  const hasAvg = r.h.avg > 0, pl = hasAvg ? (s.pc - r.h.avg) * r.h.q : null, plr = hasAvg ? s.pc / r.h.avg - 1 : null, wt = m.baseValue ? (r.h.q * s.pc) / m.baseValue : 0;
  const line = (dot, name, v, bold, real) => `<tr><td><i style="background:${dot}"></i>${name}</td><td class="${tone(v)}">${pct2(v)}</td><td>${P(v)}원</td><td class="${tone(v)}" ${bold ? 'style="font-weight:750"' : ""}>${won(real ? tradeAmt(r.q, s.pc, v) : r.value * v)}</td></tr>`;
  const edges = d.graph.edges.filter((e) => e.dst === s.code), seenE = new Set();
  const hist = d.hist[s.code] || [], hin = hist.filter((x) => x.inb).length;
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h">${avatar(s.code, s.name)}<h3>${esc(s.name)}<small>${s.code}${s.seg ? " · " + esc(s.seg) : ""}</small></h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><p class="sub" style="font-size:13.5px;color:var(--ink2);margin:0 0 4px" data-llm="4">${esc(stockNote(r, st.slot, myNews.length))}</p>${combinedHtml(d, s.code)}
    ${bandHtml(s, { dom: domain([s.b90[0], s.b90[1], s.H, nxt, m.showAct ? s.y : null].filter((v) => v != null)), slot: st.slot, showActual: m.showAct, pin: null, wide: true }).replace('data-band="', 'data-band-static="')}
    <table class="tbl"><thead><tr><th>${num(r.q)}주 기준</th><th>${dayWord(s.pc_date, d.T)} 종가 대비</th><th>가격</th><th>내 금액</th></tr></thead><tbody>
      ${line("var(--band)", "가격대 위쪽 끝", s.b80[1])}${line("var(--ink)", s.H0730 != null && !m.showAct ? "08:11 2차 예측 시작가" : "예상 시작가", s.H, true)}${s.H0730 != null && !m.showAct ? line("var(--mute)", "07:30 예상 시작가", s.H0730) : ""}${line("var(--band)", "가격대 아래쪽 끝", s.b80[0])}
      ${s.eve && s.eve.r != null ? line("var(--mute)", `어제 저녁 거래(${s.eve.at || "20:00"})`, s.eve.r) : ""}${nxt != null ? line("var(--ink2)", "08:10 개장 전 거래", nxt, false, true) : ""}${m.showAct && s.y != null ? line(s.inb ? "var(--ok)" : "var(--miss)", "9시 실제 시작가", s.y, true, true) : ""}</tbody></table>
    <div class="tiny" style="margin-top:8px">옅은 노란색은 10번 중 9번이 들어온 더 넓은 가격대(${pct(s.b90[0])} ~ ${pct(s.b90[1])})예요.</div>
    ${s.cautions.map((c) => `<div class="notice" style="margin-top:12px">${I.warn}<div><b>${esc(c.title)}</b>${esc(c.body)}</div></div>`).join("")}
    ${st.slot === "0811" ? `<h4>08:11 2차 예측</h4><div class="rows"><div class="rowline"><span>08:10까지 마지막 NXT 체결가</span><b>${nxt != null ? pct2(nxt) : "장전 가격 자료 없음"}</b></div><div class="rowline"><span>07:30 예상</span><b>${pct2(s.H0730 ?? s.H)}</b></div></div>
      <div class="tiny" style="margin-top:6px">${nxt != null ? "마지막 NXT 체결가를 2차 예측으로 사용해요." : "새 2차 예측이 없어 07:30 예상을 표시해요."} 노란 띠는 07:30 예상 범위예요.</div>` : ""}
    ${g ? `<h4>믿을 정도</h4><div class="rows"><div class="rowline"><span>등급</span><b>${gradeChip(g)}</b></div></div>
      <div class="tiny" style="margin-top:6px">08:10 개장 전 거래(넥스트레이드)의 방향이 9시 시작가까지 이어질지를 본 값이에요. 예상 시작가 숫자가 얼마나 정확한지와는 다른 얘기예요.</div>` : ""}
    <h4>내 잔고</h4><div class="rows">
      <div class="rowline"><span>보유 수량</span><b>${num(r.h.q)}주${r.changed ? ` <small style="color:var(--accent)">지금은 ${num(r.q)}주로 바꿔 보는 중</small>` : ""}</b></div>
      <div class="rowline"><span>평균 단가${m.account.sample ? ` <span class="tiny">예시 가정</span>` : ""}</span><b>${hasAvg ? num(r.h.avg) + "원" : "넣지 않음"}</b></div>
      <div class="rowline"><span>평가금액 <span class="tiny">${dayWord(s.pc_date, d.T)} 종가</span></span><b>${won(r.h.q * s.pc, false)}<small>계좌 주식의 ${Math.round(wt * 100)}%</small></b></div>
      ${hasAvg ? `<div class="rowline"><span>평가손익</span><b class="${tone(pl)}">${won(pl)}<small class="${tone(pl)}">${pct2(plr)}</small></b></div>` : ""}</div>
    ${briefSection(d, s.code)}<h4>사업 관계로 이어진 기사 ${myNews.length}</h4>${myNews.length ? [...myNews].reverse().slice(0, 4).map((n) => newsItem(n, m, d.T)).join("") : `<div class="sub">밤사이 이 종목과 이어진 미국 기사가 없어요.</div>`}
    ${edges.length ? `<h4>해외 쪽과 이어진 관계</h4><div style="display:flex;gap:6px;flex-wrap:wrap">${edges.filter((e) => { const k = e.src + e.relation; if (seenE.has(k)) return false; seenE.add(k); return true; }).map((e) => `<button class="chip btn" data-act="gjump" data-id="${e.src}"><b>${esc(short((d.graph.nodes.find((n) => n.id === e.src) || {}).name))}</b> ${esc(e.relation)}</button>`).join("")}</div>` : ""}
    ${hist.length ? `<h4>지난 ${hist.length}거래일, 이 종목</h4><div class="sub">예상대로 시작한 날 <b style="color:var(--ink)">${hin}/${hist.length}일</b> · 노란 막대가 그날 예상 가격대, 가로줄이 예상 시작가, 동그라미가 실제 시작가예요.</div>${histChart(hist, d.T)}` : ""}
  </div>`;
}

export function newsSheet(n, m, d) {
  const g = gist(n), u = usNode(d, n.us), mine = n.stocks.filter((s) => m.codes.has(s.code)), others = n.stocks.filter((s) => !m.codes.has(s.code));
  const parts = (n.path || "").split(" → "), reason = parts.length >= 3 ? parts.slice(1, -1).join(" → ") : null;
  const ev = u ? d.graph.edges.find((e) => e.src === u.id && mine.some((s) => s.code === e.dst)) : null;
  const wt = mine.reduce((a, s) => { const r = m.rows.find((x) => x.s.code === s.code); return a + (r ? r.h.q * r.s.pc : 0); }, 0);
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>이어진 소식<small>${n.time.replace(/^(\d+)\/(\d+) /, (_, a, b) => `${+a}월 ${+b}일 `)} · 미국 기사</small></h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><div class="meta" style="display:flex;gap:6px;margin-bottom:8px">${tierChip(n)}${effChip(n.effect)}</div>
    <div style="font-size:17px;font-weight:700;line-height:1.45;letter-spacing:-.03em" data-llm="2">${esc(g || n.headline)}</div>${g ? `<div class="sub" style="margin-top:6px">${esc(n.headline)}</div>` : ""}
    <h4>어떻게 이어지나요</h4>
    <div class="edge-card" style="margin-top:0"><div class="hd"><span class="node us">${esc(short(n.us))}</span><span class="node rel">${I.sm} ${esc(n.relation)} ${I.sm}</span>${mine.map((s) => `<span class="node mine">${esc(s.name)}</span>`).join("") || `<span class="node">${esc(others[0] ? others[0].name : "")}</span>`}</div>
      ${reason ? `<div data-llm="3">${esc(reason)}</div>` : ev ? esc(ev.evidence) : "기사 제목에 이 회사 이름이 그대로 나와요."}
      ${n.tier === "AI 판정" && n.why ? `<div class="src">기사에서 찾은 구절: “${esc(n.why)}”</div>` : ""}${ev && reason ? `<div class="src">관계 근거: ${esc(ev.evidence)}</div>` : ""}</div>
    ${u ? `<button class="chip btn accent" style="margin-top:10px;height:34px;padding:0 12px" data-act="gjump" data-id="${u.id}">관계 그림에서 보기 ${I.chev}</button>` : ""}
    ${mine.length ? `<h4>이어진 내 종목</h4><div class="rows">${mine.map((s) => { const r = m.rows.find((x) => x.s.code === s.code); return `<button class="rowline" style="width:100%;text-align:left;align-items:center" data-act="stock" data-code="${s.code}"><span style="display:flex;gap:10px;align-items:center;color:var(--ink)">${avatar(s.code, s.name)}<b style="text-align:left">${esc(s.name)}<small>${esc(s.relation)}</small></b></span><b>${won(r.h.q * r.s.pc, false)}<small>예상 시작가 <span class="${tone(r.s.H)}">${pct(r.s.H)}</span></small></b></button>`; }).join("")}</div>
      <div class="tiny" style="margin-top:8px">이어진 종목은 계좌 주식의 ${Math.round((wt / (m.baseValue || 1)) * 100)}%예요. 이 숫자는 계좌 구성일 뿐, 예상 손익이 아니에요.</div>` : ""}
    ${others.length ? `<h4>함께 이어진 다른 종목</h4><div style="display:flex;gap:6px;flex-wrap:wrap">${others.map((s) => `<span class="chip">${esc(s.name)}</span>`).join("")}</div>` : ""}
    <div class="tiny" style="margin-top:18px">이어졌다는 건 사업 관계가 있다는 뜻이에요. ‘수요 증가 쪽·감소 쪽’은 기사 내용의 방향이에요. 주가가 그쪽으로 움직인다는 뜻은 아니에요.</div></div>`;
}

export function acctSheet(list, cur, my) {
  const opt = (id, name, sub, badge) => `<button class="acct-opt" data-act="acct" data-id="${id}"><span class="avatar acct-av">${badge}</span><span><b>${esc(name)}</b><span>${sub}</span></span>${id === cur ? `<span class="ck">${I.check}</span>` : ""}</button>`;
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>계좌 고르기</h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div><div class="sheet-b">
    <div class="tiny" style="margin:-2px 0 4px">예시 계좌</div>${list.map((a) => opt(a.id, a.name, `${a.holdings.length}종목${a.holdings.some((h) => !h.in_model) ? ` · 예상 없음 ${a.holdings.filter((h) => !h.in_model).length}` : ""}`, a.id)).join("")}
    <div class="tiny" style="margin:14px 0 4px">내가 넣은 잔고</div>${opt("U", "내 잔고", my ? `${my}종목 · 이 브라우저에만 저장` : "아직 넣은 종목이 없어요", "나")}</div>`;
}

const INFO = {
  idx: ["지표 카드 읽는 법", `<div class="rows">
    <div class="rowline"><span>나스닥</span><b style="font-weight:500;font-size:13px;max-width:215px">미국 기술주 중심 지수예요. 숫자 아래는 전날 마감과 비교한 등락률이에요.</b></div>
    <div class="rowline"><span>필라델피아 반도체</span><b style="font-weight:500;font-size:13px;max-width:215px">미국에 상장된 반도체 기업 30곳으로 만든 지수예요. 코스피200 시가총액 상위에 반도체 종목이 많아 아침에 같이 확인해요.</b></div>
    <div class="rowline"><span>원/달러 환율</span><b style="font-weight:500;font-size:13px;max-width:215px">1달러가 몇 원인지예요. 오르면 원화 가치가 내려간 거예요.</b></div>
    <div class="rowline"><span>미국 10년물 금리</span><b style="font-weight:500;font-size:13px;max-width:215px">미국 국채 10년물 금리예요. 전날과의 차이를 bp로 보여요(1bp = 0.01%p).</b></div></div>
    <div class="notice info" style="margin-top:14px"><div><b>언제 값인가요</b>한국 아침 기준으로 바로 전 미국 장 마감 값이에요. 미 동부 16:00 마감은 한국 06:00이에요(서머타임에는 05:00). 작은 선은 최근 종가 20개예요.</div></div>`],
  band: ["예상 가격대 읽는 법", `<div class="rows">
    <div class="rowline"><span><i class="lg-band" style="display:inline-block;vertical-align:-1px;margin-right:6px"></i>예상 가격대</span><b style="font-weight:500;font-size:13px;max-width:215px">지난 비슷한 아침 10번 중 8번은 실제 시작가가 이 안이었어요. 양 끝 숫자가 가격대의 끝이에요.</b></div>
    <div class="rowline"><span><i class="lg-dot" style="display:inline-block;margin-right:6px"></i>예상 시작가</span><b style="font-weight:500;font-size:13px;max-width:215px">검은 점은 07:30에는 야간선물로 추정한 시가, 08:11에는 장전 마지막 체결가예요. 장전 가격 자료가 없으면 07:30 예상이 보여요.</b></div>
    <div class="rowline"><span><i class="lg-zero" style="display:inline-block;vertical-align:-2px;margin:0 9px 0 3px"></i>어제 종가</span><b style="font-weight:500;font-size:13px;max-width:215px">0%. 막대가 이 선 왼쪽이면 어제보다 낮게, 오른쪽이면 높게 시작하는 쪽이에요.</b></div>
    <div class="rowline"><span><i class="lg-nxt" style="display:inline-block;margin-right:6px"></i>개장 전 거래</span><b style="font-weight:500;font-size:13px;max-width:215px">08:10까지 넥스트레이드에서 실제로 거래된 가격이에요. 08:11부터 보여요.</b></div>
    <div class="rowline"><span><i class="lg-act" style="display:inline-block;vertical-align:-1px;margin-right:6px"></i>실제 시작가</span><b style="font-weight:500;font-size:13px;max-width:215px">9시에 시작한 가격. 예상대로면 초록, 벗어나면 빨강이에요.</b></div></div>
    <div class="notice info" style="margin-top:14px"><div><b>노란 막대를 눌러 보세요</b>막대 위 아무 곳이나 누르거나 끌면 ‘그 가격에 시작하면 내 금액이 얼마인지’ 바로 보여요. 수량은 − + 로 바꿔 볼 수 있고, 실제 주문은 나가지 않아요.</div></div>
    <div class="tiny" style="margin-top:12px">예상 가격대는 약속이 아니에요. 10번 중 2번쯤은 이 밖에서 시작해요. 막대가 넓은 건 덜 믿을 만해서가 아니라, 그 종목이 평소 많이 오르내렸기 때문이에요.</div>`],
  trust: ["07:30 예상과 크게 달라짐이란", `<p class="sub" style="font-size:13.5px;color:var(--ink2);margin:0">08:10까지 마지막 NXT 체결가가 07:30 예상에서 노란띠 반폭보다 멀어졌을 때 붙여요.</p>
    <div class="rows" style="margin-top:8px"><div class="rowline"><span>이런 종목은</span><b style="font-weight:500;font-size:13px;max-width:215px">지난 기록에서 시작가가 07:30 가격대 안에서 열린 날이 10번 중 3번이었어요</b></div><div class="rowline"><span>그래서</span><b style="font-weight:500;font-size:13px;max-width:215px">07:30 예상과 08:10까지 마지막 체결가의 차이를 확인할 수 있어요</b></div></div>
    <div class="tiny" style="margin-top:12px">1차와 2차의 거리는 07:30 가격대 폭에 견줘 재요. 숫자는 규칙을 고정한 뒤 15거래일(3,000종목-날) 기록이에요.</div>`],
  grade: ["방향 믿을 정도", `<p class="sub">괄호 안은 전일 종가를 기준으로 장전 마지막 체결가의 상승·하락 방향이 정규장 시가에서도 같을 것으로 모델이 추정한 확률이에요.</p>
    <div class="rows"><div class="rowline"><span>높음</span><b>90% 이상</b></div><div class="rowline"><span>보통</span><b>75% 이상 90% 미만</b></div><div class="rowline"><span>낮음</span><b>75% 미만</b></div></div>
    <div class="tiny" style="margin-top:12px">장전 마지막 체결가가 있으면 세 등급 모두 그 가격을 2차 예측으로 써요. 노란 띠는 07:30에 표시한 시가의 예상 범위예요.</div>`],
  eve: ["어제 저녁 거래란", `<p class="sub" style="font-size:13.5px;color:var(--ink2);margin:0">어제 낮 장이 끝난 뒤 저녁 8시까지 열리는 넥스트레이드(대체거래소) 시장에서 마지막으로 거래된 가격을, 어제 낮 종가와 비교한 값이에요.</p>
    <div class="rows" style="margin-top:8px"><div class="rowline"><span>언제 값인가요</span><b style="font-weight:500;font-size:13px;max-width:215px">어제 저녁 6~8시 사이 마지막 거래. 미국 장이 열리기 전이에요.</b></div><div class="rowline"><span>예상에 쓰나요</span><b style="font-weight:500;font-size:13px;max-width:215px">아니요. 참고로만 보여 드려요.</b></div></div>
    <div class="tiny" style="margin-top:12px">이 값을 예상 계산에 넣어 보았지만 눈에 띄게 더 맞지 않아 쓰지 않아요. 저녁 거래 뒤에 미국 장과 야간선물이 움직이기 때문에, 아침 시작 가격은 이 값과 다를 수 있어요. 저녁 거래가 없던 종목에는 나오지 않아요.</div>`],
  pick: ["먼저 확인할 것을 고르는 기준", `<p class="sub" style="font-size:13.5px;color:var(--ink2);margin:0">내 계좌의 보유 종목·수량으로 코드가 골라요. 같은 밤이라도 계좌마다 다르게 나와요.</p>
    <div class="rows" style="margin-top:8px"><div class="rowline"><span>먼저 보여요</span><b style="font-weight:500;font-size:13px;max-width:215px">개장 전 거래가 예상 가격대를 벗어난 종목, 9시 시작가가 예상 밖인 종목, 어제 실적 공시 같은 주의가 붙은 종목. 금액이 작아도 보여요.</b></div>
    <div class="rowline"><span>금액이 클 때만</span><b style="font-weight:500;font-size:13px;max-width:215px">08:11에 믿을 정도가 낮거나 개장 전 거래가 없는 종목은 보유 금액의 10% 이상일 때만 보여요.</b></div>
    <div class="rowline"><span>소식</span><b style="font-weight:500;font-size:13px;max-width:215px">회사 자체 소식 → 다른 모델이 연결을 확인한 소식 → 고객사·공급사 기사 → 제목에 회사가 나온 기사 순으로, 한 종목에 1건씩 2건까지.</b></div></div>
    <div class="tiny" style="margin-top:12px">확인할 순서를 알려 드리는 것이고, 사고팔라는 뜻이 아니에요. 소식은 사업 관계로 이어진 것일 뿐 주가가 움직인 원인이라는 뜻이 아니에요.</div>`],
  nxtout: ["개장 전 거래가 예상을 벗어났어요", `<p class="sub" style="font-size:13.5px;color:var(--ink2);margin:0">08:10 개장 전 거래 가격이 이미 07:30 예상 가격대를 벗어났어요. 지난 1년 동안 이런 종목이 예상대로 시작한 경우는 10번 중 3번 남짓이었고, 시작가도 개장 전 거래 쪽으로 벗어난 경우가 10번 중 6~7번이었어요.</p><div class="tiny" style="margin-top:12px">아직 확인 중인 표시예요.</div>`],
};
export const infoSheet = (k) => `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>${INFO[k][0]}</h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div><div class="sheet-b">${INFO[k][1]}</div>`;

/* ───── 11/17 데모 피드백 반영 ───── */
const kstNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value])); return { T: p.year + p.month + p.day, hm: (+p.hour % 24) * 100 + +p.minute }; };

/** 지금 시각에 따른 상태 띠(가장 최근 날짜를 볼 때만). 밤 18:00~06:00 수집 중 · 06:00~09:00 오늘 브리핑 · 09:00~18:00 밤사이 시간이 아님 */
export function statusHtml(d, st) {
  if (!st.meta || !st.liveMode) return d.special ? specialHtml(d) : "";      // 상태 띠는 '실시간' 보기에서만
  const { hm } = kstNow(), lf = st.liveFeed || {};
  let h;
  if (hm >= 1800 || hm < 600) h = `<div class="status"><i class="dotlive"></i><div><b>밤사이 소식을 모으는 중이에요</b>미국 장이 열린 동안 한 시간마다 기사를 모아요${lf.last_fetch ? ` · 마지막 수집 ${lf.last_fetch}` : ""}. 다음 아침 브리핑은 06:00까지 모은 기사로 06:30에 나와요. <button class="link" data-act="golive">방금 들어온 소식 보기</button></div></div>`;
  else if (hm < 900) h = `<div class="status"><i class="dotlive"></i><div><b>오늘 아침 브리핑이에요</b>06:00 미국 장 마감까지 모은 기사와 야간선물로 만들었어요. 08:11에는 개장 전 거래를 더해요.</div></div>`;
  else h = `<div class="status day"><i class="dotlive"></i><div><b>지금은 밤사이 시간이 아니에요</b>아래는 오늘 아침 기록이에요. 오늘 18:00부터 다시 모아요.</div></div>`;
  return `<section class="sec" style="padding-top:10px;padding-bottom:0">${h}</section>` + (d.special ? specialHtml(d) : "");
}
const specialHtml = (d) => `<section class="sec" style="padding-top:10px;padding-bottom:0"><div class="notice">${I.warn}<div><b>${esc(d.special.title)}</b>${esc(d.special.note)}</div></div></section>`;

/** 자료 상태: 이 브리핑이 어떤 자료로 언제 만들어졌는지 */
export function pipeHtml(d) {
  const p = d.pipeline; if (!p || !p.collected) return "";
  const cut = p.cutoffs.map((c) => `${c.label.replace(" 마감", "")} ${c.deadline.split(" ")[1]}`).join("·");
  const proc = p.processed.length ? ` · 묶기·본문 ${p.processed.map((x) => x.seconds + "초").join("+")}` : "";
  const re = p.brief_at && p.brief_at.slice(0, 5).replace("/", "") !== d.T.slice(4) ? " (다시 만든 판)" : "";
  const cov = thin(d) ? ` · 검색어 ${num(p.coverage.terms_ok)}/${num(p.coverage.terms)}개만 받음` : "";
  return `<section class="sec" style="padding-top:0"><div class="pipe">자료 · 밤사이 미국 기사 ${num(p.collected)}건 모음(마감 ${cut})${cov}${proc}${p.brief_at ? ` · AI 문장 ${esc(p.model || "")} ${p.brief_at}${re}` : ""} · 숫자는 모두 코드 계산</div></section>`;
}

/** 방금 들어온 소식: 지금 모으는 밤의 최신 기사(검색어로 걸린 그대로) */
export function liveHtml(lf) {
  if (!lf) return `<div class="empty">불러오는 중이에요…</div>`;
  if (!lf.items.length) return `<div class="empty">아직 들어온 기사가 없어요.</div>`;
  return `<div class="notice info" style="margin-bottom:10px">${I.info}<div><b>지금 모으는 밤 · 기사 ${num(lf.collected)}건 중 제목에 종목 검색어가 있는 ${num(lf.direct || lf.items.length)}건</b>마지막 수집 ${esc(lf.last_fetch || "–")}${lf.built ? ` · 화면 갱신 ${esc(lf.built)}` : ""}. 아직 거르기 전이에요. 아침 브리핑에서 같은 소식끼리 묶고 관련 없는 건 빼요.</div></div>
    <div class="feed">${lf.items.map((x) => `<a ${x.link ? `href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"` : ""}><b lang="en">${esc(x.title)}</b><small>${(x.stocks || []).map((s) => `<span class="chip" style="height:18px;font-size:10.5px;margin-right:4px">${esc(s)}</span>`).join("")}${esc(x.outlet)} · 보도 ${esc(x.published)}</small></a>`).join("")}</div>`;
}

/** 브리핑 알림 시각(시연: 이 브라우저에만 저장) */
export function notifSheet(st, d) {
  const chips = (act, opts, cur, note = {}) => `<div class="optchips">${opts.map((o) => `<button class="${o[0] === cur ? "on" : ""}" data-act="${act}" data-v="${o[0]}" aria-pressed="${o[0] === cur}">${o[1] || o[0]}${note[o[0]] ? `<small>${note[o[0]]}</small>` : ""}</button>`).join("")}</div>`;
  const win = d ? winText(d) : "";
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>브리핑 설정</h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><h4 style="margin-top:0">브리핑 받는 시각</h4>
    <p class="sub" style="margin:0">미국 장이 끝나는 06:00까지 모은 기사와 야간선물로 만들어 06:30부터 볼 수 있어요. 처리량에 따라 몇 분 늦을 수 있어요.</p>
    ${chips("setnotif", [["06:30"], ["07:00"], ["07:30"], ["08:00"], ["08:30"]], st.notif || "06:30", { "06:30": "가장 빠름" })}
    <h4>잠드는 시각</h4>
    <p class="sub" style="margin:0">이 시각부터 06:00까지 나온 소식을 ‘자는 동안 생긴 소식’으로 모아요. 그 전에 나온 소식은 이미 본 것으로 보고, 이어지는 소식인지 가릴 때만 써요.</p>
    ${chips("setbed", [["22:00"], ["23:00"], ["00:00"], ["01:00"], ["02:00"]], st.bed || "00:00", { "00:00": "기본" })}
    <h4>글자 크기</h4>
    ${chips("setbig", [["0", "보통"], ["1", "크게"]], st.big ? "1" : "0")}
    <div class="tiny" style="margin-top:14px">시연에서는 고른 값을 이 브라우저에만 저장해요.${win ? ` 지금 화면의 브리핑은 ${win}으로 만든 것을 그대로 보여 드려요.` : ""} 실서비스에서는 고른 시각대로 모아서 증권사 앱 알림으로 보내요.</div></div>`;
}

/** 처음 안내(3단계) */
export function introSheet(step) {
  const demo = bandHtml({ code: "000000", name: "예시", H0730: -0.009, H: -0.004, b80: [-0.036, 0.018], b90: [-0.046, 0.027], nxt_g: -0.004, y: null }, { dom: [-0.05, 0.05], slot: "0811", avg: 0.02 });
  const pages = [
    ["자는 동안 생긴 일, 내 주식 기준으로", `<p>한국 주식을 갖고 있으면, <b>밤사이 미국 시장에서 생긴 일</b>이 다음 날 아침 9시 내 주식이 시작하는 가격에 영향을 줘요. 이 화면은 그걸 <b>장이 열리기 전에</b> 내 종목 기준으로 미리 정리해 줘요.</p>
      <ul><li>오늘 아침 내 주식이 대략 얼마에 시작할지</li><li>밤사이 미국 뉴스 가운데 내 종목과 관련 있는 것</li><li>9시에 실제로 얼마에 시작했는지</li></ul>
      <p class="tiny">지금은 시연판이에요. 증권사 앱 안에 들어가는 기능으로 만들고 있어요. 사거나 팔라고 권하지 않아요.</p>`],
    ["노란 막대 = 오늘 9시에 시작할 가격대", `<div class="demo-band">${demo}</div>
      <ul><li><b>가운데 점선</b>이 어제 끝난 가격이에요. 막대가 왼쪽이면 어제보다 낮게, 오른쪽이면 높게 시작하는 쪽이에요</li><li><b>노란 막대</b> 안에서 시작한 날이 지난 비슷한 아침 10번 중 8번쯤이었어요</li><li><b>검은 점</b>은 현재 예상 시가예요. 이 예시에서는 마지막 NXT 체결가를 쓴 08:11 값이고, 회색 점은 07:30 예상이에요. <b>가는 점선</b>은 내가 산 평균 가격이에요</li></ul>
      <p class="tiny">꼭 그 안에서 시작한다는 약속은 아니에요. 막대를 누르거나 끌면 ‘그 값에 시작하면 내 돈이 얼마나 달라지는지’ 볼 수 있어요.</p>`],
    ["이렇게 써 보세요", `<ul><li><b>예시 계좌 3개</b>가 들어 있어요. 오른쪽 위에서 바꿔 볼 수 있어요</li><li><b>내 종목</b> 탭에서 내가 가진 종목과 수량을 직접 넣을 수 있어요. 산 가격은 몰라도 되고, 수량을 0으로 두면 ‘관심 종목’으로 볼 수 있어요</li><li>맨 위 <b>날짜</b>를 누르면 지난 아침을 다시 볼 수 있어요. ‘실시간’은 지금 시각을 따라가요</li></ul>
      <p class="tiny">아침 6시 30분에 첫 브리핑이 나오고, 8시 11분에 장 열리기 전 거래를 더해요. 9시 뒤에는 실제 시작 가격과 나란히 보여 드려요.</p>`],
  ];
  const [t, body] = pages[step];
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>처음이세요?</h3><button class="x" data-act="introdone" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b intro"><div class="step-dots">${pages.map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div><h4>${t}</h4>${body}
  <div class="nav">${step ? `<button class="btn-line" data-act="intro" data-step="${step - 1}">이전</button>` : ""}${step < pages.length - 1 ? `<button class="btn-primary" data-act="intro" data-step="${step + 1}">다음</button>` : `<button class="btn-primary" data-act="introdone">시작하기</button>`}</div></div>`;
}

/** T일 hm시까지 남은 분. 날짜까지 넣어 센다(12/26: 토요일에 월요일 브리핑까지 15시간으로 나오던 문제). 지났으면 0 이하 */
const minsTo = (T, hm) => { const n = kstNow(), t = (d, x) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6), Math.floor(x / 100), x % 100) / 60000; return Math.round(t(T, hm) - t(n.T, n.hm)); };
/** 실시간 · 밤(다음 아침 브리핑 준비 중): 지금 모으는 기사 중 내 종목 것, 06:30까지 남은 시간, 지난 아침 기록으로 가기 */
export function pendingBrief(m, d, st) {
  const p = st.pending, lf = st.liveFeed || { items: [] };
  const names = new Set([...m.rows.map((r) => r.s.name), ...m.account.excluded.map((x) => x.name)]);
  const mine = lf.items.filter((x) => (x.stocks || []).some((s) => names.has(s)));
  const mins = minsTo(p.T, 630), late = mins <= 0, missed = minsTo(p.T, 900) <= 0;      // 06:30이 지났는데 카드가 없으면 늦어지는 중, 09:00이 지나면 그날 예상은 없는 것
  const left = missed ? "나오지 않았어요" : late ? "늦어지고 있어요" : mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`;
  const head = missed ? `<b>${esc(p.label)} 아침 브리핑이 나오지 않았어요</b>개장 전에 예상을 만들지 못했어요. 오늘 18:00부터 다음 아침 브리핑을 준비해요.`
    : late ? `<b>${esc(p.label)} 아침 브리핑이 늦어지고 있어요</b>06:30에 나올 브리핑이 아직 없어요. 5분마다 다시 확인하고, 나오면 이 화면이 바뀌어요.`
    : `<b>${esc(p.label)} 아침 브리핑을 준비하고 있어요</b>미국 장이 열린 동안 한 시간마다 기사를 모아요${lf.last_fetch ? ` · 마지막 수집 ${esc(lf.last_fetch)}` : ""}. 06:00(미국 장·야간선물 마감)까지 모은 자료로 06:30에 브리핑이 나와요.`;
  let h = (p.preview ? `<section class="sec" style="padding-top:10px;padding-bottom:0"><div class="notice info">${I.info}<div><b>밤 화면 미리 보기예요</b>실제로는 18:00부터 다음 날 06:30 브리핑이 나오기 전까지 이 화면이 보여요. 아래 기사 수는 지금 모으고 있는 실제 값이에요. <button class="link" data-act="pickday" data-t="live">지금 시각 화면으로</button></div></div></section>` : "")
    + `<section class="sec" style="padding-top:10px;padding-bottom:0"><div class="status"><i class="dotlive"></i><div>${head}</div></div></section>`;
  h += `<section class="sec" style="padding-top:10px;padding-bottom:0">${lastMorningBtn(st)}</section><section class="sec"><div class="hero hero-card"><div class="label">${late ? "아침 브리핑" : "다음 아침 브리핑까지"}</div><div class="big num">${left}<small>${esc(p.label)} 06:30${late ? " 예정이었어요" : ""}</small></div>
    <div class="flow"><div><span>지금까지 모은 미국 기사</span><b class="num">${num(lf.collected || 0)}건</b></div>${I.arrow}<div><span>제목에 종목 검색어</span><b class="num">${num(lf.direct || 0)}건</b></div></div>
    <div class="tiny" style="margin-top:8px">야간선물 실시간 시세는 실서비스에서 증권사 연결로 받아요. 시연에서는 06:00 마감 뒤에 반영돼요.</div></div></section>`;
  h += `<section class="sec"><div class="sec-h"><h2>내 종목과 이어진 방금 들어온 소식</h2>${lf.items.length ? `<button class="more" data-act="golive">전체 ${lf.items.length}건 ${I.chev}</button>` : ""}</div>
    ${mine.length ? `<div class="feed">${mine.slice(0, 8).map((x) => `<a ${x.link ? `href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"` : ""}><b lang="en">${esc(x.title)}</b><small>${(x.stocks || []).map((s) => `<span class="chip" style="height:18px;font-size:10.5px;margin-right:4px">${esc(s)}</span>`).join("")}${esc(x.outlet)} · 보도 ${esc(x.published)}</small></a>`).join("")}</div>`
      : `<div class="empty">아직 내 종목 검색어가 제목에 들어간 기사가 없어요.${m.rows.length ? "" : " 내 종목을 넣으면 여기에 모여요."}</div>`}
    <div class="tiny" style="margin-top:6px">아직 거르기 전이에요. 06:30 브리핑에서 같은 소식끼리 묶고 관련 없는 건 빼요.</div></section>`;
  h += `<section class="sec"><div class="sec-h"><h2>내 종목 ${m.rows.length + m.account.excluded.length}</h2><span class="more">${missed ? "이 날은 예상이 없어요" : late ? "예상이 아직 없어요" : `${dlabel(p.T)} 06:30에 예상이 나와요`}</span></div><div class="rows">${m.rows.map((r) => `<div class="rowline"><div><b style="text-align:left;display:block">${esc(r.s.name)}</b><small>${dlabel(r.s.last ? r.s.last[1] : r.s.pc_date)} 종가 ${priceShort(r.s.last ? r.s.last[0] : r.s.pc)}원${r.h.q ? ` · ${num(r.h.q)}주` : " · 관심"}</small></div><span class="chip">${missed ? "예상 없음" : "준비 중"}</span></div>`).join("")}</div></section>`;
  h += `<section class="sec"><button class="btn-line" data-act="pickday" data-t="${d.T}">지난 아침 기록 보기 · ${esc(d.label)}</button></section>`;
  return h + `<div class="foot">실시간 보기는 지금 시각을 따라가요. 지난 날짜는 위 날짜를 눌러 고를 수 있어요.</div>`;
}

/** 날짜 고르기(휴대폰에서도): 실시간 + 지난 날짜 */
export function daySheet(days, cur) {
  const KIND = { live: "오늘 기록", forward: "사후 계산", replay: "과거 재생" };
  return `<div class="grab" data-act="close"><i></i></div><div class="sheet-h"><h3>날짜</h3><button class="x" data-act="close" aria-label="닫기">${I.x}</button></div>
  <div class="sheet-b"><button class="opt-row${cur === "live" ? " on" : ""}" data-act="pickday" data-t="live"><span><b>● 실시간</b> · 지금 시각을 따라가요</span>${cur === "live" ? I.check : ""}</button>
  <button class="opt-row${cur === "night" ? " on" : ""}" data-act="pickday" data-t="night"><span><b>☾ 밤 화면 미리 보기</b> · 18:00~06:30에 보이는 ‘모으는 중’ 화면</span>${cur === "night" ? I.check : ""}</button>
  <div class="tiny" style="margin:10px 0 2px">지난 아침(시험 결과 확인용)</div>
  ${days.map((x) => `<button class="opt-row${cur === x.T ? " on" : ""}" data-act="pickday" data-t="${x.T}"><span>${x.label} <small class="tiny">${KIND[x.kind] || ""}${x.brief ? " · 뉴스 브리핑" : ""}</small></span>${cur === x.T ? I.check : ""}</button>`).join("")}</div>`;
}

/** 한눈에 지도 구역(내 종목 탭·관계 그림 위) */
export function mapSection(m, d, title = "한눈에 지도") {
  if (!m.rows.length) return "";
  const newsOf = (c) => (m.briefBy[c] || 0) + (m.newsBy[c] || 0);
  return `<section class="sec"><div class="sec-h"><h2>${title}</h2><span class="more">업종별 내 종목</span></div>${acctMap(m.rows, d.market.x, newsOf)}
    <div class="tiny" style="margin-top:6px">맨 위 줄은 밤사이 실제로 거래된 야간선물 값이에요. 칸의 색은 종목마다 따로 계산한 오늘 예상 시작 가격(어제 끝난 가격 대비)이에요. 업종별 예상은 계산하지 않아서 업종 줄에는 금액 비중만 적었어요. 칸을 누르면 그 종목을 볼 수 있어요.</div></section>`;
}

/** 큰 밤 다시 보기(사후 복기): 규칙을 고정한 뒤, 야간선물이 크게 움직인 날의 아침 예상과 9시 실제 */
function casesHtml(w) {
  const cs = (w.cases || []).filter((c) => c.x != null && c.act != null).sort((a, b) => Math.abs(b.x) - Math.abs(a.x)).slice(0, 3);
  if (!cs.length) return "";
  return `<section class="sec" style="padding-top:12px"><div class="sec-h"><h2>큰 밤 다시 보기</h2><span class="more">규칙을 고정한 11/3 뒤</span></div>
    <p class="sub" style="margin:-4px 0 2px">밤사이 야간선물이 크게 움직인 날, 아침에 본 예상과 9시에 실제로 시작한 값을 나란히 놓았어요. 지금 가진 종목·수량을 그날에 대입한 계산이에요.</p>
    ${cs.map((c) => `<div class="case"><div class="ch"><b>${dlabel(c.T)}</b><span>밤사이 야간선물 ${pct(c.x)} · ${c.n_in === c.n ? `${c.n}종목 모두 예상대로` : `${c.n}종목 중 ${c.n_in}종목 예상대로`}</span></div>
      <div class="cmp"><div><span>아침에 본 예상</span><b class="num ${tone(c.exp)}">${pct2(c.exp)}</b></div>${I.arrow}<div><span>9시 실제 시작</span><b class="num ${tone(c.act)}">${pct2(c.act)}</b></div></div>
      <p>지금 가진 만큼이었다면 아침 예상은 ${man(c.value * c.exp)}, 실제는 ${man(c.value * c.act)}이었어요. 야간선물 숫자만 그대로 따랐다면 ${man(c.value * c.x)}으로 봤을 거예요.</p></div>`).join("")}
    <div class="tiny" style="margin-top:8px">지난 일을 다시 본 것이고, 앞으로도 같다는 뜻이나 수익을 뜻하지 않아요. 조용한 밤에는 ‘어제 가격 그대로’와 차이가 작았어요.</div></section>`;
}


/* ───── 11/20 원래 버전 고도화(사용자 아침 흐름 기준) ───── */
/* ───── 11/22 개인화 첫 화면: 돈(내 계좌 카드)과 확인할 것(상태·소식)을 나눈다. 고르는 규칙은 docs/presentation/flow.md 2장 ───── */
/** 그 종목이 내 계좌에 주는 금액: 9시 뒤엔 실제, 시작가를 정해 봤으면 그 값, 아니면 예상 */
const amtOf = (m, r) => (m.showAct ? r.yAmt || 0 : r.pin != null ? r.value * r.pin : r.Hamt);
/** 늘어날 쪽·줄어들 쪽 합(보유 종목만). 몫은 같은 방향 합으로 나눈다 — 오르내림이 섞여도 100%를 넘지 않게 */
function sides(m) {
  const xs = m.rows.filter((r) => r.q > 0).map((r) => ({ r, v: amtOf(m, r) }));
  return { xs, inc: xs.reduce((a, x) => a + Math.max(x.v, 0), 0), dec: xs.reduce((a, x) => a + Math.min(x.v, 0), 0) };
}
const ieyo = (w) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이에요" : "예요"); };
/** 몫 헤드라인: "줄어들 금액의 84%가 SK하이닉스예요". 섞이면 양쪽 합을 따로 */
export function shareLine(m) {
  const { xs, inc, dec } = sides(m);
  if (!xs.length || (Math.abs(inc) < 1 && Math.abs(dec) < 1)) return "";
  const done = m.showAct, down = done ? "줄어든" : "줄어들", up = done ? "늘어난" : "늘어날";
  if (inc >= 1 && dec <= -1) {
    const big = [...xs].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
    return `${up} 쪽 ${man(inc)} · ${down} 쪽 ${man(dec)}이에요. 가장 큰 건 ${big.r.s.name} ${man(big.v)}이에요.`;
  }
  const neg = dec <= -1, tot = neg ? dec : inc, side = xs.filter((x) => (neg ? x.v < 0 : x.v > 0)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  const pick = [];
  let cum = 0;
  for (const x of side) { if (pick.length === 2 || cum / tot > 0.5) break; pick.push(x); cum += x.v; }
  const names = pick.map((x) => x.r.s.name).join("·");
  if (pick.length === side.length) return side.length === 1 ? `${neg ? down : up} 금액은 모두 ${ieyo(names)}.` : `${neg ? down : up} 금액은 ${ieyo(names)}.`;
  return `${neg ? down : up} 금액의 ${Math.round((cum / tot) * 100)}%가 ${ieyo(names)}.`;
}
const shareHtml = (m) => { const t = shareLine(m); return t ? `<p class="share">${esc(t)}</p>` : ""; };

/** 먼저 확인할 상태: 강한 표시(개장 전 거래가 예상 밖 · 9시 시작가가 예상 밖 · 종목 주의)는 크기와 상관없이,
 *  약한 표시(08:11 믿을 정도 낮음 · 개장 전 거래 없음)는 보유 금액 비중 10% 이상일 때만. 07:30 예상과 크게 달라짐 = 개장 전 거래가 예상 밖(강한 표시). 강한 것 먼저, 같으면 보유 금액 큰 순 */
export function checks(m, st, d) {
  const act = m.showAct, sv = m.stockValue || 1, out = [];
  const pre = st.slot !== "0730" && !(d.special && d.special.premarket === false);
  const held = m.rows.filter((r) => r.q > 0), anyG = pre && held.some((r) => r.s.nxt_g != null);   // 그날 개장 전 거래가 있었던 종목이 하나라도 있어야 '없음'이 뜻을 가진다
  held.forEach((r) => {
    const s = r.s, g = pre ? s.grade : null, nxt = pre ? s.nxt_g : null, w = r.value / sv;
    let why = "", strong = false, info = "";
    if (act) { if (s.y != null && !s.inb) { why = `예상보다 ${s.y > s.b80[1] ? "높게" : "낮게"} 시작했어요`; strong = true; } }
    else if (nxt != null && !(s.b80[0] <= nxt && nxt <= s.b80[1])) { why = `개장 전 거래가 07:30 예상 범위보다 ${nxt > s.b80[1] ? "높아요" : "낮아요"}`; strong = true; info = "nxtout"; }
    if (!why && (s.cautions || []).length) { why = s.cautions[0].title; strong = true; }
    if (!why && !act && anyG && w >= 0.1) {
      if (g && g.level === "낮음") { why = "장전 방향 유지 가능성 낮음"; info = "grade"; }
      else if (nxt == null) why = nxtNone(r) ? "최근에도 장전 가격 자료가 없는 종목 · 07:30 예상 표시" : "장전 가격 자료가 없어 07:30 예상을 표시해요";
    }
    if (why) out.push({ r, why, strong, w, info });
  });
  return out.sort((a, b) => b.strong - a.strong || b.w - a.w);
}

/** 내 종목 소식(최대 2, 한 종목에 1건): 회사 자체 소식 > 다른 모델이 연결을 확인한 직접 소식 > 직접 거래 관계(고객사·공급사) 기사 > 제목에 회사가 나온 기사 > 그 밖의 관계 기사. 같으면 그 종목 보유 금액 큰 순 */
const TRADE = /고객|공급|납품|매출처|합작|자회사|모회사/;
export function topNews(m, d) {
  const val = {}; m.rows.forEach((r) => (val[r.s.code] = r.value)); m.account.excluded.forEach((x) => (val[x.code] = val[x.code] || 0));
  const c = [], bs = (d.brief && d.brief.stocks) || {};
  Object.entries(bs).forEach(([code, v]) => {
    if (!(code in val)) return;
    (v.news || []).forEach((n) => {
      if (n.tier === "업종·테마") return;
      const path = (n.relation || {}).path || "", own = /자신에 관한 기사/.test(path), p = path.split(" → ");
      c.push({ key: "b" + n.id, code, name: v.name || code, rank: own ? 0 : 1, v: val[code], act: `data-act="bnews" data-code="${code}" data-id="${esc(n.id)}"`,
        who: own ? "회사 소식" : p.length >= 3 ? `${p[0] === v.name ? p[2].replace(/\s*\(.+\)$/, "") : p[0]}(${p[1]}${/사$/.test(p[1]) ? "" : " 관계"})` : "직접 이어진 소식",
        title: n.short_summary_ko || n.title, ai: !!n.short_summary_ko, meta: `${n.source || ""}${n.media_count > 1 ? ` · 매체 ${n.media_count}곳` : ""}` });
    });
  });
  d.news.forEach((n) => n.stocks.filter((s) => s.code in val).forEach((s) => {
    const rank = n.tier === "규칙 확인" ? 3 : TRADE.test(n.relation || "") ? 2 : 4;
    c.push({ key: "r" + n.id, code: s.code, name: s.name, rank, v: val[s.code], act: `data-act="news" data-id="${n.id}"`,
      who: /\(/.test(n.relation || "") ? `${short(n.us)} · ${n.relation}` : `${short(n.us)}(${n.relation})`, title: gist(n) || n.headline, ai: false, meta: hhmm(n, d.T) });
  }));
  const seen = new Set(), keys = new Set(), out = [];
  c.sort((a, b) => a.rank - b.rank || b.v - a.v).forEach((x) => { if (out.length < 2 && !seen.has(x.code) && !keys.has(x.key)) { seen.add(x.code); keys.add(x.key); out.push(x); } });
  return out;
}

/** '먼저 확인할 것' 구역. shown = 여기서 보인 기사(아래 '소식 더'에서 뺀다) */
/* 11/22 저녁: '먼저 확인할 것'을 칸 3개로 되살린다(11/22 아침에 뺀 '오늘 아침 볼 것'의 내·8시·소식 칸).
   단순 요약이 아니라 칸마다 '무엇을, 언제, 어떤 조건이면 다시 볼지'를 말한다. 순서는 개인화 그대로(내 계좌 카드 다음). 권유·원인 단정 없음 */
/** 최근 거래일에 개장 전 거래가 한 번도 없던 종목(3일 이상 셌을 때만). 이런 종목의 새 숫자는 08:50 거래소 예상체결가부터 */
const nxtNone = (r) => { const h = r.s.nxt_hist; return !!(h && h[1] >= 3 && h[0] === 0); };
const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
export function firstLook(m, d, st) {
  const held = m.rows.filter((r) => r.q > 0);
  if (!held.length && !m.account.excluded.length) return { html: "", shown: new Set() };
  const ck = checks(m, st, d), tn = topNews(m, d), act = m.showAct;
  const noPre = !!(d.special && d.special.premarket === false), open = (d.special && d.special.open) || "10:00";
  const row = (ic, cls, body, attr = "", k = "") => attr
    ? `<button class="l3" data-k="${k}" ${attr}><span class="ic ${cls}">${ic}</span><span class="bd">${body}</span>${I.chev}</button>`
    : `<div class="l3" data-k="${k}"><span class="ic ${cls}">${ic}</span><span class="bd">${body}</span><span></span></div>`;
  const boxes = [];
  // ① 내 돈: 금액이 가장 크게 걸린 종목과, 노란 막대 안이면 그 금액이 어디까지 갈 수 있는지(계좌 전체 범위는 내지 않는다)
  if (held.length) {
    const byAmt = [...held].sort((a, b) => Math.abs(amtOf(m, b)) - Math.abs(amtOf(m, a))), top = byAmt[0], n = held.length;
    const done = act && top.s.y != null, dn = held.filter((r) => (act && r.s.y != null ? r.s.y : r.s.H) < 0).length;
    const dir = done ? "" : dn === n ? `${n}종목 모두 어제보다 낮게 시작할 것으로 보여요.` : dn === 0 ? `${n}종목 모두 어제보다 높게 시작할 것으로 보여요.` : `${n}종목 중 ${dn}종목은 낮게, ${n - dn}종목은 높게 보여요.`;
    const t = done ? `${jo(top.s.name, "이", "가")} 가장 크게 움직였어요 · ${man(top.yAmt)}` : `${jo(top.s.name, "이", "가")} 가장 크게 움직여요 · 예상 ${man(amtOf(m, top))}`;
    const sub = done ? `07:30 예상 ${man(top.Hamt)}, 노란 막대(${man(top.lo)} ~ ${man(top.hi)}) ${top.s.inb ? "안에서" : "밖에서"} 시작했어요.`
      : `노란 막대 안에서 시작하면 이 종목 금액 변화는 ${man(top.lo)} ~ ${man(top.hi)}이에요. ${dir}`;
    boxes.push(row("내", "a", `<b>${esc(t)}</b><small>${esc(sub)}</small>`, `data-act="jump" data-code="${top.s.code}"`, "money"));
  }
  // ② 확인할 때: 지금 확인할 표시, 없으면 다음에 무엇을 언제 볼지
  {
    const isLate = (e) => e.dday === 0 && /06:00 마감 뒤/.test(e.title || "") && (e.codes || []).some((c) => m.codes.has(c));
    const late = act ? null : (d.events || []).find(isLate);
    const ev = (d.events || []).filter((e) => !isLate(e) && (!(e.codes && e.codes.length) || e.codes.some((c) => m.codes.has(c)))).find((e) => e.dday <= 1);
    const lateTxt = late ? (() => {
      const mine = held.filter((r) => late.codes.includes(r.s.code)).map((r) => r.s.name).join("·");
      const first = noPre ? `발표 뒤 첫 국내 가격은 ${open} 시작가예요` : "발표 뒤 첫 국내 가격은 08:00 개장 전 거래예요(08:11 화면에 반영)";
      return `<small class="late">${esc(`07:30 예상에 안 들어간 일정: ${late.title.replace(/\s*·\s*06:00 마감 뒤/, "")}. 06:00 야간선물 마감 뒤 발표라 예상 가격대에 없어요. 이어진 내 종목: ${mine}. ${first}.`)}</small>`;
    })() : "";
    const evTxt = ev ? ` 일정: ${ev.dday === 0 ? "오늘" : "내일"} ${ev.title}.` : "";
    const ic = act ? "9시" : noPre ? "개장" : "8시";
    let body;
    if (ck.length) {
      const nx = ck.some((x) => x.info === "nxtout"), mini = ck.slice(0, 3).map((x) => {
        const nxt = x.r.s.nxt_g, nxo = x.info === "nxtout" && nxt != null;   // 개장 전 거래가 막대 밖이면 금액 대신 그 거래 가격(%)을 보여 준다
        return `<button class="mini" data-act="jump" data-code="${x.r.s.code}"><span><b>${esc(x.r.s.name)}</b> <span class="${x.strong ? "lo" : ""}">${esc(x.why)}</span></span><b class="num ${tone(nxo ? nxt : amtOf(m, x.r))}">${nxo ? `개장 전 ${pct2(nxt)}` : man(amtOf(m, x.r))}</b></button>`;
      }).join("");
      const a7 = (r) => Math.abs(r.value * (r.s.H0730 ?? r.s.H));   // 07:30 예상 금액(보정 전)
      const nxr = ck.filter((x) => x.info === "nxtout").map((x) => x.r), tot = held.reduce((a, r) => a + a7(r), 0);
      const sh = tot ? Math.round((100 * nxr.reduce((a, r) => a + a7(r), 0)) / tot) : 0;
      // 비교 기준은 07:30 예상이다. 계좌 합계는 현재 선택한 시각의 값으로 표시한다.
      const why = nx ? `${jo(nxr.map((r) => r.s.name).join("·"), "은", "는")} 개장 전 거래가 07:30 예상과 크게 달라요(아침 예상 금액 변화의 ${sh}%). 08:11 2차 예측으로 계좌 예상을 업데이트했어요(07:30 ${man(m.H0730sum)} → 08:11 ${man(m.Hsum)}).`
        : act ? "예상 가격대 밖에서 시작한 종목이에요." : "방향 등급은 장전의 상승·하락 방향이 정규장 시가에서도 같을 추정 확률이에요.";
      body = `<b>확인할 표시 ${ck.length}종목</b><small>${esc(why + evTxt)}</small>${mini}${ck.length > 3 ? `<small class="fl-more">${esc(ck.slice(3).map((x) => x.r.s.name).join("·"))} 더</small>` : ""}`;
    } else if (act) {
      const got = held.filter((r) => r.s.y != null).length;
      body = `<b>시작가가 나온 ${got}종목 모두 예상대로 시작했어요</b><small>${esc("아침 예상 가격대 안에서 시작했다는 뜻이에요. 날마다의 결과는 '기록'에 쌓여요." + evTxt)}</small>`;
    } else if (st.slot === "0730" && !noPre) {
      const top2 = [...held].sort((a, b) => Math.abs(b.Hamt) - Math.abs(a.Hamt)).slice(0, 2), nx2 = top2.filter((r) => !nxtNone(r)), nn = top2.filter(nxtNone);
      const nm = (rs) => rs.map((r) => r.s.name).join("·");
      const t = nx2.length ? `08:11에 다시 볼 것: ${nm(nx2)}` : `08:50에 다시 볼 것: ${nm(nn)}`;
      const sub = (nn.length && nx2.length ? "예상 금액 변화가 가장 큰 두 종목 가운데 개장 전 거래가 있는 종목이에요." : `예상 금액 변화가 가장 큰 ${top2.length > 1 ? "두 종목" : "종목"}이에요.`)
        + (nx2.length ? " 08:11 화면에서는 개장 전 거래가 노란 막대 밖인 종목과 거래가 없는 종목을 이 칸 맨 위에 나눠 보여 드려요." : "")
        + (nn.length ? ` ${jo(nm(nn), "은", "는")} 최근 ${nn[0].s.nxt_hist[1]}거래일 동안 장전 가격 자료가 없어서 07:30 예상을 표시해요.` : "");
      body = `<b>${esc(t)}</b><small>${esc(sub + evTxt)}</small>`;
    } else if (noPre) {
      body = `<b>오늘은 개장 전 거래가 없어요</b><small>${esc(`개장은 ${open}이에요. 오늘은 07:30 예상을 표시해요.` + evTxt)}</small>`;
    } else {
      const gr = held.filter((r) => r.s.nxt_g != null), lv = (k) => gr.filter((r) => r.s.grade?.level === k).length;
      const mix = ["높음", "보통", "낮음"].map((k) => (lv(k) ? `${k} ${lv(k)}` : "")).filter(Boolean).join(" · ");
      const none = held.filter((r) => r.s.nxt_g == null).length;
      const noneTxt = none ? ` 장전 가격 자료가 없는 ${none}종목은 07:30 예상을 표시해요.` : "";
      const moved = Math.abs(m.Hsum - m.H0730sum) >= 1 ? ` 08:11 2차 예측으로 계좌 예상을 업데이트했어요(07:30 ${man(m.H0730sum)} → 08:11 ${man(m.Hsum)}).` : "";
      body = gr.length ? `<b>${gr.length}종목의 장전 가격이 모두 07:30 예상 범위 안이에요</b><small>${esc(`${mix ? ` 방향 등급은 ${mix}예요.` : ""}${moved}${noneTxt}` + evTxt)}</small>`
        : `<b>장전 가격 자료가 있는 종목이 없어요</b><small>${esc("07:30 예상 그대로예요." + evTxt)}</small>`;
    }
    boxes.push(row(ic, ck.length || late ? "w" : "", body + lateTxt, "", "check"));
  }
  // ③ 이어진 소식: 회사 자체 → 직접 확인 → 거래 관계 순, 금액 줄과 떼어서
  const shown = new Set(tn.map((x) => x.key));
  if (tn.length) {
    const nb = tn.map((x, i) => `<button class="${i ? "mini nw" : "nw0"}" ${x.act}><span class="who">${esc(x.name)} · ${esc(x.who)}</span><b>${x.ai ? AI : ""}${esc(x.title)}</b>${x.meta && !i ? `<small>${esc(x.meta)}</small>` : ""}</button>`).join("");
    boxes.push(row("소식", "y", nb, "", "news"));
  } else boxes.push(row("소식", "", `<b>${esc(emptyMine(d))}</b><small>시장 전체 소식은 아래 '밤사이 시장'에서 볼 수 있어요.</small>`, "", "news"));
  return { shown, html: `<section class="sec" id="firstlook"><div class="sec-h"><h2>먼저 확인할 것</h2><button class="more" data-act="info" data-info="pick">고른 기준 ${I.chev}</button></div>
    <div class="look3">${boxes.join("")}</div>
    <div class="tiny" style="margin-top:8px">이어졌다는 건 사업 관계가 있다는 뜻이에요. 이 소식 때문에 주가가 움직였다는 뜻은 아니에요.</div></section>` };
}

/** 보유 종목 순서: 먼저 볼 순(확인할 종목 → 금액 변화 큰 순) | 보유 금액 순(원래 순서) */
function sortRows(rows, m, st, d) {
  if (st.ord === "value") return rows;
  const need = new Map(checks(m, st, d).map((x, i) => [x.r.s.code, i]));
  return [...rows].sort((a, b) => (need.has(a.s.code) ? need.get(a.s.code) : 1e9) - (need.has(b.s.code) ? need.get(b.s.code) : 1e9) || Math.abs(b.Hamt) - Math.abs(a.Hamt));
}
/** 종목 줄 칩은 3개까지, 나머지는 '더 보기'. 밤사이 소식이 있으면 AI 해석은 펼친 채, 없으면 접어 둔다 */
function moreHtml(cs, flow, ai, news) {
  const vis = cs.slice(0, 3), extra = cs.slice(3);
  const top = (vis.length ? `<div class="stock-chips">${vis.join("")}</div>` : "") + flow;
  const hide = (extra.length ? `<div class="stock-chips">${extra.join("")}</div>` : "") + (news ? "" : ai);
  return top + (news ? ai : "") + (hide ? `<details class="more"><summary>더 보기${extra.length ? ` · 칩 ${extra.length}` : ""}${!news && ai ? " · AI 해석" : ""}</summary>${hide}</details>` : "");
}
/** 밤(준비 중) 화면: 가장 최근 아침 브리핑과 9시 결과로 바로 가기 */
function lastMorningBtn(st) {
  const t = ((st.meta && st.meta.days) || [])[0];
  return t ? `<button class="btn-line lastm" data-act="lastmorning">${esc(t.label)} 아침 브리핑${t.has_open ? "·9시 결과" : ""} 다시 보기 ${I.chev}</button>` : "";
}

/* ───── 11/20 증권사 앱 안(예시): 증권사 홈에서 이 기능을 여는 자리. 잔고는 증권사가 넘겨준다는 가정 ───── */
export function hostHome(m, d, st) {
  const a = m.account, held = m.rows.filter((r) => r.q > 0), p = st.liveMode && st.pending, need = p ? [] : checks(m, st, d), sl = p ? "" : shareLine(m);
  const amt = m.showAct && m.actSum != null ? m.actSum : m.Hsum, stock = m.rows.reduce((s, r) => s + r.h.q * closeOf(r, st)[0], 0);
  const card = p
    ? minsTo(p.T, 630) <= 0 ? `<span class="hh-tag">아침 브리핑 ${minsTo(p.T, 900) <= 0 ? "없음" : "늦어짐"}</span><b>당신이 잠든 사이에</b><p>${esc(p.label)} 06:30에 나올 예상이 ${minsTo(p.T, 900) <= 0 ? "나오지 않았어요." : "아직 없어요. 5분마다 다시 확인해요."}</p>`
      : `<span class="hh-tag">${esc(p.label)} 06:30 도착 예정</span><b>당신이 잠든 사이에</b><p>미국 장이 열린 동안 기사를 모으고 있어요. ${esc(p.label)} 아침 06:30에 내 주식 예상이 도착해요.</p>`
    : `<span class="hh-tag">${m.showAct ? "9시 결과 도착" : st.slot === "0730" ? "아침 브리핑 도착" : "08:11 새로 반영"}</span><b>당신이 잠든 사이에</b>
       <p>${m.showAct ? "9시 시작가로 본 내 주식 변화" : "오늘 9시에 예상되는 내 주식 변화"} <em class="num ${tone(amt)}">${won(amt)}</em></p>
       ${sl ? `<small class="hh-share">${esc(sl)}</small>` : ""}
       ${need.length ? `<small class="hh-need">확인할 표시 ${need.length} · ${esc(need[0].r.s.name)}${need.length > 1 ? ` 외 ${need.length - 1}` : ""}</small>` : ""}`;
  return `<section class="host-home">
    <div class="hh-acct"><span>${a.sample ? `종합 ${esc(a.no || "")} · 예시 계좌 ${esc(a.id)}` : "내 계좌"}</span><b class="num">${won(stock + (a.cash || 0), false)}</b>
      <div class="hh-sub"><span>주식 <b class="num">${won(stock, false)}</b></span><span>예수금 <b class="num">${won(a.cash || 0, false)}</b></span></div><small>${closeWord(m, d, st)}</small></div>
    <button class="hh-card" data-act="openmodule">${I.moon}<div>${card}</div>${I.chev}</button>
    <div class="hh-list"><div class="hh-h"><b>보유 종목 ${held.length}</b><span>${closeWord(m, d, st)}</span></div>
      ${held.map((r) => `<div class="hh-row">${avatar(r.s.code, r.s.name)}<div class="nm"><b>${esc(r.s.name)}</b><small>${num(r.q)}주</small></div><b class="num">${won(r.q * closeOf(r, st)[0], false)}</b></div>`).join("") || `<div class="empty">보유 종목이 없어요.</div>`}
    </div>
    <p class="hh-note">증권사 앱 화면은 예시예요. 실제로는 증권사 앱의 이 자리에 ‘당신이 잠든 사이에’가 들어가고, 잔고는 증권사가 넘겨줘요.</p>
  </section>`;
}

