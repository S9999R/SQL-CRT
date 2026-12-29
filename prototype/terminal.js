// The text on the glass: a small terminal drawn to a 640x480 canvas.
export const COLS = 46, ROWS = 15;
const W = 640, H = 480, SIZE = 32, LINE = 29, LEFT = 26, TOP = 24;
const PROMPT = 'SQL> ';

export class Terminal {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d'); this.line = ''; this.dirty = true; this.cursor = true;
    this.log = ['SQL-CRT                          LOOK TEST', '-'.repeat(41), '', 'CREATE TABLE DEPARTMENT', '( Dname    VARCHAR(15)  NOT NULL,', '  Dnumber  INT          NOT NULL,', '  PRIMARY KEY (Dnumber) );', '', 'Type anything:'];
  }
  type(ch) { if (this.line.length < 200) this.line += ch; this.dirty = true; }
  back() { this.line = this.line.slice(0, -1); this.dirty = true; }
  enter() {
    this.log.push(PROMPT + this.line); if (this.line.trim()) this.log.push('Look test only. Not checked yet.');
    this.line = ''; this.log = this.log.slice(-60); this.dirty = true;
  }
  draw(time) {
    const on = time % 1.06 < 0.62; if (on !== this.cursor) { this.cursor = on; this.dirty = true; }
    if (!this.dirty) return false; this.dirty = false;
    const g = this.g, rows = [];
    for (const l of [...this.log, PROMPT + this.line + '\u0001']) for (let i = 0; i < Math.max(1, l.length); i += COLS) rows.push(l.slice(i, i + COLS));
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.font = SIZE + 'px VT323, monospace'; g.textBaseline = 'top'; g.fillStyle = '#fff';
    const cw = g.measureText('M').width;
    rows.slice(-ROWS).forEach((row, i) => {
      const y = TOP + i * LINE, c = row.indexOf('\u0001'); g.fillText(c < 0 ? row : row.slice(0, c), LEFT, y);
      if (c >= 0 && on) g.fillRect(LEFT + c * cw, y + 3, cw - 2, SIZE - 8);
    });
    return true;
  }
}
