// Diagram to tables. What the fields mean is written in levels.js.
// The drawings: [ ] box, [[ ]] double box, < > diamond, << >> double diamond, ( ) oval, (( )) double oval, == double line
const T = (ask, answer, or) => ({ kind: 'schema', ask, answer, ...(or && { or }) }), P = (ask, pick, answer, no) => ({ kind: 'pick', ask, pick, answer, no });

export const CHAPTER9 = { name: 'Chapter 9', topic: 'Diagram to tables', levels: [
  { name: 'Entities', show: `[EMPLOYEE] -- (Ssn key)
           -- (Salary)
           -- (Name) -- (Fname)
                     -- (Lname)

The table:
EMPLOYEE(Ssn*, Fname, Lname, Salary)`,
    explain: ['We turn a diagram into tables, also called relations. Goals: keep all the information, keep the constraints if we can, few NULLs. Tables cannot keep every rule, like a ratio of 1:10.',
      '[ ] is a box, an entity. ( ) is an oval, an attribute. A key is underlined. I write the word key. Each box becomes one table with its simple attributes.',
      'Name has smaller ovals: it is composite. Write only the parts, as columns. If a key has parts, all the parts form the key. A dashed oval is derived: it can be computed, so it gets no column.',
      'A box can have two keys. Choose one as the primary key. The other one stays a normal column. The slides call it a secondary key.',
      'Type it like EMPLOYEE(Ssn*, Fname, Lname, Salary); Put * after each column of the primary key. Use my names. One ; at the very end. FK comes later.'],
    practice: [T('Write the table DEPARTMENT. Its attributes are Dnumber, Dname and Budget. Dnumber and Dname are both underlined. Use Dnumber as the primary key.', 'DEPARTMENT(Dnumber*, Dname, Budget)'),
      P('In the diagram, a box has an underlined attribute. What is it in the table?', ['A foreign key', 'A primary or secondary key', 'A new table', 'A column that may repeat'], 'B',
        { A: 'A foreign key comes from a link, not from an underline.', C: 'A box becomes a table. An oval is mostly a column.', D: 'A key never repeats.' }),
      T('Write the table ROOM. Its key Room_id is underlined and has two parts, Building and Room_no. It also has Seats.', 'ROOM(Building*, Room_no*, Seats)'),
      P('Which rule of a diagram can tables NOT keep?', ['A key', 'A link to another box', 'A ratio such as 1:10', 'The owner of a weak entity'], 'C',
        { A: 'A key becomes a primary or secondary key.', B: 'A foreign key keeps the link.', D: 'The key of the owner goes into the weak table.' })],
    test: [T('Write the table STUDENT. Attributes: Sid, Email, Address (parts Street and City), Bdate, and Age (dashed oval). Sid and Email are both underlined. Use Sid as the primary key.', 'STUDENT(Sid*, Email, Bdate, Street, City)')],
    hint: 'Only the smallest ovals become columns. Only the chosen key gets a star.' },
  { name: 'Weak entities', show: `[EMPLOYEE] --1-- <<HAS>> ==N== [[DEPENDENT]]
 (Ssn key)                   (Name partial)
                             (Sex)

The tables:
EMPLOYEE(Ssn*)
DEPENDENT(Essn* FK, Name*, Sex)`,
    explain: ['[[ ]] is a double box, a weak entity. <<HAS>> is a double diamond to its owner. == is a double line. Name is a partial key (dashed underline). It can repeat between owners.',
      'The weak entity gets its own table, with the owner key as a column: Essn holds the Ssn. That maps the double diamond too. Do not add it again as a 1:N link.',
      'The key is the key of the owner and the partial key, together. With two owners, take the keys of both.',
      'A foreign key (FK) is a column that points to the key of another table. Write FK after it, like Essn* FK. A key column can be a foreign key too.'],
    practice: [T('DEPENDENT is a weak entity of EMPLOYEE (key Ssn). It has Dependent_name (dashed underline), Sex and Bdate. Write only the table DEPENDENT. Call the link to the owner Essn.',
        'DEPENDENT(Essn* FK, Dependent_name*, Sex, Bdate)'),
      T('SECTION is a weak entity of COURSE (key Code). SECTION has Sec_no (dashed underline) and Room. Write only the table SECTION. Call the link to the owner Code.', 'SECTION(Code* FK, Sec_no*, Room)')],
    test: [T('BUILDING has Bname (underlined) and City. FLOOR is a weak entity of BUILDING. FLOOR has Level_no (dashed underline) and Area. Write both tables. Call a link Bname.',
      'BUILDING(Bname*, City); FLOOR(Bname* FK, Level_no*, Area)')],
    hint: 'One partial key is not enough. The owner must be inside the key too.' },
  { name: '1:1 and 1:N links', show: `[EMPLOYEE]==N==<WORKS_FOR>==1==[DEPARTMENT]
 (Ssn key)                    (Dnumber key)

The tables:
EMPLOYEE(Ssn*, Dno FK)
DEPARTMENT(Dnumber*)`,
    explain: ['A link is a relationship. 1:N: the table on the N side gets the key of the 1 side, as a foreign key. Attributes of the link go there too. A link from a box to itself works the same.',
      '== is a double line: total participation, that side must take part. 1:1, way one: a foreign key in the table of that side, so fewer NULLs. Link attributes go there too.',
      'Way two: a merged relation (one table), good when both lines are double. Way three: a cross-reference (relationship) relation, a third table with both keys. It is rare for 1:N.',
      'In a question, write every table it asks for, then one ; at the end. A foreign key can have another name than the key it points to, like Dno.'],
    practice: [T('[PLAYER]--N--<IN>--1--[TEAM]  The keys are Pid and Tname. The link IN has Shirt_no. Write both tables. Name a link column like the key it points to.',
        'PLAYER(Pid*, Tname FK, Shirt_no); TEAM(Tname*)'),
      P('When is it good to merge a 1:1 link and its two boxes into one table?', ['When both sides must take part', 'When no side must take part', 'When only one side must take part', 'When the link is really 1:N'], 'A',
        { B: 'Then many rows would be half empty, full of NULLs.', C: 'Use a foreign key on the side that must take part.', D: 'Merging is a way for 1:1 links only.' }),
      T('SUPERVISION links EMPLOYEE to itself: one supervisor, N supervisees. EMPLOYEE has Ssn (key) and Lname. Write the table EMPLOYEE. Call the link Super_ssn.', 'EMPLOYEE(Ssn*, Lname, Super_ssn FK)'),
      T('DEPARTMENT has Dnumber (key). 1:1 link MANAGES: one EMPLOYEE (key Ssn) manages it, since a Start_date. Every department has a manager. Write only DEPARTMENT. Links: Mgr_ssn, Mgr_start_date.',
        'DEPARTMENT(Dnumber*, Mgr_ssn FK, Mgr_start_date)')],
    test: [T('[STUDENT]--1--<HAS>==1==[LOCKER]  Keys: Sid and Lno. HAS has Since. Use a foreign key on the best side. Write both tables. Name a link column like the key it points to.',
        'STUDENT(Sid*); LOCKER(Lno*, Sid FK, Since)'),
      T('[BOOK]==N==<FROM>--1--[PUBLISHER]  Keys: Isbn and Pname. The link FROM has Year. Write both tables. Name a link column like the key it points to.',
        'BOOK(Isbn*, Pname FK, Year); PUBLISHER(Pname*)')],
    hint: 'Ask which side has at most one partner. That row has room for one foreign key.' },
  { name: 'M:N links', show: `[EMPLOYEE]==M==<WORKS_ON>==N==[PROJECT]
 (Ssn key)       (Hours)      (Pnumber key)

The tables:
EMPLOYEE(Ssn*)
PROJECT(Pnumber*)
WORKS_ON(Essn* FK, Pno* FK, Hours)`,
    explain: ['M:N means many on both sides. One foreign key holds only one value. So the link gets a new table, named after the link. This is true for single and double lines.',
      'The new table takes the keys of both sides as foreign keys. The two together are its key.',
      'Attributes of the link, like Hours, go in the new table. They are not part of the key. The two boxes get no new column.'],
    practice: [T('STUDENT (key Sid) and CLUB (key Cname) have an M:N link JOINS. Write all the tables. Name a link column like the key it points to.',
        'STUDENT(Sid*); CLUB(Cname*); JOINS(Sid* FK, Cname* FK)'),
      P('What does an M:N link become in the tables?', ['A foreign key on one side', 'A new table with two foreign keys', 'One merged table for both boxes', 'Two new columns in each box table'], 'B',
        { A: 'One foreign key per row cannot hold many partners.', C: 'Merging is for 1:1 links. Here rows would repeat.', D: 'The number of partners has no limit, so no columns fit.' }),
      T('AUTHOR (key Aid) and BOOK (key Isbn) have an M:N link WRITES. WRITES has Position. Write only the table WRITES. Name a link column like the key it points to.',
        'WRITES(Aid* FK, Isbn* FK, Position)'),
      T('Map all. Boxes: EMPLOYEE (key Ssn), DEPARTMENT (key Dnumber), PROJECT (key Pnumber). N employees work for 1 department (Dno). 1 department controls N projects (Dnum). WORKS_ON is M:N with Hours (Essn, Pno).',
        'EMPLOYEE(Ssn*, Dno FK); DEPARTMENT(Dnumber*); PROJECT(Pnumber*, Dnum FK); WORKS_ON(Essn* FK, Pno* FK, Hours)')],
    test: [T('[DOCTOR]--M--<TREATS>--N--[PATIENT]  DOCTOR has Did (key) and Dname. PATIENT has Record_no (key). TREATS has Visits. Write all tables. Name a link column like the key it points to.',
      'DOCTOR(Did*, Dname); PATIENT(Record_no*); TREATS(Did* FK, Record_no* FK, Visits)')],
    hint: 'Count the tables: one for each box and one for the diamond.' },
  { name: 'Many values, many links', show: `[DEPARTMENT]--((Locations))  (Dnumber key)
DEPT_LOCATIONS(Dnumber* FK, Dlocation*)

[SUPPLIER]--<SUPPLY>--[PROJECT]
             |    \\
         [PART]   (Quantity)

SUPPLY(Sname* FK, Proj_name* FK,
       Part_no* FK, Quantity)`,
    explain: ['(( )) is a double oval: a multivalued attribute. Make a new table: the value and the key of the owner (FK). Both form its key. The owner table gets no column for it.',
      'If the values have parts, write each part as a column. All the parts are in the key, with the key of the owner.',
      'A diamond with three or more boxes is an n-ary relationship. It gets its own table. It takes the keys of all the boxes as foreign keys. Together they form the key.',
      'Attributes of that diamond, like Quantity, are columns outside the key. One more pair of words: a value set in the diagram is the domain of a column.'],
    practice: [T('EMPLOYEE has Ssn (key) and a double oval Phones. Write both tables. Call the new table EMP_PHONES and its columns Ssn and Phone.', 'EMPLOYEE(Ssn*); EMP_PHONES(Ssn* FK, Phone*)'),
      T('<TEACH> joins TEACHER (key Tid), COURSE (key Code) and ROOM (key Rno). TEACH has Hour. Write only the table TEACH. Name a link column like the key it points to.', 'TEACH(Tid* FK, Code* FK, Rno* FK, Hour)'),
      P('What does a multivalued attribute (double oval) become?', ['Several columns in the same table', 'A new table with a foreign key', 'One long text column', 'A second primary key'], 'B',
        { A: 'How many columns? The number of values has no limit.', C: 'One cell holds one value, not a list.', D: 'A table has only one primary key.' })],
    test: [T('CUSTOMER has Cid (key), Cname and a double oval Address with parts Street and City. Write both tables. New table: CUST_ADDRESS. Its link column: Cid.',
        'CUSTOMER(Cid*, Cname); CUST_ADDRESS(Cid* FK, Street*, City*)'),
      T('<SHOWS> joins CINEMA (key Cname), FILM (key Title) and DAY (key Ddate). SHOWS has Price. Write only the table SHOWS. Name a link column like the key it points to.',
        'SHOWS(Cname* FK, Title* FK, Ddate* FK, Price)')],
    hint: 'Ask what makes one row different from all other rows of the new table.' },
  { name: 'Ship tracking', show: `[[SHIP_MOVEMENT]]=N=<<HISTORY>>-1-[SHIP]
[SHIP]=N=<TYPE>-1-[SHIP_TYPE]
[SHIP]-N-<HOME_PORT>-1-[[PORT]]
[SHIP]-(0,*)-<<VISITS>>=(1,1)=[[VISITS]]
[[PORT]]-(0,*)-<<VISITS>>
[[PORT]]=N=<<IN>>-1-[STATE_COUNTRY]
[[PORT]]=N=<ON>-1-[SEA]
key: SHIP Sname, SHIP_TYPE Type
key: STATE_COUNTRY Name, SEA Name
partial: PORT Pname, VISITS Start_date`,
    explain: ['This is the slide exercise. The steps: 1 boxes, 2 weak boxes, 3 1:1, 4 1:N, 5 M:N, 6 multivalued (double oval), 7 n-ary (3 or more boxes). Map an owner before its weak entity.',
      'PORT is weak, so its key has two columns: its partial key and the key of STATE_COUNTRY. A link to PORT, like HOME_PORT, must bring both, with FK after each.',
      'A weak entity can have two owners: its key has both owner keys and its partial key. Their double diamond gets no table, even with 3 boxes. (1,1): exactly one partner. (0,*): any number.',
      'A partial key can be composite. Then every part of it goes in the key.'],
    practice: [T('Write 3 tables. SHIP_TYPE: Type (underlined), Tonnage, Hull. STATE_COUNTRY: Name (underlined), Continent. SEA: Name (underlined).',
        'SHIP_TYPE(Type*, Tonnage, Hull); STATE_COUNTRY(Name*, Continent); SEA(Name*)', ['SHIP_TYPE(Type*, Tonnage, Hull); STATE_COUNTRY(Name*, Continent); SEA_OCEAN_LAKE(Name*)']),
      T('PORT: weak, owner STATE_COUNTRY (key Name), partial key Pname. N ports are ON 1 SEA (key Name). Write only PORT. Call the links Country and Sea.',
        'PORT(Pname*, Country* FK, Sea FK)'),
      T('SHIP_MOVEMENT: weak, owner SHIP (key Sname). Partial key Timestamp, with parts Date and Time. Also Longitude, Latitude. Write only this table. Link: Sname.',
        'SHIP_MOVEMENT(Sname* FK, Date*, Time*, Longitude, Latitude)'),
      T('SHIP: Sname (key), Owner. N ships have 1 SHIP_TYPE (key Type). N ships have 1 home PORT (key Pname, Country). Write only SHIP. Links: Type, Home_port, Home_country.',
        'SHIP(Sname*, Owner, Type FK, Home_port FK, Home_country FK)')],
    test: [T('VISITS: weak, with two owners, SHIP (key Sname) and PORT (key Pname, Country). It has Start_date (dashed underline) and End_date. Write only VISITS. Links: Sname, Pname, Country.',
        'VISITS(Sname* FK, Pname* FK, Country* FK, Start_date*, End_date)', ['VISITS(Sname* FK, Pname* FK, Country* FK, StartDate*, EndDate)', 'VISITS(Sname* FK, Pname* FK, Country* FK, Start_date*, EndDate)', 'VISITS(Sname* FK, Pname* FK, Country* FK, StartDate*, End_date)']),
      T('Change the exercise: HOME_PORT is now M:N, between SHIP (key Sname) and PORT (key Pname, Country). Write only the table HOME_PORT. Columns: Sname, Pname, Country.',
        'HOME_PORT(Sname* FK, Pname* FK, Country* FK)')],
    hint: 'First write down the key of each owner. PORT needs two columns every time.' },
] };
