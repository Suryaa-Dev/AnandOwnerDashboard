import { MR } from './mr';
import { CATEGORY_MR, ITEM_NAME_MR, PORTION_MR } from './mrNames';

/* Language for the owner dashboard: English (default) or Marathi.

   Switching language saves the choice and reloads the app (see setLang), so there is never a
   half-translated screen. In Marathi mode a small translator (startTranslator) rewrites the
   visible TEXT of the page using the dictionary in mr.js. It only changes text, never the page
   structure, so it cannot break the app; anything not in the dictionary stays English.       */

const KEY = 'owner_lang';

export const getLang = () => { try { return localStorage.getItem(KEY) === 'mr' ? 'mr' : 'en'; } catch { return 'en'; } };
export const setLang = (lang) => { try { localStorage.setItem(KEY, lang === 'mr' ? 'mr' : 'en'); } catch { /* ignore */ } };

const WEEKDAYS = { Sunday: 'रविवार', Monday: 'सोमवार', Tuesday: 'मंगळवार', Wednesday: 'बुधवार', Thursday: 'गुरुवार', Friday: 'शुक्रवार', Saturday: 'शनिवार' };
const MONTHS = { Jan: 'जाने.', Feb: 'फेब्रु.', Mar: 'मार्च', Apr: 'एप्रिल', May: 'मे', Jun: 'जून', Jul: 'जुलै', Aug: 'ऑग.', Sep: 'सप्टें.', Oct: 'ऑक्टो.', Nov: 'नोव्हें.', Dec: 'डिसें.' };

// dishes + categories: built-in names from the billing app, plus names typed in its menu manager
const names = new Map([...Object.entries(CATEGORY_MR), ...Object.entries(ITEM_NAME_MR)]);
let nameRe = null;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rebuildNameRe = () => {
  const list = [...names.keys()].filter(n => n.length >= 3).sort((a, b) => b.length - a.length).map(esc);
  nameRe = list.length ? new RegExp(`(?<![A-Za-z])(?:${list.join('|')})(?![A-Za-z])`, 'g') : null;
};
rebuildNameRe();

export function registerNames(items) {
  (items || []).forEach(i => { if (i.nameMr) names.set(i.name, i.nameMr); });
  rebuildNameRe();
  if (active) walk(document.body); // names arrive after the first screen is drawn
}

const MONTH_NAMES = Object.keys(MONTHS).join('|');
const WEEKDAY_NAMES = Object.keys(WEEKDAYS).join('|');
const TIME_RE = /\b\d{1,2}(?::\d{2})?\s?(?:AM|PM)\b/gi; // 09:05 PM and 9 AM
const WEEKDAY_RE = new RegExp(`\\b(?:${WEEKDAY_NAMES})s?\\b`, 'g');
const DAY_MONTH_RE = new RegExp(`(?<=\\d )(?:${MONTH_NAMES})\\b|\\b(?:${MONTH_NAMES})(?= \\d{4})`, 'gi');
const NUM_RE = /₹?\d[\d,]*(?:\.\d+)?/g;

const exact = (core) => {
  if (Object.prototype.hasOwnProperty.call(MR, core)) return MR[core];
  if (names.has(core)) return names.get(core);
  if (PORTION_MR[core]) return PORTION_MR[core];
  if (WEEKDAYS[core]) return WEEKDAYS[core];
  if (MONTHS[core]) return MONTHS[core];
  return null;
};
const monthOf = (m) => MONTHS[m.charAt(0).toUpperCase() + m.slice(1, 3).toLowerCase()] || m;

export function translateText(raw) {
  const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const lead = m[1], core = m[2], trail = m[3];
  if (!core || !/[A-Za-z]/.test(core)) return raw;

  const direct = exact(core.replace(/\s+/g, ' '));
  if (direct !== null) return lead + direct + trail;

  // replace the parts that change (names, times, weekdays, months, numbers) by tokens
  const q = { '^': [], $: [], '~': [], '@': [], '#': [] };
  let key = core.replace(/\s+/g, ' '); // long text broken over several lines in the source
  if (nameRe) key = key.replace(nameRe, (x) => { q['^'].push(x); return '^'; });
  key = key.replace(TIME_RE, (x) => { q.$.push(x); return '$'; });
  key = key.replace(WEEKDAY_RE, (x) => { q['~'].push(x); return '~'; });
  key = key.replace(DAY_MONTH_RE, (x) => { q['@'].push(x); return '@'; });
  key = key.replace(NUM_RE, (x) => { q['#'].push(x); return '#'; });

  const tpl = Object.prototype.hasOwnProperty.call(MR, key) ? MR[key] : (/[A-Za-z]/.test(key) ? null : key);
  if (tpl === null) return raw;

  const used = { '^': 0, $: 0, '~': 0, '@': 0, '#': 0 };
  const out = tpl.replace(/[\^$~@#]/g, (tok) => {
    const src = q[tok][used[tok]++];
    if (src === undefined) return tok;
    if (tok === '^') return names.get(src) || src;
    if (tok === '~') return WEEKDAYS[src.replace(/s$/, '')] || src;
    if (tok === '@') return monthOf(src);
    return src; // numbers and times are kept as they are
  });
  return lead + out + trail;
}

/* ---------------- page translator (Marathi mode only) ---------------- */
let active = false;
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'NOSCRIPT', 'CODE', 'PRE']);
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

function fixAttrs(el) {
  ATTRS.forEach(a => {
    const v = el.getAttribute && el.getAttribute(a);
    if (v) { const t = translateText(v); if (t !== v) el.setAttribute(a, t); }
  });
}
function fixText(node) {
  const v = node.nodeValue;
  const t = translateText(v);
  if (t !== v) node.nodeValue = t;
}
function walk(node) {
  if (node.nodeType === 3) { fixText(node); return; }
  if (node.nodeType !== 1 || SKIP.has(node.tagName)) return;
  fixAttrs(node);
  node.childNodes.forEach(walk);
}

export function startTranslator() {
  if (active || getLang() !== 'mr') return;
  active = true;
  document.documentElement.lang = 'mr';
  walk(document.body);
  new MutationObserver((list) => {
    list.forEach(m => {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixAttrs(m.target);
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
