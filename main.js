const { Plugin } = require('obsidian');
const { ViewPlugin, Decoration, WidgetType, EditorView } = require('@codemirror/view');

/* ═══════════════════════════════════════════════
   КАРТА ИКОНОК (Unicode escape для надёжности)
   ═══════════════════════════════════════════════ */

const ICON_MAP = {
  "▢": "empty",
  "☑": "done",
  "◧": "progress",
  "☒": "cancelled",
  "⚠": "important",
  "⍰": "question",
  "\u2460": "digit",   // ①
  "\u2461": "digit",   // ②
  "\u2462": "digit",   // ③
  "\u2463": "digit",   // ④
  "\u2464": "digit",   // ⑤
  "\u2465": "digit",   // ⑥
  "\u2466": "digit",   // ⑦
  "\u2467": "digit",   // ⑧
  "\u2468": "digit",   // ⑨
  "\u2789": "digit2",  // ➉
  "\u246A": "digit2",  // ⑪
  "\u246B": "digit2",  // ⑫
  "\u246C": "digit2",  // ⑬
  "\u246D": "digit2",  // ⑭
  "\u246E": "digit2",  // ⑮
  "\u246F": "digit2",  // ⑯
  "\u2470": "digit2",  // ⑰
  "\u2471": "digit2",  // ⑱
  "\u2472": "digit2",  // ⑲
  "\u2473": "digit2"   // ⑳
};

/* Два независимых цикла */
const CHECKBOX_CYCLE = ["▢", "☑", "◧", "☒", "⚠", "⍰"];
const DIGIT_CYCLE = [
  "\u2460", "\u2461", "\u2462", "\u2463", "\u2464",  // ①②③④⑤
  "\u2465", "\u2466", "\u2467", "\u2468", "\u2789",  // ⑥⑦⑧⑨➉
  "\u246A", "\u246B", "\u246C", "\u246D", "\u246E",  // ⑪⑫⑬⑭⑮
  "\u246F", "\u2470", "\u2471", "\u2472", "\u2473"   // ⑯⑰⑱⑲⑳
];

function getNextIcon(icon) {
  let idx = CHECKBOX_CYCLE.indexOf(icon);
  if (idx !== -1) return CHECKBOX_CYCLE[(idx + 1) % CHECKBOX_CYCLE.length];

  for (let i = 0; i < DIGIT_CYCLE.length; i++) {
    if (DIGIT_CYCLE[i] === icon) {
      return DIGIT_CYCLE[(i + 1) % DIGIT_CYCLE.length];
    }
  }

  return icon;
}

/* ═══════════════════════════════════════════════
   SVG-ИКОНКИ
   ═══════════════════════════════════════════════ */

const SVG_IMPORTANT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='26' height='26'>
  <rect x='1.5' y='1.5' width='21' height='21' rx='3' fill='currentColor' stroke='currentColor' stroke-width='1.5'/>
  <line x1='12' y1='6' x2='12' y2='13' stroke='white' stroke-width='2.5' stroke-linecap='round'/>
  <circle cx='12' cy='17' r='1.5' fill='white'/>
</svg>`;

const SVG_QUESTION = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='26' height='26'>
  <rect x='1.5' y='1.5' width='21' height='21' rx='3' fill='currentColor' stroke='currentColor' stroke-width='1.5'/>
  <path d='M10 9.5c0-1.4 1.1-2.5 2-2.5s2 1.1 2 2.5c0 1-0.7 1.5-1.5 2-.5.3-.5.5-.5 1' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round'/>
  <circle cx='12' cy='17' r='1.2' fill='white'/>
</svg>`;

/* ═══════════════════════════════════════════════
   ВИДЖЕТ
   ═══════════════════════════════════════════════ */

/* Содержимое значка: SVG, пустой символ или сам глиф */
function fillIcon(s, icon) {
  if (icon === "☑") {
    s.textContent = '\u200B';
  } else if (icon === "⚠") {
    s.innerHTML = SVG_IMPORTANT;
  } else if (icon === "⍰") {
    s.innerHTML = SVG_QUESTION;
  } else {
    s.textContent = icon;
  }
}

class IconWidget extends WidgetType {
  constructor(icon, cls, pos, len) {
    super();
    this.icon = icon;
    this.cls = cls;
    this.pos = pos;
    this.len = len;
  }

  toDOM(view) {
    const s = document.createElement('span');
    s.className = `inline-icon icon-${this.cls}`;
    s.dataset.icon = this.icon;
    const digit = DIGIT_CYCLE.includes(this.icon);
    if (digit) s.dataset.yicDigit = String(this.pos);
    fillIcon(s, this.icon);

    s.addEventListener('click', (e) => {
      e.preventDefault();
      // В Live Preview мышь обрабатывается на pointerup ровно один раз.
      if (digit && e.detail > 0 && (!e.pointerType || e.pointerType === "mouse") &&
          view.dom.closest(".markdown-source-view.is-live-preview")) return;
      const next = getNextIcon(this.icon);
      view.dispatch({
        changes: { from: this.pos, to: this.pos + this.len, insert: next }
      });
    });
    return s;
  }

  eq(o) { return this.icon === o.icon && this.pos === o.pos; }
  ignoreEvent() { return false; }
}

/* ═══════════════════════════════════════════════
   ДЕКОРАЦИИ
   ═══════════════════════════════════════════════ */

function buildDecorations(view) {
  const decs = [];
  const doc = view.state.doc;
  const allIcons = Object.keys(ICON_MAP);

  for (let i = 1; i <= doc.lines; i++) {
    const line = doc.line(i);
    const text = line.text;

    if (/^[ \t]*[①-⑨➉⑪-⑳][\uFE0E\uFE0F]*[ \t]+\S/.test(text)) {
      decs.push(Decoration.line({ class: "yic-digit-line" }).range(line.from));
    }
    for (let ch = 0; ch < text.length; ch++) {
      for (const icon of allIcons) {
        if (text.substring(ch, ch + icon.length) === icon) {
          const cls = ICON_MAP[icon];
          const from = line.from + ch;
          let len = icon.length;
          while (ch + len < text.length &&
            (text.charCodeAt(ch + len) === 0xFE0E || text.charCodeAt(ch + len) === 0xFE0F)) {
            len++;
          }
          decs.push(
            Decoration.replace({
              widget: new IconWidget(icon, cls, from, len),
            }).range(from, from + len)
          );
          ch += len - 1;
          break;
        }
      }
    }
  }
  return Decoration.set(decs);
}

/* Измеряем отступ до первого слова с учётом шрифта, пробелов и размера цифры. */
function measureDigits(view) {
  const result = [];
  if (!view.dom.closest(".markdown-source-view.is-live-preview")) return result;
  for (const el of view.contentDOM.querySelectorAll(".cm-line.yic-digit-line")) {
    const line = view.state.doc.lineAt(view.posAtDOM(el, 0));
    const prefix = /^[ \t]*[①-⑨➉⑪-⑳][\uFE0E\uFE0F]*[ \t]+/.exec(line.text);
    if (!prefix) continue;
    const a = view.coordsAtPos(line.from, 1);
    const b = view.coordsAtPos(line.from + prefix[0].length, 1);
    if (!a || !b || b.top >= a.bottom || b.bottom <= a.top) continue;
    const width = Math.abs(b.left - a.left) / (view.scaleX || 1);
    if (width > 0) result.push([el, width + "px"]);
  }
  return result;
}

const ext = ViewPlugin.fromClass(
  class {
    constructor(v) {
      this.decorations = buildDecorations(v);
      this.measure = {
        read: measureDigits,
        write: entries => {
          for (const [el, width] of entries) {
            if (el.style.getPropertyValue("--yic-digit-offset") !== width)
              el.style.setProperty("--yic-digit-offset", width);
          }
        }
      };
      v.requestMeasure(this.measure);
    }
    update(u) {
      if (u.docChanged || u.viewportChanged)
        this.decorations = buildDecorations(u.view);
      if (u.docChanged || u.viewportChanged || u.geometryChanged || u.focusChanged)
        u.view.requestMeasure(this.measure);
    }
  },
  { decorations: (v) => v.decorations }
);

/* ═══════════════════════════════════════════════
   ФУНКЦИИ ДЛЯ КОМАНД
   ═══════════════════════════════════════════════ */

const pos = (line, ch) => ({ line, ch });
const digitAt = n => DIGIT_CYCLE[n % DIGIT_CYCLE.length];

function parseFlag(text) {
  const m = /^([ \t]*)(.)([\uFE0E\uFE0F]?)( ?)/.exec(text);
  if (!m || !CHECKBOX_CYCLE.includes(m[2])) return null;
  return { start: m[1].length, end: m[0].length };
}

function toggleFlag(ed) {
  const from = ed.getCursor("from"), to = ed.getCursor("to");
  const last = to.line - (to.ch === 0 && to.line > from.line ? 1 : 0);
  if (last > from.line) {
    const lines = [];
    for (let i = from.line; i <= last; i++) {
      const t = ed.getLine(i);
      lines.push(!t.trim() || parseFlag(t) ? t : t.replace(/^[ \t]*/, "$&▢ "));
    }
    const begin = pos(from.line, 0);
    ed.replaceRange(lines.join("\n"), begin, pos(last, ed.getLine(last).length));
    ed.setSelection(begin, pos(last, lines[lines.length - 1].length));
    return;
  }
  const c = ed.getCursor(), text = ed.getLine(c.line);
  for (let at = c.ch; at >= Math.max(0, c.ch - 5); at--) {
    if (!CHECKBOX_CYCLE.includes(text[at])) continue;
    let end = at + 1;
    while (/[\uFE0E\uFE0F]/.test(text[end] ?? "")) end++;
    const next = getNextIcon(text[at]);
    ed.replaceRange(next + (text[end] === " " ? "" : " "), pos(c.line, at), pos(c.line, end));
    ed.setCursor(pos(c.line, at + next.length + 1));
    return;
  }
  let ws = c.ch;
  while (ws > 0 && !" \t,".includes(text[ws - 1])) ws--;
  ed.replaceRange("▢ ", pos(c.line, ws));
  ed.setCursor(pos(c.line, ws + 2));
}

// Отступ и флажок остаются перед номером, включая нестандартные статусы.
function parseDigit(text) {
  const m = /^([ \t]*)(?:([-+*]|\d+[.)])([ \t]+)\[([^\]\r\n])\]([ \t]+|$))?/u.exec(text);
  const start = m[0].length;
  const task = !!m[2];
  const prefix = m[0] + (task && !m[5] ? " " : "");
  const next = task ? m[1] + m[2] + m[3] + "[ ]" + (m[5] || " ") : prefix;
  const idx = DIGIT_CYCLE.indexOf(text[start]);
  const end = idx < 0 ? start : start + 1 + /^[\uFE0E\uFE0F]* ?/.exec(text.slice(start + 1))[0].length;
  return { start, prefix, next, idx, end, task };
}

function digitMarkers(text) {
  const result = [];
  for (const m of text.matchAll(/[①-⑳➉][\uFE0E\uFE0F]*/g)) {
    const idx = DIGIT_CYCLE.indexOf(m[0][0]);
    if (idx >= 0) result.push({ at: m.index, len: m[0].length, idx });
  }
  return result;
}

// Увеличить выбранную цифру либо вставить новую. Пересчитать цифры справа.
function rebuildDigits(text, items, target) {
  let out = "", offset = 0, cursor = 0, n = null;
  for (const item of items) {
    out += text.slice(offset, item.at);
    if (item === target) n = item.idx + (item.len ? 1 : 0);
    out += digitAt(n === null ? item.idx : n++);
    offset = item.at + item.len;
    if (text[offset] !== " ") out += " ";
    if (item === target) cursor = out.length + (text[offset] === " " ? 1 : 0);
  }
  return { updated: out + text.slice(offset), cursor };
}

function changeDigit(ed, line, text, items, target) {
  const { updated, cursor } = rebuildDigits(text, items, target);
  ed.replaceRange(updated, pos(line, 0), pos(line, ed.getLine(line).length));
  ed.setCursor(pos(line, cursor));
}

function smartInsertDigit(ed) {
  const from = ed.getCursor("from"), to = ed.getCursor("to");
  const last = to.line - (to.ch === 0 && to.line > from.line ? 1 : 0);
  const first = parseDigit(ed.getLine(from.line));
  if (last > from.line || (first.task && ed.somethingSelected())) {
    const lines = [];
    let n = 0;
    for (let i = from.line; i <= last; i++) {
      const t = ed.getLine(i), p = parseDigit(t);
      lines.push(t.trim() ? p.prefix + digitAt(n++) + " " + t.slice(p.end) : t);
    }
    const begin = pos(from.line, 0);
    ed.replaceRange(lines.join("\n"), begin, pos(last, ed.getLine(last).length));
    ed.setSelection(begin, pos(last, lines[lines.length - 1].length));
    return;
  }

  const c = ed.getCursor(), line = c.line;
  let text = ed.getLine(line);
  const p = parseDigit(text), items = digitMarkers(text);
  let ws = c.ch;
  while (ws > 0 && !" \t,".includes(text[ws - 1])) ws--;
  if (p.task) ws = Math.max(ws, p.start);
  const near = items.filter(d => d.at <= c.ch && c.ch - d.at <= 5).pop()
    ?? items.find(d => d.at === ws || (d.at === p.start && c.ch <= p.start));
  if (near) return changeDigit(ed, line, text, items, near);

  const left = items.filter(d => d.at < ws);
  let idx = 0;
  if (left.length) idx = Math.max(...left.map(d => d.idx)) + 1;
  else if (ws <= p.start) {
    for (let i = line - 1; i >= 0; i--) {
      const t = ed.getLine(i);
      if (!t.trim()) continue;
      idx = parseDigit(t).idx + 1;
      break;
    }
  }
  if (p.task && p.prefix.length > p.start) {
    text = p.prefix;
    ws = text.length;
  }
  const insert = { at: ws, len: 0, idx };
  items.splice(left.length, 0, insert);
  changeDigit(ed, line, text, items, insert);
}

function liveEditor(app, e) {
  const ed = app.workspace.activeEditor?.editor ?? app.workspace.activeLeaf?.view?.editor;
  const root = e.target?.closest?.(".markdown-source-view.is-live-preview .cm-editor");
  return root && root === ed?.cm?.dom ? ed : null;
}

function continueLine(app, e) {
  if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
  const ed = liveEditor(app, e);
  if (!ed || ed.somethingSelected() || e.target.ownerDocument.querySelector(".suggestion-container")) return;
  const c = ed.getCursor(), text = ed.getLine(c.line);
  const flag = parseFlag(text);
  const p = flag || parseDigit(text);
  if ((!flag && p.idx < 0) || c.ch < p.end) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!text.slice(p.end).trim()) {
    ed.replaceRange("", pos(c.line, p.start), pos(c.line, text.length));
    ed.setCursor(pos(c.line, p.start));
    return;
  }
  const prefix = flag ? text.slice(0, flag.start) + "▢ " : p.next + digitAt(p.idx + 1) + " ";
  ed.replaceRange("\n" + prefix, c);
  ed.setCursor(pos(c.line + 1, prefix.length));
  if (flag) return;
  let n = p.idx + 2;
  for (let i = c.line + 2; i < ed.lineCount(); i++) {
    const t = ed.getLine(i);
    if (!t.trim()) continue;
    const m = parseDigit(t);
    if (m.idx <= 0) break;
    const want = digitAt(n++) + " ";
    if (t.slice(m.start, m.end) !== want)
      ed.replaceRange(want, pos(i, m.start), pos(i, m.end));
  }
}

/* Координата из виджета остаётся доступной при перерисовке строки. */
function registerInlineHandlers(plugin, win) {
  // Убрать обработчики старых кнопок при переходе с 3.x без перезапуска.
  win.__yuleDigitsController?.abort();
  for (const [type, key] of [["keydown", "__yuleFlagsEnter"], ["keydown", "__yuleDigitsEnter"], ["click", "__yuleDigitsClick"]]) {
    if (typeof win[key] === "function") win.removeEventListener(type, win[key], true);
  }
  const listen = (type, fn) => plugin.registerDomEvent(win, type, fn, { capture: true });
  let press = null;
  const modified = e => e.shiftKey || e.ctrlKey || e.altKey || e.metaKey;
  listen("keydown", e => continueLine(plugin.app, e));
  listen("pointerdown", e => {
    press = null;
    if (e.pointerType !== "mouse" || e.button !== 0 || modified(e)) return;
    const span = e.target?.closest?.(".inline-icon[data-yic-digit]");
    if (!span || span.closest("a, button, input, .cm-link, .cm-hmd-internal-link")) return;
    const root = span.closest(".markdown-source-view.is-live-preview .cm-editor");
    const cm = root && EditorView.findFromDOM(root);
    if (!cm) return;
    const at = Number(span.dataset.yicDigit);
    const doc = cm.state.doc;
    if (!Number.isInteger(at) || at < 0 || at >= doc.length) return;
    const row = doc.lineAt(at);
    const items = digitMarkers(row.text);
    const target = items.find(m => m.at === at - row.from && DIGIT_CYCLE[m.idx] === span.dataset.icon);
    if (!target) return;
    press = { cm, doc, row, items, target, x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  const moved = e => press.id !== e.pointerId || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4;
  listen("pointermove", e => { if (press && moved(e)) press = null; });
  listen("pointercancel", () => { press = null; });
  listen("blur", e => { if (e.target === win) press = null; });
  listen("pointerup", e => {
    const hit = press && !moved(e) ? press : null;
    press = null;
    if (!hit || e.button !== 0 || modified(e)) return;
    const { cm, doc, row, items, target } = hit;
    if (cm.state.doc !== doc || !cm.state.selection.main.empty || !cm.dom.isConnected) return;
    plugin.taskMenu.hide();
    const { updated, cursor } = rebuildDigits(row.text, items, target);
    cm.dispatch({
      changes: { from: row.from, to: row.to, insert: updated },
      selection: { anchor: row.from + cursor },
      userEvent: "input.yic-digit"
    });
  });
}

/* ═══════════════════════════════════════════════
   ЗАДАЧИ MARKDOWN  - [ ]
   ═══════════════════════════════════════════════ */

/* Круг по щелчку */
const TASK_CYCLE = [" ", "+", "-", "x"];

const TASK_STATES = [
  ["и", "ИИ"],
  ["=", "Пауза"],
  ["?", "Вопрос"],
  ["!", "Важно"],
  ["а", "Срочно"],
  ["+", "Готово"],
  [" ", "Не начато"],
  ["ю", "В работе"],
  ["-", "Отказ"],
  ["x", "Закрыто"]
];

const MENU_SHOW_DELAY = 400;   // мс до появления меню
const MENU_HIDE_DELAY = 250;   // мс до скрытия после ухода мыши

function nextTaskState(ch) {
  const i = TASK_CYCLE.indexOf(ch);
  return i === -1 ? TASK_CYCLE[0] : TASK_CYCLE[(i + 1) % TASK_CYCLE.length];
}

/* Строка задачи: префикс до символа состояния и сам символ */
const TASK_LINE_RE = /^((?:[ \t]*>)*[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)([^\]])\]/;

/* Пункт списка: цитата, отступ, маркер, состояние задачи (если есть) */
const LIST_RE = /^((?:[ \t]*>)*)([ \t]*)([-*+]|\d{1,9}[.)])(?:[ \t]+|$)(?:\[([^\]])\](?=[ \t]|$))?/;
const QUOTE_RE = /^((?:[ \t]*>)*)([ \t]*)/;
const FENCE_RE = /^(?:[ \t]*>)*[ \t]*(```|~~~)/;

/* Отдельный цикл клавиатуры. Меняем только префикс пункта. */
function taskPrefixChange(text) {
  const start = QUOTE_RE.exec(text)[0].length;
  const marker = /^(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)/.exec(text.slice(start));
  if (!marker) return { start, end: start, insert: "- [ ] " };
  const at = start + marker[0].length;
  const box = /^\[([^\]])\](?:[ \t]|$)/.exec(text.slice(at));
  if (!box) return { start, end: at, insert: "" };
  if (box[1] === "+") return { start: at, end: at + box[0].length, insert: "" };
  return { start: at + 1, end: at + 2, insert: "+" };
}

function cycleTaskLines(editor) {
  const rows = new Set();
  for (const { anchor, head } of editor.listSelections()) {
    const [a, b] = anchor.line <= head.line ? [anchor, head] : [head, anchor];
    const last = b.line > a.line && b.ch === 0 ? b.line - 1 : b.line;
    for (let i = a.line; i <= last; i++) rows.add(i);
  }
  const changes = [];
  for (const line of [...rows].sort((a, b) => a - b)) {
    const text = editor.getLine(line);
    if (rows.size > 1 && !text.trim()) continue;
    const { start, end, insert } = taskPrefixChange(text);
    changes.push({ from: { line, ch: start }, to: { line, ch: end }, text: insert });
  }
  if (changes.length) editor.transaction({ changes });
}

function visualWidth(ws, tabSize) {
  let w = 0;
  for (const c of ws) w = c === "\t" ? w + tabSize - (w % tabSize) : w + 1;
  return w;
}

/* --- номера задач по уровням --- */

class TaskNumWidget extends WidgetType {
  constructor(num) { super(); this.num = num; }
  toDOM(view) {
    const s = view.dom.ownerDocument.createElement("span");
    s.className = "yic-task-num";
    s.setAttribute("contenteditable", "false");
    s.setAttribute("aria-hidden", "true");
    s.createSpan({ cls: "yic-task-num-inner", text: String(this.num) });
    return s;
  }
  eq(o) { return o.num === this.num; }
  ignoreEvent() { return true; }
}

/* Возвращает [{pos, num}] — позиция маркера списка и номер задачи.
   Каждый уровень вложенности считается отдельно с 1, номер подзадачи
   собирается из номера родительской задачи: 1, 1.1, 1.1.1.
   Номер ставится, только если на уровне больше одного пункта
   (как в режиме чтения). Задачи в нумерованных списках не нумеруются. */
function computeTaskNumbers(doc, tabSize) {
  const levels = [];   // все уровни в порядке появления
  const stack = [];
  let quote = null, inFence = false, inFm = false;

  const closeAll = () => { stack.length = 0; quote = null; };

  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n);
    const text = line.text;

    if (n === 1 && /^---\s*$/.test(text)) { inFm = true; continue; }
    if (inFm) { if (/^(---|\.\.\.)\s*$/.test(text)) inFm = false; continue; }

    if (FENCE_RE.test(text)) { inFence = !inFence; closeAll(); continue; }
    if (inFence) continue;

    const m = LIST_RE.exec(text);
    if (!m) {
      const qm = QUOTE_RE.exec(text);
      const q = qm[1].replace(/[ \t]/g, "");
      const rest = text.slice(qm[0].length);
      if (rest === "") continue;                                  // пустая строка
      if (stack.length && q === quote && qm[2].length > 0) continue; // продолжение пункта
      closeAll();
      continue;
    }

    const q = m[1].replace(/[ \t]/g, "");
    if (stack.length && q !== quote) closeAll();
    quote = q;

    const indent = visualWidth(m[2], tabSize);
    const ordered = /\d/.test(m[3]);

    while (stack.length && stack[stack.length - 1].indent > indent) stack.pop();
    let top = stack[stack.length - 1];
    if (top && top.indent === indent && top.ordered !== ordered) {
      stack.pop();
      top = null;
    }
    if (!top || top.indent < indent) {
      const parentLevel = stack[stack.length - 1];
      const parentItem = parentLevel ? parentLevel.list[parentLevel.list.length - 1] : null;
      top = { indent, ordered, list: [], parentItem };
      stack.push(top);
      levels.push(top);
    }

    top.list.push({ pos: line.from + m[1].length + m[2].length, task: m[4] !== undefined, label: null });
  }

  const out = [];
  for (const lvl of levels) {
    if (lvl.ordered || lvl.list.length < 2) continue;
    const prefix = lvl.parentItem && lvl.parentItem.label ? lvl.parentItem.label + "." : "";
    let k = 0;
    for (const item of lvl.list) {
      if (!item.task) continue;
      item.label = prefix + (++k);
      out.push({ pos: item.pos, num: item.label });
    }
  }
  return out;
}

function buildTaskNumberDecorations(view) {
  const list = computeTaskNumbers(view.state.doc, view.state.tabSize);
  return Decoration.set(
    list.map(({ pos, num }) =>
      Decoration.widget({ widget: new TaskNumWidget(num), side: -1 }).range(pos)
    ),
    true
  );
}

const taskNumbersExt = ViewPlugin.fromClass(
  class {
    constructor(v) { this.decorations = buildTaskNumberDecorations(v); }
    update(u) {
      if (u.docChanged) this.decorations = buildTaskNumberDecorations(u.view);
    }
  },
  { decorations: (v) => v.decorations }
);

/* --- щелчок и меню --- */

function isTaskCheckbox(el) {
  return !!el && el.tagName === "INPUT" &&
    el.classList.contains("task-list-item-checkbox") &&
    !!el.closest(".markdown-source-view.is-live-preview") &&
    !el.closest(".yic-task-menu");
}

/* Чекбокс задачи под указателем: сам input или любой элемент строки задачи,
   если указатель попадает в прямоугольник чекбокса (на случай, когда поверх
   чекбокса лежит другой элемент) */
function taskCheckboxAt(e) {
  const t = e.target;
  if (!t || t.nodeType !== 1) return null;
  if (isTaskCheckbox(t)) return t;
  if (t.closest(".yic-task-menu")) return null;
  const lineEl = t.closest(".markdown-source-view.is-live-preview .cm-line");
  if (!lineEl) return null;
  const input = lineEl.querySelector("input.task-list-item-checkbox");
  if (!input || !isTaskCheckbox(input)) return null;
  const r = input.getBoundingClientRect();
  const pad = 3;
  if (e.clientX < r.left - pad || e.clientX > r.right + pad ||
      e.clientY < r.top - pad || e.clientY > r.bottom + pad) return null;
  return input;
}

/* Где в документе стоит чекбокс и какой у него символ.
   Строку берём по её DOM-элементу .cm-line: позиция внутри виджета
   чекбокса может указывать на соседнюю строку */
function getTaskContext(input) {
  if (!isTaskCheckbox(input)) return null;
  const cmEl = input.closest(".cm-editor");
  if (!cmEl) return null;
  const view = EditorView.findFromDOM(cmEl);
  if (!view) return null;
  const lineEl = input.closest(".cm-line");
  let pos = null;
  try { if (lineEl) pos = view.posAtDOM(lineEl, 0); } catch (e) { pos = null; }
  if (pos === null) {
    const r = input.getBoundingClientRect();
    pos = view.posAtCoords({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
  if (pos === null) return null;
  const line = view.state.doc.lineAt(pos);
  const m = TASK_LINE_RE.exec(line.text);
  if (!m) return null;
  return { view, lineFrom: line.from, char: m[2] };
}

/* Меняет символ в квадратных скобках задачи на строке lineFrom */
function setTaskState(view, lineFrom, ch) {
  const doc = view.state.doc;
  if (lineFrom > doc.length) return;
  const line = doc.lineAt(lineFrom);
  const m = TASK_LINE_RE.exec(line.text);
  if (!m || m[2] === ch) return;
  const at = line.from + m[1].length;
  view.dispatch({
    changes: { from: at, to: at + m[2].length, insert: ch },
    userEvent: "input.yic-task"
  });
}

/* --- значки-глифы: флажки и цифры --- */

const FLAG_LABELS = {
  "▢": "Пусто",
  "☑": "Готово",
  "◧": "В процессе",
  "☒": "Отменено",
  "⚠": "Важно",
  "⍰": "Вопрос"
};

function isGlyphIcon(el) {
  return !!el && el.nodeType === 1 &&
    el.classList.contains("inline-icon") &&
    !!el.dataset.icon &&
    !!el.closest(".cm-editor") &&
    !el.closest(".yic-task-menu");
}

/* Где в документе стоит значок; длина — с селекторами варианта FE0E/FE0F */
function getGlyphContext(span) {
  if (!isGlyphIcon(span)) return null;
  const view = EditorView.findFromDOM(span.closest(".cm-editor"));
  if (!view) return null;
  const icon = span.dataset.icon;
  let from;
  try { from = view.posAtDOM(span); } catch (e) { return null; }
  const doc = view.state.doc;
  if (doc.sliceString(from, from + icon.length) !== icon) return null;
  let to = from + icon.length;
  while (to < doc.length) {
    const c = doc.sliceString(to, to + 1).charCodeAt(0);
    if (c !== 0xFE0E && c !== 0xFE0F) break;
    to++;
  }
  return { view, from, to, icon };
}

function setGlyph(ctx, icon) {
  const { view, from, to } = ctx;
  if (view.state.doc.sliceString(from, from + ctx.icon.length) !== ctx.icon) return;
  if (icon === ctx.icon) return;
  view.dispatch({
    changes: { from, to, insert: icon },
    userEvent: "input.yic-glyph"
  });
}

/* --- всплывающее меню состояний (задачи, флажки, цифры) --- */

class StateMenu {
  constructor() {
    this.el = null;
    this.anchor = null;
    this.showTimer = null;
    this.hideTimer = null;
  }

  scheduleShow(anchor) {
    this.cancelHide();
    if (this.anchor === anchor && this.el) return;
    if (this.pending === anchor && this.showTimer) return;
    clearTimeout(this.showTimer);
    this.pending = anchor;
    this.showTimer = setTimeout(() => this.show(anchor), MENU_SHOW_DELAY);
  }

  cancelShow() {
    clearTimeout(this.showTimer);
    this.showTimer = null;
    this.pending = null;
  }

  scheduleHide() {
    this.cancelShow();
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), MENU_HIDE_DELAY);
  }

  cancelHide() {
    clearTimeout(this.hideTimer);
    this.hideTimer = null;
  }

  show(anchor) {
    this.showTimer = null;
    this.pending = null;
    if (!anchor.isConnected) return;
    const spec = isTaskCheckbox(anchor) ? taskMenuSpec(anchor) : glyphMenuSpec(anchor);
    if (!spec) return;
    this.hide();

    this.anchor = anchor;
    const doc = anchor.ownerDocument;
    const menu = doc.body.createDiv({ cls: "yic-task-menu" });
    if (spec.grid) menu.addClass("is-grid");

    for (const item of spec.items) {
      const el = menu.createDiv({ cls: "yic-task-menu-item" });
      if (item.value === spec.current) el.addClass("is-current");
      if (item.title) el.setAttribute("aria-label", item.title);
      item.render(el);

      el.addEventListener("mousedown", (e) => e.preventDefault());
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hide();
        spec.apply(item.value);
      });
    }

    menu.addEventListener("mouseenter", () => this.cancelHide());
    menu.addEventListener("mouseleave", () => this.scheduleHide());

    /* под значком, не выходя за окно */
    const r = anchor.getBoundingClientRect();
    const win = doc.defaultView;
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    let left = r.left;
    let top = r.bottom + 4;
    if (left + mw > win.innerWidth - 8) left = win.innerWidth - mw - 8;
    if (top + mh > win.innerHeight - 8) top = r.top - mh - 4;
    menu.style.left = Math.max(8, left) + "px";
    menu.style.top = Math.max(8, top) + "px";

    this.el = menu;
  }

  hide() {
    this.cancelShow();
    this.cancelHide();
    if (this.el) this.el.remove();
    this.el = null;
    this.anchor = null;
  }

  contains(node) {
    return !!this.el && !!node && this.el.contains(node);
  }
}

/* Меню задачи: список с чекбоксом, названием и символом */
function taskMenuSpec(input) {
  const ctx = getTaskContext(input);
  if (!ctx) return null;
  return {
    current: ctx.char,
    items: TASK_STATES.map(([ch, label]) => ({
      value: ch,
      render(el) {
        const slot = el.createSpan({ cls: "yic-task-menu-slot" });
        const box = slot.createEl("input", { cls: "task-list-item-checkbox", type: "checkbox" });
        box.tabIndex = -1;
        if (ch !== " ") {
          box.checked = true;
          box.setAttribute("data-task", ch);
        }
        el.createSpan({ cls: "yic-task-menu-label", text: label });
        el.createSpan({ cls: "yic-task-menu-key", text: `[${ch}]` });
      }
    })),
    apply(ch) {
      setTaskState(ctx.view, ctx.lineFrom, ch);
      ctx.view.focus();
    }
  };
}

/* Меню значка: флажки списком, цифры сеткой 4 × 5 */
function glyphMenuSpec(span) {
  const ctx = getGlyphContext(span);
  if (!ctx) return null;
  const isDigit = DIGIT_CYCLE.includes(ctx.icon);
  const icons = isDigit ? DIGIT_CYCLE : CHECKBOX_CYCLE;
  return {
    current: ctx.icon,
    grid: isDigit,
    items: icons.map((icon) => ({
      value: icon,
      render(el) {
        const g = el.createSpan({ cls: `inline-icon icon-${ICON_MAP[icon]}` });
        fillIcon(g, icon);
        if (!isDigit) el.createSpan({ cls: "yic-task-menu-label", text: FLAG_LABELS[icon] || "" });
      }
    })),
    apply(icon) {
      setGlyph(ctx, icon);
      ctx.view.focus();
    }
  };
}

/* ═══════════════════════════════════════════════
   ПЛАГИН
   ═══════════════════════════════════════════════ */

class InlineCheckboxPlugin extends Plugin {
  async onload() {
    this.registerEditorExtension([ext, taskNumbersExt]);

    this.taskMenu = new StateMenu();
    this.register(() => this.taskMenu.hide());
    this.registerTaskHandlers(window);
    this.registerEvent(this.app.workspace.on("window-open", (_w, win) => this.registerTaskHandlers(win)));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.taskMenu.hide()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.taskMenu.hide()));

    this.addCommand({
      id: 'cycle-task-line',
      name: 'Переключить задачу, маркер и текст',
      editorCheckCallback: (checking, editor) => {
        if (!editor.cm?.dom?.closest(".markdown-source-view.is-live-preview")) return false;
        if (!checking) cycleTaskLines(editor);
        return true;
      }
    });

    this.addCommand({
      id: 'toggle-checkbox',
      name: 'Insert or toggle checkbox',
      editorCallback: (editor) => {
        toggleFlag(editor);
      }
    });

    this.addCommand({
      id: 'toggle-digit',
      name: 'Insert or toggle circled digit',
      editorCallback: (editor) => {
        smartInsertDigit(editor);
      }
    });
  }

  /* Перехват щелчка по чекбоксу задачи и наведение — в фазе захвата,
     раньше обработчиков Obsidian, которые переключают [ ] ↔ [x] */
  registerTaskHandlers(win) {
    registerInlineHandlers(this, win);
    const menu = this.taskMenu;
    const opts = { capture: true };

    /* Не пускаем нажатие к Obsidian, иначе он сам переключит [ ] ↔ [x] */
    const block = (e) => {
      const input = taskCheckboxAt(e);
      if (!input || !getTaskContext(input)) return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.type !== "pointerdown" && e.type !== "pointerup") e.preventDefault();
    };
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      this.registerDomEvent(win, type, block, opts);
    }

    this.registerDomEvent(win, "click", (e) => {
      const input = taskCheckboxAt(e);
      if (input) {
        const ctx = getTaskContext(input);
        if (!ctx) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        menu.hide();
        if (e.button !== 0) return;
        /* После отмены щелчка браузер возвращает чекбоксу прежнюю отметку.
           Меняем текст уже после этого, иначе пустой флажок так и
           остаётся пустым на вид */
        const next = nextTaskState(ctx.char);
        setTimeout(() => setTaskState(ctx.view, ctx.lineFrom, next), 0);
        return;
      }
      /* щелчок по глифу переключает его сам (IconWidget), меню убираем */
      const g = e.target && e.target.closest && e.target.closest(".inline-icon");
      if (isGlyphIcon(g)) menu.hide();
    }, opts);

    const hoverTarget = (e) => {
      const input = taskCheckboxAt(e);
      if (input) return input;
      const t = e.target;
      const g = t && t.closest && t.closest(".inline-icon");
      return isGlyphIcon(g) ? g : null;
    };

    /* Наведение отслеживается по движению: чекбокс может быть
       закрыт другим элементом строки, и mouseover на нём не срабатывает */
    this.registerDomEvent(win, "mousemove", (e) => {
      const a = hoverTarget(e);
      if (a) { menu.scheduleShow(a); return; }
      if (menu.contains(e.target)) { menu.cancelHide(); return; }
      if (menu.el) { if (!menu.hideTimer) menu.scheduleHide(); }
      else menu.cancelShow();
    }, { capture: true, passive: true });

    this.registerDomEvent(win, "keydown", () => menu.hide(), opts);
    this.registerDomEvent(win, "wheel", (e) => {
      if (!menu.contains(e.target)) menu.hide();
    }, { capture: true, passive: true });
  }
}

module.exports = InlineCheckboxPlugin;
