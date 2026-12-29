// The text on the glass: a small terminal drawn to a 640x480 canvas. The task stays pinned at the top; the rest scrolls.
export const COLS = 46, ROWS = 15;
const W = 640, H = 480, SIZE = 32, LINE = 29, LEFT = 26, TOP = 24, FIRST = 'SQL> ', MORE = '  -> ';
export function wrap(text) {
  const out = []; let line = '';
  for (const w of text.split(' ').filter(Boolean)) { if (line && (line + ' ' + w).length > COLS) { out.push(line); line = w; } else line += (line && ' ') + w; }
  return line ? [...out, line] : out;
}

export class Terminal {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d');
    this.cursor = true; this.busy = false; this.onRun = () => {}; this.load([], ['READY.', '']);
  }
  load(head, log) { this.head = head; this.log = log; this.lines = []; this.line = ''; this.dirty = true; }        // lines: the earlier lines of an unfinished command
  print(...rows) { this.log = [...this.log, ...rows.flatMap(r => r.length > COLS && !r.includes('  ') ? wrap(r) : [r])].slice(-60); this.dirty = true; }
  table(names, rows) {
    const show = rows.slice(0, 5), room = Math.floor((COLS + 1) / names.length) - 1, w = names.map((n, i) => Math.min(Math.max(n.length, ...show.map(r => r[i].length)), Math.max(room, 3)));
    const cells = r => r.map((c, i) => c.slice(0, w[i]).padEnd(w[i])).join(' ').slice(0, COLS);
    this.print(cells(names), w.map(n => '-'.repeat(n)).join(' ').slice(0, COLS), ...show.map(cells), ...(rows.length > 5 ? [`... ${rows.length} rows`] : []));
  }
  type(ch) { if (this.busy || this.line.length >= 200) return; this.line += ch; this.dirty = true; }
  back() { if (this.busy) return; if (!this.line && this.lines.length) { this.line = this.lines.pop(); this.log.pop(); } else this.line = this.line.slice(0, -1); this.dirty = true; }
  enter() {
    if (this.busy) return; this.log.push((this.lines.length ? MORE : FIRST) + this.line); this.dirty = true;
    if (this.line.trim() || this.lines.length) this.lines.push(this.line); this.line = '';
    const sql = this.lines.join('\n'); if (!/;\s*$/.test(sql)) return;                 // no semicolon yet: carry on, on the next line
    this.lines = []; if (sql.replace(/[;\s]/g, '')) this.onRun(sql);
  }
  draw(time) {
    const on = time % 1.06 < 0.62; if (on !== this.cursor) { this.cursor = on; this.dirty = true; }
    if (!this.dirty) return false; this.dirty = false;
    const g = this.g, body = [];
    for (const l of [...this.log, this.busy ? '' : (this.lines.length ? MORE : FIRST) + this.line + '\u0001']) for (let i = 0; i < Math.max(1, l.length); i += COLS) body.push(l.slice(i, i + COLS));
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.font = SIZE + 'px VT323, monospace'; g.textBaseline = 'top'; g.fillStyle = '#fff';
    const cw = g.measureText('M').width;
    [...this.head, ...body.slice(-(ROWS - this.head.length))].forEach((row, i) => {
      const y = TOP + i * LINE, c = row.indexOf('\u0001'); g.fillText(c < 0 ? row : row.slice(0, c), LEFT, y);
      if (c >= 0 && on) g.fillRect(LEFT + c * cw, y + 3, cw - 2, SIZE - 8);
    });
    return true;
  }
}
