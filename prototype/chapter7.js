// Advanced SQL. What the fields mean is written in levels.js.
const EMP = 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', DEPT = 'DEPARTMENT(Dname, Dnumber, Mgr_ssn, Mgr_start_date)',
  PROJ = 'PROJECT(Pname, Pnumber, Plocation, Dnum)', WORKS = 'WORKS_ON(Essn, Pno, Hours)', DEPN = 'DEPENDENT(Essn, Dependent_name, Sex, Bdate, Relationship)';
// extra rows, so that an answer which is right only by luck does not pass
const person = (ssn, salary, dno) => `INSERT INTO EMPLOYEE(Fname, Lname, Ssn, Salary, Dno) VALUES ('Test', 'N${ssn}', '${ssn}', ${salary}, ${dno});`;
// what a change did to the tables themselves
const columns = (table, what) => `SELECT ${what} FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${table}' ORDER BY column_name`;

export const CHAPTER7 = { name: 'Chapter 7', topic: 'Advanced SQL', levels: [
  { name: 'NULL and unknown', show: `SELECT Lname FROM EMPLOYEE
WHERE  Salary = NULL;       never finds a row

SELECT Lname FROM EMPLOYEE
WHERE  Salary IS NULL;      finds empty ones`,
    explain: ['NULL means a value is unknown, hidden, or does not apply. A comparison with NULL gives UNKNOWN, even NULL = NULL.', 'WHERE keeps a row only when the result is TRUE. So = NULL finds nothing. Write IS NULL, or IS NOT NULL for filled values.',
      'TRUE OR UNKNOWN is TRUE. FALSE AND UNKNOWN is FALSE. The other mixes stay UNKNOWN. NOT UNKNOWN is UNKNOWN too.'],
    practice: [{ ask: 'Show the Essn and Pno of every row in WORKS_ON where the hours are unknown.', tables: WORKS, answer: 'SELECT Essn, Pno FROM WORKS_ON WHERE Hours IS NULL' },
      { ask: 'Show the last name of every employee who has a supervisor. Super_ssn is the Ssn of the supervisor.', tables: EMP, answer: 'SELECT Lname FROM EMPLOYEE WHERE Super_ssn IS NOT NULL' },
      { kind: 'pick', ask: 'Which of these is UNKNOWN?', pick: ['FALSE AND UNKNOWN', 'TRUE OR UNKNOWN', 'NOT UNKNOWN', 'TRUE AND FALSE'], answer: 'C',
        no: { A: 'One FALSE is enough to make AND FALSE.', B: 'One TRUE is enough to make OR TRUE.', D: 'Nothing is unknown here. The result is FALSE.' } }],
    test: [{ ask: 'Show the first name and last name of every employee with no supervisor.', tables: EMP, answer: 'SELECT Fname, Lname FROM EMPLOYEE WHERE Super_ssn IS NULL' },
      { kind: 'pick', ask: "One row has Super_ssn NULL and Salary 55000. What does WHERE Super_ssn = '1' OR Salary > 50000 do with it?",
        pick: ['Drops it: one part is UNKNOWN', 'Drops it: NULL equals nothing', 'Stops with an error', 'Keeps it: the whole test is TRUE'], answer: 'D',
        no: { A: 'UNKNOWN OR TRUE is TRUE.', B: 'The second part is TRUE, and OR needs only one.', C: 'NULL is allowed. It gives UNKNOWN, not an error.' } }],
    hint: 'Never write = or <> with NULL. There are two special words for it.' },

  { name: 'Queries inside queries', show: `SELECT Lname FROM EMPLOYEE
WHERE  Dno IN
  (SELECT Dnumber FROM DEPARTMENT
   WHERE  Dname = 'Research');

SELECT Pname FROM PROJECT
WHERE  Dnum = ANY (SELECT Dno FROM EMPLOYEE
                   WHERE  Salary > 50000);`,
    explain: ['A query in brackets can sit inside WHERE. IN is true when the value is in its result. Here the inner query finds the number of Research.',
      '= ANY means the same as IN. > ANY means bigger than at least one value. > ALL means bigger than every value of the inner query.',
      'You can compare pairs too. Put both columns in brackets: (Pno, Hours) IN (SELECT Pno, Hours FROM WORKS_ON WHERE ...). Slides call a row a tuple.'],
    practice: [{ ask: 'Show the last name of every employee who has a dependent. Each name once.', tables: `${EMP} ${DEPN}`, answer: 'SELECT Lname FROM EMPLOYEE WHERE Ssn IN (SELECT Essn FROM DEPENDENT)' },
      { ask: 'Show the last name of everyone who earns more than every employee in department 4.', tables: EMP, also: person('111111111', 50000, 4),
        answer: 'SELECT Lname FROM EMPLOYEE WHERE Salary > ALL (SELECT Salary FROM EMPLOYEE WHERE Dno = 4)' },
      { ask: "Show the Essn of others with the same hours on the same project as '333445555'. No repeats, and not '333445555'.", tables: WORKS,
        also: "INSERT INTO WORKS_ON VALUES ('333445555', 1, 5), ('987987987', 2, 5);",
        answer: "SELECT DISTINCT Essn FROM WORKS_ON WHERE (Pno, Hours) IN (SELECT Pno, Hours FROM WORKS_ON WHERE Essn = '333445555') AND Essn <> '333445555'" }],
    test: [{ ask: 'Show the last name of everyone who earns more than every employee in department 5.', tables: EMP, also: person('111111111', 50000, 5),
        answer: 'SELECT Lname FROM EMPLOYEE WHERE Salary > ALL (SELECT Salary FROM EMPLOYEE WHERE Dno = 5)' }],
    hint: 'Write the inner query first, in your head. Then ask if the outer value must be IN it, or bigger than ALL of it.' },

  { name: 'EXISTS and NOT EXISTS', show: `SELECT Lname FROM EMPLOYEE
WHERE  EXISTS (SELECT * FROM DEPENDENT
               WHERE  Essn = Ssn);

works on ALL projects of department 5:
SELECT Lname FROM EMPLOYEE
WHERE  NOT EXISTS (
 (SELECT Pnumber FROM PROJECT WHERE Dnum = 5)
  EXCEPT
 (SELECT Pno FROM WORKS_ON WHERE Essn=Ssn));`,
    explain: ['EXISTS is true when the inner query finds at least one row. NOT EXISTS is true when it finds none.',
      'Ssn belongs to the outer query. So the inner query runs again for each employee. This is a correlated query.',
      'For "all": take the projects asked for, EXCEPT the projects of this employee. If nothing is left, the employee has all of them.'],
    practice: [{ ask: 'Show the last name of every employee who manages a department. Mgr_ssn is the Ssn of the manager.', tables: `${EMP} ${DEPT}`,
        answer: 'SELECT Lname FROM EMPLOYEE WHERE EXISTS (SELECT * FROM DEPARTMENT WHERE Mgr_ssn = Ssn)' },
      { ask: 'Show the last name of every employee who has no dependent.', tables: `${EMP} ${DEPN}`, answer: 'SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS (SELECT * FROM DEPENDENT WHERE Essn = Ssn)' },
      { ask: "Show the last name of every employee who works on all projects located in 'Houston'.", tables: `${EMP} ${WORKS} ${PROJ}`,
        answer: "SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS ((SELECT Pnumber FROM PROJECT WHERE Plocation = 'Houston') EXCEPT (SELECT Pno FROM WORKS_ON WHERE Essn = Ssn))" }],
    test: [{ ask: "Show the last name of every employee who is nobody's supervisor. Super_ssn is the Ssn of the supervisor.", tables: EMP,
        answer: 'SELECT Lname FROM EMPLOYEE E WHERE NOT EXISTS (SELECT * FROM EMPLOYEE S WHERE S.Super_ssn = E.Ssn)' },
      { ask: 'Show the last name of every employee who works on all projects of department 4.', tables: `${EMP} ${WORKS} ${PROJ}`, also: "INSERT INTO WORKS_ON VALUES ('999887777', 1, 5);",
        answer: 'SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS ((SELECT Pnumber FROM PROJECT WHERE Dnum = 4) EXCEPT (SELECT Pno FROM WORKS_ON WHERE Essn = Ssn))' }],
    hint: 'The inner query must use a column of the outer one. For "all", the wanted things come first, then EXCEPT.' },

  { name: 'Types of JOIN', show: `SELECT P.Pname, W.Essn
FROM   PROJECT P LEFT OUTER JOIN WORKS_ON W
       ON P.Pnumber = W.Pno;

SELECT Dname, Dlocation
FROM   DEPARTMENT NATURAL JOIN DEPT_LOCATIONS;`,
    explain: ['Write FROM A JOIN B ON, then the condition. It keeps only rows that match. NATURAL JOIN needs no ON: it matches columns with the same name.',
      'LEFT OUTER JOIN keeps every row of the left table. Without a match, the right columns are NULL. So a project with no workers stays in the list.',
      'RIGHT OUTER JOIN keeps every row of the right table. FULL OUTER JOIN keeps every row of both. To join a table to itself, give it two short names.'],
    practice: [{ ask: "Use JOIN. Show each department's name next to the last name of its manager (Mgr_ssn).", tables: `${DEPT} ${EMP}`,
        answer: 'SELECT Dname, Lname FROM DEPARTMENT JOIN EMPLOYEE ON Mgr_ssn = Ssn' },
      { ask: "Show every employee's last name next to the name of the department they manage. Keep those who manage none.", tables: `${EMP} ${DEPT}`,
        answer: 'SELECT Lname, Dname FROM EMPLOYEE LEFT OUTER JOIN DEPARTMENT ON Ssn = Mgr_ssn' },
      { ask: 'Use NATURAL JOIN. Show the name of each department next to each of its locations.', tables: `${DEPT} DEPT_LOCATIONS(Dnumber, Dlocation)`,
        answer: 'SELECT Dname, Dlocation FROM DEPARTMENT NATURAL JOIN DEPT_LOCATIONS' }],
    test: [{ ask: "Show every employee's last name next to their supervisor's last name. Keep employees with no supervisor.", tables: EMP,
        answer: 'SELECT E.Lname, S.Lname FROM EMPLOYEE E LEFT OUTER JOIN EMPLOYEE S ON E.Super_ssn = S.Ssn' }],
    hint: 'The table whose rows must all stay goes on the left of LEFT OUTER JOIN.' },

  { name: 'COUNT, SUM and AVG', show: `SELECT COUNT(*) AS People,
       SUM(Salary) AS Total,
       MAX(Salary) AS Highest
FROM   EMPLOYEE
WHERE  Dno = 4;`,
    explain: ['COUNT, SUM, MAX, MIN and AVG turn many rows into one row. AVG is the average. AS gives a result a name.',
      'COUNT(*) counts rows. COUNT(Hours) counts only rows where Hours is not NULL. SUM, MAX, MIN and AVG skip NULL too.', 'WHERE works first. So only the rows that pass it are counted.'],
    practice: [{ ask: 'Show the highest salary and the lowest salary of all employees.', tables: EMP, answer: 'SELECT MAX(Salary), MIN(Salary) FROM EMPLOYEE' },
      { ask: 'Show how many rows WORKS_ON has, and how many of its rows have known hours.', tables: WORKS, answer: 'SELECT COUNT(*), COUNT(Hours) FROM WORKS_ON' },
      { ask: 'Show the total hours that all employees work on project 30.', tables: WORKS, answer: 'SELECT SUM(Hours) FROM WORKS_ON WHERE Pno = 30' }],
    test: [{ ask: "Show how many employees the 'Research' department has, and their average salary.", tables: `${EMP} ${DEPT}`, also: person('111111111', 'NULL', 5),
        answer: "SELECT COUNT(*), AVG(Salary) FROM EMPLOYEE JOIN DEPARTMENT ON Dno = Dnumber WHERE Dname = 'Research'" }],
    hint: 'Ask yourself if NULL values must be counted. COUNT(*) counts them, COUNT(column) does not.' },

  { name: 'GROUP BY and HAVING', show: `SELECT   Plocation, COUNT(*)
FROM     PROJECT
WHERE    Dnum <> 1
GROUP BY Plocation
HAVING   COUNT(*) > 1
ORDER BY Plocation;`,
    explain: ['GROUP BY makes one result row for each group. Here, one for each location. A plain column in SELECT must be in GROUP BY too.',
      'WHERE removes rows before grouping. HAVING removes whole groups after it. COUNT, SUM and AVG go in HAVING, never in WHERE.',
      'Keep this order: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY. Rows with NULL in the group column make their own group.'],
    practice: [{ ask: 'For each department number in EMPLOYEE, show it, how many employees it has and their average salary.', tables: EMP, also: person('111111111', 'NULL', 4),
        answer: 'SELECT Dno, COUNT(*), AVG(Salary) FROM EMPLOYEE GROUP BY Dno' },
      { ask: 'For each project number (Pno) in WORKS_ON, show it and the total hours on it.', tables: WORKS, answer: 'SELECT Pno, SUM(Hours) FROM WORKS_ON GROUP BY Pno' },
      { ask: 'Show the Essn of everyone who works on more than one project, and on how many.', tables: WORKS, answer: 'SELECT Essn, COUNT(*) FROM WORKS_ON GROUP BY Essn HAVING COUNT(*) > 1' }],
    test: [{ ask: 'For each project with more than two workers, show its number, its name and how many people work on it.', tables: `${PROJ} ${WORKS}`,
        answer: 'SELECT Pnumber, Pname, COUNT(*) FROM PROJECT, WORKS_ON WHERE Pnumber = Pno GROUP BY Pnumber, Pname HAVING COUNT(*) > 2' }],
    hint: 'A test about one row goes in WHERE. A test about a whole group goes in HAVING.' },

  { name: 'WITH, CASE, recursion', show: `WITH BIG (Dno) AS
 (SELECT Dno FROM EMPLOYEE
  GROUP BY Dno HAVING COUNT(*) > 2)
SELECT Lname FROM EMPLOYEE
WHERE  Dno IN (SELECT Dno FROM BIG);

UPDATE PROJECT SET Plocation =
  CASE WHEN Dnum = 4 THEN 'Houston'
       ELSE Plocation END;`,
    explain: ['WITH makes a table for one query only: WITH name (column) AS (query), then your SELECT. To read it, write IN (SELECT Dno FROM BIG).',
      'CASE picks a value: CASE WHEN test THEN value, more WHEN lines, ELSE value, END. Without ELSE, the rows that match no WHEN get NULL.',
      'WITH RECURSIVE builds a table that reads itself. It adds rows again and again until nothing new appears. So it finds supervisors at all levels.',
      'To count only some people in big departments, find the big departments first. A WHERE on salary would also shrink the count in HAVING.'],
    practice: [{ ask: 'Use one UPDATE. Raise salaries by 1000 in department 5 and by 500 in department 4. Others stay.', tables: EMP, look: 'SELECT Ssn, Salary FROM EMPLOYEE',
        answer: 'UPDATE EMPLOYEE SET Salary = CASE WHEN Dno = 5 THEN Salary + 1000 WHEN Dno = 4 THEN Salary + 500 ELSE Salary END' },
      { ask: 'Use WITH. Show the last name of everyone in a department that has more than 3 employees.', tables: EMP, also: person('111111111', 1, 4) + person('222222222', 1, 4),
        answer: 'WITH BIG (Dno) AS (SELECT Dno FROM EMPLOYEE GROUP BY Dno HAVING COUNT(*) > 3) SELECT Lname FROM EMPLOYEE WHERE Dno IN (SELECT Dno FROM BIG)' },
      { kind: 'pick', ask: 'SUP holds (boss, worker) pairs: (Borg, Wong) and (Wong, Smith). Which pair does recursion add?',
        pick: ['(Smith, Borg)', '(Wong, Borg)', '(Borg, Smith)', '(Smith, Wong)'], answer: 'C',
        no: { A: 'The boss is written first. Smith is not above Borg.', B: 'Borg is above Wong, not below.', D: 'That turns an old pair around. Wong is the boss there.' } }],
    test: [{ ask: 'For each department with more than 3 employees, show its number and how many of its people earn more than 35000.', tables: EMP, also: person('111111111', 1, 4) + person('222222222', 1, 4),
        answer: 'WITH BIGDEPTS (Dno) AS (SELECT Dno FROM EMPLOYEE GROUP BY Dno HAVING COUNT(*) > 3) SELECT Dno, COUNT(*) FROM EMPLOYEE WHERE Salary > 35000 AND Dno IN (SELECT Dno FROM BIGDEPTS) GROUP BY Dno' },
      { ask: 'Use one UPDATE. Add 5 hours to every row of project 10 and 2 hours to every row of project 30. Others stay.', tables: WORKS, look: 'SELECT * FROM WORKS_ON',
        answer: 'UPDATE WORKS_ON SET Hours = CASE WHEN Pno = 10 THEN Hours + 5 WHEN Pno = 30 THEN Hours + 2 ELSE Hours END' }],
    hint: 'Count the whole department in one query. Filter the salaries in another. CASE always closes with END.' },

  { name: 'Views', show: `CREATE VIEW DEPT5EMP AS
SELECT * FROM EMPLOYEE
WHERE  Dno = 5;

CREATE VIEW PAY (Dept, Total) AS
SELECT Dno, SUM(Salary)
FROM   EMPLOYEE
GROUP BY Dno;`,
    explain: ['A view is a saved query that looks like a table. Write CREATE VIEW, a name, AS, then a SELECT. New column names can go in brackets after the name.',
      'A view is always up to date. It can hide data from some users. A view of one table that keeps the primary key can be updated. One with totals cannot.',
      'WITH CHECK OPTION at the end refuses changes that push a row out of the view. DROP VIEW removes the view.',
      'Query modification runs the view query each time. A materialized view stores the result. Update it at once (immediate), when needed (lazy), or from time to time (periodic).'],
    practice: [{ ask: "Create the view HOUSTON_PROJ with the columns Pnumber, Pname, in this order, of the projects located in 'Houston'.", tables: PROJ, look: 'SELECT * FROM HOUSTON_PROJ',
        answer: "CREATE VIEW HOUSTON_PROJ AS SELECT Pnumber, Pname FROM PROJECT WHERE Plocation = 'Houston'" },
      { ask: 'Create the view WORKS_ON1 (Fname, Lname, Pname, Hours): who works on which project, and how long.', tables: `${EMP} ${PROJ} ${WORKS}`, look: 'SELECT * FROM WORKS_ON1',
        answer: 'CREATE VIEW WORKS_ON1 AS SELECT Fname, Lname, Pname, Hours FROM EMPLOYEE, PROJECT, WORKS_ON WHERE Ssn = Essn AND Pno = Pnumber' },
      { kind: 'pick', ask: 'Which view can be updated?',
        pick: ['SUM of salaries for each Dno', 'Ssn and Salary from EMPLOYEE', 'COUNT of workers on each Pno', 'AVG salary of department 5'], answer: 'B',
        no: { A: 'A SUM is computed. No single row holds it.', C: 'A COUNT is computed. It cannot be changed.', D: 'An AVG is computed from many rows.' } }],
    test: [{ ask: 'Create the view DEPT_INFO (Dept_name, No_of_emps, Total_sal): the name, number of employees and total salary of each department.', tables: `${DEPT} ${EMP}`,
        look: 'SELECT * FROM DEPT_INFO', also: person('111111111', 'NULL', 5),
        answer: 'CREATE VIEW DEPT_INFO (Dept_name, No_of_emps, Total_sal) AS SELECT Dname, COUNT(*), SUM(Salary) FROM DEPARTMENT, EMPLOYEE WHERE Dnumber = Dno GROUP BY Dname' },
      { kind: 'pick', ask: 'A stored view uses periodic update. What can happen?',
        pick: ['A query may get old data', 'Each query runs it all again', 'Each change updates it at once', 'A query updates it first'], answer: 'A',
        no: { B: 'That is query modification. Nothing is stored there.', C: 'That is immediate update.', D: 'That is lazy update.' } }],
    hint: 'Write the SELECT first and check it. Then put CREATE VIEW, the name and AS in front.' },

  { name: 'ALTER and DROP', show: `ALTER TABLE PROJECT
  ADD COLUMN Start_date DATE;

ALTER TABLE PROJECT
  DROP COLUMN Plocation CASCADE;

ALTER TABLE PROJECT
  ALTER COLUMN Dnum SET DEFAULT 1;

DROP TABLE WORKS_ON;`,
    explain: ['ALTER TABLE changes a table that exists. ADD COLUMN takes a name and a type. DROP COLUMN takes a name.',
      'CASCADE also removes what depends on it, like a view. RESTRICT refuses if something depends on it. ALTER COLUMN can SET DEFAULT or DROP DEFAULT.',
      'DROP TABLE removes the whole table: its rows and the table itself. DELETE only removes rows. DROP SCHEMA removes a whole group of tables.'],
    practice: [{ ask: 'Add a column Budget, a whole number, to the table PROJECT.', tables: PROJ, look: columns('project', 'column_name, data_type'), answer: 'ALTER TABLE PROJECT ADD COLUMN Budget INT' },
      { ask: 'Remove the column Address from EMPLOYEE, with everything that depends on it.', tables: EMP, look: columns('employee', 'column_name'), answer: 'ALTER TABLE EMPLOYEE DROP COLUMN Address CASCADE' },
      { ask: "Make '333445555' the default value of Mgr_ssn in DEPARTMENT.", tables: DEPT, look: columns('department', 'column_name, column_default'), answer: "ALTER TABLE DEPARTMENT ALTER COLUMN Mgr_ssn SET DEFAULT '333445555'" }],
    test: [{ ask: 'Add a column Job, text up to 12, to EMPLOYEE.', tables: EMP, look: columns('employee', 'column_name, data_type, character_maximum_length'), answer: 'ALTER TABLE EMPLOYEE ADD COLUMN Job VARCHAR(12)' },
      { ask: 'Remove the table DEPENDENT from the database, not only its rows.', tables: DEPN, look: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name", answer: 'DROP TABLE DEPENDENT' }],
    hint: 'ALTER changes a table. DROP removes something. Say TABLE or COLUMN after it.' },

  { name: 'Assertions and triggers', show: `CREATE ASSERTION NAME
CHECK (NOT EXISTS (rows that break the rule));

CREATE TRIGGER SALARY_VIOLATION
BEFORE INSERT OR UPDATE OF Salary ON EMPLOYEE
FOR EACH ROW
WHEN (NEW.Salary >
  (SELECT Salary FROM EMPLOYEE
   WHERE Ssn = NEW.Super_ssn))
INFORM_SUPERVISOR(NEW.Super_ssn, NEW.Ssn);`,
    explain: ['An assertion is a rule that must always be true, also across tables. Write a query for rows that break the rule, inside CHECK (NOT EXISTS ...).',
      'A trigger makes the database act by itself. It has an event (when to look), a condition (WHEN) and an action (what to do).',
      'In the example, NEW is the row being added or changed. This computer cannot run these two commands, so here you choose answers.'],
    practice: [{ kind: 'pick', ask: 'In the trigger on the screen, what is the event?', pick: ['INFORM_SUPERVISOR runs', 'The new salary is higher', 'A salary is added or changed', 'A supervisor is deleted'], answer: 'C',
        no: { A: 'That is the action: what the trigger does.', B: 'That is the condition, after WHEN.', D: 'The trigger does not watch for deleting.' } },
      { kind: 'pick', ask: 'Rule: no salary is over 90000. What goes inside CHECK (NOT EXISTS (...))?',
        pick: ['SELECT * FROM EMPLOYEE WHERE Salary > 90000', 'SELECT * FROM EMPLOYEE WHERE Salary <= 90000', 'SELECT * FROM EMPLOYEE', 'Salary <= 90000'], answer: 'A',
        no: { B: 'These rows obey the rule. NOT EXISTS needs rows that break it.', C: 'Then no employee could exist at all.', D: 'NOT EXISTS needs a query, not a test.' } }],
    test: [{ kind: 'pick', ask: '"Before a salary changes, if it is higher than the boss\'s salary, tell the boss." Which is the condition?',
        pick: ['A salary changes', 'Tell the boss', 'The word "before"', 'It is higher than the boss\'s salary'], answer: 'D',
        no: { A: 'That is the event: when the database looks.', B: 'That is the action.', C: 'It says when the event is checked. It tests nothing.' } },
      { kind: 'pick', ask: 'CHECK (NOT EXISTS (SELECT * FROM PROJECT, DEPARTMENT WHERE Dnum = Dnumber AND Plocation <> \'Houston\')). What is the rule?',
        pick: ['No project is in Houston', 'Every project is in Houston', 'Some project is in Houston', 'Every department has a project'], answer: 'B',
        no: { A: 'The query finds projects outside Houston. Those are not allowed.', C: 'NOT EXISTS forbids every bad row. It does not ask for one.', D: 'A department with no project gives no row here.' } }],
    hint: 'Event: when. Condition: if. Action: then do. An assertion lists what must never exist.' },
] };
