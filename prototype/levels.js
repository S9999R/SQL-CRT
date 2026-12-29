// Chapters and sub-levels, from the course slides. A sub-level with `show` is ready: `show` goes on the
// screen, `explain` is what Jake says page by page, `hint` is his help. Plain strings are not built yet.
export const CHAPTERS = [
  { name: 'Chapter 6', topic: 'Basic SQL', levels: [
    { name: 'Create a table', show: `CREATE TABLE DEPARTMENT
( Dname    VARCHAR(15)  NOT NULL,
  Dnumber  INT          NOT NULL,
  Mgr_ssn  CHAR(9)      NOT NULL,
  Mgr_start_date  DATE );`,
      explain: ['CREATE TABLE makes a new, empty table. Name the table first. Then list its columns inside brackets.', 'Every column needs a type. INT is a whole number. CHAR(9) is exactly 9 characters. VARCHAR(15) is up to 15. DATE is a date.', 'NOT NULL means the column can never be empty. End the command with a semicolon.'],
      hint: 'Put a comma after every column except the last one.' },
    { name: 'Keys and rules', show: `CREATE TABLE DEPARTMENT
( Dname    VARCHAR(15)  NOT NULL UNIQUE,
  Dnumber  INT      CHECK (Dnumber > 0),
  Mgr_ssn  CHAR(9)  DEFAULT '888665555',
  PRIMARY KEY (Dnumber) );`,
      explain: ['The PRIMARY KEY identifies each row. It cannot repeat, and it cannot be empty.', 'UNIQUE means no two rows share a value. CHECK rejects values that break a rule.', 'DEFAULT fills in a value when you do not give one.'],
      hint: 'PRIMARY KEY can go on its own line at the end, with the column name in brackets.' },
    { name: 'Link two tables', show: `CREATE TABLE PROJECT
( Pname    VARCHAR(15)  NOT NULL,
  Pnumber  INT          PRIMARY KEY,
  Dnum     INT          NOT NULL,
  FOREIGN KEY (Dnum)
    REFERENCES DEPARTMENT(Dnumber)
    ON UPDATE CASCADE );`,
      explain: ['A FOREIGN KEY links this table to another one. Here, every project belongs to a department that must exist.', 'ON UPDATE CASCADE means: if the department number changes, change it here too. ON DELETE can use CASCADE, SET NULL or SET DEFAULT.'],
      hint: 'FOREIGN KEY names the column here. REFERENCES names the table and column it points to.' },
    { name: 'SELECT and WHERE', show: `SELECT Bdate, Address
FROM   EMPLOYEE
WHERE  Fname = 'John' AND Minit = 'B'
       AND Lname = 'Smith';`,
      explain: ['SELECT picks the columns. FROM picks the table. WHERE keeps only the rows that match.', 'This finds the birth date and address of John B. Smith. Text always goes inside single quotes.'],
      hint: 'Write it in this order: SELECT, FROM, WHERE.' },
    { name: 'Join and rename tables', show: `SELECT E.Lname, D.Dname
FROM   EMPLOYEE AS E, DEPARTMENT AS D
WHERE  E.Dno = D.Dnumber;`,
      explain: ['Two tables in FROM give you every possible pair of rows. WHERE keeps only the pairs that belong together.', 'AS gives a table a short name. E.Lname means the Lname column of EMPLOYEE.'],
      hint: 'Forget the WHERE and you get every employee paired with every department.' },
    { name: 'DISTINCT and UNION', show: `SELECT DISTINCT Salary
FROM   EMPLOYEE;

SELECT Ssn FROM EMPLOYEE WHERE Dno = 5
UNION
SELECT Super_ssn FROM EMPLOYEE WHERE Dno = 5;`,
      explain: ['SQL keeps repeated rows unless you tell it not to. DISTINCT removes them.', 'UNION joins two results into one list. INTERSECT keeps rows found in both. EXCEPT keeps rows found only in the first.'],
      hint: 'Both sides of a UNION need the same number of columns, with matching types.' },
    { name: 'Search, range and order', show: `SELECT Fname, Lname, Salary
FROM   EMPLOYEE
WHERE  Address LIKE '%Houston%'
  AND  Salary BETWEEN 30000 AND 40000
ORDER BY Salary DESC, Lname ASC;`,
      explain: ['LIKE searches inside text. The % sign stands for any characters. An underscore stands for exactly one.', 'BETWEEN includes both ends. ORDER BY sorts the result: ASC goes up, DESC goes down.'],
      hint: 'ORDER BY always comes last.' },
    { name: 'Add, change, delete rows', show: `INSERT INTO DEPT_LOCATIONS
VALUES (4, 'Houston');

UPDATE PROJECT
SET    Plocation = 'Bellaire', Dnum = 5
WHERE  Pnumber = 10;

DELETE FROM EMPLOYEE
WHERE  Lname = 'Brown';`,
      explain: ['INSERT adds a row. Give the values in the same order as the columns.', 'UPDATE changes rows. SET says what to change. WHERE says which rows.', 'DELETE removes rows. Without a WHERE, it removes all of them.'],
      hint: 'Write the WHERE first in your head. Without it, UPDATE and DELETE hit every row.' },
  ] },
  { name: 'Chapter 7', topic: 'Advanced SQL', levels: ['NULL and unknown', 'Queries inside queries', 'EXISTS and NOT EXISTS', 'Types of JOIN', 'COUNT, SUM and AVG', 'GROUP BY and HAVING', 'WITH, CASE, recursion', 'Views', 'ALTER and DROP', 'Assertions and triggers'] },
  { name: 'Chapter 8', topic: 'Relational algebra', levels: ['Select, project, rename', 'Union and difference', 'Product and join', 'Division', 'Totals and groups', 'Outer joins'] },
  { name: 'Chapter 9', topic: 'Diagram to tables', levels: ['Entities', 'Weak entities', '1:1 and 1:N links', 'M:N links', 'Many values, many links', 'Ship tracking'] },
  { name: 'Chapter 14', topic: 'Normalization', levels: ['Bad tables', 'Dependencies', 'First normal form', 'Second normal form', 'Third normal form'] },
];
