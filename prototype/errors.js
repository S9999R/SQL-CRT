// Turns PostgreSQL's error messages into plain words that say what to change. Unknown ones are passed on as they are.
const TYPES = 'INT INTEGER CHAR CHARACTER VARCHAR DATE DECIMAL NUMERIC BOOLEAN TIMESTAMP INTERVAL'.split(' ');
const WORDS = [...TYPES, ...'SELECT DISTINCT FROM WHERE AND NOT NULL LIKE BETWEEN ORDER GROUP HAVING ASC DESC UNION INTERSECT EXCEPT JOIN INNER CREATE TABLE PRIMARY FOREIGN KEY REFERENCES UNIQUE CHECK DEFAULT CASCADE DELETE UPDATE SET INSERT INTO VALUES EXISTS CASE WHEN THEN ELSE END WITH RECURSIVE VIEW ALTER DROP COLUMN LEFT RIGHT FULL OUTER NATURAL ON ALL AS DOMAIN SCHEMA AUTHORIZATION'.split(' ')];
const CLAUSES = ['FROM', 'WHERE', 'ORDER', 'GROUP', 'UNION'];

function distance(a, b) {                                        // letters to change, add, drop or swap to turn a into b
  const d = [...Array(a.length + 1).keys()].map(i => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
export function near(word, list) {
  const w = word.toUpperCase(); if (w.length < 3) return; const best = list.map(k => [distance(w, k.toUpperCase()), k]).sort((a, b) => a[0] - b[0])[0];
  return best?.[0] && best[0] <= (w.length > 5 ? 2 : 1) ? best[1] : undefined;
}

// e: the error; tables and columns: the names that exist in the company database
export function plain(e, sql, tables, columns) {
  const m = e.message, named = /"([^"]*)"/.exec(m)?.[1] || '', t = [...sql.matchAll(/'(?:[^']|'')*'|"[^"]*"|\w+|=>|=<|==|<=|>=|<>|!=|[^\s]/g)].map(x => ({ s: x[0], up: x[0].toUpperCase(), at: x.index }));
  while (t.at(-1)?.s === ';') t.pop();
  const found = t.findIndex(x => x.at >= e.position - 1), i = found < 0 ? t.length : found, here = t[i], prev = t[i - 1], next = t[i + 1], first = t[0]?.up, has = w => t.some(x => x.up === w), before = w => t.slice(0, i).some(x => x.up === w);
  const known = [...WORDS, ...tables, ...columns].map(w => w.toUpperCase()), typo = x => { const k = x && /^\w+$/.test(x.s) && !known.includes(x.up) && near(x.s, WORDS); return k && `Check the word "${x.s}". Did you mean ${k}?`; };
  const flipped = t.find(x => ['=>', '=<', '=='].includes(x.s)); if (flipped && ['42601', '42883'].includes(e.code)) return `Write ${{ '=>': '>=', '=<': '<=', '==': '=' }[flipped.s]} and not ${flipped.s}`;

  if (m.startsWith('unterminated quoted')) return `A quote is not closed. Text needs a ${sql[e.position - 1] === '"' ? "single quote (')" : "quote (')"} on both sides.`;
  if (m.startsWith('syntax error')) {
    if (prev?.up === 'LIKE' && here && here.s[0] !== "'") return "Text needs quotes: LIKE '%a%'";
    if (['=', '<>', '!='].includes(t[i - 2]?.s) && /^[a-z]\w*$/i.test(prev.s) && !known.includes(prev.up)) return `Text needs quotes, like '${prev.s}'`;
    const wrong = typo(here) || typo(prev) || prev?.s === '(' && typo(t[i - 2]); if (wrong) return wrong;
    const two = `${prev?.up} ${here?.up}`, cases = t.slice(0, i).reduce((n, x) => n + (x.up === 'CASE') - (x.up === 'END'), 0), outer = ['LEFT', 'RIGHT', 'FULL'];
    if (two === 'END CASE') return 'CASE closes with END only.';
    if (cases > 0) return !here ? 'CASE is not closed. Add END after the last value.' : here.s === ',' ? 'No commas between the WHEN lines of CASE.' : here.up === 'THEN' && !before('WHEN') ? 'Write WHEN after CASE.' : t.slice(0, i).findLastIndex(x => x.up === 'WHEN') > t.slice(0, i).findLastIndex(x => ['THEN', 'ELSE'].includes(x.up)) ? 'Write THEN between the test and the value.' : `The mistake is in CASE, at ${here.s}. Each line is WHEN test THEN value.`;
    if (first === 'WITH' || first === 'CREATE' && t[1]?.up === 'VIEW') {
      if (first === 'CREATE' && (i === 2 || !t[2])) return 'Write CREATE VIEW, then a name, then AS.'; if (first === 'CREATE' && !before('AS') && ['SELECT', '('].includes(here?.up)) return 'Write AS before the SELECT.';
      if (first === 'WITH' && !before('SELECT')) return 'Write WITH name (column) AS (SELECT ...), then your own SELECT.';
    }
    if (first === 'ALTER') {
      if (t[1]?.up !== 'TABLE') return 'Write ALTER TABLE, then the table name.'; if (here?.up === 'MODIFY') return 'Write ALTER COLUMN, not MODIFY.'; if (!here && has('ADD')) return 'Give the new column a type, like VARCHAR(12).';
      if (two === 'DEFAULT =') return 'No = after SET DEFAULT. Write the value.'; if (here?.up === 'DEFAULT' && prev?.up !== 'SET') return 'Write SET DEFAULT, then the value.';
    }
    if (first === 'DROP' && i === 1) return 'Write DROP TABLE, then the table name.'; if (first === 'CREATE' && i === 1) return 'Write CREATE TABLE, CREATE VIEW, CREATE DOMAIN or CREATE SCHEMA, then the name.'; if (first === 'CREATE' && t[1]?.up === 'SCHEMA' && !has('AUTHORIZATION')) return 'Write AUTHORIZATION before the owner.';
    if (here?.up === 'SELECT' && ['IN', 'ALL', 'ANY', 'SOME', 'EXISTS', '='].includes(prev?.up)) return 'Put brackets around the inner query.';
    if (here?.up === 'EXISTS') return 'Write no column before EXISTS: WHERE EXISTS (SELECT ...)'; if (two === 'NOT NULL' || here?.up === 'NULL' && ['=', '<>', '!='].includes(prev?.s)) return 'Write IS NULL or IS NOT NULL.';
    if (prev?.up === 'IN' && here && here.s !== '(') return `Write IN (SELECT ...), not IN ${here.s}.`;
    if (here?.up === 'JOIN' && !before('FROM')) return 'JOIN comes after FROM and the first table.'; if (prev?.up === 'OUTER' || here?.up === 'OUTER' || outer.includes(prev?.up)) return 'Write LEFT OUTER JOIN, RIGHT OUTER JOIN or FULL OUTER JOIN.';
    if (here?.up === 'ON' && before('NATURAL')) return 'NATURAL JOIN takes no ON.';
    if (before('JOIN') && !before('NATURAL') && !t.slice(t.slice(0, i).findLastIndex(x => x.up === 'JOIN'), i).some(x => x.up === 'ON') && (!here || [...CLAUSES, ')'].includes(here.up))) return `After JOIN and the table write ON and the condition${here?.up === 'WHERE' ? ', not WHERE' : ''}.`;
    if (['WHERE', 'GROUP', 'HAVING'].includes(here?.up) && (before('GROUP') || before('HAVING')) && prev?.up !== 'GROUP') return 'The order is WHERE, then GROUP BY, then HAVING, then ORDER BY.';
    if (here?.s === ',' && before('WHERE') && t.slice(i).some(x => x.up === 'IN') && !before('GROUP')) return 'Put both columns in brackets, like (Pno, Hours) IN';
    const depth = t.slice(0, i).reduce((n, x) => n + (x.s === '(') - (x.s === ')'), 0);
    if (first === 'CREATE' && t[1]?.up === 'TABLE' && i === 3) return 'Put ( after the table name.';
    if (first === 'INSERT' && t[1]?.up !== 'INTO') return 'Write INSERT INTO, then the table name.';
    if (first === 'INSERT' && !has('VALUES') && !has('SELECT')) return 'Write VALUES before the new values.';
    if (first === 'DELETE' && t[1]?.up !== 'FROM') return 'Write DELETE FROM, then the table name.';
    if (first === 'UPDATE' && !has('SET')) return 'Write SET after the table name.';
    if (!here) return depth > 0 ? 'A bracket is not closed. Add )' : `The command stops too early. Something is missing after ${prev ? prev.s : 'the start'}.`;
    if (here.s === ')' && depth <= 0) return 'There is one ) too many.';
    if (here.up === 'FROM' && depth > 0 && prev?.up !== '(') return 'A bracket is not closed before FROM. Add )';
    if (!i) return 'Start with a command word, like SELECT or CREATE TABLE.';
    if (next?.up === 'NULL') return 'Write NOT NULL.';
    if (prev?.s === ',' && (here.s === ')' || CLAUSES.includes(here.up))) return `Remove the comma before ${here.up}`;
    if (first === 'CREATE') {
      const open = t.slice(0, i).findLastIndex(x => x.s === '(');
      if (prev?.s === ')' && t[open - 1]?.up === 'KEY' && t[open - 2]?.up === 'FOREIGN') return here.s === ',' ? `Remove the comma after FOREIGN KEY (${t[open + 1].s}). REFERENCES belongs to the same rule.` : `After FOREIGN KEY (${t[open + 1].s}) write REFERENCES and the other table.`;
      if (here.up === 'FOREIGN') return 'Put a comma before FOREIGN KEY. It is a new line in the list.';
      if (/^\d/.test(here.s) && TYPES.includes(prev?.up)) return `Put the length in brackets: ${prev.up}(${here.s})`;
      if (/^\w+$/.test(here.s) && TYPES.includes(next?.up) && prev?.s !== ',') return `Put a comma before ${here.s}.`;
    }
    if (['ORDER', 'GROUP'].includes(prev?.up)) return `Write ${prev.up} BY.`;
    if (here.s === ',' && t.slice(Math.max(0, i - 2), i).some(x => x.up === 'BETWEEN')) return 'Write BETWEEN the low value AND the high value, with no comma.';
    if (here.up === 'DISTINCT') return 'DISTINCT goes right after SELECT.';
    if (here.up === 'WHERE' && before('ORDER')) return 'WHERE goes before ORDER BY.';
    if (CLAUSES.includes(prev?.up)) return `Something is missing after ${prev.up}.`;
    if (first === 'SELECT' && !before('FROM') && /^\w+$/.test(here.s) && !WORDS.includes(here.up) && /^\w+$/.test(prev?.s)) return 'Put a comma between the column names.';
    return `The mistake is at ${here.s} or just before it.`;
  }
  const like = list => { const k = near(named, list); return k ? ` Did you mean ${k}?` : ''; };
  switch (e.code) {
    case '42601': case '42804':
      if (m.startsWith('subquery')) return /too many/.test(m) ? 'The inner query shows too many columns. Show only what you compare.' : 'The inner query must show as many columns as the brackets hold.';
      if (/more column names than/.test(m)) return 'You named more view columns than the SELECT shows.'; if (/argument of/.test(m)) return `${/argument of (\w+)/.exec(m)[1]} needs a condition that is true or false.`; if (/CASE types/.test(m)) return 'All values of CASE need the same type.';
      if (/UNION|INTERSECT|EXCEPT/.test(m)) return `Both sides of ${/UNION|INTERSECT|EXCEPT/.exec(m)[0]} need the same ${e.code === '42601' ? 'number of columns' : 'kind of columns'}.`;
      if (m.startsWith('INSERT has more')) return /more expressions/.test(m) ? 'You gave more values than there are columns.' : 'You gave fewer values than columns.';
      if (/foreign key/.test(m)) return 'Both columns of a FOREIGN KEY need the same type.'; break;
    case '42704': if (m.startsWith('role')) return `There is no owner called ${named}. Check the name.`; if (m.startsWith('type')) return typo(here) || typo(prev) || (TYPES.includes(prev?.up) ? `Write the column name first, then its type: ${here.s} ${prev.up}` : `There is no type called ${here?.s || named}.`); break;
    case '42P01': return m.startsWith('missing FROM') ? `You use ${named}, but it is not in FROM.` : `There is no table called ${named}.` + like(tables);
    case '42703': {
      if (/ key |foreign key/.test(m)) return `The key uses ${named}, but the table has no column with that name.`;
      const value = ['=', '<', '>', '<=', '>=', '<>', '!=', 'LIKE', '(', ','].includes(prev?.up), col = /column "?(?:\w+\.)?(\w+)"?/.exec(m)[1], shown = here?.up === col.toUpperCase() ? here.s : col, real = columns.find(c => c.toLowerCase() === col.toLowerCase());
      if (here?.s[0] === '"') return `Use single quotes for text: '${here.s.slice(1, -1)}'`;
      if (first === 'SELECT' && !has('FROM')) return 'FROM is missing. Say which table to read.';
      if (real) return `${real} is not in the table you use here.`;
      if (/^(count|sum|avg|max|min)$/i.test(col)) return `Write ${col.toUpperCase()} with brackets, like ${col.toUpperCase()}(${/count/i.test(col) ? '*' : 'Salary'}).`;
      if (before('HAVING') && t.some((x, j) => x.up === col.toUpperCase() && t[j - 1]?.up === 'AS')) return 'HAVING cannot use the new name. Write the function again, like COUNT(*).';
      const k = near(col, columns), word = typo(here); if (k) return `There is no column called ${shown}. Did you mean ${k}?`; if (word) return word;
      return value && (first === 'INSERT' || !['(', ','].includes(prev.up)) ? `Text needs quotes: '${here.s}'` : `There is no column called ${shown}.`;
    }
    case '42803': return /not allowed in/.test(m) ? 'COUNT, SUM and AVG cannot go in WHERE or ON. Use HAVING.' : /nested/.test(m) ? 'You cannot put COUNT, SUM or MAX inside another one.' : (c => `${c} is not in GROUP BY. Add it there, or remove it here.`)(columns.find(c => c.toLowerCase() === named.split('.').pop()) || named);
    case '21000': return 'The inner query gives many rows. Use IN, ANY or ALL, not only = or >.';
    case '2BP01': return 'Something else uses it. Add CASCADE to remove that too.';
    case '42702': { const c = columns.find(c => c.toLowerCase() === named) || named; return `More than one table has ${c}. Say which one, like E.${c}`; }
    case '42883': { const f = /function (\w+)/.exec(m)?.[1]?.toUpperCase(); if (f === 'COUNT') return 'COUNT takes one column or *.'; if (['SUM', 'AVG'].includes(f)) return `${f} works on a column with numbers.`; } return m.startsWith('operator') ? 'You compare text with a number. Text needs quotes, numbers do not.' : `There is no function called ${/function (\w+)/.exec(m)?.[1]}.`;
    case '22P02': case '22007': case '22008': return /date/.test(m) || e.code === '22008' ? "A date looks like '1990-12-31'." : `"${named}" is text, but that column holds a number.`;
    case '22001': return 'That text is too long for the column.';
    case '23502': return `The column ${columns.find(c => c.toLowerCase() === named) || named} cannot be empty.`;
    case '23503': return m.startsWith('insert') ? 'That points to a row that does not exist in the other table.' : 'Another table still uses that row.';
    case '23505': return 'That value is already there, and it cannot repeat.';
    case '23514': return 'That value breaks a CHECK rule.';
    case '42P07': return `The table ${named} already exists. Check the name you were asked for.`;
    case '42701': return `The column ${named} is there twice.`;
    case '42P16': if (/multiple primary/.test(m)) return 'A table has only one PRIMARY KEY. For two columns, write PRIMARY KEY (A, B).'; break;
    case '42830': return 'REFERENCES must point to a PRIMARY KEY or UNIQUE column.';
  }
  return m;
}
