// Lists user-facing English strings that apps/artcraft/app/src/i18n/zh-TW.json does not cover.
//   node tools/i18n/extract.mjs            -> writes tools/i18n/missing.json, prints counts
// Keys are normalized the same way the runtime translator normalizes DOM text.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DICT = path.join(ROOT, "apps/artcraft/app/src/i18n/zh-TW.json");
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "missing.json");
const SCAN = ["apps/artcraft/app/src", "libs"];
const SKIP_FILE = /(\.spec\.|\.test\.|\.stories\.|__tests__|[\\/]test[\\/]|[\\/]node_modules[\\/]|\.d\.ts$)/;

const DENY_ATTR = new Set(["className", "class", "id", "key", "type", "href", "src", "variant", "size", "name", "role", "rel", "target", "method", "htmlFor", "style", "as", "side", "align", "mode", "color", "icon", "form", "accept", "autoComplete", "inputMode", "position", "direction", "orientation", "value", "defaultValue", "fill", "stroke", "d", "viewBox", "xmlns", "path", "to", "sizes", "loading", "decoding", "crossOrigin", "draggable", "dir", "lang", "tabIndex", "slot", "theme", "kind", "intent", "layout", "shape", "tone", "provider", "model", "modelId", "mediaType", "testId", "data-testid"]);
const DENY_PROP = new Set(["className", "id", "key", "type", "url", "path", "src", "href", "token", "icon", "color", "variant", "value", "slug", "route", "mimeType", "mime", "ext", "extension", "format", "endpoint", "method", "queryKey", "storageKey", "eventName", "event", "kind", "provider", "model", "modelId", "model_id", "tauriId", "selector", "bg", "background", "fontFamily", "font"]);
const CLASS_WORDS = new Set("flex grid block inline hidden relative absolute fixed sticky static grow shrink truncate italic underline uppercase lowercase capitalize contents visible invisible border rounded shadow outline ring transition transform container group peer resize select none auto full screen center start end between around evenly stretch baseline wrap nowrap col row items justify self content place overflow scroll clip".split(" "));

const dict = fs.existsSync(DICT) ? JSON.parse(fs.readFileSync(DICT, "utf8")) : {};
const found = new Map(); // text -> { file, context }

for (const dir of SCAN) walk(path.join(ROOT, dir));
const missing = [...found].filter(([t]) => !(t in dict)).map(([text, v]) => ({ text, ...v }));
fs.writeFileSync(OUT, JSON.stringify(missing, null, 2) + "\n");
console.log(`strings found: ${found.size}, in dictionary: ${found.size - missing.length}, missing: ${missing.length} -> ${path.relative(ROOT, OUT)}`);

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP_FILE.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx|ts)$/.test(e.name)) scan(p);
  }
}

function scan(file) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const add = (text, context) => {
    if (!found.has(text)) found.set(text, { file: rel, context });
  };
  const visit = (node) => {
    if (ts.isJsxText(node)) {
      const t = jsxText(node.getFullText(src));
      if (t && /[A-Za-z]{2}/.test(t)) add(t, jsxContext(node, src));
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const t = norm(node.text);
      if (literalWanted(node, t)) add(t, contextOf(node, src));
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.flatMap((s, i) => [`{${i}}`, s.literal.text])];
      const t = norm(parts.join(""));
      const literal = norm([node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" "));
      if (node.templateSpans.length <= 4 && literalWanted(node, literal) && literal.length > 2) add(t, contextOf(node, src));
    }
    ts.forEachChild(node, visit);
  };
  visit(src);
}

function literalWanted(node, t) {
  if (!t || !/[A-Za-z]{2}/.test(t) || t.length > 400) return false;
  if (!looksLikeProse(t)) return false;
  for (let n = node.parent, depth = 0; n && depth < 6; n = n.parent, depth++) {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isExternalModuleReference(n)) return false;
    if (ts.isCaseClause(n) || ts.isElementAccessExpression(n) || ts.isTypeNode(n) || ts.isEnumMember(n)) return false;
    if (ts.isBinaryExpression(n) && /^(===|!==|==|!=)$/.test(n.operatorToken.getText())) return false;
    if (ts.isJsxAttribute(n)) {
      const name = n.name.getText();
      return !(DENY_ATTR.has(name) || name.startsWith("data-") || /class(name)?$/i.test(name));
    }
    if (ts.isPropertyAssignment(n) && depth === 0) {
      const name = n.name.getText().replace(/["']/g, "");
      if (n.name === node || DENY_PROP.has(name) || /(class|Class|Id|Key|Url|Path|Type)$/.test(name)) return false;
    }
    if (ts.isCallExpression(n)) {
      const callee = n.expression.getText();
      if (/^(console|log|logger|debug)\b|\.(log|debug|info|warn|trace)$|^(require|import|invoke|emit|listen|fetch|querySelector|getElementById|addEventListener|setItem|getItem|removeItem|includes|startsWith|endsWith|split|replace|match|test|cn|clsx|twMerge|cva)$|\.(includes|startsWith|endsWith|split|replace|match|test|get|has|set|delete|querySelector|querySelectorAll|getItem|setItem|removeItem|addEventListener|removeEventListener|on|off|emit|capture|invoke)$|posthog|track/i.test(callee)) return false;
      return !/^(Error|TypeError)$/.test(callee);
    }
    if (ts.isNewExpression(n)) return !/Error$/.test(n.expression.getText());
  }
  return true;
}

function looksLikeProse(t) {
  if (/:\/\/|^\.{0,2}\/|\.(tsx?|jsx?|png|jpe?g|webp|gif|svg|mp4|mp3|wav|glb|gltf|fbx|vrm|json|css|html)\b|^#[0-9a-f]{3,8}$|^[a-z]+\/[a-z0-9.+-]+$/i.test(t)) return false;
  if (/^[A-Z0-9_]+$/.test(t) && t.includes("_")) return false;
  if (/^[a-z]+([A-Z][a-z0-9]*)+$/.test(t)) return false; // camelCase
  if (/^[a-z0-9]+([_-][a-z0-9]+)+$/.test(t)) return false; // kebab/snake identifiers
  if (/[{}<>=;`]|=>|\$\{/.test(t.replace(/\{\d\}/g, ""))) return false;
  if (/^[\d\s.,:%x*+-]+(px|rem|em|ms|s|deg|vh|vw|%)?$/i.test(t)) return false;
  if (/^[A-Z]/.test(t)) return true;
  const words = t.split(" ");
  if (words.length < 2 || /[-/:[\]_.]/.test(t.replace(/[.,!?…]$/, ""))) return false;
  return !words.every((w) => CLASS_WORDS.has(w));
}

function norm(s) {
  return s.trim().replace(/\s+/g, " ");
}

// Mirrors how JSX collapses multi-line text, plus the common entities.
function jsxText(raw) {
  const lines = raw.split(/\r?\n/);
  const kept = lines
    .map((l, i) => (i === 0 ? l.replace(/\s+$/, "") : i === lines.length - 1 ? l.replace(/^\s+/, "") : l.trim()))
    .filter((l, i) => l.length > 0 || (lines.length === 1 && i === 0));
  const entities = { "&apos;": "'", "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&rsquo;": "’", "&lsquo;": "‘", "&ldquo;": "“", "&rdquo;": "”", "&hellip;": "…", "&mdash;": "—", "&ndash;": "–", "&middot;": "·", "&times;": "×", "&copy;": "©" };
  return norm(kept.join(" ").replace(/&[a-z]+;|&#\d+;/g, (e) => entities[e] ?? (e.startsWith("&#") ? String.fromCharCode(+e.slice(2, -1)) : e)));
}

// For a JSX text fragment that sits next to {expressions}, show the whole sentence with {…} holes.
function jsxContext(node, src) {
  const parent = node.parent;
  const kids = parent.children ?? [];
  if (kids.length < 2) return "jsx";
  const whole = norm(kids.map((k) => (ts.isJsxText(k) ? jsxText(k.getFullText(src)) : ts.isJsxExpression(k) ? "{…}" : "<…>")).join(" "));
  return `jsx fragment of: ${whole.slice(0, 200)}`;
}

function contextOf(node, src) {
  for (let n = node.parent, depth = 0; n && depth < 4; n = n.parent, depth++) {
    if (ts.isJsxAttribute(n)) return `attr ${n.name.getText()}`;
    if (ts.isPropertyAssignment(n)) return `prop ${n.name.getText()}`;
    if (ts.isCallExpression(n)) return `call ${n.expression.getText().slice(0, 40)}`;
    if (ts.isVariableDeclaration(n)) return `const ${n.name.getText()}`;
    if (ts.isJsxExpression(n)) return "jsx expression";
  }
  return "literal";
}
