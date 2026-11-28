/* ============ 环轨控制舱 — 逻辑 ============ */
"use strict";

const MODULES = [
  { id:"tz",   ic:"🌐", lbl:"时区" },
  { id:"geo",  ic:"🧭", lbl:"坐标" },
  { id:"data", ic:"💾", lbl:"数据量" },
  { id:"brg",  ic:"🧭", lbl:"方位角" },
  { id:"sun",  ic:"☀️", lbl:"日出日落" },
  { id:"speed",ic:"🚀", lbl:"速度" },
];

/* ---------- 刻度 ---------- */
const ticks = document.getElementById("ticks");
for (let a = 0; a < 360; a += 6) {
  const major = a % 30 === 0;
  const r1 = 188, r2 = major ? 178 : 183;
  const rad = (a - 90) * Math.PI / 180;
  const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
  l.setAttribute("x1", 200 + r1 * Math.cos(rad));
  l.setAttribute("y1", 200 + r1 * Math.sin(rad));
  l.setAttribute("x2", 200 + r2 * Math.cos(rad));
  l.setAttribute("y2", 200 + r2 * Math.sin(rad));
  l.setAttribute("class", "tick" + (major ? " major" : ""));
  ticks.appendChild(l);
}
const dialText = document.getElementById("dialText");

/* ---------- 节点布点 ---------- */
const nodesBox = document.getElementById("nodes");
const R = 0.5; // 相对半径（占容器一半）
MODULES.forEach((m, i) => {
  const ang = (i / MODULES.length) * Math.PI * 2 - Math.PI / 2;
  const x = 50 + Math.cos(ang) * R * 84;
  const y = 50 + Math.sin(ang) * R * 84;
  const b = document.createElement("button");
  b.className = "node";
  b.style.left = x + "%";
  b.style.top = y + "%";
  b.innerHTML = `<span class="n-ic">${m.ic}</span><span class="n-lbl">${m.lbl}</span>`;
  b.addEventListener("click", () => dock(m, b));
  nodesBox.appendChild(b);
  m._node = b;
});

const core = document.getElementById("corePanel");

function dock(m, node) {
  document.querySelectorAll(".node").forEach(x => x.classList.remove("active"));
  node.classList.add("active");
  dialText.textContent = m.lbl.toUpperCase() + " LINKED";
  core.innerHTML = "";
  RENDER[m.id](core, m);
}

/* ---------- 控件工厂 ---------- */
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
function field(box, text, input) {
  const f = el("div", "h-field");
  f.append(el("label", "", text), input);
  box.appendChild(f);
}
function hInput(val, ph) {
  const i = el("input", "h-input");
  i.type = "text"; i.value = val;
  if (ph) i.placeholder = ph;
  return i;
}
function hSelect(items, idx) {
  const s = el("select", "h-select");
  items.forEach(([v, l], i) => {
    const o = el("option", "", l);
    o.value = v;
    if (i === idx) o.selected = true;
    s.appendChild(o);
  });
  return s;
}
function hBtn(text) { return el("button", "h-btn", text || "执行"); }
function hOut(box) {
  const o = el("div", "h-out", "—");
  box.appendChild(o);
  return o;
}

const RENDER = {};

/* ---------- 时区换算 ---------- */
const ZONES = [
  ["8", "北京 UTC+8"], ["0", "伦敦 UTC+0"], ["1", "巴黎 UTC+1"],
  ["-5", "纽约 UTC-5"], ["-8", "洛杉矶 UTC-8"], ["9", "东京 UTC+9"],
  ["10", "悉尼 UTC+10"], ["5.5", "新德里 UTC+5:30"], ["-3", "圣保罗 UTC-3"],
  ["2", "开罗 UTC+2"],
];
RENDER.tz = box => {
  box.append(el("h2", "cp-title", "时区换算"), el("p", "cp-code", "MODULE / TIMEZONE-LINK"));
  const row = el("div", "h-row");
  const time = hInput("2026-09-22 12:00");
  const from = hSelect(ZONES, 0);
  const to = hSelect(ZONES, 3);
  field(row, "时间", time);
  field(row, "从", from);
  field(row, "到", to);
  box.appendChild(row);
  const go = hBtn("换算");
  box.appendChild(go);
  const out = hOut(box);
  go.addEventListener("click", () => {
    const d = new Date(time.value.trim().replace(" ", "T"));
    if (isNaN(d)) { out.textContent = "时间格式：2026-09-22 12:00"; return; }
    const diff = (+to.value - +from.value) * 3600e3;
    const res = new Date(d.getTime() + diff);
    const f = tz => (tz >= 0 ? "+" : "") + tz;
    out.innerHTML =
      `<span class="hi">${res.toLocaleString("zh-CN", { hour12:false })}</span><br>` +
      `北京口径 ${f(+from.value)} → ${f(+to.value)}（时差 ${(diff / 3600e3).toFixed(1)} 小时）`;
  });
};

/* ---------- 坐标转换 ---------- */
RENDER.geo = box => {
  box.append(el("h2", "cp-title", "经纬度转换"), el("p", "cp-code", "MODULE / GEO-DECODE"));
  const row = el("div", "h-row");
  const lat = hInput("39.9042");
  const lon = hInput("116.4074");
  field(row, "纬度（小数）", lat);
  field(row, "经度（小数）", lon);
  box.appendChild(row);
  const out = hOut(box);
  function dms(v, isLat) {
    const dir = isLat ? (v >= 0 ? "N" : "S") : (v >= 0 ? "E" : "W");
    const a = Math.abs(v);
    const d = Math.floor(a);
    const mFull = (a - d) * 60;
    const m = Math.floor(mFull);
    const s = ((mFull - m) * 60).toFixed(2);
    return `${d}° ${m}′ ${s}″ ${dir}`;
  }
  function calc() {
    const la = parseFloat(lat.value), lo = parseFloat(lon.value);
    if (isNaN(la) || isNaN(lo)) { out.textContent = "输入小数度数"; return; }
    out.innerHTML =
      `纬度 <span class="hi">${dms(la, true)}</span><br>` +
      `经度 <span class="hi">${dms(lo, false)}</span><br>` +
      `反查：${la.toFixed(6)}, ${lo.toFixed(6)}`;
  }
  [lat, lon].forEach(x => x.addEventListener("input", calc));
  calc();
};

/* ---------- 数据量换算 ---------- */
RENDER.data = box => {
  box.append(el("h2", "cp-title", "数据量换算"), el("p", "cp-code", "MODULE / DATA-SIZE"));
  const row = el("div", "h-row");
  const val = hInput("1.5");
  const unit = hSelect([["gb","GB"],["mb","MB"],["kb","KB"],["tb","TB"],["b","B"]], 0);
  field(row, "数值", val);
  field(row, "单位", unit);
  box.appendChild(row);
  const out = hOut(box);
  const U = { b:1, kb:1024, mb:1024 ** 2, gb:1024 ** 3, tb:1024 ** 4 };
  const NAMES = { b:"B", kb:"KB", mb:"MB", gb:"GB", tb:"TB" };
  function calc() {
    const v = parseFloat(val.value);
    if (isNaN(v)) { out.textContent = "输入数字"; return; }
    const bytes = v * U[unit.value];
    const line = k =>
      k === "b" ? bytes.toLocaleString() :
      (bytes / U[k]).toPrecision(4).replace(/\.?0+$/, "") + " " + NAMES[k];
    out.innerHTML = Object.keys(U).map(k =>
      `${k === unit.value ? "▸ " : "&nbsp;&nbsp;"}${NAMES[k].padEnd(3)} <span class="${k === unit.value ? "hi" : ""}">${line(k)}</span>`
    ).join("<br>");
  }
  [val, unit].forEach(x => x.addEventListener("input", calc));
  calc();
};

/* ---------- 方位角 ---------- */
RENDER.brg = box => {
  box.append(el("h2", "cp-title", "方位角"), el("p", "cp-code", "MODULE / BEARING"));
  const row = el("div", "h-row");
  const deg = hInput("225");
  field(row, "角度（0~360）", deg);
  box.appendChild(row);
  const out = hOut(box);
  const PTS = ["北","北北东","东北","东东北","东","东东南","东南","南南东",
               "南","南南西","西南","西西南","西","西西北","西北","北北西"];
  function calc() {
    let v = parseFloat(deg.value);
    if (isNaN(v)) { out.textContent = "输入角度"; return; }
    v = ((v % 360) + 360) % 360;
    const idx = Math.round(v / 22.5) % 16;
    const mil = Math.round(v * 6400 / 360);
    out.innerHTML =
      `<span class="hi">${PTS[idx]}</span> 方向<br>` +
      `角度 ${v.toFixed(1)}° · 密位 ${mil}<br>` +
      `十六分点：${(idx + 1)}/16`;
  }
  deg.addEventListener("input", calc);
  calc();
};

/* ---------- 日出日落 ---------- */
RENDER.sun = box => {
  box.append(el("h2", "cp-title", "日照估算"), el("p", "cp-code", "MODULE / SOLAR"));
  const row = el("div", "h-row");
  const lat = hInput("39.9");
  const day = el("input", "h-input");
  day.type = "date";
  day.value = new Date().toISOString().slice(0, 10);
  field(row, "纬度", lat);
  field(row, "日期", day);
  box.appendChild(row);
  const out = hOut(box);
  function calc() {
    const phi = parseFloat(lat.value);
    const d = day.value ? new Date(day.value + "T00:00:00") : new Date();
    if (isNaN(phi) || isNaN(d)) { out.textContent = "填写纬度与日期"; return; }
    const N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    const decl = 23.44 * Math.sin((2 * Math.PI * (284 + N)) / 365) * Math.PI / 180;
    const latR = phi * Math.PI / 180;
    if (Math.abs(phi) > 90) { out.textContent = "纬度范围 -90 ~ 90"; return; }
    const cosH = -Math.tan(latR) * Math.tan(decl);
    if (cosH >= 1) { out.innerHTML = `<span class="wn">极夜</span>：太阳不升起`; return; }
    if (cosH <= -1) { out.innerHTML = `<span class="wn">极昼</span>：太阳不落下`; return; }
    const H = Math.acos(cosH) * 180 / Math.PI / 15; // 半日长（小时）
    const noon = 12;
    const rise = noon - H, set = noon + H;
    const f = t => {
      const h = Math.floor(t), m = Math.round((t - h) * 60);
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    };
    out.innerHTML =
      `日出约 <span class="hi">${f(rise)}</span> · 日落约 <span class="hi">${f(set)}</span><br>` +
      `昼长 ${(2 * H).toFixed(1)} 小时（按太阳正午=12:00 估算）`;
  }
  [lat, day].forEach(x => x.addEventListener("input", calc));
  calc();
};

/* ---------- 速度换算 ---------- */
RENDER.speed = box => {
  box.append(el("h2", "cp-title", "速度换算"), el("p", "cp-code", "MODULE / VELOCITY"));
  const row = el("div", "h-row");
  const val = hInput("100");
  const unit = hSelect([["kmh","km/h 公里时速"],["ms","m/s 米每秒"],["mph","mph 英里时速"],["kn","kn 节"]], 0);
  field(row, "数值", val);
  field(row, "单位", unit);
  box.appendChild(row);
  const out = hOut(box);
  const U = { kmh:1, ms:3.6, mph:1.609344, kn:1.852 };
  const NAME = { kmh:"km/h", ms:"m/s", mph:"mph", kn:"节" };
  function calc() {
    const v = parseFloat(val.value);
    if (isNaN(v)) { out.textContent = "输入数字"; return; }
    const kmh = v * U[unit.value];
    out.innerHTML =
      `km/h <span class="hi">${kmh.toFixed(2)}</span><br>` +
      `m/s ${(kmh / 3.6).toFixed(2)} · mph ${(kmh / 1.609344).toFixed(2)}<br>` +
      `节 ${(kmh / 1.852).toFixed(2)} · 马赫 ${(kmh / 1234.8).toFixed(4)}（15°C 空气）`;
  }
  [val, unit].forEach(x => x.addEventListener("input", calc));
  calc();
};
