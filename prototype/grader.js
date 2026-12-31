// Runs the player's SQL in a real PostgreSQL (PGlite) and compares what it did with what the right answer does.
// It never compares text, so any correct way of writing a command is accepted.
import { plain } from './errors.js';
import { toSQL } from './algebra.js';
const COMPANY = `
CREATE TABLE DEPARTMENT(Dname VARCHAR(15) NOT NULL UNIQUE,Dnumber INT PRIMARY KEY,Mgr_ssn CHAR(9) NOT NULL,Mgr_start_date DATE);
CREATE TABLE EMPLOYEE(Fname VARCHAR(15) NOT NULL,Minit CHAR,Lname VARCHAR(15) NOT NULL,Ssn CHAR(9) PRIMARY KEY,Bdate DATE,Address VARCHAR(30),Sex CHAR,Salary DECIMAL(10,2),Super_ssn CHAR(9),Dno INT NOT NULL);
CREATE TABLE DEPT_LOCATIONS(Dnumber INT NOT NULL,Dlocation VARCHAR(15) NOT NULL,PRIMARY KEY(Dnumber,Dlocation));
CREATE TABLE PROJECT(Pname VARCHAR(15) NOT NULL UNIQUE,Pnumber INT PRIMARY KEY,Plocation VARCHAR(15),Dnum INT NOT NULL);
CREATE TABLE WORKS_ON(Essn CHAR(9) NOT NULL,Pno INT NOT NULL,Hours DECIMAL(3,1),PRIMARY KEY(Essn,Pno));
CREATE TABLE DEPENDENT(Essn CHAR(9) NOT NULL,Dependent_name VARCHAR(15) NOT NULL,Sex CHAR,Bdate DATE,Relationship VARCHAR(8),PRIMARY KEY(Essn,Dependent_name));
INSERT INTO DEPARTMENT VALUES('Research',5,'333445555','1988-05-22'),('Administration',4,'987654321','1995-01-01'),('Headquarters',1,'888665555','1981-06-19');
INSERT INTO EMPLOYEE VALUES
('John','B','Smith','123456789','1965-01-09','731 Fondren, Houston, TX','M',30000,'333445555',5),('Franklin','T','Wong','333445555','1955-12-08','638 Voss, Houston, TX','M',40000,'888665555',5),
('Alicia','J','Zelaya','999887777','1968-01-19','3321 Castle, Spring, TX','F',25000,'987654321',4),('Jennifer','S','Wallace','987654321','1941-06-20','291 Berry, Bellaire, TX','F',43000,'888665555',4),
('Ramesh','K','Narayan','666884444','1962-09-15','975 Fire Oak, Humble, TX','M',38000,'333445555',5),('Joyce','A','English','453453453','1972-07-31','5631 Rice, Houston, TX','F',25000,'333445555',5),
('Ahmad','V','Jabbar','987987987','1969-03-29','980 Dallas, Houston, TX','M',25000,'987654321',4),('James','E','Borg','888665555','1937-11-10','450 Stone, Houston, TX','M',55000,NULL,1);
INSERT INTO DEPT_LOCATIONS VALUES(1,'Houston'),(4,'Stafford'),(5,'Bellaire'),(5,'Sugarland'),(5,'Houston');
INSERT INTO PROJECT VALUES('ProductX',1,'Bellaire',5),('ProductY',2,'Sugarland',5),('ProductZ',3,'Houston',5),('Computerization',10,'Stafford',4),('Reorganization',20,'Houston',1),('Newbenefits',30,'Stafford',4);
INSERT INTO WORKS_ON VALUES('123456789',1,32.5),('123456789',2,7.5),('666884444',3,40),('453453453',1,20),('453453453',2,20),('333445555',2,10),('333445555',3,10),('333445555',10,10),('333445555',20,10),
('999887777',30,30),('999887777',10,10),('987987987',10,35),('987987987',30,5),('987654321',30,20),('987654321',20,15),('888665555',20,NULL);
INSERT INTO DEPENDENT VALUES('333445555','Alice','F','1986-04-05','Daughter'),('333445555','Theodore','M','1983-10-25','Son'),('333445555','Joy','F','1958-05-03','Spouse'),('987654321','Abner','M','1942-02-28','Spouse'),
('123456789','Michael','M','1988-01-04','Son'),('123456789','Alice','F','1988-12-30','Daughter'),('123456789','Elizabeth','F','1967-05-05','Spouse');
ALTER TABLE DEPARTMENT ADD FOREIGN KEY(Mgr_ssn) REFERENCES EMPLOYEE(Ssn);
ALTER TABLE EMPLOYEE ADD FOREIGN KEY(Super_ssn) REFERENCES EMPLOYEE(Ssn), ADD FOREIGN KEY(Dno) REFERENCES DEPARTMENT(Dnumber);
ALTER TABLE DEPT_LOCATIONS ADD FOREIGN KEY(Dnumber) REFERENCES DEPARTMENT(Dnumber);
ALTER TABLE PROJECT ADD FOREIGN KEY(Dnum) REFERENCES DEPARTMENT(Dnumber);
ALTER TABLE WORKS_ON ADD FOREIGN KEY(Essn) REFERENCES EMPLOYEE(Ssn), ADD FOREIGN KEY(Pno) REFERENCES PROJECT(Pnumber);
ALTER TABLE DEPENDENT ADD FOREIGN KEY(Essn) REFERENCES EMPLOYEE(Ssn);`;

// no schemas but an empty `public`, and an owner to give a schema to
const EMPTY = `DO $$ DECLARE s text; BEGIN FOR s IN SELECT nspname FROM pg_namespace WHERE nspname !~ '^(pg_|information_schema$)' LOOP EXECUTE format('DROP SCHEMA %I CASCADE', s); END LOOP;
  IF to_regrole('jsmith') IS NULL THEN CREATE ROLE jsmith; END IF; END $$; CREATE SCHEMA public;`;

const TABLES = [...COMPANY.matchAll(/CREATE TABLE (\w+)/g)].map(x => x[1]), COLUMNS = [...new Set([...COMPANY.matchAll(/(\w+) (?:VARCHAR|INT|CHAR|DATE|DECIMAL)\b/g)].map(x => x[1]))];
const SHAPE = Object.fromEntries([...COMPANY.matchAll(/CREATE TABLE (\w+)\((.*)\);/g)].map(([, t, c]) => [t, [...c.matchAll(/(?:^|,)(\w+) (?:VARCHAR|INT|CHAR|DATE|DECIMAL)/g)].map(x => x[1])]));      // { EMPLOYEE: ['Fname', ...] }
const text = (v, type) => v === null ? 'NULL' : v instanceof Date ? v.toISOString().slice(0, 10) : type === 1700 ? String(Number(v)) : String(v).trimEnd();
const orders = n => n > 3 ? [[...Array(n).keys()]] : n < 2 ? [[0]] : orders(n - 1).flatMap(o => [...Array(n).keys()].map(i => [...o.slice(0, i), n - 1, ...o.slice(i)]));

export class Grader {
  constructor(pg) { this.pg = pg; }
  // A fresh company database, so nothing the player did before can matter.
  // ponytail: a query that never ends would freeze the page; run PGlite in a worker if players ever hit that.
  async attempt(task, sql, also = '') {
    const { pg } = this; await pg.exec('ROLLBACK'); await pg.exec('DISCARD ALL'); await pg.exec(EMPTY + COMPANY + also);
    sql = sql.replace(/\b(AUTHORIZATION\s+)'(\w+)'/i, '$1$2');           // the slides write the owner in quotes, PostgreSQL does not
    if (/\bRECURSIVE\b[^]*\bUNION\s+ALL\b/i.test(sql)) return { error: 'Use UNION, not UNION ALL. With ALL it could repeat for ever.' };
    let names; if (task.kind === 'algebra') { try { ({ sql, names } = toSQL(sql, SHAPE)); } catch (e) { return { error: e.message }; } }
    if (task.table) await pg.exec(`DROP TABLE IF EXISTS ${task.table} CASCADE`);
    const read = r => ({ names: r.fields.map(f => f.name), rows: r.rows.map(row => row.map((v, i) => text(v, r.fields[i].dataTypeID))) }), query = async q => read((await pg.exec(q, { rowMode: 'array' })).at(-1));
    let out; try { out = await query(sql); } catch (e) { return { error: names ? e.code === '42883' ? 'You compare or count text and numbers together. Text needs quotes, numbers do not.' : 'Both sides need the same kind of values.' : plain(e, sql, TABLES, COLUMNS) }; }
    if (names) out.names = names;
    await pg.exec('ROLLBACK');                                   // in case a transaction was left open
    if (task.look) try { const r = await query(task.look); out.state = [r.names, ...r.rows]; } catch { out.state = null; }                                    // it looks for something that was never made
    if (task.table) {
      out.columns = (await query(`SELECT a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid WHERE c.relname = '${task.table.toLowerCase()}' AND c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND a.attnum > 0`)).rows;
      out.probes = []; if (out.columns.length) for (const [q] of task.probes || []) { let r; try { r = JSON.stringify((await query(q)).rows); } catch { r = 'refused'; } out.probes.push(r); }
    }
    return out;
  }
  // -> { ok, why, names, rows }
  async check(task, sql) {
    const mine = await this.attempt(task, sql); if (mine.error) return { ok: false, why: mine.error };
    let why = this.compare(task, mine, await this.model(task));
    if (!why && task.also) { const other = await this.attempt(task, sql, task.also); why = other.error || this.compare(task, other, await this.model(task, task.also)) && 'Right for these rows, but wrong when the data changes. Read the question again.'; }
    return { ok: !why, why: why || '', names: mine.names, rows: mine.rows };
  }
  async model(task, also) { const good = await this.attempt(task, task.answer, also); if (good.error || task.look && !good.state) throw new Error('Broken task: ' + (good.error || task.look)); return good; }
  compare(task, mine, good) { return task.table ? this.table(task, mine, good) : task.look ? !mine.state ? 'It ran, but it did not make what I asked for.' : this.same(mine.state, good.state, true) && 'It ran, but the result is not what I asked for.' : this.result(task, mine, good); }
  same(a, b, any) { const s = x => { const l = x.map(r => JSON.stringify(r)); return (any ? l.sort() : l).join(); }; return s(a) !== s(b); }      // true when they differ
  result(task, mine, good) {
    const n = good.names.length; if (!mine.names.length) return 'That does not show any rows. Use SELECT.';
    if (mine.names.length !== n) return `Show ${n} column${n > 1 ? 's' : ''}, not ${mine.names.length}.`;
    const differs = any => orders(n).every(o => this.same(mine.rows.map(r => o.map(i => r[i])), good.rows, any));
    if (!differs(!task.ordered)) return task.named && !mine.names.includes(task.named.toLowerCase()) ? `Right values. Now name the new column: AS ${task.named}` : '';
    if (mine.rows.length !== good.rows.length) return `You got ${mine.rows.length} row${mine.rows.length === 1 ? '' : 's'}. That is too ${mine.rows.length > good.rows.length ? 'many' : 'few'}.`;
    return differs(true) ? 'Right number of rows, wrong values.' : 'Right rows, wrong order.';
  }
  table(task, mine, good) {
    if (!mine.columns.length) return `There is no table called ${task.table}.`;
    const whole = t => t.replace(/^(big|small)int$/, 'integer'), has = new Map(mine.columns.map(c => [c[0], c]));
    for (const [name, type, full] of good.columns) {
      const c = has.get(name), nice = name[0].toUpperCase() + name.slice(1); if (!c) return `The column ${nice} is missing.`; has.delete(name);
      if (whole(c[1]) !== type) return `${nice} has the wrong type.`; if (full === 'true' && c[2] !== 'true') return `${nice} can still be empty.`;
    }
    if (has.size) return `There is an extra column: ${[...has.keys()][0]}.`;
    const i = good.probes.findIndex((p, k) => p !== mine.probes[k]); return i < 0 ? '' : task.probes[i][1];
  }
}
