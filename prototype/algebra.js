// Relational algebra: reads an expression like  π Lname (σ Dno=5 (EMPLOYEE))  and turns it into SQL, so the real engine can run it.
// Mistakes are thrown as plain words for the player. Every step keeps its columns as c0, c1, ... plus the names the player knows them by.
export const SYMBOLS = { 'σ': 'sigma', 'π': 'pi', 'ρ': 'rho', '∪': 'union', '∩': 'intersect', '−': 'minus', '×': 'times', '⋈': 'join', '*': 'natural join', '÷': 'divide', 'ℱ': 'group', '⟕': 'left', '⟖': 'right', '⟗': 'full' };
const WORDS = Object.fromEntries(Object.entries(SYMBOLS).filter(([s]) => s !== '*').map(([s, w]) => [w, s]));
const TOTALS = { COUNT: 'COUNT', SUM: 'SUM', AVERAGE: 'AVG', AVG: 'AVG', MAXIMUM: 'MAX', MAX: 'MAX', MINIMUM: 'MIN', MIN: 'MIN' }, COMPARE = { '≠': '<>', '!=': '<>', '≤': '<=', '≥': '>=' };
const SETS = { '∪': 'UNION', '∩': 'INTERSECT', '−': 'EXCEPT' }, OUTER = { '⟕': 'LEFT', '⟖': 'RIGHT', '⟗': 'FULL' };
const SIGMA = 'σ needs a condition, then a table in brackets, like σ Dno=5 (EMPLOYEE)';
const stop = why => { throw new Error(why); }, low = s => s.toLowerCase();
// a word that was typed turns into its symbol
export const symbolFor = word => WORDS[low(word)];

function tokens(text) {
  text = text.replace(/[‘’]/g, "'").replace(/∗/g, '*').replace(/<-/g, '←'); const big = /\b\d+(?:,\d{3})+\b/.exec(text.replace(/'[^']*'/g, '')); if (big) stop(`Write ${big[0].replace(/,/g, '')} and not ${big[0]}.`);
  const out = [];
  for (const m of text.matchAll(/'(?:[^']|'')*'|\d+(?:\.\d+)?|\w+|<=|>=|<>|!=|[^\s]/g)) { const s = WORDS[low(m[0])] || (m[0] === '-' ? '−' : m[0]); out.push({ s, kind: s[0] === "'" ? 'text' : /^\d/.test(s) ? 'number' : /^\w/.test(s) ? 'name' : 'mark' }); }
  if (out.some(t => t.s === "'")) stop('A quote is not closed. Text needs a quote on both sides.');
  while (out.at(-1)?.s === ';') out.pop(); return out;
}

// text -> { sql, names }.  tables: { EMPLOYEE: ['Fname', ...], ... }
export function toSQL(text, tables) {
  const steps = {}, columnNames = Object.values(tables).flat().map(low);         // steps: results that got a name with ←
  const t = tokens(text); let i = 0;
  const at = (s, k = 0) => t[i + k]?.s === s, is = (kind, k = 0) => t[i + k]?.kind === kind, near = () => t[i] ? `at ${t[i].s}` : 'at the end', up = (k = 0) => t[i + k]?.s.toUpperCase();
  const need = (s, why) => at(s) ? i++ : stop(why || `Expected ${s} ${near()}.`), name = what => is('name') ? t[i++].s : stop(`Expected ${what} ${near()}.`);
  const closing = k => { let n = 0; for (let j = k; j < t.length; j++) { n += (t[j].s === '(') - (t[j].s === ')'); if (!n) return j; } return stop('A bracket is not closed. Add )'); };

  // ---- columns
  const find = (cols, ref, prefer) => {                          // -> place in cols. prefer: [from, to], the half to look in when both halves have it
    let hits = cols.map((c, k) => k).filter(k => low(cols[k].name) === low(ref.name) && (!ref.table || cols[k].tables.includes(low(ref.table))));
    if (hits.length > 1 && prefer) { const h = hits.filter(k => k >= prefer[0] && k < prefer[1]); if (h.length === 1) hits = h; }
    if (hits.length > 1) stop(`${ref.name} is there twice. Say which one, like ${cols[hits[0]].tables[0]?.toUpperCase() || 'R'}.${ref.name}`);
    return hits.length ? hits[0] : stop(`There is no column ${ref.table ? ref.table + '.' : ''}${ref.name} at this step.`);
  };
  const column = () => { const a = name('a column'); if (!at('.')) return { name: a }; i++; return { table: a, name: name('a column') }; };
  const columns = () => { if (at('(')) stop('Write the list without brackets. Only the table goes in brackets.'); const out = [column()]; while (at(',')) { i++; out.push(column()); } if (is('name') && !Object.keys(tables).some(k => low(k) === low(t[i].s))) stop(`Put a comma between ${out.at(-1).name} and ${t[i].s}.`); return out; };

  // ---- conditions. pick(k) writes column number k
  const condition = (cols, pick, split) => {
    const side = first => split === undefined ? undefined : first ? [0, split] : [split, cols.length];
    const value = first => { if (is('text') || is('number')) return t[i++].s; if (!is('name')) stop(`Expected a column or a value ${near()}.`); const from = i, ref = column();
      try { return pick(find(cols, ref, side(first))); } catch (e) { if (!first && !ref.table && /^There is no/.test(e.message)) stop(`There is no column ${t[from].s}. If it is text, it needs quotes: '${t[from].s}'`); throw e; } };
    const test = () => {
      if (up() === 'NOT') { i++; return `NOT ${test()}`; } if (at('(')) { i++; const c = or(); need(')'); return `(${c})`; }
      const a = value(true), op = t[i]?.s; if (!['=', '<', '>', '<=', '>=', '<>', ...Object.keys(COMPARE)].includes(op)) stop(`Expected =, < or > ${near()}.`); i++; return `${a} ${COMPARE[op] || op} ${value(false)}`;
    };
    const and = () => { const p = [test()]; while (up() === 'AND') { i++; p.push(test()); } return p.join(' AND '); }, or = () => { const p = [and()]; while (up() === 'OR') { i++; p.push(and()); } return p.length > 1 ? `(${p.join(' OR ')})` : p[0]; };
    return or();
  };

  // ---- one table, or an operation on one table
  const operand = what => at('(') || is('name') || is('mark') && 'σπρℱ'.includes(t[i].s) ? one() : stop(`${what} needs a table after it, in brackets.`);
  function one() {
    if (at('(')) { i++; const r = whole(); need(')', at(')') ? '' : t[i] ? `Something is wrong ${near()}.` : 'A bracket is not closed. Add )'); return r; }
    if (at('σ')) {                                               // the condition comes first, but its columns are in the table after it
      const from = ++i; if (!t[i]) stop(SIGMA); skip(); if (!t[i]) stop(SIGMA); const r = operand('σ'), after = i; i = from; const c = condition(r.cols, k => `t.c${k}`); i = after; return { cols: r.cols, sql: `SELECT * FROM (${r.sql}) t WHERE ${c}` };
    }
    if (at('π')) { i++; const refs = columns(), r = operand('π'), k = refs.map(c => find(r.cols, c)); return { cols: k.map(x => r.cols[x]), sql: `SELECT DISTINCT ${k.map((x, n) => `t.c${x} AS c${n}`).join(', ')} FROM (${r.sql}) t` }; }
    if (at('ρ')) {
      i++; let table, names; if (is('name')) table = t[i++].s;
      if (at('(')) { const next = t[closing(i) + 1]; if (next && (next.s === '(' || next.kind === 'name' || 'σπρ'.includes(next.s))) { i++; names = [name('a new column name')]; while (at(',')) { i++; names.push(name('a new column name')); } need(')'); } }
      if (names === undefined && table && columnNames.includes(low(table)) && t[i]) { const r = operand('ρ'); if (r.cols.length === 1) return { sql: r.sql, cols: [{ name: table, tables: r.cols[0].tables }] }; stop(`Put new column names in brackets, like ρ (${table})`); }      // slide 67 writes ρ Ssn for a new column name
      if (!table && !names) stop('ρ needs a new name, like ρ S (EMPLOYEE)'); const r = operand('ρ'); if (names && names.length !== r.cols.length) stop(`ρ gives ${names.length} column name${names.length > 1 ? 's' : ''}, but the table has ${r.cols.length} columns.`);
      return { sql: r.sql, cols: r.cols.map((c, k) => ({ name: names ? names[k] : c.name, tables: table ? [low(table)] : c.tables })) };
    }
    let groups = null; if (at('ℱ')) groups = []; else { let j = i; while (t[j]?.kind === 'name' || t[j]?.s === ',' || t[j]?.s === '.') j++; if (j > i && t[j]?.s === 'ℱ') { groups = columns(); if (!at('ℱ')) stop('Put a comma between the group columns.'); } }
    if (groups) {
      i++; const totals = []; do { if (totals.length) i++; const f = TOTALS[up()]; if (!f && is('name') && TOTALS[up(1)]) stop(`The group column goes before ℱ, like ${t[i].s} ℱ ${up(1)}`); if (!f) stop(`Expected COUNT, SUM, AVERAGE, MAXIMUM or MINIMUM ${near()}.`); i++; const b = at('(') && is('name', 1) && at(')', 2); if (b) i++; totals.push({ f, ref: at('*') ? (i++, null) : column() }); if (b) i++; } while (at(','));
      const r = operand('ℱ'), g = groups.map(c => find(r.cols, c)), a = totals.map(x => x.ref ? `${x.f}(t.c${find(r.cols, x.ref)})` : x.f === 'COUNT' ? 'COUNT(*)' : stop(`${x.f} needs a column.`));
      return { cols: [...g.map(k => r.cols[k]), ...totals.map(x => ({ name: `${x.f}_${x.ref?.name || 'all'}`, tables: [] }))], sql: `SELECT ${[...g.map(k => 't.c' + k), ...a].map((x, n) => `${x} AS c${n}`).join(', ')} FROM (${r.sql}) t${g.length ? ` GROUP BY ${g.map(k => 't.c' + k).join(', ')}` : ''}` };
    }
    if (up() === 'SELECT') stop('This is algebra, not SQL. Start with π, σ or a table name.'); if (TOTALS[up()]) stop(`Write ℱ before ${up()}, like ℱ ${up()} Salary (EMPLOYEE)`);
    if (steps[up()?.toLowerCase()]) return steps[low(t[i++].s)]; if (at('←')) stop('Write a name before ←, like D5 ← σ Dno=5 (EMPLOYEE)');
    const n = name('a table'), real = Object.keys(tables).find(k => low(k) === low(n)); if (!real) stop(`There is no table called ${n}.`);
    return { cols: tables[real].map(c => ({ name: c, tables: [low(real)] })), sql: `SELECT ${tables[real].map((c, k) => `${c} AS c${k}`).join(', ')} FROM ${real}` };
  }
  // steps over a condition without looking at its columns
  function skip() {
    if (t.slice(i, i + 3).some(x => x.s === '"')) stop("Text goes in single quotes, like 'Smith'."); if (at('=', 1) && at('=', 2)) stop('Use one = sign.');
    if (up() === 'NOT') { i++; return skip(); }
    if (at('(')) i = closing(i) + 1; else { const v = () => { if (!is('text') && !is('number') && !is('name')) stop(`The condition of σ is not complete ${near()}.`); i++; if (at('.')) i += 2; }; v(); if (!/^(<=|>=|<>|!=|[=<>≠≤≥])$/.test(t[i]?.s)) stop(`Expected =, < or > ${near()}.`); i++; v(); }
    if (up() === 'AND' || up() === 'OR') { i++; skip(); }
  }

  // ---- two tables
  const both = (a, b) => [...a.cols, ...b.cols], halves = (a, b) => `${a.cols.map((c, k) => `l.c${k} AS c${k}`).concat(b.cols.map((c, k) => `r.c${k} AS c${a.cols.length + k}`)).join(', ')}`;
  function product() {
    let a = one();
    while (t[i] && ['×', '⋈', '*', '÷', ...Object.keys(OUTER)].includes(t[i].s)) {
      const op = t[i++].s;
      if (op === '×') { const b = operand('×'); a = { cols: both(a, b), sql: `SELECT ${halves(a, b)} FROM (${a.sql}) l CROSS JOIN (${b.sql}) r` }; continue; }
      if (op === '*') {
        const b = operand('*'), shared = b.cols.map((c, k) => [a.cols.findIndex(x => low(x.name) === low(c.name)), k]).filter(([x]) => x >= 0), rest = b.cols.map((c, k) => k).filter(k => !shared.some(([, y]) => y === k));
        if (!shared.length) stop('* joins columns with the same name, and these two tables have none.');
        a = { cols: [...a.cols.map((c, x) => { const s = shared.find(p => p[0] === x); return s ? { name: c.name, tables: [...c.tables, ...b.cols[s[1]].tables] } : c; }), ...rest.map(k => b.cols[k])], sql: `SELECT ${[...a.cols.map((c, k) => 'l.c' + k), ...rest.map(k => 'r.c' + k)].map((x, n) => `${x} AS c${n}`).join(', ')} FROM (${a.sql}) l JOIN (${b.sql}) r ON ${shared.map(([x, y]) => `l.c${x} = r.c${y}`).join(' AND ')}` }; continue;
      }
      if (op === '÷') {
        const b = operand('÷'), x = b.cols.map(c => a.cols.some(k => low(k.name) === low(c.name)) ? find(a.cols, { name: c.name }) : stop(`÷ needs the same name on both sides. Rename ${c.name} with ρ.`)), y = a.cols.map((c, k) => k).filter(k => !x.includes(k)); if (!y.length) stop('÷ needs a left table with more columns than the right one.');
        a = { cols: y.map(k => a.cols[k]), sql: `SELECT DISTINCT ${y.map((k, n) => `l.c${k} AS c${n}`).join(', ')} FROM (${a.sql}) l WHERE NOT EXISTS (SELECT 1 FROM (${b.sql}) r WHERE NOT EXISTS (SELECT 1 FROM (${a.sql}) m WHERE ${[...y.map(k => `m.c${k} = l.c${k}`), ...x.map((k, n) => `m.c${k} = r.c${n}`)].join(' AND ')}))` }; continue;
      }
      const from = i, plain = `${op} needs a condition, like R ${op} A=B S.` + (op === '⋈' ? ' For equal names use *.' : ''); if (!t[i] || is('name') && (!t[i + 1] || at(')', 1))) stop(plain); skip(); if (!t[i]) stop(plain); const b = operand(op), after = i, n = a.cols.length; i = from; const c = condition(both(a, b), k => k < n ? 'l.c' + k : 'r.c' + (k - n), n); i = after;
      a = { cols: both(a, b), sql: `SELECT ${halves(a, b)} FROM (${a.sql}) l ${OUTER[op] || ''} JOIN (${b.sql}) r ON ${c}` };
    }
    return a;
  }
  function whole() {
    let a = product();
    while (SETS[t[i]?.s]) { const op = t[i++].s; if (!t[i]) stop(`${op} needs a table on both sides.`); const b = product(); if (a.cols.length !== b.cols.length) stop(`Both sides of ${op} need the same number of columns. Yours have ${a.cols.length} and ${b.cols.length}.`); a = { cols: a.cols, sql: `SELECT * FROM (${a.sql}) l ${SETS[op]} SELECT * FROM (${b.sql}) r` }; }
    return a;
  }
  if (!t.length) stop('Write an expression first.'); // the step form: NAME ← expression, one after another. The last step is the answer. NAME(A, B) ← also gives the columns new names
  const step = () => is('name') && (at('←', 1) || at('(', 1) && t[closing(i + 1) + 1]?.s === '←'); let r;
  do {
    while (at(';')) i++; const as = step() ? { name: t[i++].s } : null; if (as) { if (at('(')) { i++; as.cols = columns().map(c => c.name); need(')'); } i++; if (!t[i]) stop(`Write an expression after ${as.name} ←`); }
    r = whole(); if (as) { if (as.cols && as.cols.length !== r.cols.length) stop(`${as.name} has ${as.cols.length} column names, but the result has ${r.cols.length} columns.`); r = steps[low(as.name)] = { sql: r.sql, cols: r.cols.map((c, k) => ({ name: as.cols ? as.cols[k] : c.name, tables: [low(as.name)] })) }; }
    if (as && t[i] && !at(')')) continue; if (!step()) break;
  } while (true);
  if (at('σ') || at('π') || at('ρ')) stop(`${t[i].s} goes before its table, like σ Dno=5 (EMPLOYEE)`); if (up() === 'OR' || up() === 'AND') stop(`${up()} is only for conditions. Between two tables use ${up() === 'OR' ? '∪' : '∩'}.`);
  if (t[i]) stop(at(')') ? 'There is one ) too many.' : `Something is missing or wrong ${near()}.`);
  return { sql: r.sql, names: r.cols.map(c => c.name) };
}
