// Answers that are not commands, so they need no database: a letter, or tables written as  WORKS_ON(Essn* FK, Pno* FK, Hours);
// A star marks a column of the primary key, FK a foreign key. -> { ok, why, more }, or null when the engine has to check it. more: not finished, so not a mistake
import { near } from './errors.js';
const low = s => s.toLowerCase(), few = n => n === 1 ? 'one table' : `${n} tables`;

export function read(text) {
  const out = [], rest = text.replace(/([\w#]*)\s*\(([^()]*)\)/g, (_, name, cols) => { out.push({ name, cols }); return ' '; }).replace(/[;,\s]/g, ''); if (rest) return { why: /[()]/.test(rest) ? 'Check the brackets. Each table has one ( and one ).' : `I cannot read "${rest.slice(0, 20)}". Put the columns in brackets.` };
  for (const t of out) {
    t.keys = new Set(); t.links = new Set(); const names = [];
    for (const c of t.cols.split(',')) {
      const m = /^\s*(\*?)\s*([\w#]+)\s*(\*?)\s*(FK)?\s*(\*?)\s*$/i.exec(c); if (!m || /^fk$/i.test(m[2])) return { why: c.trim() ? `I cannot read "${c.trim().slice(0, 24)}". Put a comma between columns.` : `There is an empty place between commas in ${t.name || 'a table'}.` };
      names.push(m[2]); if (m[1] || m[3] || m[5]) t.keys.add(low(m[2])); if (m[4]) t.links.add(low(m[2]));
    }
    t.cols = names; if (new Set(names.map(low)).size < names.length) return { why: `A column is there twice in ${t.name || 'a table'}.` };
  }
  return { tables: out };
}
const has = (t, c) => t.cols.some(x => low(x) === low(c)), label = t => t.name || `(${t.cols.join(', ')})`;
function compare(mine, good, free) {
  const left = [...good];
  for (const t of mine) {
    const g = free ? left.find(g => g.cols.length === t.cols.length && g.cols.every(c => has(t, c))) : good.find(g => low(g.name) === low(t.name));
    if (!g) return free ? `This table does not fit: (${t.cols.join(', ')}). It has a column too many or too few.` : t.name ? `There should be no table called ${t.name}.` + ((k => k ? ` Did you mean ${k}?` : '')(near(t.name, good.map(g => g.name)))) : 'Write a name before each bracket.';
    if (!left.includes(g)) return `${label(t)} is there twice.`; left.splice(left.indexOf(g), 1);
    const extra = t.cols.find(c => !has(g, c)), gone = g.cols.find(c => !has(t, c)), k = extra && near(extra, g.cols.filter(c => !has(t, c)));
    if (extra) return k ? `There is no column ${extra}. Did you mean ${k}?` : `${extra} does not belong in ${label(t)}.` + (t.links.has(low(extra)) ? ' Is the link on the wrong side?' : ''); if (gone) return `A column is missing in ${label(t)}.`;
    if (!t.keys.size) return `${label(t)} has no key. Put a * after each key column.`; if ([...g.keys].some(c => !t.keys.has(c)) || t.keys.size !== g.keys.size) return `The key of ${label(t)} is wrong.`;
    if (free) continue; const fk = g.cols.find(c => g.links.has(low(c)) !== t.links.has(low(c))); if (fk) return g.links.has(low(fk)) ? `${fk} in ${t.name} points to another table. Write FK after it.` : `${fk} in ${t.name} is not a foreign key.`;
  }
  return left.length ? { more: true, why: `Not finished. You wrote ${few(mine.length)}, and it takes ${few(good.length)}. Add the rest.` } : '';
}
export function judge(task, text) {
  if (task.kind === 'pick') { const a = text.trim().toUpperCase(), ok = a === task.answer; return { ok, why: ok ? '' : task.no?.[a] || 'That is not it.' }; }
  if (task.kind !== 'schema') return null;
  const mine = read(text); if (mine.why) return { ok: false, why: mine.why }; if (!mine.tables.length) return { ok: false, why: 'Write a table, like NAME(Key*, Other);' };
  const all = [task.answer, ...(task.or || [])].map(a => compare(mine.tables, read(a).tables, task.free)); if (all.includes('')) return { ok: true, why: '' };
  return typeof all[0] === 'string' ? { ok: false, why: all[0] } : { ok: false, ...all[0] };
}
