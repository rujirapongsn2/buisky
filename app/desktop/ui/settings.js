"use strict";
const $ = (id) => document.getElementById(id), all = (q) => [...document.querySelectorAll(q)], T = window.__TAURI__;
const ASR_DEFAULTS = {
  openai: "http://127.0.0.1:8098/v1/audio/transcriptions",
  iapp: "https://api.iapp.co.th/asr/v3",
};
const demo = {
  slim: true, main_ready: false,
  settings: {
    provider: true, model: "", senses: "", engine: "",
    vendor: "openrouter", vendor_model: "openai/gpt-5-mini", url: "https://openrouter.ai/api/v1",
    asr_enabled: false, asr_format: "openai", asr_url: ASR_DEFAULTS.openai, asr_model: "", asr_language: "th",
    jev_enabled: false, jev_url: "https://api.typesafe.ai", jev_model: "jev-latest",
    careful: true, language: "th", practice: false, background: false, agent_cursor: true, agent_cursor_ghost: true,
    web: false, sounds: true, listen: true, phone: false, key: "Alt+Space",
    update_auto: false, update_interval: "daily", update_channel: "stable",
  },
  vendors: [
    { id: "openrouter", name: "OpenRouter", url: "https://openrouter.ai/api/v1", model: "openai/gpt-5-mini", needs_key: true },
    { id: "openai", name: "OpenAI", url: "https://api.openai.com/v1", model: "gpt-5-mini", needs_key: true },
    { id: "ollama", name: "Ollama", url: "http://127.0.0.1:11434/v1", model: "qwen2.5vl", needs_key: false },
  ],
  files: { model: "Not bundled", senses: "Not bundled", engine: "Not bundled" },
  has_key: false, has_asr_key: false, has_jev_key: false, web_key: false,
  accessibility: true, screen: true, mac: true, status: "OpenRouter needs an API key",
};
const call = (name, args) => (T ? T.core.invoke(name, args) : Promise.resolve(name === "settings" ? demo : { latency_ms: 210, model: "demo", summary: "ok" }));
let s, vendors, lastState = null, firstFocused = false;
const testState = { main: null, asr: null, jev: null };
function setBadge(el, kind, text) { el.className = "badge" + (kind ? " " + kind : ""); el.textContent = text; }
function setInline(el, text, kind) { el.textContent = text || ""; el.className = "inline-result" + (kind ? " " + kind : ""); }
function isLocalOrLanUrl(u) { return /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|[^/:]+\.(ts\.net|local))([:/]|$)/i.test((u || "").trim()); }
function updateBadges(d) {
  const tr = I18N.t;
  const ready = !!d.main_ready || testState.main === "ok";
  const bar = $("ready_bar");
  bar.classList.toggle("ready", ready);
  bar.classList.toggle("needs", !ready);
  $("status").textContent = ready ? tr("Ready to use", "พร้อมใช้งาน") : tr("Configure Main Model to get started", "ต้องตั้งค่า Main Model ก่อนเริ่มใช้งาน");
  $("start_btn").hidden = !ready;
  if (testState.main === "bad") setBadge($("main_badge"), "bad", tr("Unreachable", "เชื่อมต่อไม่ได้"));
  else if (ready) setBadge($("main_badge"), "ok", tr("Ready", "พร้อมใช้"));
  else setBadge($("main_badge"), "warn", tr("Not configured", "ยังไม่ตั้งค่า"));
  if (!s.asr_enabled) setBadge($("asr_badge"), "", tr("Off", "ปิดอยู่"));
  else if (testState.asr === "bad") setBadge($("asr_badge"), "bad", tr("Unreachable", "เชื่อมต่อไม่ได้"));
  else if (!s.asr_url.trim()) setBadge($("asr_badge"), "warn", tr("Not configured", "ยังไม่ตั้งค่า"));
  else setBadge($("asr_badge"), "ok", tr("Ready", "พร้อมใช้"));
  if (!s.jev_enabled) setBadge($("jev_badge"), "", tr("Off", "ปิดอยู่"));
  else if (testState.jev === "bad") setBadge($("jev_badge"), "bad", tr("Unreachable", "เชื่อมต่อไม่ได้"));
  else if (!s.jev_url.trim()) setBadge($("jev_badge"), "warn", tr("Not configured", "ยังไม่ตั้งค่า"));
  else setBadge($("jev_badge"), "ok", tr("Ready", "พร้อมใช้"));
}
function updateAsrPlaceholder() {
  const fmt = $("asr_format").value;
  $("asr_url").placeholder = ASR_DEFAULTS[fmt] || ASR_DEFAULTS.openai;
}
async function load() {
  const d = await call("settings");
  lastState = d; s = d.settings; vendors = d.vendors;
  document.documentElement.classList.toggle("solid", !T);
  $("close").hidden = !!d.mac;
  displays(d);
  $("permissions").hidden = !d.mac || (d.accessibility && d.screen);
  for (const b of all(".ask")) { const ok = d[b.dataset.permission]; b.disabled = ok; b.textContent = ok ? I18N.t("Allowed", "อนุญาตแล้ว") : I18N.t("Allow", "อนุญาต"); }
  for (const f of all("[data-file]")) f.textContent = d.files[f.dataset.file];
  const slim = !!d.slim;
  $("mode_switch").hidden = slim;
  const useProvider = slim || s.provider;
  for (const r of all("[name=provider]")) r.checked = (r.value === "other") === useProvider;
  $("own").hidden = useProvider;
  $("other").hidden = !useProvider;
  if (!$("vendor").options.length) $("vendor").append(...vendors.map((v) => new Option(v.name, v.id)));
  for (const k of ["vendor", "vendor_model", "url", "asr_format", "asr_url", "asr_model", "asr_language", "jev_url", "jev_model"]) {
    if ($(k) && document.activeElement !== $(k)) $(k).value = s[k] ?? "";
  }
  for (const k of ["asr_enabled", "jev_enabled", "careful", "background", "agent_cursor", "web", "practice", "sounds", "listen", "phone", "update_auto"]) {
    if ($(k)) $(k).checked = !!s[k];
  }
  for (const k of ["update_interval", "update_channel"]) if ($(k)) $(k).value = s[k];
  $("jev_body").hidden = !s.jev_enabled;
  updateAsrPlaceholder();
  const v = vendors.find((x) => x.id === s.vendor) || vendors[0];
  const here = isLocalOrLanUrl(s.url);
  $("has_key").textContent = d.has_key ? I18N.t("Saved in Keychain", "บันทึกใน Keychain แล้ว") : v.needs_key ? I18N.t("Required", "จำเป็น") : I18N.t("Optional for local/LAN server", "ไม่บังคับสำหรับเซิร์ฟเวอร์ในเครื่อง/LAN");
  $("has_asr_key").textContent = d.has_asr_key ? I18N.t("Saved in Keychain (optional)", "บันทึกใน Keychain แล้ว (ไม่บังคับ)") : I18N.t("Optional for local server", "ไม่บังคับสำหรับเซิร์ฟเวอร์ในเครื่อง");
  $("has_jev_key").textContent = d.has_jev_key ? I18N.t("Saved in Keychain", "บันทึกใน Keychain แล้ว") : isLocalOrLanUrl(s.jev_url) ? I18N.t("Optional for local/LAN http://", "ไม่บังคับสำหรับ http:// ในเครื่องหรือ LAN") : I18N.t("Required for https://", "จำเป็นสำหรับ https://");
  $("leaves").textContent = here ? I18N.t("Local / LAN / Tailscale endpoint (http:// allowed).", "เชื่อมต่อผ่านเครื่องนี้ / LAN / Tailscale (รองรับ http://)") : I18N.t("Requests are sent to " + v.name + " over HTTPS.", "คำสั่งจะถูกส่งไปยัง " + v.name + " ผ่าน HTTPS");
  $("stays").textContent = I18N.t("Runs locally on this computer.", "ทำงานบนเครื่องนี้ทั้งหมด");
  $("phone_more").hidden = !s.phone; if (!s.phone) code(null);
  $("web_more").hidden = !s.web;
  $("web_key").textContent = d.web_key ? "Saved in Keychain" : "Optional (defaults to Wikipedia)";
  $("key").textContent = s.key.replace("Alt", d.mac ? "⌥ Option" : "Alt").replace(/\+/g, " + ");
  updateBadges(d);
  if (d.updates) updates(d.updates);
  loadMemory();
  if (!firstFocused && !d.main_ready && useProvider && !d.has_key && v.needs_key) {
    firstFocused = true;
    setTimeout(() => { if ($("secret")) $("secret").focus(); }, 120);
  }
}
async function save(change) { try { await call("set_settings", { settings: { ...s, ...change } }); } catch (e) { setInline($("main_result"), String(e), "bad"); } await load(); }
$("lang").value = I18N.choice;
$("lang").onchange = () => { const v = $("lang").value; I18N.choice = v; save({ language: v === "auto" ? "" : v }); };
$("start_btn").onclick = () => call("start_using");
for (const r of all("[name=provider]")) r.onchange = () => save({ provider: r.value === "other" });
$("vendor").onchange = () => {
  const v = vendors.find((x) => x.id === $("vendor").value); if (!v) return;
  $("vendor_model").value = v.model; $("url").value = v.url; testState.main = null; setInline($("main_result"), "");
  save({ vendor: v.id, vendor_model: v.model, url: v.url, provider: true });
};
for (const k of ["vendor_model", "url"]) $(k).onchange = () => { testState.main = null; save({ [k]: $(k).value.trim() }); };
$("save_key").onclick = async () => {
  const key = $("secret").value.trim();
  try { await call("save_key", { vendor: $("vendor").value, key }); $("secret").value = ""; setInline($("main_result"), I18N.t("API key saved", "บันทึก API Key แล้ว"), "ok"); }
  catch (e) { setInline($("main_result"), String(e), "bad"); }
  await load();
};
$("test_main").onclick = async () => {
  const btn = $("test_main"); btn.disabled = true; setInline($("main_result"), I18N.t("Testing…", "กำลังทดสอบ…"));
  try {
    const typedKey = $("secret").value.trim();
    const res = await call("test_main_model", { vendor: $("vendor").value, url: $("url").value.trim(), model: $("vendor_model").value.trim(), key: typedKey || null });
    if (typedKey) { await call("save_key", { vendor: $("vendor").value, key: typedKey }); $("secret").value = ""; }
    await call("set_settings", { settings: { ...s, provider: true, vendor: $("vendor").value, url: $("url").value.trim(), vendor_model: $("vendor_model").value.trim() } });
    testState.main = "ok"; setInline($("main_result"), "✓ " + res.model + " · " + res.latency_ms + " ms", "ok");
    await load();
  } catch (e) {
    testState.main = "bad"; setInline($("main_result"), "✕ " + e, "bad"); if (lastState) updateBadges(lastState);
  }
  btn.disabled = false;
};
$("asr_enabled").onchange = () => { testState.asr = null; save({ asr_enabled: $("asr_enabled").checked }); };
$("asr_format").onchange = () => {
  const fmt = $("asr_format").value; updateAsrPlaceholder();
  const cur = $("asr_url").value.trim(); let nextUrl = cur;
  if (!cur || cur === ASR_DEFAULTS.openai || cur === ASR_DEFAULTS.iapp) { nextUrl = ASR_DEFAULTS[fmt] || ASR_DEFAULTS.openai; $("asr_url").value = nextUrl; }
  testState.asr = null; save({ asr_format: fmt, asr_url: nextUrl });
};
for (const k of ["asr_url", "asr_model", "asr_language"]) $(k).onchange = () => { testState.asr = null; save({ [k]: $(k).value.trim() }); };
$("save_asr_key").onclick = async () => {
  try { await call("save_key", { vendor: "asr", key: $("asr_secret").value.trim() }); $("asr_secret").value = ""; setInline($("asr_result"), I18N.t("ASR API key saved", "บันทึก ASR API Key แล้ว"), "ok"); }
  catch (e) { setInline($("asr_result"), String(e), "bad"); }
  await load();
};
$("test_asr").onclick = async () => {
  const btn = $("test_asr"); btn.disabled = true; setInline($("asr_result"), I18N.t("Testing…", "กำลังทดสอบ…"));
  try {
    const typedKey = $("asr_secret").value.trim();
    const res = await call("test_asr", { format: $("asr_format").value, url: $("asr_url").value.trim(), model: $("asr_model").value.trim(), language: $("asr_language").value.trim(), key: typedKey || null });
    testState.asr = "ok"; setInline($("asr_result"), "✓ " + res.summary + " · " + res.latency_ms + " ms", "ok");
  } catch (e) {
    testState.asr = "bad"; setInline($("asr_result"), "✕ " + e, "bad");
  }
  if (lastState) updateBadges(lastState); btn.disabled = false;
};
$("jev_enabled").onchange = () => { const on = $("jev_enabled").checked; $("jev_body").hidden = !on; testState.jev = null; save({ jev_enabled: on }); };
for (const k of ["jev_url", "jev_model"]) $(k).onchange = () => { testState.jev = null; save({ [k]: $(k).value.trim() }); };
$("save_jev_key").onclick = async () => {
  try { await call("save_key", { vendor: "jev", key: $("jev_secret").value.trim() }); $("jev_secret").value = ""; setInline($("jev_result"), I18N.t("Jev API key saved", "บันทึก Jev API Key แล้ว"), "ok"); }
  catch (e) { setInline($("jev_result"), String(e), "bad"); }
  await load();
};
$("test_jev").onclick = async () => {
  const btn = $("test_jev"); btn.disabled = true; setInline($("jev_result"), I18N.t("Testing…", "กำลังทดสอบ…"));
  try {
    const typedKey = $("jev_secret").value.trim();
    const res = await call("test_jev", { url: $("jev_url").value.trim(), model: $("jev_model").value.trim(), key: typedKey || null });
    testState.jev = "ok"; setInline($("jev_result"), "✓ " + res.summary + " · " + res.latency_ms + " ms", "ok");
  } catch (e) {
    testState.jev = "bad"; setInline($("jev_result"), "✕ " + e, "bad");
  }
  if (lastState) updateBadges(lastState); btn.disabled = false;
};
for (const k of ["careful", "background", "agent_cursor", "web", "practice", "sounds", "listen", "phone", "update_auto"]) $(k).onchange = () => save({ [k]: $(k).checked });
for (const k of ["update_interval", "update_channel"]) $(k).onchange = () => save({ [k]: $(k).value });
$("update_check").onclick = async () => { $("update_status").textContent = "Checking for updates…"; await call("update_check"); if (!T) load(); };
for (const b of all("[data-pick]")) b.onclick = async () => { const p = await call("pick", { what: b.dataset.pick }); if (p) save({ [b.dataset.pick]: p }); };
for (const b of all(".ask")) b.onclick = () => call("permission", { which: b.dataset.permission });
$("save_web_key").onclick = async () => { try { await call("save_key", { vendor: "brave-search", key: $("web_secret").value }); $("web_secret").value = ""; } catch (e) { $("web_key").textContent = e; return; } load(); };
$("key").onclick = () => { $("key").textContent = "Press the new keys"; const take = (e) => {
  e.preventDefault(); if (e.key === "Escape") { removeEventListener("keydown", take); return load(); } if (["Alt", "Control", "Shift", "Meta"].includes(e.key)) return;
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super"].filter(Boolean); if (!mods.length) return; removeEventListener("keydown", take); save({ key: [...mods, e.code.replace(/^(Key|Digit)/, "")].join("+") });
}; addEventListener("keydown", take); };
function updates(u) {
  if (!u || !$("update_status")) return;
  const when = u.last_check ? " · last checked " + new Date(u.last_check * 1000).toLocaleString() : "";
  $("update_status").innerHTML = "";
  const head = document.createElement("span"); head.textContent = "BuiSky " + u.version;
  const small = document.createElement("small"); small.textContent = u.busy ? "Working on an update…" : u.last_error ? u.last_error : (u.offers.length ? "An update is ready" : "Up to date") + when;
  head.append(small); $("update_status").append(head);
  $("update_offers").replaceChildren(...u.offers.map((o) => {
    const d = document.createElement("div"); d.className = "offer";
    const h = document.createElement("h3"); h.textContent = o.title + " · " + o.size_text;
    const notes = document.createElement("div"); notes.className = "notes"; notes.textContent = o.notes || "";
    const acts = document.createElement("div"); acts.className = "acts";
    for (const [label, action] of [["Update", "update"], ["Later", "later"], ["Skip", "skip"]]) {
      const b = document.createElement("button"); b.textContent = label; if (action === "update") b.className = "go";
      b.onclick = async () => { await call("update_act", { action, kind: o.kind }); load(); }; acts.append(b);
    }
    d.append(h, notes, acts); return d;
  }));
  const names = { app: "app", model: "model", voice: "live words" };
  $("update_backups").replaceChildren(...(u.backups || []).map((kind) => {
    const row = document.createElement("div"); row.className = "row";
    const label = document.createElement("span"); label.textContent = "Roll back " + (names[kind] || kind);
    const b = document.createElement("button"); b.textContent = "Roll back";
    b.onclick = async () => { await call("update_rollback", { kind }); load(); }; row.append(label, b); return row;
  }));
}
function code(svg) { $("phone_code").hidden = $("phone_new").hidden = !svg; $("phone_code").innerHTML = svg || ""; $("phone_show").textContent = svg ? "Hide code" : "Show code"; }
async function newCode(fresh) { try { code(await call("phone_code", { fresh })); } catch (e) { code(null); $("phone_hint").textContent = e; } }
$("phone_show").onclick = () => ($("phone_code").hidden ? newCode(false) : code(null)); $("phone_new").onclick = () => newCode(true);
function displays(d) {
  const sel = $("display"), list = d.displays || [];
  $("display_row").hidden = !s.phone || list.length < 2;
  const sig = list.map((x) => x.id).join(",");
  if (sel.dataset.sig !== sig) { sel.dataset.sig = sig; sel.replaceChildren(...list.map((x) => new Option(x.label, x.id))); }
  sel.value = d.chosen || s.display || (list.find((x) => x.main) || list[0] || {}).id || "";
}
$("display").onchange = () => save({ display: $("display").value });
$("close").onclick = () => call("settings_hide");
addEventListener("focus", load);
if (T) { T.event.listen("changed", load); T.event.listen("update", load); call("ready").then((own) => own && Glass.use({ radius: 18, margin: 0 })); T.event.listen("behind", (e) => { const i = new Image(); i.onload = () => Glass.behind(i); i.src = e.payload; }); }
load();
const KINDS = ["correction", "rule", "preference", "procedure", "app", "site", "person", "episode"];
let mem = null, memEditing = null, memArmed = false;
for (const k of KINDS) $("mem_new_kind").append(new Option(k[0].toUpperCase() + k.slice(1), k));
$("mem_new_kind").value = "preference";
async function loadMemory() { try { mem = await call("memory_list"); } catch (e) { memNote(e, true); return; } if (memEditing === null) renderMemory(); }
function memNote(t, bad) { const n = $("mem_note"); n.hidden = !t; n.textContent = t || ""; n.classList.toggle("bad", !!bad); }
async function memDo(name, args) { try { mem = await call(name, args); memNote(""); } catch (e) { memNote(e, true); } renderMemory(); }
function memWhen(t) { if (!t) return ""; const days = Math.floor((Date.now() / 1000 - t) / 86400); return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 30 ? days + " days ago" : new Date(t * 1000).toLocaleDateString(); }
function renderMemory() {
  if (!mem) return;
  const seen = new Set();
  const list = [...mem.memories].sort((a, b) => b.created - a.created || b.id - a.id).filter((e) => { const k = e.text.trim().toLowerCase().replace(/ \(before, it wrongly did:.*$/, "").replace(/[.!؟ ]+$/, ""); if (seen.has(k)) return false; seen.add(k); return true; });
  $("mem_pause").checked = mem.paused; $("mem_pause").disabled = !mem.available;
  $("mem_count").textContent = !mem.available ? "Memory unavailable" : mem.paused ? "Paused · " + list.length + " kept" : list.length + " remembered";
  $("mem_path").textContent = mem.path || ""; $("mem_add_row").hidden = !mem.available; $("mem_clear").disabled = !list.length; $("mem_export").disabled = !mem.available;
  const q = $("mem_search").value.trim().toLowerCase();
  const shown = list.filter((e) => !q || e.text.toLowerCase().includes(q) || e.kind.includes(q) || e.tags.some((t) => t.includes(q)));
  const empty = $("mem_empty"); empty.hidden = shown.length > 0; empty.textContent = !mem.available ? "" : q ? "Nothing matches “" + $("mem_search").value.trim() + "”" : "Nothing remembered yet.";
  $("mem_list").replaceChildren(...shown.map(memRow));
}
function memRow(e) {
  const row = document.createElement("div"); row.className = "row mem-row";
  if (memEditing === e.id) {
    const kind = document.createElement("select"); for (const k of KINDS) kind.append(new Option(k[0].toUpperCase() + k.slice(1), k)); kind.value = e.kind;
    const text = Object.assign(document.createElement("input"), { value: e.text });
    const saveB = Object.assign(document.createElement("button"), { textContent: "Save" }); saveB.onclick = () => { memEditing = null; memDo("memory_edit", { id: e.id, kind: kind.value, text: text.value.trim(), tags: e.tags }); };
    const cancel = Object.assign(document.createElement("button"), { textContent: "Cancel" }); cancel.onclick = () => { memEditing = null; renderMemory(); };
    row.append(kind, text, saveB, cancel); return row;
  }
  const chip = Object.assign(document.createElement("span"), { className: "mem-kind", textContent: e.kind });
  const body = document.createElement("div"); body.className = "mem-body";
  const meta = [e.tags.length ? e.tags.map((t) => "#" + t).join(" ") : "", memWhen(e.created), e.uses ? "used " + e.uses + "×" : ""].filter(Boolean).join(" · ");
  body.append(Object.assign(document.createElement("span"), { className: "mem-text", textContent: e.text }), Object.assign(document.createElement("small"), { className: "mem-meta", textContent: meta }));
  const actions = document.createElement("span"); actions.className = "mem-actions";
  const edit = Object.assign(document.createElement("button"), { textContent: "Edit" }); edit.onclick = () => { memEditing = e.id; renderMemory(); };
  const forget = Object.assign(document.createElement("button"), { textContent: "Forget", className: "danger" }); forget.onclick = () => memDo("memory_forget", { id: e.id });
  actions.append(edit, forget); row.append(chip, body, actions); return row;
}
$("mem_search").addEventListener("input", renderMemory);
$("mem_pause").onchange = () => memDo("memory_pause", { paused: $("mem_pause").checked });
$("mem_add").onclick = () => { const text = $("mem_new").value.trim(); if (!text) return; $("mem_new").value = ""; memDo("memory_add", { kind: $("mem_new_kind").value, text, tags: [] }); };
$("mem_new").addEventListener("keydown", (e) => { if (e.key === "Enter") $("mem_add").click(); });
$("mem_export").onclick = async () => { try { const p = await call("memory_export"); if (p) memNote("Exported to " + p); } catch (e) { memNote(e, true); } };
$("mem_clear").onclick = () => { if (!memArmed) { memArmed = true; $("mem_clear").textContent = "Really forget all?"; setTimeout(() => { memArmed = false; $("mem_clear").textContent = "Forget everything"; }, 4000); return; } memArmed = false; $("mem_clear").textContent = "Forget everything"; memDo("memory_clear"); };
