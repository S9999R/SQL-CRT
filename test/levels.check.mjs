// Checks every task: right answers pass, wrong ones do not, and it all fits on the screen. Run: node test/levels.check.mjs [chapter number]
import assert from 'assert/strict'; import { PGlite } from '../prototype/vendor/pglite/index.js'; import { Grader } from '../prototype/grader.js'; import { CHAPTERS } from '../prototype/levels.js'; import { judge } from '../prototype/answers.js'; import { COLS, sheet, wrap } from '../prototype/terminal.js';
const g = new Grader(new PGlite()), only = process.argv[2], levels = CHAPTERS[0].levels, L = (n, kind, i = 0) => levels[n - 1][kind][i];
const check = async (t, a) => judge(t, a) || await g.check(t, a);
const ok = async (t, sql) => { const r = await check(t, sql); assert.ok(r.ok, `${sql}\n  refused: ${r.why}`); }, no = async (t, sql, why) => { const r = await check(t, sql); assert.ok(!r.ok, 'accepted: ' + sql); assert.match(r.why, why); };
for (const c of CHAPTERS) if (!only || c.name === 'Chapter ' + only) {
  for (const l of c.levels) if (l.show) {
    const at = `${c.name}, ${l.name}: `; assert.ok(l.show.split('\n').length <= 10 && l.show.split('\n').every(x => x.length <= COLS), at + 'the example does not fit the screen');
    assert.ok(l.explain.length && l.explain.every(x => x.length <= 190) && l.hint.length <= 190, at + 'Jake says too much at once'); assert.ok(l.practice.length && l.test.length, at + 'needs practice and test');
    for (const t of [...l.practice, ...l.test]) {
      assert.ok(sheet(t).length <= (t.kind ? 10 : 8), at + 'the question is too long: ' + t.ask); await ok(t, t.answer + (t.kind === 'pick' ? '' : ';')); for (const a of t.or || []) await ok(t, a + ';'); await no(t, 'SELECT 1;', /./);
      if (t.kind === 'pick') t.pick.forEach((_, i) => { const a = 'ABCDE'[i]; if (a !== t.answer) { assert.ok(t.no?.[a], at + `say why ${a} is wrong: ${t.ask}`); assert.ok(wrap('WRONG. ' + t.no[a]).length <= 13 - sheet(t).length && wrap('WRONG. ' + t.no[a]).length <= 3, at + 'the reason is too long: ' + t.no[a]); } });
    }
  }
  const n = c.name.split(' ')[1]; if (n !== '6') for (const [level, kind, i, answer, want] of (await import(`./cases/chapter${n}.mjs`)).default) { const t = c.levels[level - 1][kind][i]; if (want === true) await ok(t, answer); else await no(t, answer, want); }
}
if (only && only !== '6') { console.log(`levels check passed for chapter ${only}`); process.exit(); }
// other correct ways of writing it
await ok(L(1, 'practice'), 'create table dept_locations (dlocation character varying(15) not null, dnumber integer not null);');
await ok(L(2, 'practice'), 'CREATE TABLE DEPARTMENT (Dname VARCHAR(15) NOT NULL, Dnumber INT NOT NULL, CHECK (0 < Dnumber), PRIMARY KEY (Dnumber), UNIQUE (Dname));');
await ok(L(3, 'practice'), 'CREATE TABLE PROJECT (Pnumber INT, Dnum INT NOT NULL, PRIMARY KEY (Pnumber), FOREIGN KEY (Dnum) REFERENCES DEPARTMENT(Dnumber) ON UPDATE CASCADE);');
await ok(L(5, 'practice'), 'SELECT D.Dname, P.Pname FROM PROJECT P JOIN DEPARTMENT D ON D.Dnumber = P.Dnum;');
await ok(L(6, 'practice'), 'SELECT Dno FROM EMPLOYEE GROUP BY Dno;');
await ok(L(7, 'test'), "SELECT Lname, Salary FROM EMPLOYEE WHERE Salary >= 25000 AND Salary <= 40000 AND Lname LIKE '%a%' ORDER BY 2 DESC, 1;");
await ok(L(8, 'test'), "BEGIN; UPDATE EMPLOYEE SET Salary = Salary + Salary * 0.1 WHERE Dno = 5; COMMIT;");
// mistakes, and what the player is told
await no(L(1, 'practice'), 'CREATE TABLE DEPT_LOCATIONS (Dnumber INT, Dlocation VARCHAR(15) NOT NULL);', /Dnumber can still be empty/);
await no(L(1, 'practice'), 'CREATE TABLE DEPT_LOCATIONS (Dnumber INT NOT NULL, Dlocation VARCHAR(20) NOT NULL);', /wrong type/);
await no(L(2, 'test'), 'CREATE TABLE WORKS_ON (Essn CHAR(9), Pno INT PRIMARY KEY, Hours INT DEFAULT 0 CHECK (Hours >= 0));', /Essn can still be empty/);
await no(L(3, 'test'), 'CREATE TABLE DEPENDENT (Essn CHAR(9) REFERENCES EMPLOYEE(Ssn), Dependent_name VARCHAR(15), PRIMARY KEY (Essn, Dependent_name));', /Deleting an employee is refused/);
await no(L(4, 'practice'), 'SELECT Fname, Lname FROM EMPLOYEE WHERE Salary >= 30000;', /too many/);
await no(L(4, 'practice'), 'SELECT Fname Lname FROM EMPLOYEE WHERE Salary > 30000;', /2 columns/);
await no(L(4, 'practice'), 'SELEC Fname;', /Did you mean SELECT/);
await no(L(6, 'practice'), 'SELECT Dno FROM EMPLOYEE;', /too many/);
await no(L(7, 'practice'), "SELECT Fname, Lname FROM EMPLOYEE WHERE Address LIKE '%Houston%' ORDER BY Fname;", /wrong order/);
await no(L(8, 'practice', 2), 'DELETE FROM DEPENDENT;', /not what I asked/); await ok(L(8, 'practice', 2), L(8, 'practice', 2).answer);     // and the lost rows are back
// broken commands, explained in plain words
for (const [sql, why] of [
  ["create table project (Pnumber int primary key, Dnum int foreign key (Dnum), reference DEPARTMENT (Dnumber) )", /comma before FOREIGN KEY/],
  ["create table x (a int, foreign key (a), reference DEPARTMENT(Dnumber))", /Remove the comma after FOREIGN KEY/],
  ["create table x (a int, foreign key (a) reference DEPARTMENT(Dnumber))", /mean REFERENCES/],
  ["create table x (a int b int)", /comma before b/],
  ["create table x (a int, b int", /not closed/],
  ["create table x (a int, b int))", /one \) too many/],
  ["create table x (a varchar 15)", /VARCHAR\(15\)/],
  ["create table x (int a)", /a INT/],
  ["selct * from employee", /mean SELECT/],
  ["select fname from employee were salary > 3", /mean WHERE/],
  ["select fname, from employee", /comma before FROM/],
  ["select fname from employee where lname = Smith", /quotes: 'Smith'/],
  ["select fname from employee where lname = John Smith", /'John'/],
  ["select fname from employee where lname like %a%", /quotes: LIKE/],
  ["select fname from employe", /mean EMPLOYEE/],
  ["select e.fnam from employee e", /called fnam. Did you mean Fname/],
  ["select sum(salary from employee", /before FROM/],
  ["select ssn from employee e, employee s", /Say which one, like E.Ssn/],
  ["select fname from employee order salary", /ORDER BY/],
  ["select fname from employee where salary => 3", /Write >=/],
  ["delete employee where ssn = '1'", /DELETE FROM/],
  ["update employee salary = 3", /Write SET/],
  ["insert into department value (1,'a')", /mean VALUES/],
  ["create table x (a int nt null)", /NOT NULL/],
  ["hello", /Start with/],
]) await no(L(4, 'practice'), sql + ';', why);
console.log('levels check passed'); process.exit();
