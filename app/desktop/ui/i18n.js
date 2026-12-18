"use strict";
/* Thai (ไทย), English, and Arabic (Egyptian, RTL) for BuiSky surfaces.
   The choice lives in localStorage ("buisky-lang": auto|th|en|ar) so every
   window shares it; auto follows the system language. */
window.I18N = (() => {
  const store = {
    get() {
      try { return localStorage.getItem("buisky-lang") || localStorage.getItem("swooplet-lang") || "auto"; }
      catch { return "auto"; }
    },
    set(v) {
      try { localStorage.setItem("buisky-lang", v); } catch {}
    },
  };
  const activeLang = () => {
    const c = store.get();
    if (c === "th" || c === "en" || c === "ar") return c;
    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("th")) return "th";
    if (nav.startsWith("ar")) return "ar";
    return "en";
  };
  const TH = {
    "Type or say what to do": "พิมพ์หรือพูดคำสั่งที่ต้องการ",
    "Listening. Say or type what to do": "กำลังฟัง พูดหรือพิมพ์คำสั่งได้เลย",
    "Ask a follow-up": "ถามต่อ",
    "Tell BuiSky what to do": "บอก BuiSky ว่าต้องการให้ทำอะไร",
    "Talk": "พูด", "Send": "ส่ง", "Stop": "หยุด", "Stop listening": "หยุดฟัง",
    "No": "ไม่", "Yes": "ใช่", "Settings": "ตั้งค่า", "Undo": "เลิกทำ",
    "BuiSky Settings": "ตั้งค่า BuiSky",
    "BuiSky settings": "ตั้งค่า BuiSky",
    "Close settings": "ปิดหน้าตั้งค่า",
    "Language": "ภาษา",
    "Start using BuiSky": "เริ่มใช้งาน",
    "Ready to use": "พร้อมใช้งาน",
    "Configure Main Model to get started": "ต้องตั้งค่า Main Model ก่อนเริ่มใช้งาน",
    "Ready": "พร้อมใช้",
    "Not configured": "ยังไม่ตั้งค่า",
    "Unreachable": "เชื่อมต่อไม่ได้",
    "Off": "ปิดอยู่",
    "Main Model": "Main Model",
    "Required": "จำเป็น",
    "Optional": "ไม่บังคับ",
    "Add-on": "เสริม",
    "Which model": "เลือกโหมดโมเดล",
    "BuiSky on this computer": "BuiSky บนเครื่องนี้",
    "External provider": "โมเดลภายนอก",
    "Provider": "ผู้ให้บริการ (Preset)",
    "Base URL": "Base URL",
    "Model": "โมเดล",
    "API Key": "API Key",
    "Paste your API key": "วาง API Key ของคุณ",
    "Save": "บันทึก",
    "Test": "ทดสอบ",
    "Testing…": "กำลังทดสอบ…",
    "Model file": "ไฟล์โมเดล", "Eyes and ears": "ไฟล์สายตาและเสียง", "Engine": "เอนจิน", "Choose": "เลือก",
    "Voice / ASR": "เสียงพูด / ASR",
    "Enable external ASR": "เปิดใช้ External ASR",
    "Transcribe voice via OpenThai 2.1 ASR or any OpenAI / iApp compatible endpoint": "ถอดเสียงผ่าน OpenThai 2.1 ASR หรือ endpoint แบบ OpenAI / iApp",
    "API Format": "รูปแบบ API",
    "ASR Endpoint URL": "ASR Endpoint URL",
    "Language code": "รหัสภาษา",
    "API Key (Optional)": "API Key (ไม่บังคับ)",
    "Optional for local server": "ไม่บังคับสำหรับเซิร์ฟเวอร์ในเครื่อง",
    "Decision Model / Jev": "โมเดลตัดสินใจ / Jev",
    "Enable Jev safety judge": "เปิดใช้ Jev ช่วยตัดสินใจ",
    "TypeSafe /v1/systemone compatible endpoint. Falls back to Main Model automatically if off or unreachable": "รองรับ API แบบ TypeSafe /v1/systemone หากปิดหรือติดต่อไม่ได้จะกลับไปใช้ Main Model อัตโนมัติ",
    "Jev Base URL": "Jev Base URL",
    "Optional for local/LAN http://": "ไม่บังคับสำหรับ http:// ในเครื่องหรือ LAN",
    "Permissions": "สิทธิ์การเข้าถึง",
    "Accessibility": "การช่วยการเข้าถึง (Accessibility)",
    "To press buttons and type for you": "เพื่อกดปุ่มและพิมพ์แทนคุณได้",
    "Screen Recording": "การบันทึกหน้าจอ (Screen Recording)",
    "To find things by looking. Pictures stay on this computer unless you choose a provider": "เพื่อมองหาปุ่มและข้อความบนหน้าจอ",
    "Allow": "อนุญาต", "Allowed": "อนุญาตแล้ว",
    "Behaviour": "การทำงาน",
    "Ask before risky things": "ถามก่อนทำรายการเสี่ยง",
    "Deleting, sending, buying, publishing. Answer by voice or with the buttons": "ลบ ส่ง ซื้อ จ่าย โอน เผยแพร่ ตอบได้ทั้งเสียงและปุ่ม",
    "Work in the background": "ทำงานเบื้องหลัง",
    "You keep your mouse, keyboard and window. BuiSky works beside you": "เมาส์ คีย์บอร์ด และหน้าต่างของคุณไม่ถูกรบกวน",
    "Web search": "ค้นหาเว็บ",
    "Practice": "โหมดทดลอง (ไม่กดจริง)",
    "Only shows what it would do and presses nothing": "แสดงเฉพาะสิ่งที่จะทำโดยไม่คลิกหรือพิมพ์จริง",
    "Listen as soon as it opens": "ฟังเสียงทันทีเมื่อเปิดหน้าต่าง",
    "Sounds": "เสียงเอฟเฟกต์",
    "Shortcut": "ปุ่มลัด",
    "Tap to open, hold to talk": "กดเพื่อเปิด กดค้างเพื่อพูด",
    "iPhone": "iPhone",
    "Use from your iPhone": "สั่งงานจาก iPhone",
    "Memory": "ความจำ",
    "Updates": "อัปเดต",
    "Check now": "ตรวจตอนนี้",
  };
  const AR = {
    "Type or say what to do": "اكتب أو قول عايز إيه",
    "Listening. Say or type what to do": "بسمعك. قول أو اكتب عايز إيه",
    "Ask a follow-up": "اسأل سؤال تاني",
    "Tell BuiSky what to do": "قول لـ BuiSky يعمل إيه",
    "Talk": "اتكلم", "Send": "ابعت", "Stop": "وقف", "Stop listening": "وقف السمع",
    "No": "لا", "Yes": "أيوه", "Settings": "الإعدادات", "Undo": "تراجع",
    "BuiSky Settings": "إعدادات BuiSky", "BuiSky settings": "إعدادات BuiSky",
    "Close settings": "اقفل الإعدادات", "Language": "اللغة",
    "Start using BuiSky": "ابدأ الاستخدام",
    "Ready to use": "جاهز للاستخدام",
    "Configure Main Model to get started": "اضبط النموذج الرئيسي للبدء",
    "Ready": "جاهز", "Not configured": "غير مضبوط", "Unreachable": "غير متصل", "Off": "مطفأ",
    "Main Model": "النموذج الرئيسي", "Required": "مطلوب", "Optional": "اختياري", "Add-on": "إضافي",
    "Provider": "المزود", "Base URL": "العنوان", "Model": "النموذج", "API Key": "المفتاح",
    "Save": "احفظ", "Test": "جرب", "Testing…": "جاري الاختبار…",
    "Permissions": "الأذونات", "Allow": "اسمح", "Allowed": "مسموح",
    "Behaviour": "السلوك", "Memory": "الذاكرة", "Updates": "التحديثات",
  };
  const orig = new WeakMap();
  function table() {
    const l = activeLang();
    return l === "th" ? TH : l === "ar" ? AR : null;
  }
  function swap(s) {
    const m = table();
    if (!m || typeof s !== "string") return s;
    const t = s.trim();
    return m[t] ? s.replace(t, m[t]) : s;
  }
  function walk(root) {
    const l = activeLang();
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      if (!orig.has(n)) orig.set(n, n.nodeValue);
      const base = orig.get(n);
      n.nodeValue = l === "en" ? base : swap(base);
    }
    for (const el of root.querySelectorAll("[placeholder],[aria-label],[title]")) {
      for (const a of ["placeholder", "aria-label", "title"]) {
        const k = "data-i18n-" + a;
        if (!el.hasAttribute(k) && el.hasAttribute(a)) el.setAttribute(k, el.getAttribute(a));
        const base = el.getAttribute(k);
        if (base != null) el.setAttribute(a, l === "en" ? base : swap(base));
      }
    }
    if (document.title) {
      if (!document.documentElement.dataset.origTitle) document.documentElement.dataset.origTitle = document.title;
      const baseTitle = document.documentElement.dataset.origTitle;
      document.title = l === "en" ? baseTitle : swap(baseTitle);
    }
  }
  const apply = () => walk(document.body || document.documentElement);
  const t = (en, th, ar) => {
    const l = activeLang();
    if (l === "th") return th || TH[en] || en;
    if (l === "ar") return ar || AR[en] || en;
    return en;
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", apply);
  else apply();
  addEventListener("storage", (e) => { if (e.key === "buisky-lang") apply(); });
  return {
    get lang() { return activeLang(); },
    get choice() { return store.get(); },
    set choice(v) { store.set(v); apply(); },
    apply,
    t,
  };
})();
