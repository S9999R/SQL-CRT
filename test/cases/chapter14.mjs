// [level, 'practice' | 'test', task index, answer, true | what the player is told]
const miss = /does not fit/, more = /Not finished/, key = /key of .* is wrong/;
export default [
  [1, 'practice', 0, 'b', true],

  [3, 'practice', 1, 'WORKS(*Pnumber, *Ssn, Hours);', true],
  [3, 'practice', 1, '(Ssn*, Pnumber, Hours);', key],
  [3, 'practice', 1, '(Ssn, Pnumber, Hours);', /no key/],
  [3, 'test', 0, 'R(D, C, B*, A*);', true],
  [3, 'test', 0, '(A*, B, C, D);', key],
  [3, 'test', 0, '(A*, B*, C*, D);', key],

  [4, 'practice', 1, 'DEPT_LOCATIONS(Dlocation*, Dnumber* FK)\nDEPARTMENT(Dname, Dnumber*, Dmgr_ssn);', true],
  [4, 'practice', 1, '(Dnumber*, Dname, Dmgr_ssn) (Dnumber*, Dlocations*);', true],
  [4, 'practice', 1, '(Dnumber*, Dname, Dmgr_ssn) (Dlocation*);', miss],                 // no linking column
  [4, 'practice', 1, '(Dnumber*, Dname, Dmgr_ssn) (Dnumber*, Dlocation);', key],
  [4, 'practice', 1, '(Dnumber*, Dname, Dmgr_ssn, Dlocation*);', miss],                  // 1NF, but not in a new table
  [4, 'practice', 1, '(Dnumber*, Dlocation*);', more],                                   // forgot the original table
  [4, 'test', 0, 'TAKES(Cno*, Sid*, Grade), STUDENT(Sid*, Sname);', true],
  [4, 'test', 0, '(Sid*, Sname) (Cno*, Grade);', miss],
  [4, 'test', 0, '(Sid*, Sname) (Sid*, Cno, Grade);', key],
  [4, 'test', 0, '(Sid*, Cno*, Grade);', more],

  [5, 'practice', 2, 'EP3(Pnumber*, Plocation, Pname) EP2(Ssn*, Ename) EP1(Ssn* FK, Pnumber* FK, Hours);', true],
  [5, 'practice', 2, '(Ssn*, Ename) (Pnumber*, Pname, Plocation);', more],
  [5, 'practice', 2, '(Hours) (Ssn*, Ename) (Pnumber*, Pname, Plocation);', miss],
  [5, 'practice', 2, '(Ssn*, Pnumber, Hours) (Ssn*, Ename) (Pnumber*, Pname, Plocation);', key],
  [5, 'practice', 2, '(Ssn*, Pnumber*, Hours, Ename) (Pnumber*, Pname, Plocation);', miss],
  [5, 'test', 0, '(*B, E) (*A, D) (*A, *B, C);', true],
  [5, 'test', 0, '(A*, B*, C) (A*, D);', more],
  [5, 'test', 0, '(A*, D) (B*, E);', more],
  [5, 'test', 0, '(C) (A*, D) (B*, E);', miss],
  [5, 'test', 0, '(A*, B*, C, E) (A*, D);', miss],
  [5, 'test', 0, '(A*, B, C) (A*, D) (B*, E);', key],

  [6, 'practice', 1, 'ED2(Dnumber*, Dname, Dmgr_ssn) ED1(Ssn*, Ename, Bdate, Address, Dnumber FK);', true],
  [6, 'practice', 1, '(Ename, Ssn*, Bdate, Address) (Dnumber*, Dname, Dmgr_ssn);', miss],          // no linking column
  [6, 'practice', 1, '(Dnumber*, Dname, Dmgr_ssn);', more],                                        // forgot the original table
  [6, 'practice', 1, '(Ename, Ssn*, Bdate, Address, Dnumber*) (Dnumber*, Dname, Dmgr_ssn);', key],
  [6, 'test', 0, '(D*, E) (B*, C) (A*, B*, D);', true],
  [6, 'test', 0, '(A*, B*, D, E) (B*, C);', miss],                                                 // stopped at 2NF
  [6, 'test', 0, '(A*, B*) (B*, C) (D*, E);', miss],
  [6, 'test', 0, '(B*, C) (D*, E);', more],
  [6, 'test', 0, '(A*, B*, D*) (B*, C) (D*, E);', key],

  [7, 'practice', 1, 'LOTS2(County_name*, Tax_rate) LOTS1(Property_id*, County_name, Lot, Area, Price);', true],
  [7, 'practice', 1, '(Property_id*, Lot, Area, Price) (County_name*, Tax_rate);', miss],
  [7, 'practice', 1, '(Property_id*, County_name*, Lot, Area, Price) (County_name*, Tax_rate);', key],
  [7, 'practice', 1, '(Property_id*, County_name, Lot, Area) (County_name*, Tax_rate) (Area*, Price);', miss],   // went on to 3NF
  [7, 'practice', 2, '(Area*, Price) (County_name*, Tax_rate) (Lot, County_name, Area, Property_id*);', true],
  [7, 'practice', 2, '(Property_id*, County_name, Lot, Area, Price) (County_name*, Tax_rate);', miss],           // stopped at 2NF
  [7, 'practice', 2, '(Property_id*, County_name, Lot) (County_name*, Tax_rate) (Area*, Price);', miss],
  [7, 'practice', 2, '(County_name*, Tax_rate) (Area*, Price);', more],
  [7, 'practice', 2, '(Property_id*, County_name, Lot, Area) (County_name*, Tax_rate) (Area, Price*);', key],
  [7, 'test', 0, 'X(E*, F) Y(B*, D) Z(A*, B, C, E);', true],
  [7, 'test', 0, '(A*, B, C, E, F) (B*, D);', miss],                                               // stopped at 2NF
  [7, 'test', 0, '(A*, C, E) (B*, D) (E*, F);', miss],
  [7, 'test', 0, '(B*, D) (E*, F);', more],
  [7, 'test', 0, '(A*, B*, C*, E) (B*, D) (E*, F);', key],
];
