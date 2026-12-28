(function () {
const D = window.D, R = D.rows, T = D.trend, B = R.find(r => r.our), K = R.filter(r => !r.our);
const ROOMS = ["Студия", "1-комн", "2-комн", "3-комн", "4-комн+"];

// ---------- формат ----------
const nf = (x, d = 1) => x == null || isNaN(x) ? "—" : Number(x).toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = x => nf(x, 0);
const sg = (x, d = 1, suf = "%") => x == null ? "—" : (Math.abs(x) < 0.5 * 10 ** -d ? "" : x > 0 ? "+" : "–") + nf(Math.abs(x), d) + suf;
const sg0 = x => Math.round(x) === 0 ? "0%" : sg(Math.round(x), 0);
const cls = x => x == null || Math.abs(x) < 0.05 ? "" : x > 0 ? "up" : "dn";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const tw = (s, px = 12) => String(s).length * px * 0.62;
const nsd = n => n + " " + (n % 10 === 1 && n % 100 !== 11 ? "сделка" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "сделки" : "сделок");
const nlot = n => n + " " + (n % 10 === 1 && n % 100 !== 11 ? "лот" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "лота" : "лотов");
const cutRu = D.cut.split("-").reverse().join(".");
const endRu = "30.11.2026";

function wrapLabel(s, n, maxLines = 3) {
  const w = String(s).split(" ").flatMap(t => t.length > n && t.includes("-") ? t.split(/(?<=-)/).map((p, i) => i ? "\u0001" + p : p) : [t]), out = [];
  let cur = "";
  w.forEach(t => {
    const glue = t[0] === "\u0001", tt = glue ? t.slice(1) : t, next = cur ? cur + (glue ? "" : " ") + tt : tt;
    if (next.length > n && cur) { out.push(cur); cur = tt; } else cur = next;
  });
  if (cur) out.push(cur);
  return out.slice(0, maxLines);
}
function table(head, rows, o = {}) {
  let s = `<div class="tw"><table class="${o.cls || ""}"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>`;
  rows.forEach(r => s += `<tr class="${r.cls || ""}">${r.cells.map(c => typeof c === "object" && c ? `<td class="${c.c || ""}"${c.t ? ` title="${esc(c.t)}"` : ""}>${c.v}</td>` : `<td>${c ?? ""}</td>`).join("")}</tr>`);
  return s + "</tbody></table></div>";
}
const card = (t, body, note) => `<div class="card">${t ? `<h3>${t}</h3>` : ""}${body}${note ? `<div class="note">${note}</div>` : ""}</div>`;
const legend = items => `<div class="legend">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</div>`;
const kpi = (l, s, v, d, our) => `<div class="kpi"><div class="l">${l}</div><div class="s">${s}</div><div class="v ${our ? "our" : ""}">${v}</div><div class="d">${d || ""}</div></div>`;

// ---------- графики ----------
const hbarLab = (items, L) => items.map(it => tw(it.label) > L - 14 ? wrapLabel(it.label, Math.floor((L - 14) / (12 * 0.62)), 2) : [String(it.label)]);
function hbar(items, o = {}) {
  const W = o.w || 1000, L = o.lw || Math.round(W * 0.3), lab = hbarLab(items, L);
  const rh = o.rh || (lab.some(l => l.length > 1) ? 40 : 30), H = items.length * rh + 6;
  const Rw = Math.max(...items.map(it => tw(nf(it.value, o.d ?? 1), 12.5) + (it.note ? tw(" " + it.note) : 0))) + 14;
  const max = Math.max(...items.map(i => i.value || 0)) || 1;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  items.forEach((it, k) => {
    const y = k * rh + 4, w = (it.value || 0) / max * (W - L - Rw), cy = y + rh / 2;
    lab[k].forEach((t, j) => s += `<text x="${L - 10}" y="${cy + 4 + (j - (lab[k].length - 1) / 2) * 15}" text-anchor="end" ${it.our ? 'style="fill:var(--red);font-weight:600"' : ""}>${esc(t)}</text>`);
    s += `<rect data-tip="${esc(it.tip || it.label + ": " + nf(it.value, o.d ?? 1))}" x="${L}" y="${cy - 10}" width="${Math.max(w, 1)}" height="20" rx="4" fill="${it.our ? "var(--red)" : "var(--blue)"}"/>`;
    s += `<text class="v" x="${L + w + 8}" y="${cy + 4}">${nf(it.value, o.d ?? 1)}${it.note ? ` <tspan style="fill:var(--ink3);font-weight:400">${esc(it.note)}</tspan>` : ""}</text>`;
  });
  return s + "</svg>";
}
// парные столбцы: фактическая и приведённая цена м²
function pairBars(items, o = {}) {
  const W = 1000, n = items.length, bw = W / n, pb = 44, pt = 26, H = 300;
  const all = items.flatMap(it => [it.a, it.b]), mn = Math.min(...all) * 0.85, mx = Math.max(...all) * 1.03;
  const Y = v => H - pb - (v - mn) / (mx - mn) * (H - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}"><line class="gl" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>`;
  items.forEach((it, i) => {
    const x0 = i * bw + bw * 0.14, w = bw * 0.34;
    [[it.a, "var(--blue2)", "фактическая"], [it.b, it.our ? "var(--red)" : "var(--blue)", "приведённая"]].forEach(([v, c, nm], j) => {
      const x = x0 + j * (w + 3), y = Y(v);
      s += `<rect data-tip="${esc(`${it.label}, ${nm}: ${nf(v)} тыс. ₽/м²`)}" x="${x}" y="${y}" width="${w}" height="${H - pb - y}" rx="3" fill="${c}"/>`;
      s += `<text class="v" x="${x + w / 2}" y="${y - 6}" text-anchor="middle">${nf(v)}</text>`;
    });
    wrapLabel(it.label, 22, 2).forEach((t, k) => s += `<text x="${i * bw + bw / 2}" y="${H - pb + 17 + k * 14}" text-anchor="middle" style="${it.our ? "fill:var(--red);font-weight:600" : ""}">${esc(t)}</text>`);
  });
  return s + "</svg>";
}
// пузырьковая: x – число сделок, y – приведённая цена, площадь круга – объём экспозиции (как на сайте по Екатеринбургу)
function bubble(items, o = {}) {
  const W = 1000, H = o.h || 600, pl = 64, pr = 20, pt = 30, pb = 50, id = "hatch-" + (o.id || "b");
  const xmax = Math.max(...items.map(it => it.x)) + 1, ys = items.map(it => it.y);
  const y0 = Math.floor((Math.min(...ys) - 4) / 5) * 5, y1 = Math.ceil((Math.max(...ys) + 4) / 5) * 5;
  const xs = items.map(it => it.x).sort((a, b) => a - b), p75 = xs[Math.floor(xs.length * 0.75)] || 1, sq = xs[xs.length - 1] > 2.5 * p75;
  const tx_ = x => sq ? Math.sqrt(x) : x;
  const X = x => pl + 14 + tx_(x) / tx_(xmax) * (W - pl - pr - 14), Y = y => pt + (y1 - y) / (y1 - y0) * (H - pt - pb);
  const emax = Math.max(1, ...items.map(it => it.size || 0)), RMAX = 40, RMIN = 7;
  const rad = it => Math.max(RMIN, Math.sqrt((it.size || 0) / emax) * RMAX);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || "")}">`;
  s += `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--blue)" stroke-width="2.6"/></pattern>` +
    `<pattern id="${id}-our" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--red)" stroke-width="2.6"/></pattern></defs>`;
  const ystep = (y1 - y0) / 5 >= 10 ? 10 : 5;
  for (let y = y0; y <= y1; y += ystep) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${pl - 8}" y="${Y(y) + 4}" text-anchor="end">${nf(y, 0)}</text>`;
  const xt = sq ? [0, 1, 2, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100].filter(x => x <= xmax) : (() => { const st = xmax > 24 ? 5 : xmax > 12 ? 2 : 1, a = []; for (let x = 0; x <= xmax; x += st) a.push(x); return a; })();
  xt.forEach(x => s += `<text x="${X(x)}" y="${H - pb + 18}" text-anchor="middle">${x}</text>`);
  s += `<text x="${(pl + W - pr) / 2}" y="${H - 8}" text-anchor="middle" style="fill:var(--ink2)">${esc((o.xlab || "") + (sq ? " (шкала сжата к большим значениям)" : ""))}</text>`;
  if (o.ylab) s += `<text x="${pl - 40}" y="${pt - 14}" style="fill:var(--ink2)">${esc(o.ylab)}</text>`;
  if (o.ref != null) s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" stroke="var(--ink3)" stroke-width="1" stroke-dasharray="5 4"/>`;
  const Bs = items.map(it => ({ it, cx: X(it.x), cy: Y(it.y), r: rad(it) })).sort((a, b) => b.r - a.r || a.it.y - b.it.y);
  Bs.forEach(b => {
    const c = b.it.our ? "var(--red)" : "var(--blue)", fill = b.it.hatch ? `url(#${id}${b.it.our ? "-our" : ""})` : b.it.our ? "var(--red)" : "var(--blue2)";
    s += `<circle data-tip="${esc(b.it.tip || "")}" cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${fill}" fill-opacity="${b.it.hatch || b.it.our ? 1 : 0.9}" stroke="${c}" stroke-width="1.5"${b.it.size ? "" : ' stroke-dasharray="3 2"'}/>`;
  });
  const inside = new Set();
  Bs.slice().sort((p, q) => q.r - p.r).forEach(b => {
    if (!b.it.pct || b.r < 17) return;
    if (Bs.some(q => q !== b && q.r < b.r && Math.hypot(q.cx - b.cx, q.cy - b.cy) < q.r + 14)) return;
    if ([...inside].some(q => Math.abs(q.cx - b.cx) < 44 && Math.abs(q.cy - b.cy) < 20)) return;
    inside.add(b);
  });
  const boxes = [], fs = 12.5, lh = 15, ANG = [-90, 90, 0, 180, -45, -135, 45, 135, -20, 20, -160, 160, -70, -110, 70, 110], DST = [3, 16, 34, 60, 90, 125];
  const over = (a, c) => Math.max(0, Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)) * Math.max(0, Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0));
  const circOver = (bx, q) => {
    let n = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = bx.x0 + (i + .5) * (bx.x1 - bx.x0) / 4, y = bx.y0 + (j + .5) * (bx.y1 - bx.y0) / 4; if (Math.hypot(x - q.cx, y - q.cy) < q.r + 2) n++; }
    return n / 16 * (bx.x1 - bx.x0) * (bx.y1 - bx.y0);
  };
  let lead = "", txt = "";
  Bs.slice().sort((p, q) => q.it.our - p.it.our || q.r - p.r).forEach(b => {
    const lines = wrapLabel(b.it.label, 26, 3), val = nf(b.it.y) + (b.it.pct && !inside.has(b) ? ` (${b.it.pct})` : "");
    const w = Math.max(...lines.map(t => tw(t, fs)), tw(val, fs)) + 6, h = (lines.length + 1) * lh;
    let best = null;
    DST.forEach((d, di) => ANG.forEach((ang, ai) => {
      const c = Math.cos(ang * Math.PI / 180), sn = Math.sin(ang * Math.PI / 180);
      const mx = b.cx + c * (b.r + d + w / 2 * Math.abs(c)), my = b.cy + sn * (b.r + d + h / 2 * Math.abs(sn));
      const bx = { x0: mx - w / 2, y0: my - h / 2, x1: mx + w / 2, y1: my + h / 2 };
      let pen = di * 260 + ai * 25;
      if (bx.x0 < pl || bx.x1 > W - pr || bx.y0 < 0 || bx.y1 > H - pb) pen += 1e7;
      boxes.forEach(q => pen += over(bx, q) * 60);
      Bs.forEach(q => {
        pen += circOver(bx, q) * (q === b ? 60 : 4);
        if (q !== b && Math.hypot(Math.max(bx.x0 - q.cx, 0, q.cx - bx.x1), Math.max(bx.y0 - q.cy, 0, q.cy - bx.y1)) < q.r + 2) pen += q.it.our ? 20000 : 3000;
      });
      if (!best || pen < best.pen) best = { pen, bx, c, sn, d };
    }));
    const { bx, c, sn, d } = best; boxes.push(bx);
    if (d > 10) {
      const ex = b.cx + c * b.r, ey = b.cy + sn * b.r, tx = Math.min(Math.max(ex, bx.x0), bx.x1), ty = Math.min(Math.max(ey, bx.y0), bx.y1);
      lead += `<line x1="${ex}" y1="${ey}" x2="${tx}" y2="${ty}" stroke="var(--ink3)" stroke-width="1"/>`;
    }
    const tx = (bx.x0 + bx.x1) / 2, col = b.it.our ? "fill:var(--red);" : "fill:var(--ink);", halo = "paint-order:stroke;stroke:var(--card);stroke-width:3px;";
    lines.forEach((t, i) => txt += `<text x="${tx}" y="${bx.y0 + lh * (i + 1) - 3}" text-anchor="middle" pointer-events="none" style="${col}${halo}font-weight:600;font-size:${fs}px">${esc(t)}</text>`);
    txt += `<text x="${tx}" y="${bx.y0 + lh * (lines.length + 1) - 3}" text-anchor="middle" pointer-events="none" style="${col}${halo}font-size:${fs}px">${val}</text>`;
  });
  inside.forEach(b => txt += `<text x="${b.cx}" y="${b.cy + 5}" text-anchor="middle" pointer-events="none" style="fill:${b.it.our ? "#fff" : "#14213d"};font-weight:700;font-size:13px;${b.it.hatch ? "paint-order:stroke;stroke:var(--card);stroke-width:4px;fill:var(--ink)" : ""}">${b.it.pct}</text>`);
  return s + lead + txt + "</svg>";
}
// тренд цены м² от площади
const TFORM = { lin: "линейная", log: "логарифмическая", exp: "экспоненциальная", pow: "степенная", quad: "полином 2-й степени" };
const tfun = T => { const p = T.p; return { lin: x => p[0] * x + p[1], log: x => p[0] * Math.log(x) + p[1], exp: x => p[0] * Math.exp(p[1] * x), pow: x => p[0] * x ** p[1], quad: x => p[0] * x * x + p[1] * x + p[2] }[T.form]; };
function teq(form, p) {
  const s = (v, d) => (v < 0 ? "– " : "+ ") + nf(Math.abs(v), d);
  return { lin: `y = ${nf(p[0], 4)}·x ${s(p[1], 2)}`, log: `y = ${nf(p[0], 3)}·ln(x) ${s(p[1], 2)}`, exp: `y = ${nf(p[0], 2)}·e^(${nf(p[1], 5)}·x)`,
    pow: `y = ${nf(p[0], 2)}·x^${nf(p[1], 4)}`, quad: `y = ${nf(p[0], 4)}·x² ${s(p[1], 4)}·x ${s(p[2], 2)}` }[form];
}
function trendChart(T, base) {
  const W = 600, H = 300, pl = 44, pr = 16, pt = 16, pb = 34, P = Object.entries(T.pts);
  const xs = P.map(([, v]) => v.area), ys = P.map(([, v]) => v.price), f = tfun(T);
  const x0 = Math.floor(Math.min(...xs, base) / 10) * 10 - 5, x1 = Math.ceil(Math.max(...xs, base) / 10) * 10 + 5;
  const cy = []; for (let x = x0; x <= x1; x += 1) cy.push(f(x));
  const y0 = Math.floor(Math.min(...ys, ...cy) / 10) * 10 - 10, y1 = Math.ceil(Math.max(...ys, ...cy) / 10) * 10 + 10;
  const X = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr), Y = y => pt + (y1 - y) / (y1 - y0) * (H - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Тренд цены м² от площади">`;
  const st = (y1 - y0) > 150 ? 50 : 20;
  for (let y = Math.ceil(y0 / st) * st; y <= y1; y += st) s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${pl - 6}" y="${Y(y) + 4}" text-anchor="end">${y}</text>`;
  for (let x = Math.ceil(x0 / 20) * 20; x <= x1; x += 20) s += `<text x="${X(x)}" y="${H - 12}" text-anchor="middle">${x} м²</text>`;
  let d = ""; for (let x = x0; x <= x1; x += 0.5) d += (d ? "L" : "M") + X(x).toFixed(1) + " " + Y(f(x)).toFixed(1);
  s += `<path d="${d}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="6 4"/>`;
  const bl = `Бестселлер ${nf(base)} м²`, bx0 = X(base) + 4;
  s += `<line x1="${X(base)}" x2="${X(base)}" y1="${pt}" y2="${H - pb}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${bx0}" y="${H - pb - 6}" style="fill:var(--red)">${bl}</text>`;
  P.forEach(([r, v]) => {
    const used = T.rooms.includes(r);
    s += `<circle data-tip="${esc(`${r}: ${nf(v.area)} м², ${nf(v.price)} тыс. ₽/м², ${nsd(v.n)}${used ? "" : " – не в тренде"}`)}" cx="${X(v.area)}" cy="${Y(v.price)}" r="6" fill="${used ? "var(--blue)" : "var(--card)"}" stroke="var(--blue)" stroke-width="2"/>`;
    s += `<text class="v" x="${X(v.area)}" y="${Y(v.price) - 11}" text-anchor="middle">${r === "Студия" ? "ст." : r.replace("-комн", "к")}</text>`;
  });
  return s + "</svg>";
}

// ---------- тексты ----------
const ourN = B.n, allN = R.reduce((a, r) => a + r.n, 0), finN = B.fin_cost_n, finC = B.fin_cost;
const pace = r => r.expo ? r.n / r.expo * 100 : null;
function conclusions() {
  const up = K.filter(r => r.vs >= 0.015).sort((a, b) => b.vs - a.vs), eq = K.filter(r => Math.abs(r.vs) < 0.015), dn = K.filter(r => r.vs <= -0.015).sort((a, b) => a.vs - b.vs);
  const lst = a => a.map(r => `${esc(r.name)} (${sg0(100 * r.vs)})`).join(", ");
  const lead = R.slice().sort((a, b) => b.n - a.n)[0], rank = R.slice().sort((a, b) => b.n - a.n).indexOf(B) + 1;
  const pr = R.slice().sort((a, b) => b.price - a.price), prank = pr.indexOf(B) + 1;
  const kN = K.reduce((a, r) => a + r.n, 0), kA = K.reduce((a, r) => a + r.n * r.area, 0) / kN;
  const kAdj = K.reduce((a, r) => a + r.n * r.area * r.adj, 0) / K.reduce((a, r) => a + r.n * r.area, 0);
  const pc = R.filter(r => r.expo).sort((a, b) => pace(b) - pace(a)), pRank = pc.indexOf(B) + 1;
  const li = [];
  li.push(`В локации за ноябрь ${nsd(allN)} в ${R.length} проектах и очередях; у Бестселлера – ${ourN} (${nf(100 * ourN / allN, 0)}% сделок локации, ${rank}-е место). Больше всех продал ${esc(lead.name)} – ${nsd(lead.n)}.`);
  li.push(`Средняя площадь сделок Бестселлера – ${nf(B.area)} м², у конкурентов – ${nf(kA)} м²: покупают более компактные лоты. Поэтому фактическая цена м² Бестселлера (${nf(B.price)} тыс. ₽) ${prank === 1 ? "самая высокая в локации" : prank + "-я в локации"}; ${finN ? `${finN} из ${ourN} сделок – с доп. отделкой (${nf(finC / 1e6, 2)} млн ₽), без неё цена – ${nf(B.price_net)} тыс. ₽/м²` : "все сделки – без доп. отделки"}.`);
  li.push(`После приведения к отделке white box и к площади ${nf(D.base_area)} м² Бестселлер – ${nf(B.adj)} тыс. ₽/м²; средневзвешенная приведённая цена конкурентов – ${nf(kAdj)} тыс. ₽/м² (${sg0(100 * (kAdj / B.adj - 1))} к Бестселлеру).`);
  if (up.length) li.push(`Дороже Бестселлера после приведения: ${lst(up)}.`);
  if (eq.length) li.push(`На уровне Бестселлера (разница меньше 1,5%): ${lst(eq)}.`);
  if (dn.length) li.push(`Дешевле Бестселлера: ${lst(dn)}.`);
  li.push(`Экспозиция Бестселлера на ${endRu} – ${nlot(B.expo)}, меньше всех в локации; за месяц продано ${nf(pace(B), 1)}% её объёма – ${pRank === 1 ? "лучший темп" : pRank + "-й темп"} среди проектов (${pc.map(r => `${esc(r.name)} – ${nf(pace(r), 1)}%`).join(", ")}).`);
  return `<ul class="concl">${li.map(t => `<li>${t}</li>`).join("")}</ul>`;
}
function ourNote() {
  const pay = Object.entries(B.pay || {}).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t === "100% оплата" ? t : t.toLowerCase()} – ${c}`).join(", ");
  const dm = B.disc_l ? B.disc_w / B.disc_l * 100 : null;
  return `<b style="color:var(--ink)">В Бестселлере в ноябре ${nsd(ourN)}${finN ? `; ${finN === ourN ? "все" : "из них " + finN} – с доп. отделкой (${nf(finC / 1e6, 2)} млн ₽, вычтена из бюджета)${finN === ourN ? "" : ", остальные – white box"}` : ""}.${pay ? ` Тип оплаты: ${pay}.` : ""}${dm != null ? ` Средняя скидка – ${nf(dm)}%.` : ""} Все сделки приведены к отделке white box.</b>`;
}

// ---------- страница ----------
function page() {
  let h = `<h2>Основные выводы</h2><div class="asof">Сделки за ноябрь 2026 по дате договора · экспозиция на ${endRu}</div>`;
  h += card("", conclusions());
  const kN = K.reduce((a, r) => a + r.n, 0);
  h += `<div class="kpis">${kpi("Бестселлер", "Сделок за ноябрь", n0(ourN) + " шт.", `${nf(100 * ourN / allN, 0)}% сделок локации`, true)}${kpi("Конкуренты", "Сделок за ноябрь", n0(kN) + " шт.", `${K.length} ${K.length % 10 >= 2 && K.length % 10 <= 4 && (K.length % 100 < 12 || K.length % 100 > 14) ? "проекта" : "проектов"} / очередей`)}` +
    `${kpi("Бестселлер", "Приведённая цена м²", nf(B.adj) + " тыс. ₽", `фактическая – ${nf(B.price)} тыс. ₽`, true)}${kpi("Бестселлер", "Экспозиция на " + endRu, n0(B.expo) + " шт.", `продано за месяц ${nf(pace(B))}% объёма`, true)}</div>`;

  // дашборд
  h += `<h2>Приведённые цены сделок</h2><div class="asof">Сделки за ноябрь 2026 · цены приведены к отделке white box (под чистовую) и к средней площади сделок Бестселлера – ${nf(D.base_area)} кв. м · без корректировки на доп. скидки (в ценах сделок они уже учтены)</div>`;
  const sw = st => `<svg width="22" height="14" style="vertical-align:-2px;margin-right:6px"><defs><pattern id="lg-h" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--card)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--blue)" stroke-width="2.2"/></pattern></defs><rect x="1" y="1" width="20" height="12" rx="6" fill="${st}" stroke="var(--blue)" stroke-width="1.2"/></svg>`;
  const lg = `<div class="legend"><span>${sw("var(--blue2)")}Конкурент</span><span><i style="background:var(--red)"></i>Бестселлер</span><span style="color:var(--ink3)">Размер круга – объём экспозиции · пунктир – приведённая цена Бестселлера</span></div>`;
  h += card("Приведённая средняя цена м² сделок, тыс. ₽", lg + `<div class="scr">` + bubble(R.map(r => ({ label: r.name, x: r.n, y: r.adj, size: r.expo, our: r.our, pct: r.our ? "" : sg0(100 * r.vs),
    tip: `${r.name}: ${nf(r.adj)} тыс. ₽/м²${r.our ? "" : ` (${sg0(100 * r.vs)} к Бестселлеру)`}\nСделок за ноябрь: ${r.n}, ср. площадь ${nf(r.area)} м², ср. цена ${nf(r.price)} тыс. ₽/м²\nОтделка в сделках: ${r.fin || "н/д"}\nЭкспозиция на ${endRu}: ${r.expo ? r.expo + " лот." : "нет"}` })),
    { id: "b", h: 560, ref: B.adj, xlab: "Количество сделок за ноябрь, шт.", ylab: "тыс. ₽/м²", title: "Приведённая цена сделок" }) + `</div>`, ourNote());
  const S = R.slice().sort((a, b) => b.adj - a.adj);
  h += `<div class="grid2">` + card("Приведённая цена м² сделок, тыс. ₽", hbar(S.map(r => ({ label: r.name, value: r.adj, our: r.our, note: r.our ? "" : `(${sg0(100 * r.vs)})`, tip: `${r.name}: ${nf(r.adj)} тыс. ₽/м²${r.our ? "" : ` – ${sg0(100 * r.vs)} к Бестселлеру`}` })), { w: 560, lw: 200, rh: 40, title: "Приведённая цена" }), "В скобках – отклонение от Бестселлера.") +
    card("Сделки и экспозиция по проектам", table(["Проект", "Сделок", "Доля сделок", "Экспозиция, шт.", "Продано за месяц, % экспозиции"],
      R.slice().sort((a, b) => b.n - a.n).map(r => ({ cls: r.our ? "our" : "", cells: [esc(r.name), r.n, nf(100 * r.n / allN, 0) + "%", n0(r.expo), r.expo ? nf(pace(r)) + "%" : "—"] }))
        .concat([{ cls: "tot", cells: ["Всего", allN, "100%", n0(R.reduce((a, r) => a + r.expo, 0)), nf(allN / R.reduce((a, r) => a + r.expo, 0) * 100) + "%"] }])),
      `Экспозиция – лотов в прайсе на ${endRu} (срез ${cutRu}). Продано за месяц = сделки ноября / экспозиция.`) + `</div>`;
  h += card("Фактическая и приведённая цена м² сделок, тыс. ₽", legend([["var(--blue2)", "Фактическая (Σ бюджет / Σ площадь)"], ["var(--blue)", "Приведённая"], ["var(--red)", "Бестселлер, приведённая"]]) +
    `<div class="scr">` + pairBars(S.map(r => ({ label: r.name, a: r.price, b: r.adj, our: r.our }))) + `</div>`,
    "Приведённая цена ниже фактической, если средняя площадь сделок проекта меньше, чем у Бестселлера, или из бюджета вычтена доп. отделка; выше – если площадь больше.");

  // расчёт
  h += `<h2>Расчёт</h2><div class="asof">Тренд, корректировки и итоговая таблица</div>`;
  const used = new Set(T.rooms), notIn = Object.keys(T.pts).filter(r => !used.has(r)), C = T.cands.slice().sort((a, b) => b.r2 - a.r2);
  h += `<div class="grid2">` + card("Тренд: цена м² от площади (сделки локации)", trendChart(T, D.base_area),
    `Точки – средняя площадь и средневзвешенная цена м² сделок локации за ноябрь по комнатности. Модель – ${TFORM[T.form]}: ${teq(T.form, T.p)}, R² = ${nf(T.r2, 3)}.` +
    (notIn.length ? ` Не в тренде (пустые точки): ${notIn.join(", ")} – меньше ${T.thr} сделок.` : "") +
    (T.thr < T.min_deals ? ` Сделок в локации мало, поэтому порог для комнатности снижен с ${T.min_deals} до ${T.thr} сделок (иначе в тренде только 2 точки).` : "")) +
    card("Модели тренда", table(["Модель", "Уравнение", "R²", ""], C.map(c => ({ cls: c.form === T.form ? "our" : "", cells: [TFORM[c.form], teq(c.form, c.p), nf(c.r2, 3), c.form === T.form ? "выбрана" : c.dec ? "" : "загибается вверх"] }))),
      "Те же линии тренда, что в Excel (по точкам комнатности); выбрана модель с наибольшим R². Не берутся модели, которые после снижения снова растут. Полином – при 4 точках и больше.") + `</div>`;
  h += card("Расчёт приведённых цен сделок", table(["Проект", "Сделок", "Ср. площадь, м²", "Ср. цена м², тыс. ₽", "Корр-ка на отделку, тыс. ₽/м²", "Цена white box", "Тренд, тыс. ₽/м²", "Корр-ка на площадь", "Приведённая цена м², тыс. ₽", "К Бестселлеру", "Экспозиция, шт."],
    S.map(r => ({ cls: r.our ? "our" : "", cells: [esc(r.name), r.n, nf(r.area), nf(r.price), Math.abs(r.price_net - r.price) > 1e-6 ? { v: nf(r.price_net - r.price), t: r.fin_cost ? `Стоимость доп. отделки ${r.fin_cost_n} сд. – ${n0(r.fin_cost)} ₽, вычтена из бюджета` : `Сделки без отделки – корр-ка до white box ${sg(r.fin_corr * 1000, 0, " ₽/м²")}` } : "0,0", nf(r.price_net), nf(r.tr), sg(100 * r.corr), { v: "<b>" + nf(r.adj) + "</b>" }, r.our ? "—" : { v: sg(100 * r.vs), c: Math.round(100 * r.vs) ? cls(100 * r.vs) : "" }, n0(r.expo)] }))),
    `Корр-ка на площадь = тренд(${nf(D.base_area)} м²) / тренд(ср. площадь проекта) − 1. Приведённая цена = цена white box × (1 + корр-ка на площадь).`);
  h += card("Как считается", `<ul class="concl" style="font-size:14px">
<li>Сделки – лист «Сделки_ноябрь» выгрузки bnMAP (${esc(D.src)}): площадь – столбец AD «Площадь согласно ЕГРН», бюджет – AH «Расчетный бюджет объекта», комнатность – AC «Универсальная комнатность». В расчёте все сделки ноября (по дате договора) – ${nsd(allN)}.</li>
<li>Квартал Издание разделён на очереди по столбцу O «Старт продаж»: 1 оч. (Перовское ш., д. 1) – старт в 2024 г., 2 оч. (Перовское ш., д. 2) – в 2026 г.; экспозиция – так же, по старту продаж в прайсе.</li>\n<li>По проекту (очереди): число сделок, средняя площадь, средневзвешенная цена м² = Σ бюджет / Σ площадь.</li>
<li>Отделка – к white box (под чистовую, как экспозиция Бестселлера). Бестселлер: из бюджета вычтена стоимость доп. отделки (лист «Сделки _Беста», столбец L; ${finN} из ${ourN} сделок – ${n0(finC)} ₽). Конкуренты (по прайсу): Баланс – все сделки без отделки, корректировка до white box +10 000 ₽/м²; Квартал Издание 1 и 2 оч., Аквилон BESIDE 2.0 («под чистовую») и MYPRIORITY Нижегородская – без корректировки.</li>
<li>Доп. скидки не корректируются – в ценах сделок они уже учтены.</li>
<li>Поправка на площадь – по тренду цены м² от площади (сделки локации по комнатности), как в расчётах по Алисе, Милому дому и ДНК.</li>
<li>Экспозиция (размер круга) – лотов в листе «ПРайс-лист» на дату сбора ${cutRu} (конец ноября).</li></ul>`);
  const DL = D.deals.slice().sort((a, b) => (b.p === D.our) - (a.p === D.our) || a.p.localeCompare(b.p, "ru") || a.date.localeCompare(b.date));
  h += `<details class="calc"><summary title="Показать / скрыть сделки"><svg class="eye" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="show">Показать сделки ноября (${allN})</span><span class="hide">Скрыть сделки</span></summary>`;
  h += card("Сделки за ноябрь 2026", table(["Проект", "Дата договора", "Комнаты", "Площадь, м²", "Бюджет, млн ₽", "Цена м², тыс. ₽", "Доп. отделка, млн ₽", "Цена м² white box, тыс. ₽", "Отделка", "Ипотека"],
    DL.map(d => ({ cls: d.p === D.our ? "our" : "", cells: [esc(d.p), d.date + ".2026", d.room || "—", nf(d.area), nf(d.budget / 1e6, 2), nf(d.budget / d.area / 1000), d.fin_cost ? nf(d.fin_cost / 1e6, 2) : "—", nf((d.budget - (d.fin_cost || 0)) / d.area / 1000), esc(d.fin || "—"), d.mort ? "да" : "нет"] })), { cls: "dl" }));
  h += `</details>`;
  h += `<div class="note" style="margin-top:24px">Источник – выгрузка bnMAP от 10.12.2026 (${esc(D.src)}). Расчёт – tools/build.py, сборка ${esc(D.built)}.</div>`;
  return h;
}
document.getElementById("sub").textContent = `Сделки за ноябрь 2026 · Бестселлер и конкуренты · экспозиция на ${endRu}`;
document.getElementById("app").innerHTML = page();

const tip = document.getElementById("tip");
document.addEventListener("mousemove", e => {
  const t = e.target.closest && e.target.closest("[data-tip]");
  if (t && t.getAttribute("data-tip")) {
    tip.textContent = t.getAttribute("data-tip"); tip.style.opacity = 1;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = (e.clientY + 14) + "px";
  } else tip.style.opacity = 0;
});
document.getElementById("theme").onclick = () => {
  const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  r.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("theme", r.dataset.theme); } catch (e) { }
};
try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) { }
})();
