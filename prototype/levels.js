// Chapters and sub-levels, from the course slides. Plain strings are not built yet. In a sub-level that is built:
//   show      the example on the screen        explain   what Jake says, page by page        hint   his help
//   practice  tasks to do right after it, with no shocks        test   its questions in the chapter test
// A task: `ask`, `tables` (columns to show), `answer` (one right command). `look` is a query that shows what a change did,
// `table` is a table to create, `probes` are commands tried on it, each with what to say if it behaves wrongly.
// `named` is the name the new column must get.
// `also` is SQL that adds rows: the answer must be right for those too, so a lucky guess does not pass.
// Tasks that are not SQL have a `kind`:
//   algebra  `answer` is relational algebra, checked by running it
//   pick     `pick` are up to 5 options, `answer` is the letter, `no` says why each other letter is wrong
//   schema   `answer` is tables like  WORKS_ON(Essn* FK, Pno* FK, Hours)  with * for the key. `or` lists other right answers. `free`: names and FK do not matter
import { CHAPTER7 } from './chapter7.js';
import { CHAPTER8 } from './chapter8.js';
import { CHAPTER9 } from './chapter9.js';
import { CHAPTER14 } from './chapter14.js';
const EMP = 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)',
  DOMAINS = "SELECT typname, format_type(typbasetype, typtypmod) FROM pg_type WHERE typtype = 'd' AND typnamespace = 'public'::regnamespace",
  SCHEMAS = "SELECT nspname, nspowner::regrole FROM pg_namespace WHERE nspname !~ '^(pg_|information_schema$|public$)'";
export const CHAPTERS = [
  { name: 'Chapter 6', topic: 'Basic SQL', levels: [
    { name: 'Create a table', show: `CREATE TABLE DEPARTMENT
( Dname    VARCHAR(15)  NOT NULL,
  Dnumber  INT          NOT NULL,
  Mgr_ssn  CHAR(9)      NOT NULL,
  Mgr_start_date  DATE );`,
      explain: ['CREATE TABLE makes a new, empty table. Name the table first. Then list its columns inside brackets.', 'Every column needs a type. INT is a whole number. CHAR(9) is exactly 9 characters. VARCHAR(15) is up to 15. DATE is a date.', 'NOT NULL means the column can never be empty. End the command with a semicolon.'],
      practice: [{ table: 'DEPT_LOCATIONS', ask: 'Create the table DEPT_LOCATIONS. Dnumber: whole number, never empty. Dlocation: text up to 15, never empty.',
        answer: 'CREATE TABLE DEPT_LOCATIONS (Dnumber INT NOT NULL, Dlocation VARCHAR(15) NOT NULL)' }],
      test: [{ table: 'DEPENDENT', ask: 'Create the table DEPENDENT. Essn: exactly 9 characters, never empty. Dependent_name: text up to 15, never empty. Sex: exactly 1 character. Bdate: a date.',
        answer: 'CREATE TABLE DEPENDENT (Essn CHAR(9) NOT NULL, Dependent_name VARCHAR(15) NOT NULL, Sex CHAR(1), Bdate DATE)' }],
      hint: 'Put a comma after every column except the last one.' },
    { name: 'Keys and rules', show: `CREATE TABLE DEPARTMENT
( Dname    VARCHAR(15)  NOT NULL UNIQUE,
  Dnumber  INT      CHECK (Dnumber > 0),
  Mgr_ssn  CHAR(9)  DEFAULT '888665555',
  PRIMARY KEY (Dnumber) );`,
      explain: ['The PRIMARY KEY identifies each row. It cannot repeat, and it cannot be empty.', 'UNIQUE means no two rows share a value. CHECK rejects values that break a rule.', 'DEFAULT fills in a value when you do not give one.'],
      practice: [{ table: 'DEPARTMENT', ask: 'Create the table DEPARTMENT. Dname: text up to 15, never empty, no repeats. Dnumber: whole number above 0, and it is the primary key.',
        answer: 'CREATE TABLE DEPARTMENT (Dname VARCHAR(15) NOT NULL UNIQUE, Dnumber INT PRIMARY KEY CHECK (Dnumber > 0))',
        probes: [["INSERT INTO DEPARTMENT(Dname, Dnumber) VALUES ('A', 1)", 'A normal department is refused.'], ["INSERT INTO DEPARTMENT(Dname, Dnumber) VALUES ('B', 1)", 'Dnumber can repeat. It needs a key.'],
          ["INSERT INTO DEPARTMENT(Dname, Dnumber) VALUES ('A', 2)", 'Dname can repeat.'], ["INSERT INTO DEPARTMENT(Dname, Dnumber) VALUES ('C', 0)", 'Dnumber can be 0.'], ["INSERT INTO DEPARTMENT(Dname, Dnumber) VALUES ('D', 900)", 'Department 900 is refused.']] }],
      test: [{ table: 'WORKS_ON', ask: 'Create the table WORKS_ON. Essn: exactly 9 characters. Pno: whole number. Hours: whole number, 0 if not given, never below 0. The primary key is Essn and Pno together.',
        answer: 'CREATE TABLE WORKS_ON (Essn CHAR(9), Pno INT, Hours INT DEFAULT 0 CHECK (Hours >= 0), PRIMARY KEY (Essn, Pno))',
        probes: [["INSERT INTO WORKS_ON(Essn, Pno) VALUES ('111111111', 1)", 'A normal row is refused.'], ['SELECT Hours FROM WORKS_ON', 'Hours is not 0 when it is left out.'], ["INSERT INTO WORKS_ON VALUES ('111111111', 2, 5)", 'One employee cannot have two projects.'],
          ["INSERT INTO WORKS_ON VALUES ('222222222', 1, 0)", 'Two employees cannot share a project.'], ["INSERT INTO WORKS_ON VALUES ('111111111', 1, 5)", 'The same Essn and Pno can repeat.'], ["INSERT INTO WORKS_ON VALUES ('333333333', 1, -1)", 'Hours can be below 0.']] }],
      hint: 'PRIMARY KEY can go on its own line at the end, with the column name in brackets.' },
    { name: 'Link two tables', show: `CREATE TABLE PROJECT
( Pname    VARCHAR(15)  NOT NULL,
  Pnumber  INT          PRIMARY KEY,
  Dnum     INT          NOT NULL,
  FOREIGN KEY (Dnum)
    REFERENCES DEPARTMENT(Dnumber)
    ON UPDATE CASCADE );`,
      explain: ['A FOREIGN KEY links this table to another one. Here, every project belongs to a department that must exist.', 'ON UPDATE CASCADE means: if the department number changes, change it here too. ON DELETE can use CASCADE, SET NULL or SET DEFAULT.'],
      practice: [{ table: 'PROJECT', ask: 'Create the table PROJECT. Pnumber: whole number, the primary key. Dnum: whole number that must exist as Dnumber in DEPARTMENT.',
        answer: 'CREATE TABLE PROJECT (Pnumber INT PRIMARY KEY, Dnum INT REFERENCES DEPARTMENT(Dnumber))',
        probes: [['INSERT INTO PROJECT(Pnumber, Dnum) VALUES (1, 5)', 'A project in department 5 is refused.'], ['INSERT INTO PROJECT(Pnumber, Dnum) VALUES (1, 4)', 'Pnumber can repeat.'], ['INSERT INTO PROJECT(Pnumber, Dnum) VALUES (2, 99)', 'Department 99 does not exist, but it is accepted.']] }],
      test: [{ table: 'DEPENDENT', ask: 'Create the table DEPENDENT. Essn: exactly 9 characters, must exist as Ssn in EMPLOYEE. Dependent_name: text up to 15. The primary key is both together. When an employee is deleted, their dependents go too.',
        answer: 'CREATE TABLE DEPENDENT (Essn CHAR(9) REFERENCES EMPLOYEE(Ssn) ON DELETE CASCADE, Dependent_name VARCHAR(15), PRIMARY KEY (Essn, Dependent_name))',
        probes: [["INSERT INTO EMPLOYEE(Fname, Lname, Ssn, Dno) VALUES ('Test', 'Test', '000000001', 5)", ''], ["INSERT INTO DEPENDENT(Essn, Dependent_name) VALUES ('000000001', 'Ann')", 'A normal row is refused.'], ["INSERT INTO DEPENDENT(Essn, Dependent_name) VALUES ('000000001', 'Bob')", 'One employee cannot have two dependents.'],
          ["INSERT INTO DEPENDENT(Essn, Dependent_name) VALUES ('123456789', 'Ann')", 'Two dependents cannot share a name.'], ["INSERT INTO DEPENDENT(Essn, Dependent_name) VALUES ('000000001', 'Ann')", 'The same row can repeat.'], ["INSERT INTO DEPENDENT(Essn, Dependent_name) VALUES ('999999999', 'Ann')", 'Employee 999999999 does not exist, but is accepted.'],
          ["DELETE FROM EMPLOYEE WHERE Ssn = '000000001'", 'Deleting an employee is refused.'], ['SELECT COUNT(*) FROM DEPENDENT', 'The dependents stay when the employee is deleted.']] }],
      hint: 'FOREIGN KEY names the column here. REFERENCES names the table and column it points to.' },
    { name: 'SELECT and WHERE', show: `SELECT Bdate, Address
FROM   EMPLOYEE
WHERE  Fname = 'John' AND Minit = 'B'
       AND Lname = 'Smith';`,
      explain: ['SELECT picks the columns. FROM picks the table. WHERE keeps only the rows that match.', 'This finds the birth date and address of John B. Smith. Text always goes inside single quotes.'],
      practice: [{ ask: 'Show the first name and last name of every employee who earns more than 30000.', tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)',
        answer: 'SELECT Fname, Lname FROM EMPLOYEE WHERE Salary > 30000' }],
      test: [{ ask: "Show the Ssn and last name of every woman (Sex is 'F') in department 4 who earns less than 40000.", tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)',
        answer: "SELECT Ssn, Lname FROM EMPLOYEE WHERE Sex = 'F' AND Dno = 4 AND Salary < 40000" }],
      hint: 'Write it in this order: SELECT, FROM, WHERE.' },
    { name: 'Join and rename tables', show: `SELECT E.Lname, D.Dname
FROM   EMPLOYEE AS E, DEPARTMENT AS D
WHERE  E.Dno = D.Dnumber;`,
      explain: ['Two tables in FROM give you every possible pair of rows. WHERE keeps only the pairs that belong together.', 'AS gives a table a short name. E.Lname means the Lname column of EMPLOYEE.'],
      practice: [{ ask: 'Show the name of every project next to the name of the department that runs it.', tables: 'PROJECT(Pname, Pnumber, Plocation, Dnum) DEPARTMENT(Dname, Dnumber, Mgr_ssn, Mgr_start_date)',
        answer: 'SELECT Pname, Dname FROM PROJECT, DEPARTMENT WHERE Dnum = Dnumber' }],
      test: [{ ask: 'Show the last name of every employee next to the last name of their supervisor. Super_ssn is the Ssn of the supervisor.', tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)',
        answer: 'SELECT E.Lname, S.Lname FROM EMPLOYEE E, EMPLOYEE S WHERE E.Super_ssn = S.Ssn' }],
      hint: 'Forget the WHERE and you get every employee paired with every department.' },
    { name: 'DISTINCT and UNION', show: `SELECT DISTINCT Salary
FROM   EMPLOYEE;

SELECT Ssn FROM EMPLOYEE WHERE Dno = 5
UNION
SELECT Super_ssn FROM EMPLOYEE WHERE Dno = 5;`,
      explain: ['SQL keeps repeated rows unless you tell it not to. DISTINCT removes them.', 'UNION joins two results into one list. INTERSECT keeps rows found in both. EXCEPT keeps rows found only in the first.'],
      practice: [{ ask: 'Show every department number that appears in EMPLOYEE. No repeats.', tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', answer: 'SELECT DISTINCT Dno FROM EMPLOYEE' }],
      test: [{ ask: "Show, in one list with no repeats, the numbers of all projects located in 'Stafford' and all projects that employee '333445555' works on.", tables: 'PROJECT(Pname, Pnumber, Plocation, Dnum) WORKS_ON(Essn, Pno, Hours)',
        answer: "SELECT Pnumber FROM PROJECT WHERE Plocation = 'Stafford' UNION SELECT Pno FROM WORKS_ON WHERE Essn = '333445555'" }],
      hint: 'Both sides of a UNION need the same number of columns, with matching types.' },
    { name: 'Search, range and order', show: `SELECT Fname, Lname, Salary
FROM   EMPLOYEE
WHERE  Address LIKE '%Houston%'
  AND  Salary BETWEEN 30000 AND 40000
ORDER BY Salary DESC, Lname ASC;`,
      explain: ['LIKE searches inside text. The % sign stands for any characters. An underscore stands for exactly one.', 'BETWEEN includes both ends. ORDER BY sorts the result: ASC goes up, DESC goes down.'],
      practice: [{ ask: "Show the first and last name of every employee whose address contains 'Houston'. Sort by last name, A to Z.", tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', ordered: true,
        answer: "SELECT Fname, Lname FROM EMPLOYEE WHERE Address LIKE '%Houston%' ORDER BY Lname" }],
      test: [{ ask: "Show the last name and salary of employees who earn 25000 to 40000 and have a small 'a' in their last name. Highest salary first. Same salary: last name A to Z.", tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', ordered: true,
        answer: "SELECT Lname, Salary FROM EMPLOYEE WHERE Salary BETWEEN 25000 AND 40000 AND Lname LIKE '%a%' ORDER BY Salary DESC, Lname" }],
      hint: 'ORDER BY always comes last.' },
    { name: 'Add, change, delete rows', show: `INSERT INTO DEPT_LOCATIONS
VALUES (4, 'Houston');

UPDATE PROJECT
SET    Plocation = 'Bellaire', Dnum = 5
WHERE  Pnumber = 10;

DELETE FROM EMPLOYEE
WHERE  Lname = 'Brown';`,
      explain: ['INSERT adds a row. Give the values in the same order as the columns.', 'UPDATE changes rows. SET says what to change. WHERE says which rows.', 'DELETE removes rows. Without a WHERE, it removes all of them.'],
      practice: [{ ask: "Add a project: name 'Robots', number 40, location 'Houston', department 5.", tables: 'PROJECT(Pname, Pnumber, Plocation, Dnum)', look: 'SELECT * FROM PROJECT', answer: "INSERT INTO PROJECT VALUES ('Robots', 40, 'Houston', 5)" },
        { ask: "Move project 30 to 'Houston'.", tables: 'PROJECT(Pname, Pnumber, Plocation, Dnum)', look: 'SELECT * FROM PROJECT', answer: "UPDATE PROJECT SET Plocation = 'Houston' WHERE Pnumber = 30" },
        { ask: "Delete every dependent of employee '123456789'.", tables: 'DEPENDENT(Essn, Dependent_name, Sex, Bdate, Relationship)', look: 'SELECT * FROM DEPENDENT', answer: "DELETE FROM DEPENDENT WHERE Essn = '123456789'" }],
      test: [{ ask: 'Give every employee in department 5 a 10 percent raise.', tables: 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', look: 'SELECT Ssn, Salary FROM EMPLOYEE', answer: 'UPDATE EMPLOYEE SET Salary = Salary * 1.1 WHERE Dno = 5' },
        { ask: 'Delete every row in WORKS_ON with fewer than 10 hours.', tables: 'WORKS_ON(Essn, Pno, Hours)', look: 'SELECT * FROM WORKS_ON', answer: 'DELETE FROM WORKS_ON WHERE Hours < 10' }],
      hint: 'Write the WHERE first in your head. Without it, UPDATE and DELETE hit every row.' },
    { name: 'Math in SELECT', show: `SELECT E.Fname, E.Lname,
       1.1 * E.Salary AS Increased_sal
FROM   EMPLOYEE AS E, WORKS_ON AS W,
       PROJECT AS P
WHERE  E.Ssn = W.Essn
  AND  W.Pno = P.Pnumber
  AND  P.Pname = 'ProductX';`,                                                                       // slide 6-41
      explain: ['You can do math in SELECT: + adds, - subtracts, * multiplies, / divides. AS gives the new column a name.', 'This shows the pay of everyone on ProductX after a 10 percent raise. 1.1 times the salary is the old salary plus 10 percent.', 'Only the result shows the new pay. The table keeps the old salary. To really change it, use UPDATE.'],
      practice: [{ ask: 'Show the last name of every employee and their salary plus 1000. Call the new column New_sal.', tables: EMP, named: 'New_sal', answer: 'SELECT Lname, Salary + 1000 AS New_sal FROM EMPLOYEE' },
        { ask: 'Department 5 may get a 10 percent raise. Show the last name and the raised salary of its employees. Call the new column Increased_sal.', tables: EMP, named: 'Increased_sal', answer: 'SELECT Lname, 1.1 * Salary AS Increased_sal FROM EMPLOYEE WHERE Dno = 5' }],
      test: [{ ask: "Show the first name, last name and salary after a 10 percent raise of everyone who works on 'ProductY'. Call the new column Increased_sal.", tables: 'EMPLOYEE(Fname, Lname, Ssn, Salary, Dno) WORKS_ON(Essn, Pno, Hours) PROJECT(Pname, Pnumber, Plocation, Dnum)', named: 'Increased_sal',
        answer: "SELECT E.Fname, E.Lname, 1.1 * E.Salary AS Increased_sal FROM EMPLOYEE E, WORKS_ON W, PROJECT P WHERE E.Ssn = W.Essn AND W.Pno = P.Pnumber AND P.Pname = 'ProductY'" }],
      hint: 'A 10 percent raise is 1.1 * Salary. Write AS and the new name right after it.' },
    { name: 'UNION ALL', show: `SELECT Salary FROM EMPLOYEE WHERE Dno = 5
UNION ALL
SELECT Salary FROM EMPLOYEE WHERE Dno = 4;

UNION ALL   7 rows, repeats stay
UNION       5 rows, no repeats`,                                                                      // slide 6-39
      explain: ['UNION removes repeated rows. UNION ALL keeps every row from both sides.', 'Here three people earn 25000. UNION ALL shows it three times, so you get 7 rows. UNION shows it once, so you get 5.', 'EXCEPT ALL and INTERSECT ALL also count repeats. EXCEPT ALL takes away one copy for each match. INTERSECT ALL keeps one copy for each match.', 'Both sides must be type compatible: the same number of columns, with matching types.'],
      practice: [{ ask: 'Show, in one list, the Ssn of every employee in department 5 and the Essn of every row in DEPENDENT. Keep the repeats.', tables: EMP + ' DEPENDENT(Essn, Dependent_name, Sex, Bdate, Relationship)', answer: 'SELECT Ssn FROM EMPLOYEE WHERE Dno = 5 UNION ALL SELECT Essn FROM DEPENDENT' },
        { kind: 'pick', ask: 'The left query gives A, A, B. The right query gives A. What does left EXCEPT ALL right give?', pick: ['B', 'A, B', 'A, A, B', 'A'], answer: 'B', no: { A: 'That is EXCEPT without ALL. It removes every A.', C: 'One A on the right takes away one A on the left.', D: 'That is INTERSECT ALL: one A has a match.' } }],
      test: [{ ask: 'Show, in one list, the location of every project and the location of every department. Keep the repeats.', tables: 'PROJECT(Pname, Pnumber, Plocation, Dnum) DEPT_LOCATIONS(Dnumber, Dlocation)', answer: 'SELECT Plocation FROM PROJECT UNION ALL SELECT Dlocation FROM DEPT_LOCATIONS' }],
      hint: 'Keep the repeats means UNION ALL. No repeats means UNION.' },
    { name: 'More types and domains', show: `CREATE DOMAIN SSN_TYPE AS CHAR(9);

CREATE TABLE SHIFT
( Essn    SSN_TYPE,
  Paid    BOOLEAN,
  Starts  TIMESTAMP,
  Length  INTERVAL );`,                                                                               // slides 6-18, 6-19, 6-20
      explain: ['A domain is your own name for a type. Many columns can use SSN_TYPE. To change them all, you change one place. It also makes the schema easier to read.', 'BOOLEAN is TRUE, FALSE or NULL. TIMESTAMP is a date and a time together, with parts of a second. WITH TIME ZONE can be added.', 'INTERVAL is an amount of time, like 2 days. You add it to a date, a time or a timestamp, or take it away.'],
      practice: [{ ask: 'Create the domain SSN_TYPE: exactly 9 characters.', look: DOMAINS, answer: 'CREATE DOMAIN SSN_TYPE AS CHAR(9)' },
        { table: 'MEETING', ask: 'Create the table MEETING. Topic: text up to 15. Starts: a date and a time together. Length: an amount of time. Done: true or false.', answer: 'CREATE TABLE MEETING (Topic VARCHAR(15), Starts TIMESTAMP, Length INTERVAL, Done BOOLEAN)' }],
      test: [{ ask: 'Create the domain NAME_TYPE: text up to 15.', look: DOMAINS, answer: 'CREATE DOMAIN NAME_TYPE AS VARCHAR(15)' },
        { table: 'LOGIN', ask: 'Create the table LOGIN. Ssn: exactly 9 characters. Login_time: a date and a time together. Stay: an amount of time. Active: true or false.', answer: 'CREATE TABLE LOGIN (Ssn CHAR(9), Login_time TIMESTAMP, Stay INTERVAL, Active BOOLEAN)' }],
      hint: 'A domain: CREATE DOMAIN name AS type. The new types are BOOLEAN, TIMESTAMP and INTERVAL.' },
    { name: 'Schema and catalog', show: `CREATE SCHEMA COMPANY
AUTHORIZATION 'Jsmith';

CREATE TABLE COMPANY.EMPLOYEE
( Ssn  CHAR(9)  PRIMARY KEY );`,                                                                      // slides 6-7, 6-8, 6-9
      explain: ['A schema is a group with a name. Its elements are tables, constraints, views, domains and more. AUTHORIZATION says who owns it: here, Jsmith.', 'COMPANY.EMPLOYEE means the table EMPLOYEE in the schema COMPANY. You can also leave the schema name out.', 'A catalog is a named collection of schemas. A cluster is a collection of catalogs.'],
      practice: [{ ask: "Create the schema COMPANY. Its owner is 'Jsmith'.", look: SCHEMAS, answer: "CREATE SCHEMA COMPANY AUTHORIZATION 'Jsmith'" },
        { kind: 'pick', ask: 'Which one goes from small to big?', pick: ['Table, catalog, schema, cluster', 'Schema, table, catalog, cluster', 'Table, schema, catalog, cluster', 'Cluster, catalog, schema, table'], answer: 'C', no: { A: 'A catalog holds schemas, so it is bigger.', B: 'A schema holds tables, so it is bigger.', D: 'That goes from big to small.' } }],
      test: [{ ask: "Create the schema UNIVERSITY. Its owner is 'Jsmith'.", look: SCHEMAS, answer: "CREATE SCHEMA UNIVERSITY AUTHORIZATION 'Jsmith'" },
        { kind: 'pick', ask: 'What is a catalog?', pick: ['A named collection of schemas', 'A named collection of tables', 'The owner of a schema', 'A table with its rows'], answer: 'A', no: { B: 'That is a schema.', C: 'The owner comes after AUTHORIZATION.', D: 'A table is one element of a schema.' } }],
      hint: 'CREATE SCHEMA name AUTHORIZATION owner. A catalog holds schemas, and a schema holds tables.' },
  ] },
  CHAPTER7, CHAPTER8, CHAPTER9, CHAPTER14,
];
