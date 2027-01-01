# Chapter plan: one boss for each chapter

Chapters 6, 7, 8, 9 and 14 are in the game (`prototype/levels.js` and `prototype/chapter*.js`), compared with the slides one by one. After Chapter 14 comes the fight with Jake (`prototype/fight.js`). The other boss fights are only a plan. This page also works as short study notes: every level says what to know, then gives one question with its answer.

Chapter 7 has more levels in the game than here, because the slides have more to say: 7.4 NOT EXISTS twice, 7.9 Recursive queries, 7.11 Updating views, and Assertions and Triggers are two levels.

- [The boss fight](#the-boss-fight)
- [Chapter 6: Basic SQL](#chapter-6-basic-sql)
- [Chapter 7: Advanced SQL](#chapter-7-advanced-sql)
- [Chapter 8: Relational algebra](#chapter-8-relational-algebra)
- [Chapter 9: Diagram to tables](#chapter-9-diagram-to-tables)
- [Chapter 14: Normalization](#chapter-14-normalization)
- [Order to study](#order-to-study)
- [Mistakes in the slides](#mistakes-in-the-slides)

## The boss fight

The lessons stay as they are: Jake explains, you practise, no danger. The locked chapter test becomes the fight.

- The boss of the chapter comes into the room.
- One question from each level. The boss has one life for each question.
- Right answer: your gun loads one shot and you fire it. The boss loses a life.
- Wrong answer: the boss shocks you. You keep your command and fix it.
- Second mistake: red light in the eye. Third mistake: the boss waves, and you die. Same as now.
- Last question right: last shot, boss falls, next chapter opens.
- Jake is on your side. Jake hands you the gun and does not hurt you any more.

The gun is our own: a small cable gun, plugged into the computer. It gets its power from right answers. No shotgun and no table, out of respect for Buckshot Roulette.

The design pictures and models are kept with the boss fight, not here.

| Chapter | Boss | Why it fits | Design |
| --- | --- | --- | --- |
| 6 Basic SQL | Screen Head | Your first commands, and the enemy is a screen | Done |
| 7 Advanced SQL | The Operator | A machine full of hoses, like queries inside queries | Done |
| 8 Relational algebra | The Chalk Man | A cracked blackboard for a face, with σ π ⋈ on it | Done |
| 9 Diagram to tables | The String Keeper | Tied by strings to boxes and diamonds, like the diagram | Done |
| 14 Normalization | Cracked Face | Final boss. Each shot breaks off a piece, like splitting a bad table | Done |

### The fight with Jake (the gun game)

In the game: it is the red box at the end of the menu, "Secret boss fight". It opens, and starts right away, when every level of Chapter 14 and its test are done. These rules are for Jake; the other bosses get their own. There are no questions. An older version with questions is kept in the boss fight repository, on the branch `question-fight`.

The start:

1. The lamp goes off. Then a small light shows only the table.
2. The circle in the middle opens in two halves, like doors. A bar lifts the gun up out of the black hole, the halves close under it, and the gun comes down on the closed table.
3. Jake's hands come out of the dark onto the table, one after the other. Then his body and his face.
4. "We meet again." He explains the rules.

The game:

1. You and Jake have three lives each. You start.
2. The gun lies in the middle and does not move. On its left a narrow rack comes up out of the table, with the bullets lying in it one above the other. A red tip is live, a blue tip is blank. The camera goes to it for about four seconds. Every load is random: three or four bullets first, later three to six (never more), with at least one of each. The rack shows them in no special order.
3. The rack goes down with the bullets. Jake takes the gun and spins the drum. Nobody knows the order, and nothing on the screen counts for you.
4. On your turn you look down at the table. The gun lifts a little when the mouse is on it. Click it and it comes up to you (you do not see your hand), and two words show on the cloth: JAKE and YOU. Click one. There are no buttons. Whoever shoots himself holds the gun to his own head; there is no blood, only the flash. The gun trembles in the hand, most of all when you hold it to your own head.
5. A live one costs one life, and the turn goes over. When it hits you there is a flash and, in the same moment, one quick shake while you still look ahead, then two seconds of black without any sound. Then a needle, and you come back.
6. Blank on yourself: you go again, as often as it is blank. Blank on the other: the turn goes over. The same rules hold for Jake.
7. No live one left: a new load.
8. Jake is out of lives: the light goes off and stays off. On black, a message says that there will be future bosses for each chapter. When you close it, you stand at the door again, as at the start.
9. Jake talks only at the start and when he shows the bullets. Nobody says whose turn it is: when the camera looks down at the table, it is yours.

Jake only knows what you know: how many of each are left. At half and half he guesses. With one life left, his eyes turn red.

In the fight all words are plain, in Share Tech Mono, with a hard shadow and no box. Without a mouse: Enter takes the gun, the up and down arrows choose, Enter shoots.

To try it at once, type a secret code on the computer in the room and press Enter: `DROP JAKE` opens the fight, `OPENTESTS` opens every test, and typed again locks them. `DROP PROGRESS` clears everything you did and puts you back at the door, as a new player. They work in every sub-level of every chapter, while Jake explains or while you practise, with or without a semicolon; where you answer with a letter, type it while Jake explains. In a test they do nothing and are no mistake. Open any level first, because the computer only takes your keys then. The codes are in `code()` in `prototype/lesson.js`; nothing in the game shows them.

### The look, from real screenshots

Seen on the [Godot showcase page](https://godotengine.org/article/godot-showcase-buckshot-roulette/) for Buckshot Roulette and s.p.l.i.t. We take the mood and the technique, never the Dealer's face, the table or the shotgun.

- The boss is mostly hidden. Only the head and the hands come out of the black.
- Each scene has one colour over everything: dull red, sick green or cold blue.
- Few colours, with strong dots (dithering) between them.
- Every surface is stained. Cables hang everywhere.
- Small bright things show the state, like the green lightning marks for lives. Ours could be lamps on the computer.

## Chapter 6: Basic SQL

**Big idea:** make tables, then ask them questions with SELECT.

In the game, 12 levels. The last four, 6.9 to 6.12, come from the slides on math in SELECT (6-41), `UNION ALL` (6-39), more types and domains (6-18 to 6-20), schema and catalog (6-7, 6-8). Only the boss is new. Short notes, also on what the game does not ask:

- **Schema:** a named group of tables. `CREATE SCHEMA COMPANY AUTHORIZATION 'Jsmith';`
- **Catalog:** a named group of schemas.
- **Domain:** your own name for a type. `CREATE DOMAIN SSN_TYPE AS CHAR(9);`
- **Named rule:** `CONSTRAINT name` before a key or CHECK, so you can change it later.
- **Other types:** FLOAT, BIT(n), BOOLEAN, TIMESTAMP (date and time), INTERVAL (a length of time).
- **SQL table and real relation are different:** SQL allows repeated rows. A real relation does not.
- **Three basic rules:** a primary key cannot repeat, a primary key cannot be NULL, a foreign key must exist in the other table or be NULL.
- **`UNION ALL`, `EXCEPT ALL`, `INTERSECT ALL`:** keep repeated rows.
- **INSERT with a SELECT:** fills a table from a query.

## Chapter 7: Advanced SQL

**Big idea:** queries inside queries, and totals for groups. 10 levels.

### 7.1 NULL and unknown

- NULL means unknown, hidden, or does not apply.
- Any comparison with NULL gives UNKNOWN, not TRUE. WHERE keeps only TRUE.
- So write `IS NULL` or `IS NOT NULL`, never `= NULL`.
- TRUE OR UNKNOWN is TRUE. FALSE AND UNKNOWN is FALSE. NOT UNKNOWN is UNKNOWN.

**Boss asks:** show the first and last name of every employee with no supervisor.

```sql
SELECT Fname, Lname FROM EMPLOYEE WHERE Super_ssn IS NULL;
```

### 7.2 Queries inside queries

- `IN` checks if a value is in a list or in the result of another query.
- `= ANY` means the same as `IN`. `> ALL` means bigger than every value.
- You can compare pairs: `(Pno, Hours) IN (SELECT Pno, Hours ...)`.

**Boss asks:** show the last name of everyone who earns more than every employee in department 5.

```sql
SELECT Lname FROM EMPLOYEE
WHERE Salary > ALL (SELECT Salary FROM EMPLOYEE WHERE Dno = 5);
```

### 7.3 EXISTS and NOT EXISTS

- `EXISTS` is TRUE when the inner query finds at least one row.
- The inner query uses a column of the outer one, so it runs again for each outer row. That is a correlated query.
- "Works on ALL projects" becomes "there is NO project they do NOT work on".

**Boss asks:** show the last name of every employee who works on all projects of department 4.

```sql
SELECT Lname FROM EMPLOYEE
WHERE NOT EXISTS (
  (SELECT Pnumber FROM PROJECT WHERE Dnum = 4)
  EXCEPT
  (SELECT Pno FROM WORKS_ON WHERE Essn = Ssn));
```

### 7.4 Types of JOIN

- `JOIN ... ON` keeps only rows that match.
- `LEFT OUTER JOIN` keeps every row of the left table. No match: NULL on the right side.
- `RIGHT` does the opposite. `FULL` keeps both sides.
- `NATURAL JOIN` matches columns with the same name, with no ON.

**Boss asks:** show every employee's last name next to their supervisor's last name. Keep employees with no supervisor.

```sql
SELECT E.Lname, S.Lname
FROM EMPLOYEE E LEFT OUTER JOIN EMPLOYEE S ON E.Super_ssn = S.Ssn;
```

### 7.5 COUNT, SUM and AVG

- `COUNT`, `SUM`, `MAX`, `MIN`, `AVG` turn many rows into one.
- `COUNT(*)` counts rows. The others skip NULL, and so does `COUNT(column)`.
- `AS` gives the result a name.

**Boss asks:** show how many employees the 'Research' department has, and their average salary.

```sql
SELECT COUNT(*), AVG(Salary)
FROM EMPLOYEE JOIN DEPARTMENT ON Dno = Dnumber
WHERE Dname = 'Research';
```

### 7.6 GROUP BY and HAVING

- `GROUP BY` makes one result row for each group. NULL gets its own group.
- A plain column in SELECT must be in GROUP BY too.
- `WHERE` removes rows before grouping. `HAVING` removes groups after it.
- Order: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY.

**Boss asks:** for each project with more than two workers, show its number, its name and how many people work on it.

```sql
SELECT Pnumber, Pname, COUNT(*)
FROM PROJECT, WORKS_ON
WHERE Pnumber = Pno
GROUP BY Pnumber, Pname
HAVING COUNT(*) > 2;
```

### 7.7 WITH, CASE, recursion

- `WITH` makes a table that lives for one query only.
- `CASE WHEN ... THEN ... ELSE ... END` picks a value. Without ELSE you get NULL.
- `WITH RECURSIVE` repeats until nothing new appears. Use it for all levels of supervisors.

**Boss asks:** for each department with more than 3 employees, show its number and how many of its people earn more than 35000.

The trap: count the department first. With `WHERE Salary > 35000` and `HAVING COUNT(*) > 3` together, you count only the rich ones.

```sql
WITH BIGDEPTS (Dno) AS (
  SELECT Dno FROM EMPLOYEE GROUP BY Dno HAVING COUNT(*) > 3)
SELECT Dno, COUNT(*) FROM EMPLOYEE
WHERE Salary > 35000 AND Dno IN (SELECT Dno FROM BIGDEPTS)
GROUP BY Dno;
```

### 7.8 Views

- A view is a saved query that looks like a table. It is always up to date.
- **Query modification:** run the query each time. Slow for hard queries.
- **Materialized:** store the result. Update it at once, when it is needed (lazy), or from time to time (periodic).
- You can update a view of one table if it keeps the primary key and has no totals. Views with totals cannot be updated.
- `WITH CHECK OPTION` refuses changes that push a row out of the view.
- A view can hide data from some users.

**Boss asks:** create the view DEPT_INFO with the name, number of employees and total salary of each department.

```sql
CREATE VIEW DEPT_INFO (Dept_name, No_of_emps, Total_sal) AS
SELECT Dname, COUNT(*), SUM(Salary)
FROM DEPARTMENT, EMPLOYEE
WHERE Dnumber = Dno
GROUP BY Dname;
```

### 7.9 ALTER and DROP

- `ALTER TABLE` adds, removes or changes a column or a rule.
- `CASCADE` also removes what depends on it. `RESTRICT` refuses if something depends on it.

**Boss asks:** add a column Job, text up to 12, to EMPLOYEE.

```sql
ALTER TABLE EMPLOYEE ADD COLUMN Job VARCHAR(12);
```

### 7.10 Assertions and triggers

- **Assertion:** a rule about several tables that must always be true. Pattern: `CHECK (NOT EXISTS (rows that break the rule))`.
- **Trigger:** the database does something by itself. Three parts: event, condition, action.
- The game's database cannot run the slide version of these two, so this level asks you to choose answers.

**Boss asks:** in "before a salary changes, if it is higher than the boss's salary, tell the boss", name the three parts.

**Answer:** event: a salary changes. Condition: it is higher than the boss's salary. Action: tell the boss.

## Chapter 8: Relational algebra

**Big idea:** SQL written with symbols. Each operation takes tables and gives a new table. 7 levels, one more than the menu has now.

| Symbol | Name | In SQL |
| --- | --- | --- |
| σ | SELECT: pick rows | WHERE |
| π | PROJECT: pick columns, no repeats | SELECT DISTINCT |
| ρ | RENAME | AS |
| ∪ ∩ − | union, intersection, difference | UNION, INTERSECT, EXCEPT |
| × | every pair of rows | FROM A, B |
| ⋈ | join | JOIN ... ON |
| * | natural join | NATURAL JOIN |
| ÷ | division: "for all" | double NOT EXISTS |
| ℱ | totals | COUNT, SUM ... GROUP BY |

Careful: σ is called SELECT, but in SQL it is the WHERE.

In the game you build the answer from buttons with the symbols, because the keyboard does not have them.

### 8.1 Select, project, rename

- σ keeps all the columns. π keeps all the rows, then removes repeats.
- The order of two σ does not matter. The order of two π does.

**Boss asks:** first name, last name and salary of everyone in department 5.

**Answer:** `π Fname, Lname, Salary (σ Dno=5 (EMPLOYEE))`

### 8.2 Union and difference

- Both sides need the same number of columns, with matching types.
- R ∪ S = S ∪ R, but R − S is not S − R.

**Boss asks:** the Ssn of every employee with no dependents.

**Answer:** `π Ssn (EMPLOYEE) − ρ (Ssn) (π Essn (DEPENDENT))`

### 8.3 Product and join

- × gives every pair. 8 rows × 3 rows = 24 rows.
- ⋈ is × followed by σ. With only = in the condition it is an equijoin.
- `*` joins columns with the same name and keeps one copy.

**Boss asks:** name of each department next to the last name of its manager.

**Answer:** `π Dname, Lname (DEPARTMENT ⋈ Mgr_ssn=Ssn EMPLOYEE)`

### 8.4 Division

- R ÷ S gives the values that appear in R together with EVERY row of S.

**Boss asks:** the Ssn of everyone who works on all the projects that John Smith (123456789) works on.

**Answer:** `π Essn, Pno (WORKS_ON) ÷ π Pno (σ Essn='123456789' (WORKS_ON))` gives 123456789 and 453453453.

### 8.5 Totals and groups

- Group column on the left of ℱ, totals on the right.

**Boss asks:** for each department number, how many employees and their average salary.

**Answer:** `Dno ℱ COUNT Ssn, AVERAGE Salary (EMPLOYEE)`

### 8.6 Outer joins

- ⟕ keeps all of the left, ⟖ all of the right, ⟗ both. Empty places get NULL.
- Outer union: joins two tables that share only some columns.

**Boss asks:** every employee's last name, with the department they manage, or NULL.

**Answer:** `π Lname, Dname (EMPLOYEE ⟕ Ssn=Mgr_ssn DEPARTMENT)`

### 8.7 Query trees (new)

- Tables are the leaves at the bottom. The result comes out at the top.
- Do σ early, close to the table, so less data moves up.
- The complete set can build all the others: σ, π, ∪, −, ρ, ×.

**Boss asks:** put these in order from bottom to top, for "names of the managers of projects in Stafford": π, σ, ⋈ with EMPLOYEE, ⋈ with DEPARTMENT.

**Answer:** σ Plocation='Stafford' on PROJECT, ⋈ DEPARTMENT, ⋈ EMPLOYEE, π Lname.

## Chapter 9: Diagram to tables

**Big idea:** turn an ER diagram into tables, one step at a time. The shortest chapter: 18 slides, 6 levels.

In the answers, **bold** is the primary key and FK is a foreign key.

| In the diagram | In the tables |
| --- | --- |
| Box | A table |
| Double box (weak) | A table with the owner's key inside its own key |
| 1:1 | Foreign key on the side that must take part |
| 1:N | Foreign key on the N side |
| M:N | A new table with both keys |
| Double oval (many values) | A new table |
| Three or more boxes on one diamond | A new table with all their keys |

### 9.1 Entities

- Split a composite attribute: Name becomes Fname, Minit, Lname.
- Choose one key as the primary key.

**Boss asks:** EMPLOYEE has Ssn (key), Name (Fname, Lname) and Salary. Write the table.

**Answer:** EMPLOYEE(**Ssn**, Fname, Lname, Salary)

### 9.2 Weak entities

- Key = the owner's key + the partial key (dashed underline).

**Boss asks:** DEPENDENT belongs to EMPLOYEE. It has Name (partial key), Sex and Birth_date.

**Answer:** DEPENDENT(**Essn** FK, **Dependent_name**, Sex, Bdate)

### 9.3 1:1 and 1:N links

- 1:N: the key goes to the N side, and the link's own attributes go with it.
- 1:1 has three ways: foreign key, one merged table (when both sides must take part), or a third table.

**Boss asks:** every department has one manager, with a start date. Not every employee is a manager. Where do they go?

**Answer:** in DEPARTMENT: Mgr_ssn FK and Mgr_start_date. Every department has a manager, so there are no NULLs.

### 9.4 M:N links

- Always a new table. Key = both keys together.

**Boss asks:** employees work on many projects, projects have many employees, and each pair has Hours.

**Answer:** WORKS_ON(**Essn** FK, **Pno** FK, Hours)

### 9.5 Many values, many links

- Many values: a new table with the value and the owner's key. Both together are the key.

**Boss asks:** a department has many locations. A supplier supplies a part to a project, with a Quantity.

**Answer:** DEPT_LOCATIONS(**Dnumber** FK, **Dlocation**) and SUPPLY(**Sname** FK, **Proj_name** FK, **Part_no** FK, Quantity)

### 9.6 Ship tracking

- The exercise on slide 9-17, which uses every step. The slides give no answer. This one is mine, so compare it with your teacher's.

**Answer:**

- SHIP_TYPE(**Type**, Tonnage, Hull)
- STATE_COUNTRY(**Name**, Continent)
- SEA(**Name**)
- PORT(**Pname**, **Country** FK, Sea FK)
- SHIP(**Sname**, Owner, Type FK, Home_port and Home_country, one FK together to PORT)
- SHIP_MOVEMENT(**Sname** FK, **Date**, **Time**, Longitude, Latitude)
- VISITS(**Sname** FK, **Pname** and **Country**, one FK together to PORT, **Start_date**, End_date)

## Chapter 14: Normalization

**Big idea:** split bad tables so each fact is stored once. 8 levels, three more than the menu has now.

Remember it like this:

- **1NF:** one value in each cell.
- **2NF:** depends on the whole key.
- **3NF:** depends on nothing but the key.

### 14.1 Bad tables

- EMP_PROJ(Emp#, Proj#, Ename, Pname, No_hours) mixes employees and projects, so facts repeat.
- **Update problem:** rename one project, change 100 rows.
- **Insert problem:** no new project until someone works on it.
- **Delete problem:** remove the only worker and the project is gone too.
- Four guidelines: clear meaning, no such problems, few NULLs, no fake rows after a join.

**Boss asks:** you delete the last employee on a project and lose the project name. Which problem is it?

**Answer:** the delete problem (deletion anomaly).

### 14.2 Dependencies

- X → Y means: the same X always has the same Y. Ssn → Ename.
- Data can prove that a dependency is false. Data can never prove that it is true.

**Boss asks:** which of these may be true here: A → B, B → C, D → C?

| A | B | C | D |
| --- | --- | --- | --- |
| a1 | b1 | c1 | d1 |
| a1 | b2 | c2 | d2 |
| a2 | b2 | c2 | d3 |
| a3 | b3 | c4 | d3 |

**Answer:** only B → C. a1 has b1 and b2. d3 has c2 and c4.

### 14.3 Keys (new)

- **Superkey:** columns that never repeat together. It may have extra columns.
- **Key:** a superkey with nothing extra.
- **Candidate keys:** all the keys. One becomes the primary key.
- **Prime:** a column that is in some candidate key. The others are nonprime.

**Boss asks:** R(A, B, C) has A → B and A → C. Is {A, B} a key?

**Answer:** no. It is a superkey, because A alone is enough. The key is A.

### 14.4 First normal form

- No lists in a cell, no tables inside a table.
- Best fix: move the list to a new table, together with the key.

**Boss asks:** fix DEPARTMENT(**Dnumber**, Dname, Dmgr_ssn, {Dlocations}).

**Answer:** DEPARTMENT(**Dnumber**, Dname, Dmgr_ssn) and DEPT_LOCATIONS(**Dnumber**, **Dlocation**)

### 14.5 Second normal form

- Only a problem when the key has two or more columns.
- Partial dependency: a column that needs only part of the key. Move it out with that part.

**Boss asks:** split EMP_PROJ(**Ssn**, **Pnumber**, Hours, Ename, Pname, Plocation).

**Answer:** (**Ssn**, **Pnumber**, Hours), (**Ssn**, Ename) and (**Pnumber**, Pname, Plocation)

### 14.6 Third normal form

- Transitive dependency: key → Y → Z, where Y is not a key. Move Y and Z out, and leave Y behind as a link.

**Boss asks:** split EMP_DEPT(Ename, **Ssn**, Bdate, Address, Dnumber, Dname, Dmgr_ssn).

**Answer:** (Ename, **Ssn**, Bdate, Address, Dnumber) and (**Dnumber**, Dname, Dmgr_ssn)

### 14.7 More than one key (new)

- 2NF: every nonprime column needs the whole of EVERY key.
- 3NF: for every X → A, either X is a superkey or A is prime.

**Boss asks:** LOTS(**Property_id**, County_name, Lot, Area, Price, Tax_rate). {County_name, Lot} is a key too. County_name → Tax_rate, and Area → Price. Go to 3NF.

**Answer:**

- 2NF: Tax_rate needs only County_name. Split off (**County_name**, Tax_rate).
- 3NF: Area is not a superkey. Split off (**Area**, Price).
- Left: (**Property_id**, County_name, Lot, Area).

### 14.8 A good split (new)

- **Lossless join:** join the pieces and get exactly the old rows, no fake ones. You can never give this up.
- **Dependencies kept:** each rule can still be checked in one table. Good, but you may give it up.
- **Denormalization:** joining tables back on purpose, for speed.
- BCNF, 4NF and 5NF are only named in these slides. No exercises on them here.

**Boss asks:** which of the two can you never give up?

**Answer:** the lossless join.

## Order to study

1. **Chapter 7.** The most to practise.
2. **Chapter 14.** Few rules, all exercises look alike.
3. **Chapter 9.** Short. You write tables in the same way as in Chapter 14.
4. **Chapter 8.** Easiest after SQL, because every symbol is something you know.

The slides do not say what is on the final. If your teacher gave a list, follow the list instead.

## Mistakes in the slides

Do not learn these. The game uses the right version.

- **7-16:** the column is `Dnum`, not `Dno`, and one bracket is missing. Also, nobody in the data works on all projects of department 5, so the result is empty.
- **7-17:** the brackets do not match.
- **7-23:** a comma is missing after `Employee_Name`, and there is one bracket too many.
- **7-33:** `Dnumber IN` is missing before the inner query.
- **7-35:** must be `Dno IN (SELECT Dno FROM BIGDEPTS)`.
- **7-37:** CASE needs `END`. Without `ELSE Salary`, other departments get NULL.
- **7-39:** a bracket is missing after `AS`, the column is `Super_ssn`, and the second SELECT has its two columns the wrong way round. It must be `S.SupSsn, E.Ssn`.
- **8-44:** `R.D.S.D` must be `R.D = S.D`.
- **8-46:** it says five operations but lists six.
- **8-67:** Q1 misses a closing bracket. Q6 writes `ρ Ssn` to rename a column, but slide 8-20 uses that form for the name of the relation. The game accepts it.
- **9-13:** `Plocation` is underlined in PROJECT. Only `Pnumber` is the key.
- **14-36:** says prime means part of the primary key. Slide 14-32 has the full rule: part of any candidate key.
