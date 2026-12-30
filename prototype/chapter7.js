// Advanced SQL. What the fields mean is written in levels.js.
const EMP = 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', DEPT = 'DEPARTMENT(Dname, Dnumber, Mgr_ssn, Mgr_start_date)',
  PROJ = 'PROJECT(Pname, Pnumber, Plocation, Dnum)', WORKS = 'WORKS_ON(Essn, Pno, Hours)', DEPN = 'DEPENDENT(Essn, Dependent_name, Sex, Bdate, Relationship)';
// extra rows, so that an answer which is right only by luck does not pass
const person = (ssn, salary, dno) => `INSERT INTO EMPLOYEE(Fname, Lname, Ssn, Salary, Dno) VALUES ('Test', 'N${ssn}', '${ssn}', ${salary}, ${dno});`;
// what a change did to the tables themselves
const columns = (table, what) => `SELECT ${what} FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${table}' ORDER BY column_name`;

const P = (ask, pick, answer, no) => ({ kind: 'pick', ask, pick, answer, no });

export const CHAPTER7 = { name: 'Chapter 7', topic: 'Advanced SQL', levels: [
  { name: 'NULL and unknown', show: `SELECT Lname FROM EMPLOYEE
WHERE  Salary = NULL;     never finds a row
WHERE  Salary IS NULL;    finds empty ones

AND  T F U     OR   T F U     NOT
 T   T F U      T   T T T     T gives F
 F   F F F      F   T F U     F gives T
 U   U F U      U   T U U     U gives U`,
    explain: ['NULL can mean three things: an unknown value, an unavailable or withheld value, or an attribute that does not apply. Each NULL counts as different from every other NULL.',
      'A comparison with NULL gives UNKNOWN, even NULL = NULL. WHERE keeps a row only when the result is TRUE. So = NULL finds nothing. Write IS NULL, or IS NOT NULL.',
      'SQL has three-valued logic: TRUE, FALSE and UNKNOWN (like "maybe"). In the tables on the screen U means UNKNOWN. Read the row, then the column.',
      'TRUE OR UNKNOWN is TRUE. FALSE AND UNKNOWN is FALSE. The other mixes stay UNKNOWN. NOT UNKNOWN is UNKNOWN too.'],
    practice: [{ ask: 'Show the Essn and Pno of every row in WORKS_ON where the hours are unknown.', tables: WORKS, answer: 'SELECT Essn, Pno FROM WORKS_ON WHERE Hours IS NULL' },
      { ask: 'Show the last name of every employee who has a supervisor. Super_ssn is the Ssn of the supervisor.', tables: EMP, answer: 'SELECT Lname FROM EMPLOYEE WHERE Super_ssn IS NOT NULL' },
      { kind: 'pick', ask: 'Which of these is UNKNOWN?', pick: ['FALSE AND UNKNOWN', 'TRUE OR UNKNOWN', 'NOT UNKNOWN', 'TRUE AND FALSE'], answer: 'C',
        no: { A: 'One FALSE is enough to make AND FALSE.', B: 'One TRUE is enough to make OR TRUE.', D: 'Nothing is unknown here. The result is FALSE.' } },
      P('What is TRUE AND UNKNOWN?', ['TRUE', 'FALSE', 'UNKNOWN'], 'C', { A: 'AND needs both TRUE. One side is not known.', B: 'It is FALSE only if one side is FALSE.' }),
      P('What is FALSE OR UNKNOWN?', ['TRUE', 'UNKNOWN', 'FALSE'], 'B', { A: 'No side is surely TRUE.', C: 'The unknown side could still be TRUE.' }),
      P("A client keeps a phone number secret, so it is NULL. Which meaning of NULL is this?", ['Unavailable or withheld value', 'Not applicable attribute', 'Zero', 'An empty text'], 'A', { B: 'The phone exists. It is only not given.', C: 'NULL is not the number 0.', D: "NULL is not the text ''." })],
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
    explain: ['A nested query is a query in brackets inside WHERE. IN is true when the value is in its result. Here the inner query finds the number of Research.',
      '= ANY and = SOME mean the same as IN. > ANY means bigger than at least one value. > ALL means bigger than every value. Other signs, like < and <>, work too.',
      'You can compare pairs too. Put both columns in brackets: (Pno, Hours) IN (SELECT Pno, Hours FROM WORKS_ON WHERE ...). Slides call a row a tuple.',
      'You can also list the values yourself: Pno IN (1, 2, 3). If two tables have the same column name, give them short names, like EMPLOYEE AS E, and write E.Sex.'],
    practice: [{ ask: 'Show the last name of every employee who has a dependent. Each name once.', tables: `${EMP} ${DEPN}`, answer: 'SELECT Lname FROM EMPLOYEE WHERE Ssn IN (SELECT Essn FROM DEPENDENT)' },
      { ask: 'Show the last name of everyone who earns more than every employee in department 4.', tables: EMP, also: person('111111111', 50000, 4),
        answer: 'SELECT Lname FROM EMPLOYEE WHERE Salary > ALL (SELECT Salary FROM EMPLOYEE WHERE Dno = 4)' },
      { ask: "Show the Essn of others with the same hours on the same project as '333445555'. No repeats, and not '333445555'.", tables: WORKS,
        also: "INSERT INTO WORKS_ON VALUES ('333445555', 1, 5), ('987987987', 2, 5);",
        answer: "SELECT DISTINCT Essn FROM WORKS_ON WHERE (Pno, Hours) IN (SELECT Pno, Hours FROM WORKS_ON WHERE Essn = '333445555') AND Essn <> '333445555'" },
      { ask: "Show each project number, once, where an employee with last name 'Smith' works on it or manages its department.", tables: `PROJECT(Pnumber, Dnum) DEPARTMENT(Dnumber, Mgr_ssn) EMPLOYEE(Ssn, Lname) WORKS_ON(Essn, Pno)`, also: "UPDATE DEPARTMENT SET Mgr_ssn = '123456789' WHERE Dnumber = 4;", answer: "SELECT DISTINCT Pnumber FROM PROJECT WHERE Pnumber IN (SELECT Pnumber FROM PROJECT, DEPARTMENT, EMPLOYEE WHERE Dnum = Dnumber AND Mgr_ssn = Ssn AND Lname = 'Smith') OR Pnumber IN (SELECT Pno FROM WORKS_ON, EMPLOYEE WHERE Essn = Ssn AND Lname = 'Smith')" },
      { ask: 'Show the Essn of everyone who works on project 1, 2 or 3. No repeats.', tables: WORKS, also: "INSERT INTO WORKS_ON VALUES ('999887777', 3, 1);", answer: 'SELECT DISTINCT Essn FROM WORKS_ON WHERE Pno IN (1, 2, 3)' },
      { ask: 'Show the first and last name of each employee with a dependent of the same first name and sex.', tables: 'EMPLOYEE(Fname, Lname, Ssn, Sex) DEPENDENT(Essn, Dependent_name, Sex)', also: "INSERT INTO DEPENDENT(Essn, Dependent_name, Sex) VALUES ('123456789','John','M'), ('333445555','Franklin','F');", answer: 'SELECT E.Fname, E.Lname FROM EMPLOYEE AS E WHERE E.Ssn IN (SELECT Essn FROM DEPENDENT AS D WHERE E.Fname = D.Dependent_name AND E.Sex = D.Sex)' }],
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
    explain: ['EXISTS is a function that answers TRUE or FALSE. It is TRUE when the inner query finds at least one row. NOT EXISTS is TRUE when it finds none.',
      'Ssn belongs to the outer query. So the inner query runs again for each employee. This is a correlated query.',
      'For "all": take the projects asked for, EXCEPT the projects of this employee. If nothing is left, the employee has all of them.',
      'UNIQUE(Q) is TRUE if the result of query Q has no duplicate rows. This computer cannot run it. A query nested with = or IN can also be written as one block, with a join.'],
    practice: [{ ask: 'Show the last name of every employee who manages a department. Mgr_ssn is the Ssn of the manager.', tables: `${EMP} ${DEPT}`,
        answer: 'SELECT Lname FROM EMPLOYEE WHERE EXISTS (SELECT * FROM DEPARTMENT WHERE Mgr_ssn = Ssn)' },
      { ask: 'Show the last name of every employee who has no dependent.', tables: `${EMP} ${DEPN}`, answer: 'SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS (SELECT * FROM DEPENDENT WHERE Essn = Ssn)' },
      { ask: "Show the last name of every employee who works on all projects located in 'Houston'.", tables: `${EMP} ${WORKS} ${PROJ}`,
        answer: "SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS ((SELECT Pnumber FROM PROJECT WHERE Plocation = 'Houston') EXCEPT (SELECT Pno FROM WORKS_ON WHERE Essn = Ssn))" },
      { ask: 'Show the first and last name of every manager who has at least one dependent.', tables: 'EMPLOYEE(Fname, Lname, Ssn) DEPARTMENT(Dnumber, Mgr_ssn) DEPENDENT(Essn)', answer: 'SELECT Fname, Lname FROM EMPLOYEE WHERE EXISTS (SELECT * FROM DEPENDENT WHERE Ssn = Essn) AND EXISTS (SELECT * FROM DEPARTMENT WHERE Ssn = Mgr_ssn)' },
      P('Query Q returns the rows 5, 4, 5. What is UNIQUE(Q)?', ['TRUE', 'FALSE', 'UNKNOWN', '2, the different values'], 'B', { A: '5 is there twice. That is a duplicate.', C: 'UNIQUE can see the duplicate.', D: 'UNIQUE answers TRUE or FALSE, not a count.' })],
    test: [{ ask: "Show the last name of every employee who is nobody's supervisor. Super_ssn is the Ssn of the supervisor.", tables: EMP,
        answer: 'SELECT Lname FROM EMPLOYEE E WHERE NOT EXISTS (SELECT * FROM EMPLOYEE S WHERE S.Super_ssn = E.Ssn)' },
      { ask: 'Show the last name of every employee who works on all projects of department 4.', tables: `${EMP} ${WORKS} ${PROJ}`, also: "INSERT INTO WORKS_ON VALUES ('999887777', 1, 5);",
        answer: 'SELECT Lname FROM EMPLOYEE WHERE NOT EXISTS ((SELECT Pnumber FROM PROJECT WHERE Dnum = 4) EXCEPT (SELECT Pno FROM WORKS_ON WHERE Essn = Ssn))' }],
    hint: 'The inner query must use a column of the outer one. For "all", the wanted things come first, then EXCEPT.' },

  { name: 'NOT EXISTS twice', show: `SELECT Lname, Fname FROM EMPLOYEE
WHERE NOT EXISTS (
 SELECT * FROM WORKS_ON B
 WHERE B.Pno IN (SELECT Pnumber FROM PROJECT
                 WHERE  Dnum = 5)
 AND NOT EXISTS (
  SELECT * FROM WORKS_ON C
  WHERE  C.Essn = Ssn AND C.Pno = B.Pno));`,
    explain: ['"Works on all projects of department 5" is a double negation: there is NO project of department 5 that the employee does NOT work on.',
      'So write NOT EXISTS twice. B is work on a project of department 5. C checks that this employee works on that project too. No C row means a missing project.',
      'This gives the same answer as NOT EXISTS with EXCEPT. You can use either way in the exam, so know both.'],
    practice: [{ ask: 'Use NOT EXISTS twice. Show the last and first name of everyone who works on all projects of department 4.', tables: 'EMPLOYEE(Fname,Lname,Ssn) PROJECT(Pnumber,Dnum) WORKS_ON(Essn,Pno)', also: "INSERT INTO WORKS_ON VALUES ('999887777', 1, 5);", answer: 'SELECT Lname, Fname FROM EMPLOYEE WHERE NOT EXISTS (SELECT * FROM WORKS_ON B WHERE B.Pno IN (SELECT Pnumber FROM PROJECT WHERE Dnum = 4) AND NOT EXISTS (SELECT * FROM WORKS_ON C WHERE C.Essn = Ssn AND C.Pno = B.Pno))' },
      P('NOT EXISTS (SELECT * FROM WORKS_ON C WHERE C.Essn = Ssn AND C.Pno = B.Pno) is true when:', ['The employee works on every project', 'No one works on project B.Pno', 'This employee does not work on B.Pno', 'Department 5 has no projects'], 'C', { A: 'It looks at one project only: B.Pno.', B: 'C.Essn = Ssn limits it to this employee.', D: 'It reads WORKS_ON, not the department.' })],
    test: [{ ask: "Show the last and first name of everyone who works on all projects located in 'Houston'. Use NOT EXISTS twice.", tables: 'EMPLOYEE(Fname,Lname,Ssn) PROJECT(Pnumber,Plocation) WORKS_ON(Essn,Pno)', answer: "SELECT Lname, Fname FROM EMPLOYEE WHERE NOT EXISTS (SELECT * FROM WORKS_ON B WHERE B.Pno IN (SELECT Pnumber FROM PROJECT WHERE Plocation = 'Houston') AND NOT EXISTS (SELECT * FROM WORKS_ON C WHERE C.Essn = Ssn AND C.Pno = B.Pno))" }],
    hint: 'The outer NOT EXISTS looks for a missing project. The inner NOT EXISTS says that it is missing.' },

  { name: 'Types of JOIN', show: `SELECT P.Pname, W.Essn
FROM   PROJECT P LEFT OUTER JOIN WORKS_ON W
       ON P.Pnumber = W.Pno;

SELECT Dname, Dlocation
FROM   DEPARTMENT NATURAL JOIN DEPT_LOCATIONS;`,
    explain: ['Write FROM A JOIN B ON, then the condition. Only rows that match stay. JOIN is the same as INNER JOIN, the default.',
      'NATURAL JOIN takes no ON. It is an equijoin on all columns with the same name. Other names? Rename first: DEPARTMENT AS DEPT (Dname, Dno, Mssn, Msdate).',
      'LEFT OUTER JOIN keeps every row of the left table. Without a match, the right columns are padded with NULL. So a project with no workers stays in the list.',
      'RIGHT OUTER JOIN keeps every row of the right table. FULL OUTER JOIN keeps every row of both. To join a table to itself, give it two short names.',
      'Joins can be nested, to join three tables: FROM (A JOIN B ON ...) JOIN C ON ... Some old systems wrote a left outer join with += in WHERE.'],
    practice: [{ ask: "Use JOIN. Show each department's name next to the last name of its manager (Mgr_ssn).", tables: `${DEPT} ${EMP}`,
        answer: 'SELECT Dname, Lname FROM DEPARTMENT JOIN EMPLOYEE ON Mgr_ssn = Ssn' },
      { ask: "Show every employee's last name next to the name of the department they manage. Keep those who manage none.", tables: `${EMP} ${DEPT}`,
        answer: 'SELECT Lname, Dname FROM EMPLOYEE LEFT OUTER JOIN DEPARTMENT ON Ssn = Mgr_ssn' },
      { ask: 'Use NATURAL JOIN. Show the name of each department next to each of its locations.', tables: `${DEPT} DEPT_LOCATIONS(Dnumber, Dlocation)`,
        answer: 'SELECT Dname, Dlocation FROM DEPARTMENT NATURAL JOIN DEPT_LOCATIONS' },
      { ask: "Use JOIN. Show the first name, last name and address of everyone in the 'Research' department.", tables: 'EMPLOYEE(Fname, Lname, Address, Dno) DEPARTMENT(Dname, Dnumber)', answer: "SELECT Fname, Lname, Address FROM (EMPLOYEE JOIN DEPARTMENT ON Dno = Dnumber) WHERE Dname = 'Research'" },
      { ask: "For projects in 'Stafford', show Pnumber, Dnum and the manager's Lname, Address, Bdate.", tables: 'PROJECT(Pnumber, Plocation, Dnum) DEPARTMENT(Dnumber, Mgr_ssn) EMPLOYEE(Ssn, Lname, Address, Bdate)', answer: "SELECT Pnumber, Dnum, Lname, Address, Bdate FROM ((PROJECT JOIN DEPARTMENT ON Dnum = Dnumber) JOIN EMPLOYEE ON Mgr_ssn = Ssn) WHERE Plocation = 'Stafford'" },
      P('Which word can stand before JOIN without changing the result?', ['INNER', 'LEFT OUTER', 'NATURAL', 'FULL OUTER'], 'A', { B: 'It also keeps left rows with no match.', C: 'NATURAL picks the columns itself. No ON.', D: 'It keeps rows with no match on both sides.' }),
      P('For NATURAL JOIN of EMPLOYEE (with Dno) and DEPARTMENT, what must be renamed to Dno?', ['Dname', 'Dnumber', 'Mgr_ssn', 'Ssn'], 'B', { A: 'Dname is a name, not the number.', C: 'Mgr_ssn is the manager, not the number.', D: 'Ssn identifies an employee.' })],
    test: [{ ask: "Show every employee's last name next to their supervisor's last name. Keep employees with no supervisor.", tables: EMP,
        answer: 'SELECT E.Lname, S.Lname FROM EMPLOYEE E LEFT OUTER JOIN EMPLOYEE S ON E.Super_ssn = S.Ssn' }],
    hint: 'The table whose rows must all stay goes on the left of LEFT OUTER JOIN.' },

  { name: 'COUNT, SUM and AVG', show: `SELECT COUNT(*) AS People,
       SUM(Salary) AS Total,
       MAX(Salary) AS Highest
FROM   EMPLOYEE
WHERE  Dno = 4;`,
    explain: ['COUNT, SUM, MAX, MIN and AVG turn many rows into one row. AVG is the average. AS gives a result a name.',
      'COUNT(*) counts rows. COUNT(Hours) counts only rows where Hours is not NULL. SUM, MAX, MIN and AVG skip NULL too.',
      'WHERE works first. So only the rows that pass it are counted. These functions can stand in SELECT or in HAVING.',
      'SOME and ALL also work on a set of TRUE and FALSE values. SOME is TRUE if at least one is TRUE, like OR. ALL is TRUE only if all are TRUE, like AND.'],
    practice: [{ ask: 'Show the highest salary and the lowest salary of all employees.', tables: EMP, answer: 'SELECT MAX(Salary), MIN(Salary) FROM EMPLOYEE' },
      { ask: 'Show how many rows WORKS_ON has, and how many of its rows have known hours.', tables: WORKS, answer: 'SELECT COUNT(*), COUNT(Hours) FROM WORKS_ON' },
      { ask: 'Show the total hours that all employees work on project 30.', tables: WORKS, answer: 'SELECT SUM(Hours) FROM WORKS_ON WHERE Pno = 30' },
      { ask: "Show the sum, highest, lowest and average salary of the 'Research' department.", tables: 'EMPLOYEE(Salary, Dno) DEPARTMENT(Dname, Dnumber)', answer: "SELECT SUM(Salary) AS Total_Sal, MAX(Salary) AS Highest_Sal, MIN(Salary) AS Lowest_Sal, AVG(Salary) AS Average_Sal FROM (EMPLOYEE JOIN DEPARTMENT ON Dno = Dnumber) WHERE Dname = 'Research'" },
      P('A collection holds TRUE, FALSE, TRUE. What do SOME and ALL give?', ['SOME true, ALL true', 'SOME false, ALL false', 'SOME false, ALL true', 'SOME true, ALL false'], 'D', { A: 'ALL needs every element TRUE. One is FALSE.', B: 'SOME needs only one TRUE. There are two.', C: 'It is the other way round.' })],
    test: [{ ask: "Show how many employees the 'Research' department has, and their average salary.", tables: `${EMP} ${DEPT}`, also: person('111111111', 'NULL', 5),
        answer: "SELECT COUNT(*), AVG(Salary) FROM EMPLOYEE JOIN DEPARTMENT ON Dno = Dnumber WHERE Dname = 'Research'" }],
    hint: 'Ask yourself if NULL values must be counted. COUNT(*) counts them, COUNT(column) does not.' },

  { name: 'GROUP BY and HAVING', show: `SELECT   Plocation, COUNT(*)
FROM     PROJECT
WHERE    Dnum <> 1
GROUP BY Plocation
HAVING   COUNT(*) > 1
ORDER BY Plocation;`,
    explain: ['GROUP BY makes one result row for each group. Here, one for each location, the grouping attribute. A plain column in SELECT must be in GROUP BY. Slides: show the grouping attribute too.',
      'WHERE removes rows before grouping. HAVING removes whole groups after it. Totals like COUNT or MAX go in SELECT or HAVING, never in WHERE.',
      'The order: SELECT, FROM, [WHERE], [GROUP BY], [HAVING], [ORDER BY]. Parts in [ ] may be left out. Rows with NULL in the group column make their own group.'],
    practice: [{ ask: 'For each department number in EMPLOYEE, show it, how many employees it has and their average salary.', tables: EMP, also: person('111111111', 'NULL', 4),
        answer: 'SELECT Dno, COUNT(*), AVG(Salary) FROM EMPLOYEE GROUP BY Dno' },
      { ask: 'For each project number (Pno) in WORKS_ON, show it and the total hours on it.', tables: WORKS, answer: 'SELECT Pno, SUM(Hours) FROM WORKS_ON GROUP BY Pno' },
      { ask: 'Show the Essn of everyone who works on more than one project, and on how many.', tables: WORKS, answer: 'SELECT Essn, COUNT(*) FROM WORKS_ON GROUP BY Essn HAVING COUNT(*) > 1' },
      { ask: 'For each project, show its number, its name and how many employees work on it.', tables: 'PROJECT(Pnumber, Pname) WORKS_ON(Essn, Pno)', answer: 'SELECT Pnumber, Pname, COUNT(*) FROM PROJECT, WORKS_ON WHERE Pnumber = Pno GROUP BY Pnumber, Pname' }],
    test: [{ ask: 'For each project with more than two workers, show its number, its name and how many people work on it.', tables: `${PROJ} ${WORKS}`,
        answer: 'SELECT Pnumber, Pname, COUNT(*) FROM PROJECT, WORKS_ON WHERE Pnumber = Pno GROUP BY Pnumber, Pname HAVING COUNT(*) > 2' }],
    hint: 'A test about one row goes in WHERE. A test about a whole group goes in HAVING.' },

  { name: 'WITH and CASE', show: `WITH BIG (Dno) AS
 (SELECT Dno FROM EMPLOYEE
  GROUP BY Dno HAVING COUNT(*) > 2)
SELECT Lname FROM EMPLOYEE
WHERE  Dno IN (SELECT Dno FROM BIG);

UPDATE PROJECT SET Plocation =
  CASE WHEN Dnum = 4 THEN 'Houston'
       ELSE Plocation END;`,
    explain: ['WITH makes a temporary view for one query: WITH name (column) AS (query), then your SELECT. To read it, write IN (SELECT Dno FROM BIG). Not every system has it.',
      'CASE picks a value: CASE WHEN test THEN value, more WHEN lines, ELSE value, END. Without ELSE you get NULL. It can stand anywhere a value is expected: in a query, INSERT or UPDATE.',
      'To count only some people in big departments, find the big departments first. A WHERE on salary would also shrink the count in HAVING.'],
    practice: [{ ask: 'One UPDATE: raise salaries by 2000 in department 5, 1500 in 4, and 3000 in 1. Others stay.', tables: 'EMPLOYEE(Ssn, Salary, Dno)', look: 'SELECT Ssn, Salary FROM EMPLOYEE', answer: 'UPDATE EMPLOYEE SET Salary = CASE WHEN Dno = 5 THEN Salary + 2000 WHEN Dno = 4 THEN Salary + 1500 WHEN Dno = 1 THEN Salary + 3000 ELSE Salary END' },
      { ask: 'Use WITH. Show the last name of everyone in a department that has more than 3 employees.', tables: EMP, also: person('111111111', 1, 4) + person('222222222', 1, 4),
        answer: 'WITH BIG (Dno) AS (SELECT Dno FROM EMPLOYEE GROUP BY Dno HAVING COUNT(*) > 3) SELECT Lname FROM EMPLOYEE WHERE Dno IN (SELECT Dno FROM BIG)' },
      P('Count the people over 40000 in departments of more than 5. Why is WHERE Salary > 40000 ... HAVING COUNT(*) > 5 wrong?', ['HAVING then counts only the high earners', 'WHERE cannot compare salaries', 'HAVING must come before GROUP BY'], 'A', { B: 'WHERE may compare any single value.', C: 'HAVING comes after GROUP BY.' })],
    test: [{ ask: 'For each department with more than 3 employees, show its number and how many of its people earn more than 35000.', tables: EMP, also: person('111111111', 1, 4) + person('222222222', 1, 4),
        answer: 'WITH BIGDEPTS (Dno) AS (SELECT Dno FROM EMPLOYEE GROUP BY Dno HAVING COUNT(*) > 3) SELECT Dno, COUNT(*) FROM EMPLOYEE WHERE Salary > 35000 AND Dno IN (SELECT Dno FROM BIGDEPTS) GROUP BY Dno' },
      { ask: 'Use one UPDATE. Add 5 hours to every row of project 10 and 2 hours to every row of project 30. Others stay.', tables: WORKS, look: 'SELECT * FROM WORKS_ON',
        answer: 'UPDATE WORKS_ON SET Hours = CASE WHEN Pno = 10 THEN Hours + 5 WHEN Pno = 30 THEN Hours + 2 ELSE Hours END' }],
    hint: 'Count the whole department in one query. Filter the salaries in another. CASE always closes with END.' },

  { name: 'Recursive queries', show: `WITH RECURSIVE SUP_EMP (SupSsn, EmpSsn) AS
 (SELECT Super_ssn, Ssn FROM EMPLOYEE
  UNION
  SELECT S.SupSsn, E.Ssn
  FROM   EMPLOYEE AS E, SUP_EMP AS S
  WHERE  E.Super_ssn = S.EmpSsn)
SELECT * FROM SUP_EMP;`,
    explain: ['EMPLOYEE points to itself with Super_ssn. "Everyone under a boss, at all levels" needs a query that reads its own result: WITH RECURSIVE.',
      'The first SELECT gives the direct pairs: boss, worker. The second one adds one level more. UNION puts them together.',
      'It repeats until nothing new appears. This is called the fixed point. Use UNION, not UNION ALL.'],
    practice: [{ kind: 'pick', ask: 'SUP holds (boss, worker) pairs: (Borg, Wong) and (Wong, Smith). Which pair does recursion add?',
        pick: ['(Smith, Borg)', '(Wong, Borg)', '(Borg, Smith)', '(Smith, Wong)'], answer: 'C',
        no: { A: 'The boss is written first. Smith is not above Borg.', B: 'Borg is above Wong, not below.', D: 'That turns an old pair around. Wong is the boss there.' } },
      { ask: "Use WITH RECURSIVE. Show the Ssn of everyone under '888665555', at all levels.", tables: 'EMPLOYEE(Ssn, Super_ssn)', also: "INSERT INTO EMPLOYEE(Fname, Lname, Ssn, Super_ssn, Dno) VALUES ('Test', 'T', '111111111', NULL, 4), ('Test', 'U', '222222222', '111111111', 4);", answer: "WITH RECURSIVE SUP_EMP (SupSsn, EmpSsn) AS (SELECT Super_ssn, Ssn FROM EMPLOYEE UNION SELECT S.SupSsn, E.Ssn FROM EMPLOYEE AS E, SUP_EMP AS S WHERE E.Super_ssn = S.EmpSsn) SELECT EmpSsn FROM SUP_EMP WHERE SupSsn = '888665555'" },
      P('When does a recursive query stop adding rows?', ['After two levels', 'At a fixed point: nothing new appears', 'When it reaches the first NULL', 'After one pass over the table'], 'B', { A: 'It goes as deep as the data goes.', C: 'NULL does not end it.', D: 'One pass gives only the first level.' })],
    test: [{ ask: "Show the Ssn of everyone under '333445555', directly or at any lower level.", tables: 'EMPLOYEE(Ssn, Super_ssn)', also: "INSERT INTO EMPLOYEE(Fname, Lname, Ssn, Super_ssn, Dno) VALUES ('Test', 'T', '111111111', '123456789', 5);", answer: "WITH RECURSIVE SUP_EMP (SupSsn, EmpSsn) AS (SELECT Super_ssn, Ssn FROM EMPLOYEE UNION SELECT S.SupSsn, E.Ssn FROM EMPLOYEE AS E, SUP_EMP AS S WHERE E.Super_ssn = S.EmpSsn) SELECT EmpSsn FROM SUP_EMP WHERE SupSsn = '333445555'" }],
    hint: 'Start with the direct pairs. Then UNION. Then join EMPLOYEE to the table itself.' },

  { name: 'Views', show: `CREATE VIEW DEPT5EMP AS
SELECT * FROM EMPLOYEE
WHERE  Dno = 5;

CREATE VIEW PAY (Dept, Total) AS
SELECT Dno, SUM(Salary)
FROM   EMPLOYEE
GROUP BY Dno;`,
    explain: ['A view is one table made from other tables. It is a virtual table: a saved query, its rows need not be stored. Write CREATE VIEW, a name, AS, then a SELECT.',
      'New column names can go in brackets after the name. Queries use a view in FROM, like a table. It is always up to date: that is the job of the DBMS. DROP VIEW removes it.',
      'An in-line view is a query inside FROM: SELECT ... FROM (SELECT ...) AS T. It exists only for that one query.',
      'Views also control access: they hide columns or rows from users. Someone who may see only department 5 gets DEPT5EMP. GRANT and REVOKE give and take rights.'],
    practice: [{ ask: "Create the view HOUSTON_PROJ with the columns Pnumber, Pname, in this order, of the projects located in 'Houston'.", tables: PROJ, look: 'SELECT * FROM HOUSTON_PROJ',
        answer: "CREATE VIEW HOUSTON_PROJ AS SELECT Pnumber, Pname FROM PROJECT WHERE Plocation = 'Houston'" },
      { ask: 'Create the view WORKS_ON1 (Fname, Lname, Pname, Hours): who works on which project, and how long.', tables: `${EMP} ${PROJ} ${WORKS}`, look: 'SELECT * FROM WORKS_ON1',
        answer: 'CREATE VIEW WORKS_ON1 AS SELECT Fname, Lname, Pname, Hours FROM EMPLOYEE, PROJECT, WORKS_ON WHERE Ssn = Essn AND Pno = Pnumber' },
      P('What is an in-line view?', ['A view stored on one line', 'A query written in the FROM clause', 'A view made with WITH CHECK OPTION', 'A materialized view'], 'B', { A: 'Lines do not matter in SQL.', C: 'That only limits changes.', D: 'That one is stored as a table.' }),
      P('A user may see only the staff of department 5. What do you give them?', ['The table EMPLOYEE', 'A view with WHERE Dno = 5', 'A trigger on EMPLOYEE', 'A copy of DEPARTMENT'], 'B', { A: 'Then they see every department.', C: 'A trigger does not hide rows.', D: 'DEPARTMENT holds no employees.' })],
    test: [{ ask: 'Create the view DEPT_INFO (Dept_name, No_of_emps, Total_sal): the name, number of employees and total salary of each department.', tables: `${DEPT} ${EMP}`,
        look: 'SELECT * FROM DEPT_INFO', also: person('111111111', 'NULL', 5),
        answer: 'CREATE VIEW DEPT_INFO (Dept_name, No_of_emps, Total_sal) AS SELECT Dname, COUNT(*), SUM(Salary) FROM DEPARTMENT, EMPLOYEE WHERE Dnumber = Dno GROUP BY Dname' }],
    hint: 'Write the SELECT first and check it. Then put CREATE VIEW, the name and AS in front.' },

  { name: 'Updating views', show: `CREATE VIEW DEPT4EMP AS
SELECT * FROM EMPLOYEE
WHERE  Dno = 4
WITH CHECK OPTION;

UPDATE DEPT_INFO
SET    Total_sal = 100000
WHERE  Dname = 'Research';

Refused: Total_sal is a computed value.`,
    explain: ['A view of one table that keeps the primary key can be updated. One with totals cannot. One with joins often cannot: the DBMS cannot tell which change you mean.',
      'Write WITH CHECK OPTION at the end of a view that people will update. It refuses changes that push a row out of the view.',
      'Query modification: a query on the view becomes a query on the base tables. Nothing is stored. It is slow when the query of the view is complex.',
      'View materialization: the DBMS stores the view as a table when it is first queried. Incremental update then changes only the rows that need it.',
      'When is it updated? Immediate: as soon as the tables change. Lazy: when a query needs it. Periodic: from time to time, so it can be old. Banks and stores use periodic.'],
    practice: [{ kind: 'pick', ask: 'Which view can be updated?',
        pick: ['SUM of salaries for each Dno', 'Ssn and Salary from EMPLOYEE', 'COUNT of workers on each Pno', 'AVG salary of department 5'], answer: 'B',
        no: { A: 'A SUM is computed. No single row holds it.', C: 'A COUNT is computed. It cannot be changed.', D: 'An AVG is computed from many rows.' } },
      P('UPDATE DEPT_INFO SET Total_sal = 100000 ... Why is it refused?', ['Total_sal is a computed value', 'DEPT_INFO has no rows', 'Views can never be updated', 'The WITH clause is missing'], 'A', { B: 'The view has a row for each department.', C: 'Some views can: one table, key kept.', D: 'WITH has nothing to do with it.' }),
      P('What does WITH CHECK OPTION do?', ['Stores the view as a real table', 'Adds a CHECK to the base table', 'Keeps changed rows inside the view', 'Updates the view from time to time'], 'C', { A: 'That is materialization.', B: 'The base table gets no new rule.', D: 'That is periodic update.' }),
      { ask: 'Create the view STAFF1 with all columns of the employees of department 1. Refuse changes that push a row out of it.', tables: EMP, look: "SELECT check_option, (SELECT COUNT(*) FROM STAFF1) FROM information_schema.views WHERE table_name = 'staff1'",
        answer: 'CREATE VIEW STAFF1 AS SELECT * FROM EMPLOYEE WHERE Dno = 1 WITH CHECK OPTION' }],
    test: [{ kind: 'pick', ask: 'A stored view uses periodic update. What can happen?',
        pick: ['A query may get old data', 'Each query runs it all again', 'Each change updates it at once', 'A query updates it first'], answer: 'A',
        no: { B: 'That is query modification. Nothing is stored there.', C: 'That is immediate update.', D: 'That is lazy update.' } }],
    hint: 'Ask which row of a real table must change. If you cannot say, the view cannot be updated.' },

  { name: 'ALTER and DROP', show: `ALTER TABLE PROJECT
  ADD COLUMN Start_date DATE;

ALTER TABLE PROJECT
  DROP COLUMN Plocation CASCADE;

ALTER TABLE PROJECT
  ALTER COLUMN Dnum SET DEFAULT 1;

DROP TABLE WORKS_ON;`,
    explain: ['ALTER TABLE changes a table that exists, while the database runs. This is schema evolution: nothing is compiled again. ADD COLUMN takes a name and a type. DROP COLUMN takes a name.',
      'CASCADE also removes what depends on it, like a view. RESTRICT refuses if something depends on it. ALTER COLUMN can SET DEFAULT or DROP DEFAULT.',
      'ALTER TABLE can also add or drop a constraint that has a name: ALTER TABLE EMPLOYEE DROP CONSTRAINT EMPSUPERFK CASCADE.',
      'DROP TABLE removes the table and its rows. DELETE only removes rows. DROP SCHEMA COMPANY CASCADE removes the schema and everything in it: tables, views, constraints.',
      'Most commands of these chapters are standard SQL. CREATE INDEX and DROP INDEX are not. They exist in many systems anyway.'],
    practice: [{ ask: 'Add a column Budget, a whole number, to the table PROJECT.', tables: PROJ, look: columns('project', 'column_name, data_type'), answer: 'ALTER TABLE PROJECT ADD COLUMN Budget INT' },
      { ask: 'Remove the column Address from EMPLOYEE, with everything that depends on it.', tables: EMP, look: columns('employee', 'column_name'), also: 'CREATE VIEW ADDRESSES AS SELECT Address FROM EMPLOYEE;', answer: 'ALTER TABLE EMPLOYEE DROP COLUMN Address CASCADE' },
      { ask: "Make '333445555' the default value of Mgr_ssn in DEPARTMENT.", tables: DEPT, look: columns('department', 'column_name, column_default'), answer: "ALTER TABLE DEPARTMENT ALTER COLUMN Mgr_ssn SET DEFAULT '333445555'" },
      P('Which command removes the constraint EMPSUPERFK from EMPLOYEE?', ['DROP TABLE EMPSUPERFK;', 'ALTER TABLE EMPLOYEE DROP COLUMN EMPSUPERFK;', 'ALTER TABLE EMPLOYEE DROP CONSTRAINT EMPSUPERFK CASCADE;', 'DELETE CONSTRAINT EMPSUPERFK;'], 'C', { A: 'It is not a table.', B: 'It is a constraint, not a column.', D: 'DELETE removes rows only.' }),
      P('What does DROP SCHEMA COMPANY CASCADE remove?', ['Only the rows', 'Only the empty tables', 'The schema and everything in it', 'Only the views'], 'C', { A: 'That is DELETE, table by table.', B: 'CASCADE removes full tables too.', D: 'Tables and constraints go too.' }),
      P('Which command takes away the default of Mgr_ssn? It starts: ALTER TABLE DEPARTMENT', ['ALTER COLUMN Mgr_ssn DROP DEFAULT;', 'DROP COLUMN Mgr_ssn;', 'ALTER COLUMN Mgr_ssn SET DEFAULT;', 'DROP CONSTRAINT Mgr_ssn;'], 'A', { B: 'That removes the whole column.', C: 'SET DEFAULT needs a value.', D: 'Mgr_ssn is a column, not a constraint.' }),
      P('A view uses Address. What does DROP COLUMN Address RESTRICT do?', ['Drops the column and the view', 'Refuses to drop the column', 'Empties the column', 'Drops the view only'], 'B', { A: 'That is CASCADE.', C: 'RESTRICT changes nothing here.', D: 'Nothing is dropped.' }),
      P('Which command in the slide table is NOT part of standard SQL?', ['CREATE VIEW', 'CREATE INDEX', 'DROP TABLE', 'ALTER TABLE'], 'B', { A: 'CREATE VIEW is standard.', C: 'DROP TABLE is standard.', D: 'ALTER TABLE is standard.' })],
    test: [{ ask: 'Add a column Job, text up to 12, to EMPLOYEE.', tables: EMP, look: columns('employee', 'column_name, data_type, character_maximum_length'), answer: 'ALTER TABLE EMPLOYEE ADD COLUMN Job VARCHAR(12)' },
      { ask: 'Remove the table DEPENDENT from the database, not only its rows.', tables: DEPN, look: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name", answer: 'DROP TABLE DEPENDENT' }],
    hint: 'ALTER changes a table. DROP removes something. Say TABLE or COLUMN after it.' },

  { name: 'Assertions', show: `CREATE ASSERTION SALARY_CONSTRAINT
CHECK (NOT EXISTS (
 SELECT *
 FROM  EMPLOYEE E, EMPLOYEE M, DEPARTMENT D
 WHERE E.Salary > M.Salary
   AND E.Dno = D.Dnumber
   AND D.Mgr_ssn = M.Ssn));`,
    explain: ['An assertion is a rule that must always be true, also across tables. Write a query for rows that break the rule, inside CHECK (NOT EXISTS ...).',
      'In the example, E is an employee and M is the manager of the same department. The query finds everyone who earns more than M. No such row may exist.',
      'Use an assertion only when a simple CHECK is not enough. CHECK is for one column or domain. This computer cannot run assertions, so here you choose answers.'],
    practice: [P('Rule: no employee works on more than 4 projects. What goes inside CHECK (NOT EXISTS (...))?', ['SELECT Essn FROM WORKS_ON GROUP BY Essn HAVING COUNT(*) > 4', 'SELECT Essn FROM WORKS_ON GROUP BY Essn HAVING COUNT(*) <= 4', 'SELECT * FROM WORKS_ON', 'COUNT(*) <= 4'], 'A', { B: 'These obey the rule. You need the rule breakers.', C: 'Then no one could work on anything.', D: 'NOT EXISTS needs a query, not a test.' }),
      P('CHECK (NOT EXISTS (... WHERE E.Salary > M.Salary AND E.Dno = D.Dnumber AND D.Mgr_ssn = M.Ssn)). The rule?', ['No one earns more than their manager', 'Every manager earns the same', 'Every department has a manager', 'No one earns more than the supervisor'], 'A', { B: 'It only compares with greater than.', C: 'It does not look for empty departments.', D: 'M is the department manager: Mgr_ssn.' }),
      P('Which rule needs an assertion, not a simple CHECK?', ['Salary is over 0', 'Dnumber is from 1 to 20',"Sex is 'M' or 'F'",'No one earns more than their manager'], 'D', { A: 'One column: CHECK is enough.', B: 'One column: CHECK is enough.', C: 'One column: CHECK is enough.' })],
    test: [{ kind: 'pick', ask: 'CHECK (NOT EXISTS (SELECT * FROM PROJECT, DEPARTMENT WHERE Dnum = Dnumber AND Plocation <> \'Houston\')). What is the rule?',
        pick: ['No project is in Houston', 'Every project is in Houston', 'Some project is in Houston', 'Every department has a project'], answer: 'B',
        no: { A: 'The query finds projects outside Houston. Those are not allowed.', C: 'NOT EXISTS forbids every bad row. It does not ask for one.', D: 'A department with no project gives no row here.' } }],
    hint: 'Write the query for the rows that break the rule. Then say that they must not exist.' },

  { name: 'Triggers', show: `CREATE TRIGGER SALARY_VIOLATION
BEFORE INSERT OR UPDATE OF Salary, Super_ssn
ON EMPLOYEE FOR EACH ROW
WHEN (NEW.Salary >
  (SELECT Salary FROM EMPLOYEE
   WHERE Ssn = NEW.Super_ssn))
INFORM_SUPERVISOR(NEW.Super_ssn, NEW.Ssn);`,
    explain: ['A trigger watches the database and acts by itself. That makes it an active database. It has an event (when to look), a condition (WHEN) and an action (what to do).',
      'In the example, NEW is the row being added or changed. FOR EACH ROW runs the trigger once for every changed row. The action here tells the supervisor.',
      'Assertions and triggers express rules that the tables alone cannot. Real systems write triggers in different ways. So here you choose answers.'],
    practice: [P('BEFORE INSERT OR UPDATE OF Salary, Super_ssn ON EMPLOYEE. What is the event here?', ['INFORM_SUPERVISOR runs', 'The new salary is higher', 'A salary or supervisor is added or changed', 'An employee is deleted'], 'C', { A: 'That is the action: what the trigger does.', B: 'That is the condition, after WHEN.', D: 'The trigger does not watch for deleting.' }),
      P('What are the three parts of a typical trigger?', ['Event, condition, action', 'Table, key, value', 'Select, from, where', 'Insert, update, delete'], 'A', { B: 'Those describe data, not a rule.', C: 'That is a query.', D: 'Those are possible events only.' })],
    test: [{ kind: 'pick', ask: '"Before a salary changes, if it is higher than the boss\'s salary, tell the boss." Which is the condition?',
        pick: ['A salary changes', 'Tell the boss', 'The word "before"', 'It is higher than the boss\'s salary'], answer: 'D',
        no: { A: 'That is the event: when the database looks.', B: 'That is the action.', C: 'It says when the event is checked. It tests nothing.' } }],
    hint: 'Event: when. Condition: if. Action: then do.' },
] };
