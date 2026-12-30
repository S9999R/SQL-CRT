// [level, 'practice' or 'test', number, answer, true or what the player is told]
const HIDDEN = /when the data changes/, MANY = /too many/, FEW = /too few/;
export default [
  [1, 'practice', 0, 'sigma salary > 30000 (employee);', true], [1, 'practice', 0, 'σ (Salary>30000) (EMPLOYEE);', true],
  [1, 'practice', 0, 'σ Salary≥30000 (EMPLOYEE);', MANY], [1, 'practice', 0, 'π Fname, Lname (σ Salary>30000 (EMPLOYEE));', /Show 10 columns/],
  [1, 'practice', 1, 'pi Lname, Fname (sigma Dno=4 (EMPLOYEE));', true], [1, 'practice', 1, 'π Fname, Lname (π Fname, Lname, Dno (σ Dno=4 (EMPLOYEE)));', true],
  [1, 'practice', 1, 'σ Dno=4 (π Fname, Lname (EMPLOYEE));', /no column Dno/], [1, 'practice', 1, 'SELECT Fname, Lname FROM EMPLOYEE WHERE Dno=4;', /./],
  [1, 'test', 0, 'π Salary, Lname, Fname (σ Dno=5 (EMPLOYEE));', true], [1, 'test', 0, 'π Fname, Lname, Salary (EMPLOYEE);', MANY],
  [1, 'test', 0, 'π Fname, Lname, Salary (σ Dno=5 (EMPLOYEE);', /not closed/],

  [2, 'practice', 0, 'π Essn (DEPENDENT) intersect π Super_ssn (EMPLOYEE);', true], [2, 'practice', 0, 'π Super_ssn (EMPLOYEE) ∪ π Essn (DEPENDENT);', MANY],
  [2, 'practice', 1, "pi Pno (sigma Essn='123456789' (WORKS_ON)) union pi Pnumber (sigma Dnum=4 (PROJECT));", true],
  [2, 'practice', 1, "π Pnumber (σ Dnum=4 (PROJECT)) ∩ π Pno (σ Essn='123456789' (WORKS_ON));", FEW],
  [2, 'practice', 1, "π Pnumber, Pname (σ Dnum=4 (PROJECT)) ∪ π Pno (σ Essn='123456789' (WORKS_ON));", /same number of columns/],
  [2, 'practice', 2, 'π Ssn (EMPLOYEE) minus π Super_ssn (EMPLOYEE);', true], [2, 'practice', 2, 'π Super_ssn (EMPLOYEE) − π Ssn (EMPLOYEE);', FEW],
  [2, 'test', 0, 'π Ssn (EMPLOYEE) - ρ (Ssn) (π Essn (DEPENDENT));', true], [2, 'test', 0, 'π Essn (DEPENDENT) − π Ssn (EMPLOYEE);', FEW],
  [2, 'test', 0, 'π Ssn (σ Ssn≠Essn (EMPLOYEE × DEPENDENT));', MANY], [2, 'test', 0, 'EMPLOYEE − DEPENDENT;', /same number of columns/],

  [3, 'practice', 1, 'π Dname, Pname (DEPARTMENT join Dnumber=Dnum (PROJECT));', true], [3, 'practice', 1, 'π Pname, Dname (σ Dnum=Dnumber (PROJECT × DEPARTMENT));', true],
  [3, 'practice', 1, 'π Pname, Dname (PROJECT × DEPARTMENT);', MANY], [3, 'practice', 1, 'π Pname, Dname (PROJECT * DEPARTMENT);', /have none/],
  [3, 'practice', 2, 'π Dname, Dlocation (DEPARTMENT ⋈ DEPARTMENT.Dnumber=DEPT_LOCATIONS.Dnumber DEPT_LOCATIONS);', true],
  [3, 'practice', 2, 'π Dname, Dlocation (DEPARTMENT × DEPT_LOCATIONS);', MANY],
  [3, 'test', 0, "π Fname, Lname, Address (σ Dname='Research' (DEPARTMENT) ⋈ Dnumber=Dno EMPLOYEE);", true],
  [3, 'test', 0, "π Fname, Lname, Address (σ Dname=Research (DEPARTMENT ⋈ Dnumber=Dno EMPLOYEE));", /needs quotes: 'Research'/],
  [3, 'test', 0, "π Fname, Lname, Address (σ Dname='Research' (DEPARTMENT ⋈ Mgr_ssn=Ssn EMPLOYEE));", FEW],

  [4, 'practice', 1, "π Essn, Pno (WORKS_ON) divide π Pno (π Essn, Pno (σ Essn='123456789' (WORKS_ON)));", true],
  [4, 'practice', 1, "WORKS_ON ÷ π Pno (σ Essn='123456789' (WORKS_ON));", /Show 1 column/], [4, 'practice', 1, 'π Essn (σ Pno=1 OR Pno=2 (WORKS_ON));', MANY],
  [4, 'practice', 1, 'π Essn (σ Pno=1 (WORKS_ON));', HIDDEN],
  [4, 'practice', 2, "π Essn, Pno (WORKS_ON) ÷ ρ S(Pno) (π Pnumber (σ Plocation='Houston' (PROJECT)));", true],
  [4, 'practice', 2, "π Essn, Pno (WORKS_ON) ÷ π Pnumber (σ Plocation='Houston' (PROJECT));", /Rename Pnumber with/],
  [4, 'practice', 2, "π Essn (WORKS_ON ⋈ Pno=Pnumber σ Plocation='Houston' (PROJECT));", MANY],
  [4, 'test', 0, 'π Essn, Pno (WORKS_ON) ÷ ρ (Essn) (π Ssn (σ Dno=4 (EMPLOYEE)));', true],
  [4, 'test', 0, 'π Pno (WORKS_ON ⋈ Essn=Ssn σ Dno=4 (EMPLOYEE));', MANY], [4, 'test', 0, 'π Pno, Essn (WORKS_ON) ÷ π Ssn (σ Dno=4 (EMPLOYEE));', /Rename Ssn with/],

  [5, 'practice', 0, 'group max(salary), min(salary) (employee);', true], [5, 'practice', 0, 'ℱ MAXIMUM Salary (EMPLOYEE);', /Show 2 columns/],
  [5, 'practice', 1, 'ℱ COUNT * (σ Dno=5 (EMPLOYEE));', true], [5, 'practice', 1, 'Dno ℱ COUNT Ssn (σ Dno=5 (EMPLOYEE));', /Show 1 column/], [5, 'practice', 1, 'ℱ COUNT Ssn (EMPLOYEE);', /./],
  [5, 'practice', 2, 'Pno group SUM(Hours) (WORKS_ON);', true], [5, 'practice', 2, 'ℱ SUM Hours (WORKS_ON);', /Show 2 columns/],
  [5, 'practice', 2, 'Essn ℱ SUM Hours (WORKS_ON);', MANY], [5, 'practice', 2, 'Pno ℱ COUNT Hours (WORKS_ON);', /wrong values/],
  [5, 'test', 0, "Essn ℱ COUNT * (σ NOT Relationship='Spouse' (DEPENDENT));", true], [5, 'test', 0, "Essn ℱ COUNT Dependent_name (σ Relationship<>'Spouse' (DEPENDENT));", true],
  [5, 'test', 0, 'Essn ℱ COUNT Dependent_name (DEPENDENT);', MANY],

  [6, 'practice', 0, 'π Lname, Dname (DEPARTMENT right Mgr_ssn=Ssn EMPLOYEE);', true], [6, 'practice', 0, 'π Lname, Dname (EMPLOYEE ⋈ Ssn=Mgr_ssn DEPARTMENT);', FEW],
  [6, 'practice', 0, 'π Lname, Dname (EMPLOYEE ⟖ Ssn=Mgr_ssn DEPARTMENT);', FEW],
  [6, 'practice', 1, "π Dname, Pname (σ Plocation='Houston' (PROJECT) ⟖ Dnum=Dnumber DEPARTMENT);", true],
  [6, 'practice', 1, "π Dname, Pname (σ Plocation='Houston' (DEPARTMENT ⟕ Dnumber=Dnum PROJECT));", FEW],
  [6, 'test', 0, "π Fname, Dependent_name (EMPLOYEE left Ssn=Essn AND Relationship='Daughter' DEPENDENT);", true],
  [6, 'test', 0, "π Fname, Dependent_name (σ Relationship='Daughter' (EMPLOYEE ⟕ Ssn=Essn DEPENDENT));", FEW],
  [6, 'test', 0, 'π Fname, Dependent_name (EMPLOYEE ⟕ Ssn=Essn DEPENDENT);', MANY],

  [7, 'practice', 0, 'pi Essn (sigma Hours > 20 (WORKS_ON));', true], [7, 'practice', 0, 'σ Hours>20 (π Essn (WORKS_ON));', /no column Hours/],
  [7, 'practice', 0, 'π Essn (WORKS_ON);', MANY],
];
