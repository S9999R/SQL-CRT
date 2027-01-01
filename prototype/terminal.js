// The text on the glass: a small terminal drawn to a 640x480 canvas. The task stays pinned at the top; the rest scrolls.
import { symbolFor } from './algebra.js';
export const COLS = 46, ROWS = 15;
const W = 640, H = 480, SIZE = 32, LINE = 29, LEFT = 26, TOP = 24, PROMPT = { sql: 'SQL> ', schema: 'TAB> ', algebra: 'ALG> ' }, MORE = '  -> ';      // prompts are 5 characters
export function wrap(text) {
  const out = []; let line = '';
  for (const w of text.split(' ').filter(Boolean)) { if (line && (line + ' ' + w).length > COLS) { out.push(line); line = w; } else line += (line && ' ') + w; }
  return line ? [...out, line] : out;
}

const FORM = 'Write each table as NAME(Key*, Other, Link FK). One ; at the very end.', FREE = 'Write each table as (Key*, Other). One ; at the very end.';
// what stays at the top of the screen: the question, then what you need to answer it
export const sheet = t => [...wrap(t.ask), ...(t.pick || []).flatMap((o, i) => wrap(`${'ABCDE'[i]}. ${o}`)), ...wrap(t.tables || ''), ...(t.kind === 'schema' ? wrap(t.free ? FREE : FORM) : [])];

export class Terminal {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d');
    this.cursor = true; this.busy = false; this.onRun = () => {}; this.onCode = () => ''; this.load([], ['READY.', '']);
  }
  // From top to bottom: head (pinned), log, the command being written, then notes about it and the rows it returned.
  // kind: 'sql', 'algebra', 'schema' (tables) or 'pick' (one of `letters` letters)
  load(head, log, kind = 'sql', letters = 0) { this.head = head; this.log = log; this.kind = kind; this.letters = 'ABCDE'.slice(0, letters); this.prompt = PROMPT[kind] || `A-${this.letters.at(-1)}> `; this.text = ''; this.pos = 0; this.note(''); }
  note(message, names, rows) {
    this.notes = wrap(message); this.output = []; this.dirty = true; if (!names?.length) return;
    const show = rows.slice(0, 5), room = Math.floor((COLS + 1) / names.length) - 1, w = names.map((n, i) => Math.min(Math.max(n.length, ...show.map(r => r[i].length)), Math.max(room, 3)));
    const cells = r => r.map((c, i) => c.slice(0, w[i]).padEnd(w[i])).join(' ').slice(0, COLS);
    this.output = [cells(names), w.map(n => '-'.repeat(n)).join(' ').slice(0, COLS), ...show.map(cells), ...(rows.length > 5 ? [`... ${rows.length} rows`] : [])];
  }
  // ---- editing: the command stays after a mistake, so only the wrong part needs changing
  edit(text, pos) { if (this.busy || text.length > 600) return; this.text = text; this.pos = Math.max(0, Math.min(text.length, pos)); this.cursor = true; this.dirty = true; }
  type(ch) {
    if (this.kind === 'pick') { ch = ch.toUpperCase(); if (this.letters.includes(ch)) this.edit(ch, 1); return; }
    if (this.kind === 'algebra' && /[\s(]/.test(ch[0])) { const word = /\w+$/.exec(this.text.slice(0, this.pos))?.[0], s = word && symbolFor(word); if (s) this.edit(this.text.slice(0, this.pos - word.length) + s + this.text.slice(this.pos), this.pos - word.length + 1); }      // typing "sigma " writes the symbol
    this.edit(this.text.slice(0, this.pos) + ch + this.text.slice(this.pos), this.pos + ch.length);
  }
  back() { if (this.pos) this.edit(this.text.slice(0, this.pos - 1) + this.text.slice(this.pos), this.pos - 1); }
  wipe(forward) {                                                // Ctrl+Backspace and Ctrl+Delete: the whole word
    const a = this.text.slice(0, this.pos), b = this.text.slice(this.pos);
    if (forward) this.edit(a + b.replace(/^(\n|[^\S\n]*(\w+|[^\w\s]+)?)/, ''), this.pos); else { const left = a.replace(/(\n|(\w+|[^\w\s]+)?[^\S\n]*)$/, ''); this.edit(left + b, left.length); }
  }
  move(key) {
    const { text, pos } = this, start = text.lastIndexOf('\n', pos - 1) + 1, end = (text + '\n').indexOf('\n', pos), col = pos - start;
    if (key === 'Delete') return this.edit(text.slice(0, pos) + text.slice(pos + 1), pos);
    const above = text.lastIndexOf('\n', start - 2) + 1, below = (text + '\n').indexOf('\n', end + 1);
    const to = { ArrowLeft: pos - 1, ArrowRight: pos + 1, Home: start, End: end, ArrowUp: start ? Math.min(above + col, start - 1) : 0, ArrowDown: end < text.length ? Math.min(end + 1 + col, below) : text.length }[key]; this.edit(text, to);
  }
  enter() {
    if (this.busy) return; const secret = this.onCode(this.text); if (secret) { this.edit('', 0); this.note(secret); return; }
    if (this.kind === 'pick') { if (this.text) { this.note(''); this.onRun(this.text); } return; }
    if (!/;\s*$/.test(this.text)) { if (this.text.trim()) this.type('\n'); return; }          // no semicolon yet: carry on, on the next line
    if (this.text.replace(/[;\s]/g, '')) { this.pos = this.text.length; this.note(''); this.onRun(this.text); }
  }
  draw(time) {
    const on = time % 1.06 < 0.62; if (on !== this.cursor) { this.cursor = on; this.dirty = true; }
    if (!this.dirty) return false; this.dirty = false;
    const g = this.g, fold = l => { const out = []; for (let i = 0; i < Math.max(1, l.length); i += COLS) out.push(l.slice(i, i + COLS)); return out; };
    const body = this.log.flatMap(fold), room = ROWS - this.head.length; let at = 0, row = 0, col = 0;
    this.text.split('\n').forEach((line, i) => {                  // every line starts with a prompt of 5 characters
      if (this.pos >= at && this.pos <= at + line.length) { const c = this.pos - at + MORE.length; row = body.length + Math.floor(c / COLS); col = c % COLS; }
      body.push(...fold((i ? MORE : this.prompt) + line)); at += line.length + 1;
    });
    if (row === body.length) body.push(''); body.push(...this.notes);
    let top = Math.max(0, body.length - room); if (row < top) top = row; body.push(...this.output);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.font = SIZE + 'px VT323, Symbols, monospace'; g.textBaseline = 'top'; g.fillStyle = '#fff';
    const cw = g.measureText('M').width, shown = [...this.head, ...body.slice(top, top + room)]; shown.forEach((r, i) => g.fillText(r.replace(/f(?=[fil])/g, 'f\u200c'), LEFT, TOP + i * LINE));
    if (on && !this.busy) {
      const i = this.head.length + row - top, x = LEFT + col * cw, y = TOP + i * LINE; g.fillRect(x, y + 3, cw - 1, SIZE - 8);
      g.fillStyle = '#000'; g.fillText(shown[i][col] || '', x, y);
    }
    return true;
  }
}
