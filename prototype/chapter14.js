// Normalization. What the fields mean is written in levels.js.
// The typed answers are tables with a star on each key column. Slide numbers are Chapter 14 of the course slides.
export const CHAPTER14 = { name: 'Chapter 14', topic: 'Normalization', levels: [
  // 14.1, slides 8 to 18
  { name: 'Bad tables', show: `EMP_PROJ
Emp#  Proj#  Ename  Pname    No_hours
E1    P1     Ann    Billing  10
E2    P1     Bob    Billing  20
E3    P1     Eve    Billing  5
E3    P2     Eve    Payroll  15

Billing is written 3 times. Eve twice.`,
    explain: ['Slides call a table a relation, a row a tuple, and a column an attribute. This table mixes employees and projects. So facts are stored many times. That wastes space and causes anomalies.',
      'Update anomaly: to rename Billing, you must change every row with it. Insert anomaly: no new project until someone works on it, and no new employee without a project.',
      'Delete anomaly: delete the only worker on a project and the project is gone too. Delete a project and its workers go with it. Slides also call all three "update anomalies".',
      'Guideline 1: one row is one entity or one relationship. Do not mix entities in a table. Only foreign keys point to other entities. Guideline 2: no anomalies. If some stay, note them.',
      'Guideline 3: few NULLs. NULL means: does not apply, unknown, or not available. Put a column that is often NULL in its own table with the key. Guideline 4: a join gives no fake rows.'],
    practice: [{ kind: 'pick', ask: 'In EMP_PROJ, project P1 gets a new name. 100 rows must change. Which anomaly is this?',
        pick: ['Insert anomaly', 'Update anomaly', 'Delete anomaly', 'Fake rows after a join'], answer: 'B',
        no: { A: 'Nothing new is added here. An old name changes.', C: 'No row is removed. Many rows change.', D: 'No tables are joined here.' } },
      { kind: 'pick', ask: 'A new project has no workers yet. EMP_PROJ cannot store it. Which anomaly is this?',
        pick: ['Delete anomaly', 'Update anomaly', 'Insert anomaly', 'Too many NULLs'], answer: 'C',
        no: { A: 'Nothing is deleted. The project cannot get in.', B: 'No stored fact changes. A new one cannot get in.', D: 'The project is not stored at all, so there is no row with NULLs.' } },
      { kind: 'pick', ask: 'A column of EMPLOYEE is NULL in almost every row. What do the guidelines say?',
        pick: ['Put it in its own table, with the key', 'Fill the empty cells with zero', 'Make it part of the primary key', 'Keep it, NULLs cost nothing'], answer: 'A',
        no: { B: 'Zero is a real value. It would say something false.', C: 'A key column can never be empty.', D: 'The guidelines say: as few NULLs as possible.' } }],
    test: [{ kind: 'pick', ask: 'EMP_PROJ: you delete the last employee on a project and lose the project name. Which anomaly is it?',
        pick: ['Update anomaly', 'Insert anomaly', 'Fake rows after a join', 'Delete anomaly'], answer: 'D',
        no: { A: 'No value is changed. A row is removed.', B: 'Nothing is added. A fact is lost.', C: 'No join is done, and no rows appear.' } },
      { kind: 'pick', ask: 'One table stores employee names, department names and project names in every row. Which guideline does it break?',
        pick: ['Each table has one clear meaning', 'Use as few NULLs as possible', 'Every table needs two keys', 'A join must give no fake rows'], answer: 'A',
        no: { B: 'Nothing here says that cells are empty.', C: 'No guideline asks for two keys.', D: 'This is one table. No join is described.' } }],
    hint: 'Ask what you are doing to the data: changing it, adding it or removing it.' },

  // 14.2, slides 20 to 26
  { name: 'Dependencies', show: `X → Y : same X, always the same Y
Ssn → Ename
{Ssn, Pnumber} → Hours

TEACH  (Teacher,  Course,  Text)
        Smith     Data     Bartram
        Smith     SQL      Martin
        Hall      Java     Hoffman
Teacher → Course is false: see Smith.`,
    explain: ['X → Y is a functional dependency: rows with the same X must have the same Y. Say: X determines Y. One Ssn always has one name, so Ssn → Ename.',
      'A dependency comes from the meaning of the data. It must hold for every possible row, not only for the rows you see today.',
      'So data can prove that a dependency is false: find the same X with two values of Y. Data can never prove that it is true. It only may be true.'],
    practice: [{ kind: 'pick', ask: 'Which dependency fits this meaning: a project number tells you the name of the project?',
        pick: ['Pname → Pnumber', 'Pnumber → Pname', 'Pnumber → Ssn', 'Ssn → Pname'], answer: 'B',
        no: { A: 'The arrow starts at the column that you know: the number.', C: 'A project can have many workers.', D: 'A worker can work on many projects.' } },
      { kind: 'pick', ask: 'Rows of TEACH (Teacher,Course,Text): (Smith,Data,Bartram) (Smith,SQL,Martin) (Hall,Java,Hoffman) (Brown,Data,Horowitz). Which may be true?',
        pick: ['Teacher → Course', 'Course → Text', 'Text → Course', 'Teacher → Text'], answer: 'C',
        no: { A: 'Smith has two courses: Data and SQL.', B: 'Data has two texts: Bartram and Horowitz.', D: 'Smith has two texts: Bartram and Martin.' } },
      { kind: 'pick', ask: 'You see all rows of a table today. No two rows with the same A have a different B. What do you know?',
        pick: ['A → B is certainly true', 'A → B is certainly false', 'B → A is certainly true', 'A → B may be true'], answer: 'D',
        no: { A: 'A row added tomorrow can break it. Data cannot prove it.', B: 'No rows break it, so you cannot say it is false.', C: 'Nothing was checked about rows with the same B.' } }],
    test: [{ kind: 'pick', ask: 'R(A,B,C,D) has the rows (a1,b1,c1,d1) (a1,b2,c2,d2) (a2,b2,c2,d3) (a3,b3,c4,d3). Which may be true?',
        pick: ['A → B', 'B → C', 'D → C', 'C → D'], answer: 'B',
        no: { A: 'a1 has both b1 and b2.', C: 'd3 has both c2 and c4.', D: 'c2 has both d2 and d3.' } }],
    hint: 'For X → Y, find two rows with the same X. Then look at their Y.' },

  // 14.3, slides 23, 31 and 32
  { name: 'Keys', show: `EMP(Ssn, Emp#, Ename)
Ssn never repeats. Emp# never repeats.

superkey : {Ssn}  {Emp#}  {Ssn, Ename} ...
key      : {Ssn}  {Emp#}
primary  : Ssn  (we pick one)
prime    : Ssn, Emp#
nonprime : Ename

typed with its key: (Ssn*, Emp#, Ename);`,
    explain: ['Normalization is splitting bad tables into smaller ones. A normal form is a condition on a table that uses its keys and dependencies. So you must find the keys first.',
      'A superkey is a set of columns that never repeats in two rows. It determines all columns, even in steps: X → Y → Z. A key is a superkey with nothing extra: remove one column and it fails.',
      'A table can have several keys, the candidate keys. One is the primary key, the others are secondary keys. A column in any candidate key is prime. The other columns are nonprime.',
      'To type a table with its key, write the columns in brackets and a * after each column of the primary key: (Ssn*, Emp#, Ename); End with a semicolon.'],
    practice: [{ kind: 'pick', ask: 'R(A, B, C) has A → B and A → C. What is {A,B}?',
        pick: ['A key, because it determines C', 'Neither a key nor a superkey', 'A superkey, but not a key', 'A key, but not a superkey'], answer: 'C',
        no: { A: 'B is extra. A alone already determines everything.', B: 'It holds A, so it can never repeat. It is a superkey.', D: 'Every key is also a superkey.' } },
      { kind: 'schema', free: true, ask: 'WORKS(Ssn, Pnumber, Hours) has {Ssn, Pnumber} → Hours, and nothing else. Type the table with a * on each key column.',
        answer: '(Ssn*, Pnumber*, Hours)' }],
    test: [{ kind: 'schema', free: true, ask: 'R(A, B, C, D) has {A, B} → C and C → D, and nothing else. Type the table with a * on each column of its key.',
        answer: '(A*, B*, C, D)' },
      { kind: 'pick', ask: 'R(E, F, G, H) has two candidate keys: {E} and {F, G}. E is the primary key. Which columns are prime?',
        pick: ['Only E', 'Only F and G', 'E, F, G and H', 'E, F and G'], answer: 'D',
        no: { A: 'Prime means in any candidate key, not only the primary key.', B: 'E is a candidate key too.', C: 'H is in no candidate key.' } }],
    hint: 'A key determines every column. Then check that no column in it is extra.' },

  // 14.4, slides 33 to 35
  { name: 'First normal form', show: `EMP_PROJ, not in 1NF: a table in a cell
Ssn  Ename  Projs (Pnumber, Hours)
111  Ann    (1, 10) (2, 30)
222  Bob    (1, 40)

In 1NF:
(Ssn*, Ename) (Ssn*, Pnumber*, Hours);`,
    explain: ['1NF: one value in each cell. It forbids multivalued attributes (lists), nested relations (a table in a cell) and composite attributes (values made of parts).',
      'Best fix: move the list to a new table and copy the key with it. In the new table, the old key and the column that tells the items apart form the key.',
      'You can also stay in one table: repeat the department row for each place, with key {Dnumber, Dlocation}. That is 1NF, but it repeats data. So moving the list out is better.',
      'Here Ssn goes along to the new table, and {Ssn, Pnumber} is the key there. Type all tables one after another, with one ; at the very end.'],
    practice: [{ kind: 'pick', ask: 'Which cell is allowed in 1NF?',
        pick: ["Phones: '555-1, 555-2'", "City: 'Houston'", 'Projects: a small table of rows', "Name: ('John', 'B', 'Smith')"], answer: 'B',
        no: { A: 'That is a list: two values in one cell.', C: 'A table inside a table is a nested relation.', D: 'A composite value, made of parts. 1NF does not allow it.' } },
      { kind: 'schema', free: true, ask: 'DEPARTMENT(Dnumber, Dname, Dmgr_ssn, {Dlocations}), key Dnumber. {..} is a list. Go to 1NF: move the list to a new table. Keep the column names.',
        answer: '(Dnumber*, Dname, Dmgr_ssn) (Dnumber*, Dlocation*)', or: ['(Dnumber*, Dname, Dmgr_ssn) (Dnumber*, Dlocations*)'] }],
    test: [{ kind: 'schema', free: true, ask: 'STUDENT(Sid, Sname, Courses(Cno, Grade)), key Sid. Courses is a table inside: one Grade for each Cno of a student. Bring it to 1NF: move it to a new table.',
        answer: '(Sid*, Sname) (Sid*, Cno*, Grade)' }],
    hint: 'The new table needs a way back: copy the old key into it.' },

  // 14.5, slides 36 to 39
  { name: 'Second normal form', show: `R(X, Y, Z, W)      key {X, Y}
{X, Y} → Z         needs the whole key
Y → W              needs only part of it

In 2NF:
(X*, Y*, Z) (Y*, W);`,
    explain: ['A full dependency needs all of its left side. If part of the key is enough, it is a partial dependency. Here W needs only Y.',
      '2NF: every nonprime column depends on the whole key. Fix: move the column out, with the part it needs. That part is the key of the new table and also stays behind.',
      'A key of one column has no parts. So a table whose keys are all one column can never break 2NF.'],
    practice: [{ kind: 'pick', ask: 'EMP_PROJ has key {Ssn, Pnumber}. Which is a partial dependency?',
        pick: ['{Ssn, Pnumber} → Ename (Ssn → Ename)', '{Ssn, Pnumber} → Hours', 'Hours → Ename', 'Dnumber → Dname'], answer: 'A',
        no: { B: 'Hours needs both Ssn and Pnumber. It is full.', C: 'Hours is not part of the key, and it does not tell a name.', D: 'Dnumber is not part of the key.' } },
      { kind: 'pick', ask: 'Each table has only one key. Which one can never break 2NF?',
        pick: ['(A*, B*, C)', '(A*, B*, C, D)', '(A*, B, C, D)', '(A*, B*, C*, D)'], answer: 'C',
        no: { A: 'Its key has two columns. C may need only one of them.', B: 'Its key has two columns, so a part can be enough.', D: 'Its key has three columns, so a part can be enough.' } },
      { kind: 'schema', free: true, ask: 'Go to 2NF. EMP_PROJ(Ssn, Pnumber, Hours, Ename, Pname, Plocation). {Ssn, Pnumber} → Hours. Ssn → Ename. Pnumber → Pname, Plocation.',
        answer: '(Ssn*, Pnumber*, Hours) (Ssn*, Ename) (Pnumber*, Pname, Plocation)' }],
    test: [{ kind: 'schema', free: true, ask: 'Go to 2NF. R(A, B, C, D, E), key {A,B}. {A,B} → C. A → D. B → E.',
        answer: '(A*, B*, C) (A*, D) (B*, E)' }],
    hint: 'For each column outside the key, ask: which part of the key is enough to know it?' },

  // 14.6, slides 38 and 40 to 42
  { name: 'Third normal form', show: `R(K, M, N)      key K
K → M → N       N follows K through M

In 3NF:
(K*, M) (M*, N);

1NF: depends on the key
2NF: depends on the whole key
3NF: depends on nothing but the key`,
    explain: ['Transitive dependency: key → M → N. It is a problem when M is not a candidate key and N is nonprime. 3NF is 2NF, and no nonprime column depends on the key in this way.',
      'Fix: put M and N in a new table, with M as its key. Take N out of the old table, but keep M there. M is the link between the two tables.',
      'If M is also a candidate key, there is no problem. When 3NF is asked: first go to 2NF, then look for transitive dependencies in each table.'],
    practice: [{ kind: 'pick', ask: 'EMP(Ssn, Emp#, Salary): Ssn → Emp# and Emp# → Salary. Ssn and Emp# are both keys. Is it in 3NF?',
        pick: ['No, Salary depends on Emp#', 'No, it has two keys', 'No, Emp# must move out', 'Yes, Emp# is a candidate key'], answer: 'D',
        no: { A: 'Emp# is a key, so this is no problem.', B: 'A table may have several keys.', C: 'Nothing has to move. Emp# is a candidate key.' } },
      { kind: 'schema', free: true, ask: 'Go to 3NF. EMP_DEPT(Ename, Ssn, Bdate, Address, Dnumber, Dname, Dmgr_ssn), key Ssn. Dnumber → Dname, Dmgr_ssn.',
        answer: '(Ename, Ssn*, Bdate, Address, Dnumber) (Dnumber*, Dname, Dmgr_ssn)' }],
    test: [{ kind: 'schema', free: true, ask: 'Go to 3NF. R(A, B, C, D, E), key {A,B}. {A,B} → D. B → C. D → E.',
        answer: '(A*, B*, D) (B*, C) (D*, E)' }],
    hint: 'Look for a column that is not a key but still determines other columns.' },

  // 14.7, slides 39 and 43 to 46
  { name: 'More than one key', show: `R(S, C, T)
keys: {S, C} and {S, T}      T → C

C is prime, so T → C is allowed in 3NF.

2NF: look at every key
3NF: for each X → A:
     X is a superkey, or A is prime`,
    explain: ['Now look at every candidate key, not only the primary key. 2NF: each nonprime column needs the whole of every key.',
      '3NF: for every X → A, X must be a superkey, or A must be prime. A superkey is any set of columns that holds a whole key.',
      'So T → C in the example is fine, although T is no superkey. In your answer, put stars only on the primary key of each table.',
      'In other words, 3NF: every nonprime column depends fully on every key, and not transitively on any key. A stricter form, BCNF, does not allow the exception for prime columns.'],
    practice: [{ kind: 'pick', ask: 'R(U, V, W) has the keys {U, V} and {U, W}, and W → V. Is R in 3NF?',
        pick: ['No, W is not a superkey', 'No, V needs only part of a key', 'Yes, V is prime', 'No, it has two keys'], answer: 'C',
        no: { A: 'For 3NF that is fine when the right side is prime.', B: 'Only nonprime columns must need a whole key. V is prime.', D: 'A table may have several keys.' } },
      { kind: 'schema', free: true, ask: 'Do only the 2NF step. LOTS(Property_id, County_name, Lot, Area, Price, Tax_rate). Primary key Property_id. {County_name, Lot} is a key too. County_name → Tax_rate. Area → Price.',
        answer: '(Property_id*, County_name, Lot, Area, Price) (County_name*, Tax_rate)' },
      { kind: 'schema', free: true, ask: 'Now go to 3NF. LOTS(Property_id, County_name, Lot, Area, Price, Tax_rate). Primary key Property_id. {County_name, Lot} is a key too. County_name → Tax_rate. Area → Price.',
        answer: '(Property_id*, County_name, Lot, Area) (County_name*, Tax_rate) (Area*, Price)' }],
    test: [{ kind: 'schema', free: true, ask: 'Go to 3NF. R(A, B, C, D, E, F). Primary key A. {B, C} is a key too. B → D. E → F.',
        answer: '(A*, B, C, E) (B*, D) (E*, F)' },
      { kind: 'pick', ask: 'R(U, V, W, X) has the keys {U, V} and {U, W}. {U, V} is primary. W → X. What is true?',
        pick: ['R is in 3NF', 'It breaks 2NF: X needs part of a key', 'It is in 2NF: W is not in {U, V}', 'It breaks 1NF: there are two keys'], answer: 'B',
        no: { A: 'W is no superkey and X is not prime.', C: '2NF looks at every key, and W is part of {U, W}.', D: '1NF is only about one value in each cell.' } }],
    hint: 'First list the prime columns. Then test each dependency.' },

  // 14.8, slides 18, 19, 29 and 30
  { name: 'A good split', show: `WORK (Ename, City, Pname)
(Ann, Rome, Billing) (Bob, Rome, Payroll)
Split on City:
(Ann, Rome) (Bob, Rome)
(Rome, Billing) (Rome, Payroll)
Join again: 4 rows, 2 are fake
(Ann, Rome, Billing)
(Ann, Rome, Payroll)  fake
(Bob, Rome, Billing)  fake
(Bob, Rome, Payroll)`,
    explain: ['A split (a decomposition) must be lossless, also called non-additive: the join gives exactly the old rows. This one makes two fake rows, called spurious tuples. So it is bad.',
      'Dependency preservation: each X → Y can still be checked inside one table. It is good, but you may give it up. You can never give up the lossless join.',
      'Denormalization: storing a join of good tables as one table, on purpose, for speed. The stored table is then in a lower normal form.',
      'You need not go to the highest normal form. Usually 3NF or BCNF is enough. 4NF uses multivalued dependencies and is rare in practice. 5NF uses join dependencies.'],
    practice: [{ kind: 'pick', ask: 'You join the two pieces of a split table. You get rows that were never there. What is this split?',
        pick: ['Not a lossless join', 'Denormalization', 'Dependency preservation', 'First normal form'], answer: 'A',
        no: { B: 'That means storing a join on purpose, for speed.', C: 'That is about checking rules in one table.', D: '1NF is about one value in each cell.' } },
      { kind: 'pick', ask: 'A → B was checked in one table. After a split, A and B are in different tables. What is lost?',
        pick: ['The lossless join, for certain', 'Dependency preservation', 'First normal form', 'The primary key of every table'], answer: 'B',
        no: { A: 'A join can still give exactly the old rows.', C: 'Every cell still holds one value.', D: 'The pieces can still have keys.' } },
      { kind: 'pick', ask: 'A team stores the join of two 3NF tables as one table, because reading it is faster. What is this called?',
        pick: ['Normalization', 'A lossless split', 'Denormalization', 'Second normal form'], answer: 'C',
        no: { A: 'Normalization splits tables. This joins them.', B: 'Nothing is split here.', D: '2NF is a rule about keys, not about speed.' } }],
    test: [{ kind: 'pick', ask: 'A split should be lossless and should keep the dependencies. Which of the two can you never give up?',
        pick: ['Keeping the dependencies', 'Both can be given up', 'The one that is slower', 'The lossless join'], answer: 'D',
        no: { A: 'That one is good, but it may be given up.', B: 'Without a lossless join, a join gives wrong rows.', C: 'Speed does not decide this.' } },
      { kind: 'pick', ask: 'Join two pieces on their shared column. Piece 1: (Eve,Lab) (Max,Lab). Piece 2: (Lab,Red) (Lab,Blue) (Lab,Gold). How many rows come out?',
        pick: ['2', '3', '6', '5'], answer: 'C',
        no: { A: 'Each person meets every colour with the same Lab.', B: 'There are two people, and each gets three rows.', D: 'A join makes pairs. It does not add the two row counts.' } }],
    hint: 'Join by hand: pair every row with every row that has the same shared value.' },
] };
