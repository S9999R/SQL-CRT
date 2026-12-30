// Relational algebra. What the fields mean is written in levels.js.
const EMP = 'EMPLOYEE(Fname, Minit, Lname, Ssn, Bdate, Address, Sex, Salary, Super_ssn, Dno)', DEP = 'DEPARTMENT(Dname, Dnumber, Mgr_ssn, Mgr_start_date)';
const PRO = 'PROJECT(Pname, Pnumber, Plocation, Dnum)', WORKS = 'WORKS_ON(Essn, Pno, Hours)', KIDS = 'DEPENDENT(Essn, Dependent_name, Sex, Bdate, Relationship)';
const algebra = (ask, tables, answer, also) => ({ kind: 'algebra', ask, tables, answer, ...(also && { also }) });
const pick = (ask, options, answer, no) => ({ kind: 'pick', ask, pick: options, answer, no });

export const CHAPTER8 = { name: 'Chapter 8', topic: 'Relational algebra', levels: [
  { name: 'Select, project, rename', show: `σ Dno=5 (EMPLOYEE)
  keeps the rows of department 5

π Lname, Salary (EMPLOYEE)
  keeps only these two columns
π Lname (σ Dno=5 (EMPLOYEE));
  the inside of the brackets runs first

ρ (Name) (π Lname (EMPLOYEE));
  the column is now called Name`,
    explain: ['This is SQL in symbols. A table is a relation, a row is a tuple. σ, called SELECT, keeps rows, like WHERE. π, PROJECT, keeps columns (attributes) and removes repeated rows.',
      'Type sigma or pi to get σ or π, or use the buttons. Slides write the condition or columns small and low. Here, write them after the symbol, then the table in brackets. End with ;',
      'ρ is RENAME, like AS. ρ S (R) renames table R to S. ρ (B1, B2) (R) renames its columns. ρ S(B1, B2) (R) does both. Type rho to get ρ.',
      'σ is commutative: two σ can swap places, or become one σ with AND. π is not commutative. π A (π A, B (R)) is π A (R). If the list of π has a key, no row is lost.'],
    practice: [algebra('Show all columns of every employee who earns more than 30000.', EMP, 'σ Salary>30000 (EMPLOYEE)'),
      algebra('Show the first name and last name of every employee in department 4.', EMP, 'π Fname, Lname (σ Dno=4 (EMPLOYEE))'),
      pick('What does ρ (Name) (π Lname (EMPLOYEE)) do?', ['Renames the table EMPLOYEE to Name', 'Keeps the rows where Lname is Name', 'Renames the column Lname to Name', 'Adds a new column called Name'], 'C',
        { A: 'A table name goes before the brackets, with no brackets of its own.', B: 'Keeping rows is the job of σ, not ρ.', D: 'ρ only changes names. It adds no columns.' })],
    test: [algebra('Show the first name, last name and salary of every employee in department 5.', EMP, 'π Fname, Lname, Salary (σ Dno=5 (EMPLOYEE))'),
      pick('Which is always the same as σ c1 (σ c2 (R))?', ['σ c2 (σ c1 (R))', 'σ c1 OR c2 (R)', 'σ c1 (R) ∪ σ c2 (R)', 'π c1 (σ c2 (R))'], 'A',
        { B: 'Two σ in a row mean AND. OR keeps more rows.', C: 'Union keeps rows that pass only one condition.', D: 'π picks columns. It does not test a condition.' })],
    hint: 'σ picks rows and π picks columns. The one in the inner brackets runs first.' },

  { name: 'Union and difference', show: `π Ssn (σ Dno=5 (EMPLOYEE))
∪
π Super_ssn (σ Dno=5 (EMPLOYEE));

The Ssn of everyone in department 5,
and of the people who supervise them.`,
    explain: ['Union ∪ keeps rows found in either result. Intersection ∩ keeps rows found in both. Difference − keeps rows of the first that are not in the second. Repeated rows are removed.',
      'Both sides need the same number of columns, with matching types. The column names come from the left side. So use π first, to keep only the column you compare.',
      'Type union, intersect or minus, or use the buttons. R ∪ S is the same as S ∪ R, and ∩ works the same way. But R − S is not S − R: the order matters.',
      '∪ and ∩ are also associative: brackets do not matter. Slides often work in steps: D5 ← σ Dno=5 (EMPLOYEE), then π Ssn (D5). ← gives a result a name. Type <- for it. You may use steps too.'],
    practice: [algebra('Show the Ssn of everyone who supervises somebody and also has a dependent. Super_ssn is the Ssn of a supervisor.', `${EMP} ${KIDS}`, 'π Super_ssn (EMPLOYEE) ∩ π Essn (DEPENDENT)'),
      algebra("Show one list of project numbers: the projects of department 4, and the projects that '123456789' works on.", `${PRO} ${WORKS}`, "π Pnumber (σ Dnum=4 (PROJECT)) ∪ π Pno (σ Essn='123456789' (WORKS_ON))"),
      algebra('Show the Ssn of every employee who supervises nobody.', EMP, 'π Ssn (EMPLOYEE) − π Super_ssn (EMPLOYEE)')],
    test: [algebra('Show the Ssn of every employee who has no dependents.', `${EMP} ${KIDS}`, 'π Ssn (EMPLOYEE) − π Essn (DEPENDENT)'),
      pick('R has the rows 1, 2, 3. S has the rows 3, 4. What is S − R?', ['1 and 2', '4 only', '3 only', '1, 2 and 4'], 'B',
        { A: 'That is R − S. The order matters.', C: 'That is R ∩ S, the rows in both.', D: 'Difference keeps rows of the first table only.' })],
    hint: 'Make two lists with one column each. Then choose the symbol between them.' },

  { name: 'Product and join', show: `π Dname, Lname
  (DEPARTMENT ⋈ Mgr_ssn=Ssn EMPLOYEE);

Dname           Lname
Research        Wong
Administration  Wallace
Headquarters    Borg`,
    explain: ['× pairs every row of R with every row of S and keeps all columns of both. 8 rows × 3 rows = 24 rows. A join has at most that many. Most pairs mean nothing.',
      '⋈ is × then σ: it keeps the pairs that fit a condition (a theta join). With only = it is an equijoin. Write R ⋈ A=B S. Type join for ⋈, or times for ×.',
      '* is the natural join. It joins columns with the same name and keeps one copy. Names differ? Rename with ρ first. DEPARTMENT * DEPT_LOCATIONS joins on Dnumber.',
      'To join a table with itself, rename the copies: ρ E (EMPLOYEE) ⋈ E.Super_ssn=S.Ssn ρ S (EMPLOYEE). To use π or σ on a join, put the whole join in brackets.'],
    practice: [pick('EMPLOYEE has 8 rows and DEPT_LOCATIONS has 5. How many rows does EMPLOYEE × DEPT_LOCATIONS have?', ['8 rows', '13 rows', '5 rows', '40 rows'], 'D',
        { A: '8 is the number of employees, not of pairs.', B: 'Do not add. Each row pairs with each row.', C: '5 is the number of locations, not of pairs.' }),
      algebra('Show every project name next to the name of its department. Dnum is the department number.', `${PRO} ${DEP}`, 'π Pname, Dname (PROJECT ⋈ Dnum=Dnumber DEPARTMENT)'),
      algebra('Use *. Show every department name next to each of its locations.', `${DEP} DEPT_LOCATIONS(Dnumber, Dlocation)`, 'π Dname, Dlocation (DEPARTMENT * DEPT_LOCATIONS)'),
      algebra('Use − and *. Show the last name and first name of every employee who has no dependents.', `${EMP} ${KIDS}`, 'π Lname, Fname ((π Ssn (EMPLOYEE) − ρ (Ssn) (π Essn (DEPENDENT))) * EMPLOYEE)')],
    test: [algebra("Show the first name, last name and address of every employee who works for the 'Research' department.", `${EMP} ${DEP}`, "π Fname, Lname, Address (σ Dname='Research' (DEPARTMENT ⋈ Dnumber=Dno EMPLOYEE))"),
      pick('Which columns does R(A, B, C, D) * S(C, D, E) have?', ['A, B, C, D, C, D, E', 'A, B, C, D, E', 'C, D', 'A, B, E'], 'B',
        { A: 'That is ×. * keeps one copy of C and D.', C: 'C and D are used to join, but the rest stays.', D: 'C and D stay in the result, one copy each.' })],
    hint: 'The condition goes right after ⋈. It says which columns must be equal.' },

  { name: 'Division', show: `R: A   B      S: B      R ÷ S: A
   a1  b1        b1              a1
   a1  b2        b2
   a2  b1

a1 is with b1 and with b2.
a2 is not with b2.`,
    explain: ['R ÷ S answers "for all" questions. It gives the values in R that are with EVERY row of S. The result has the columns of R that are not in S. Here that is A.',
      'Step by step: S lists b1 and b2. a1 has both in R, so a1 stays. a2 has only b1, so a2 is out. Type divide to get ÷, or use the button.',
      'First cut R to the columns you need, like π Essn, Pno (WORKS_ON). An extra column such as Hours gives a wrong result. S is usually a π of one column.',
      'The column in S needs the same name as in R. PROJECT says Pnumber, but WORKS_ON says Pno. So rename it: ρ (Pno) (π Pnumber (PROJECT)).'],
    practice: [pick('R(A, B) has the rows x 1, x 2, y 2, z 1. S(B) has the rows 1 and 2. What is R ÷ S?', ['x, y and z', 'x and z', 'x only', '1 and 2'], 'C',
        { A: 'y and z are with only one of 1 and 2.', B: 'z is with 1 but not with 2. It needs both.', D: 'The result has the column A, which S lacks.' }),
      algebra("Show the Essn of everyone who works on all the projects that '123456789' works on.", WORKS, "π Essn, Pno (WORKS_ON) ÷ π Pno (σ Essn='123456789' (WORKS_ON))",
        "INSERT INTO WORKS_ON VALUES('666884444',1,5);"),
      algebra("Show the Essn of everyone who works on every project located in 'Houston'.", `${PRO} ${WORKS}`, "π Essn, Pno (WORKS_ON) ÷ ρ (Pno) (π Pnumber (σ Plocation='Houston' (PROJECT)))",
        "INSERT INTO WORKS_ON VALUES('123456789',3,5);")],
    test: [algebra('Show the Pno of every project that all employees of department 4 work on.', `${EMP} ${WORKS}`, 'π Pno, Essn (WORKS_ON) ÷ ρ (Essn) (π Ssn (σ Dno=4 (EMPLOYEE)))')],
    hint: 'Left of ÷: two columns. Right of ÷: the column that must be matched in full.' },

  { name: 'Totals and groups', show: `Dno ℱ COUNT Ssn, AVERAGE Salary (EMPLOYEE);

Dno  COUNT_Ssn  AVG_Salary
5    4          33250
4    3          31000
1    1          55000`,
    explain: ['ℱ is for aggregate functions: COUNT, SUM, AVERAGE, MAXIMUM, MINIMUM. Write function and column after it, then the table: ℱ SUM Salary (EMPLOYEE). Type group for ℱ, or use the button.',
      'For totals per group, write the group column BEFORE ℱ. The example counts employees and averages their pay for each Dno. Put a comma between two totals.',
      'COUNT counts rows and does not remove repeats. To total only some rows, use σ on the table inside the brackets. Not equal is <>. ρ can give the result columns new names.',
      'Recursive closure asks for all levels, like everyone under Borg. Basic algebra cannot write it: it needs a loop. You can take one level at a time and join them with ∪.'],
    practice: [algebra('Show the highest salary and the lowest salary of all employees.', EMP, 'ℱ MAXIMUM Salary, MINIMUM Salary (EMPLOYEE)'),
      algebra('Count the employees in department 5. Show only the number.', EMP, 'ℱ COUNT Ssn (σ Dno=5 (EMPLOYEE))'),
      algebra('For each project in WORKS_ON, show the Pno and the total of its Hours.', WORKS, 'Pno ℱ SUM Hours (WORKS_ON)')],
    test: [algebra("For each Essn, show the Essn and the number of dependents. Do not count rows where Relationship is 'Spouse'.", KIDS, "Essn ℱ COUNT Dependent_name (σ Relationship≠'Spouse' (DEPENDENT))")],
    hint: 'Group column, then ℱ, then the function with its column, then the table.' },

  { name: 'Outer joins', show: `π Lname, Dname
  (EMPLOYEE ⟕ Ssn=Mgr_ssn DEPARTMENT);

Lname    Dname
Smith    NULL
Wong     Research
Zelaya   NULL
...`,
    explain: ['A join drops rows that have no partner. An outer join keeps them and puts NULL in the empty places. ⟕ keeps all rows of the left table, ⟖ of the right, ⟗ of both.',
      'Type left, right or full, or use the buttons. Write the condition after the symbol, as for ⋈. In the example, an employee who manages no department gets NULL as Dname.',
      'To join with only some rows of a table, put σ on that table, on its side of the join. A σ on the result of the join can throw the NULL rows away again.',
      'Outer union is for tables that share only some columns. R(X, Y) and S(X, Z) give T(X, Y, Z). Rows with the same X become one row. A missing value is NULL.'],
    practice: [algebra("Show every employee's last name, with the name of the department they manage, or NULL.", `${EMP} ${DEP}`, 'π Lname, Dname (EMPLOYEE ⟕ Ssn=Mgr_ssn DEPARTMENT)'),
      algebra("Show every department name with its projects located in 'Houston'. With no such project, show NULL.", `${DEP} ${PRO}`, "π Dname, Pname (DEPARTMENT ⟕ Dnumber=Dnum σ Plocation='Houston' (PROJECT))"),
      pick('Outer union of STUDENT(Name, Ssn, Advisor) and TEACHER(Name, Ssn, Rank). A person is only a student. What is in their row?', ['Rank is NULL', 'They have no row', 'Advisor is NULL', 'They have two rows'], 'A',
        { B: 'Outer union keeps the people from both tables.', C: 'A student has an advisor. Rank is what is missing.', D: 'The shared columns appear once, in one row.' })],
    test: [algebra("Show every employee's first name with the names of their daughters (Relationship 'Daughter'). With no daughter, show NULL.", `${EMP} ${KIDS}`, "π Fname, Dependent_name (EMPLOYEE ⟕ Ssn=Essn σ Relationship='Daughter' (DEPENDENT))"),
      pick('Which gives the same rows as R ⟕ c S?', ['R ⟖ c S', 'S ⟕ c R', 'S ⟖ c R', 'R ⋈ c S'], 'C',
        { A: 'That keeps all rows of S, not of R.', B: 'Now S is on the left, so S is the table kept.', D: 'A join drops the rows of R with no partner.' })],
    hint: 'Put the table whose rows must all stay on the left of ⟕.' },

  { name: 'Query trees', show: `              π Lname
                 |
           ⋈ Mgr_ssn=Ssn
            /          \\
    ⋈ Dnum=Dnumber   EMPLOYEE
      /         \\
σ Plocation='Stafford'  DEPARTMENT
      |
   PROJECT`,
    explain: ['A query tree draws an expression. The tables are the leaves at the bottom. Each operation sits above what it reads. The result comes out at the top.',
      'So read it from bottom to top. The inner brackets are low in the tree. Do σ early, close to its table. Then fewer rows move up, and the joins have less work.',
      'The complete set is σ, π, ∪, −, ρ and ×. With these you can write all the others. A join is × and then σ. And R ∩ S = (R ∪ S) − ((R − S) ∪ (S − R)).',
      'Every result is a new relation, so the algebra is called closed. A query tree is used inside the system, to estimate the work and to find a faster way.'],
    practice: [algebra('A tree, from bottom to top: table WORKS_ON, then σ Hours>20, then π Essn. Write it as one expression.', WORKS, 'π Essn (σ Hours>20 (WORKS_ON))'),
      pick("A query tree has π Lname at the top. Under it is ⋈ Mgr_ssn=Ssn, then ⋈ Dnum=Dnumber, then σ Plocation='Stafford' on PROJECT. Which operation runs first?", ['π Lname', "σ Plocation='Stafford'", '⋈ Mgr_ssn=Ssn', '⋈ Dnum=Dnumber'], 'B',
        { A: 'π is at the top, so it runs last.', C: 'This join needs the result of the other join.', D: 'This join needs the result of σ below it.' }),
      pick('Which gives the same result as R ⋈ c S?', ['π c (R × S)', 'σ c (R ∪ S)', 'σ c (R − S)', 'σ c (R × S)'], 'D',
        { A: 'π takes a list of columns, not a condition.', B: '∪ adds rows of S below R. It makes no pairs.', C: '− removes rows. It does not pair them.' }),
      algebra("A tree, top to bottom: π Dname, then ⋈ Dnum=Dnumber. The join reads DEPARTMENT and σ Plocation='Houston' (PROJECT). Write it.", `${DEP} ${PRO}`, "π Dname (σ Plocation='Houston' (PROJECT) ⋈ Dnum=Dnumber DEPARTMENT)")],
    test: [pick('The condition c uses only columns of R. j is the join condition. Which moves the least data up?', ['(σ c (R)) ⋈ j S', 'σ c (R ⋈ j S)', 'σ c AND j (R × S)', 'σ j (σ c (R × S))'], 'A',
        { B: 'The join reads all of R before σ removes rows.', C: '× first builds every pair of rows.', D: '× first builds every pair of rows.' }),
      pick('Which of these is a complete set of operations?', ['σ, π, ∪, ∩, ρ, ×', 'σ, π, ⋈, *, ÷, ℱ', 'σ, π, ∪, −, ρ, ×', '∪, ∩, −, ×, ÷, ρ'], 'C',
        { A: 'With no −, you cannot write a difference.', B: 'It has no ∪ and no −.', D: 'With no σ and π, you cannot pick rows or columns.' })],
    hint: 'Start at the leaves. An operation can run only when everything below it is done.' },
] };
