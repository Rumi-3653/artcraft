// Runtime UI translation. Upstream has no i18n, so instead of threading t() through
// every component, a MutationObserver swaps rendered English text (and a few visible
// attributes) for dictionary entries. Keys are the English source, whitespace-collapsed.
// See docs/zh-TW.md.
import zhTW from "./zh-TW.json";

export type LangSetting = "system" | "en" | "zh-TW";

const STORAGE_KEY = "st-lang";
const ATTRS = ["placeholder", "title", "aria-label"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "NOSCRIPT"]);
const SKIP_SELECTOR = "[contenteditable=''],[contenteditable='true'],[translate='no'],.notranslate";

export function getLangSetting(): LangSetting {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "en" || v === "zh-TW" ? v : "system";
  } catch {
    return "system";
  }
}

export function setLangSetting(lang: LangSetting) {
  try {
    if (lang === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage blocked: the choice just won't stick */
  }
  window.location.reload();
}

export function activeLang(): "en" | "zh-TW" {
  const s = getLangSetting();
  if (s !== "system") return s;
  return navigator.language.toLowerCase().startsWith("zh") ? "zh-TW" : "en";
}

export function installTranslator() {
  if (activeLang() !== "zh-TW") return;
  document.documentElement.lang = "zh-Hant-TW";
  // CJK may break between any two characters; English labels never broke mid-word, so the
  // layouts assume they won't. keep-all restores that for short UI text.
  const style = document.createElement("style");
  style.textContent = "button,label,[role=tab],[role=menuitem],[role=option]{word-break:keep-all}";
  document.head.appendChild(style);
  const translate = makeTranslate(zhTW as Record<string, string>);

  const visitText = (n: Node) => {
    const v = n.nodeValue;
    if (!v || skipped(n.parentElement)) return;
    const out = translate(v);
    if (out !== null && out !== v) n.nodeValue = out;
  };
  const visitAttrs = (el: Element) => {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const out = translate(v);
      if (out !== null && out !== v) el.setAttribute(a, out);
    }
  };
  const visitTree = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return visitText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const el = root as Element;
    if (skipped(el)) return;
    visitAttrs(el);
    el.querySelectorAll("[placeholder],[title],[aria-label]").forEach(visitAttrs);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) visitText(n);
  };

  // Our own writes produce Chinese, which never matches a key, so the observer settles.
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") visitText(r.target);
      else if (r.type === "attributes") visitAttrs(r.target as Element);
      else r.addedNodes.forEach(visitTree);
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
  visitTree(document.documentElement);
}

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) if (SKIP_TAGS.has(e.tagName)) return true;
  return !!el?.closest(SKIP_SELECTOR);
}

/// Exact lookup first, then "{0} credits"-style patterns. Returns null when nothing matches.
/// A value may drop a placeholder, e.g. the plural "s" in "{0} item{1}" -> "{0} 個項目".
export function makeTranslate(dict: Record<string, string>) {
  const exact = new Map<string, string>();
  const patterns: { anchor: string; re: RegExp; out: string }[] = [];
  for (const [k, v] of Object.entries(dict)) {
    if (!v) continue;
    if (!/\{\d\}/.test(k)) {
      exact.set(k, v);
      continue;
    }
    const parts = k.split(/(\{\d\})/);
    const order: number[] = [];
    const src = parts
      .map((p) => (/^\{\d\}$/.test(p) ? (order.push(+p[1]), "(.*?)") : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      .join("");
    const re = new RegExp(`^${src}$`);
    const anchor = parts.filter((p) => !/^\{\d\}$/.test(p)).sort((a, b) => b.length - a.length)[0] ?? "";
    patterns.push({ anchor, re, out: v.replace(/\{(\d)\}/g, (_, i) => `{${order.indexOf(+i)}}`) });
  }
  // ponytail: linear scan over patterns (anchor check keeps it cheap); index by anchor if it ever shows up in a profile.
  return (raw: string): string | null => {
    const text = raw.trim().replace(/\s+/g, " ");
    if (!/[A-Za-z]/.test(text)) return null;
    let hit = exact.get(text);
    if (hit === undefined) {
      for (const p of patterns) {
        if (!text.includes(p.anchor)) continue;
        const m = p.re.exec(text);
        if (!m) continue;
        hit = p.out.replace(/\{(\d)\}/g, (_, i) => {
          const cap = m[+i + 1];
          return exact.get(cap) ?? cap;
        });
        break;
      }
    }
    if (hit === undefined) return null;
    const lead = raw.match(/^\s*/)![0];
    const trail = raw.match(/\s*$/)![0];
    return lead + hit + trail;
  };
}
