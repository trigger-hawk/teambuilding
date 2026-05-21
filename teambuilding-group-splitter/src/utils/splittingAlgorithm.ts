import { Employee, Group } from '../types';

/**
 * Heuristic Balanced Grouping Algorithm
 * 
 * Goal: Distribute N_employees into N_groups such that:
 * 1. Departments are balanced as evenly as possible across all groups.
 * 2. Seniority levels are also balanced within departments.
 * 3. Group sizes are practically uniform (diff <= 1).
 * 
 * Approach:
 * 1. Initialize N empty groups.
 * 2. Group all employees by Department.
 * 3. For each department, sort employees by Seniority (to mix Juniors, Middles, Seniors, Leads evenly).
 * 4. We use a round-robin pointer per department to allocate them, but we must make sure we distribute
 *    the employees into groups of minimum sizes. To ensure total group sizes are uniform and department balance 
 *    is optimal, we sort our target groups by their current occupant size or department count.
 */
export function balanceEmployeesIntoGroups(
  employees: Employee[],
  numGroups: number
): Group[] {
  if (numGroups <= 0) return [];
  
  // 1. Initialize groups
  const groups: Group[] = Array.from({ length: numGroups }, (_, i) => ({
    id: `group-${i + 1}`,
    name: `Team ${i + 1}`,
    members: []
  }));

  if (employees.length === 0) return groups;

  // 2. Group employees by department
  const employeesByDept: Record<string, Employee[]> = {};
  for (const emp of employees) {
    if (!employeesByDept[emp.department]) {
      employeesByDept[emp.department] = [];
    }
    employeesByDept[emp.department].push(emp);
  }

  // 3. For each department, sort by seniority to ensure seniority mix
  const seniorityWeight = { Lead: 4, Senior: 3, Middle: 2, Junior: 1 };
  for (const dept in employeesByDept) {
    employeesByDept[dept].sort((a, b) => {
      return (seniorityWeight[b.seniority] || 0) - (seniorityWeight[a.seniority] || 0);
    });
  }

  // 4. Distribute departments. 
  // To avoid accumulative size bias, we can do a round-robin selection.
  // Sort departments by size (largest first) to handle hard-to-split departments early
  const sortedDepts = Object.entries(employeesByDept).sort(
    (a, b) => b[1].length - a[1].length
  );

  // We keep a pointer to which group gets the next employee.
  // To maintain absolute uniform group size, we can find the group with the minimum members
  // that also has the fewest members of the SAME department, or simply do round-robin.
  // Let's do a smart round-robin: across all departments, we preserve a global counter,
  // but to prevent departments from aligning perfectly on the same groups, we shift the 
  // starting group offset of each department.
  let globalGroupIdx = 0;

  for (const [deptName, deptEmployees] of sortedDepts) {
    // Offset standard start index so different departments start in different groups
    // This distributes the remainder elements of each department across different groups
    let deptStartOffset = globalGroupIdx % numGroups;
    
    for (let i = 0; i < deptEmployees.length; i++) {
      const targetGroupIdx = (deptStartOffset + i) % numGroups;
      groups[targetGroupIdx].members.push(deptEmployees[i]);
    }
    
    // Increment the global idx by the length of the department so the next department
    // picks up where we left off, rotating leftovers.
    globalGroupIdx += deptEmployees.length;
  }

  return groups;
}

/**
 * Generates an array of simulated employees.
 * Pre-populated with representative enterprise departments and seniority.
 */
export function generateSimulatedEmployees(count: number = 1000): Employee[] {
  const departments = [
    'Engineering', 'Sales', 'Marketing', 'IT & Security', 
    'Customer Support', 'Finance', 'Human Resources', 'Legal & Compliance'
  ];

  const seniorities: Array<'Junior' | 'Middle' | 'Senior' | 'Lead'> = [
    'Junior', 'Middle', 'Senior', 'Lead'
  ];

  const firstNames = [
    'Алексей', 'Иван', 'Михаил', 'Дмитрий', 'Сергей', 'Александр', 'Андрей', 'Павел', 'Артем', 'Никита',
    'Елена', 'Мария', 'Ольга', 'Анна', 'Юлия', 'Татьяна', 'Наталья', 'Анастасия', 'Екатерина', 'Дарья',
    'John', 'Sarah', 'Alex', 'Michael', 'Emily', 'David', 'Jessica', 'James', 'David', 'Sofie'
  ];

  const lastNames = [
    'Иванов', 'Петров', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Соколов', 'Михайлов', 'Новиков', 'Фёдоров',
    'Козлова', 'Морозова', 'Петрова', 'Волкова', 'Лебедева', 'Семенова', 'Павлова', 'Степанова', 'Егорова', 'Орлова',
    'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Garcia', 'Rodriguez', 'Wilson'
  ];

  const roles: Record<string, string[]> = {
    'Engineering': ['Frontend Developer', 'Backend Developer', 'Fullstack Engineer', 'DevOps Specialist', 'QA Engineer', 'Architect'],
    'Sales': ['Account Executive', 'Business Development Manager', 'Sales Specialist', 'Key Partner Manager'],
    'Marketing': ['SMM Specialist', 'Copywriter', 'SEO Specialist', 'Brand Manager', 'Growth Marketer'],
    'IT & Security': ['Sysadmin', 'Security Engineer', 'Network Administrator', 'Helpdesk Technician'],
    'Customer Support': ['Support Specialist', 'L2 Support Engineer', 'Customer Success Manager', 'Support Lead'],
    'Finance': ['Accountant', 'Financial Analyst', 'Billing Specialist', 'Treasurer'],
    'Human Resources': ['HR Generalist', 'Recruiter', 'Talent Sourcer', 'Compensation & Benefits Specialist'],
    'Legal & Compliance': ['Legal Counsel', 'Compliance Officer', 'Contract Manager']
  };

  const employees: Employee[] = [];
  
  for (let i = 0; i < count; i++) {
    const id = `EMP-${100000 + i}`;
    const gender = Math.random() > 0.5 ? 'male' : 'female';
    
    // Pick first and last names appropriate for the local array
    const nameIdx = Math.floor(Math.random() * firstNames.length);
    const lastNameIdx = Math.floor(Math.random() * lastNames.length);
    const firstName = firstNames[nameIdx];
    const lastName = lastNames[lastNameIdx];
    
    const department = departments[Math.floor(Math.random() * departments.length)];
    const deptRoles = roles[department];
    const role = deptRoles[Math.floor(Math.random() * deptRoles.length)];
    
    // Set Seniority with probability distribution (e.g. 10% Lead, 25% Senior, 45% Middle, 20% Junior)
    const rand = Math.random();
    let seniority: 'Junior' | 'Middle' | 'Senior' | 'Lead' = 'Middle';
    if (rand < 0.10) seniority = 'Lead';
    else if (rand < 0.35) seniority = 'Senior';
    else if (rand < 0.80) seniority = 'Middle';
    else seniority = 'Junior';

    // Define probabilistic status & workMode fields
    const statusRand = Math.random();
    let status: 'Active' | 'On Vacation' | 'Sick Leave' = 'Active';
    if (statusRand < 0.10) status = 'On Vacation';
    else if (statusRand < 0.15) status = 'Sick Leave';

    const workModeRand = Math.random();
    let workMode: 'Office' | 'Remote' | 'Hybrid' = 'Office';
    if (workModeRand < 0.30) workMode = 'Remote';
    else if (workModeRand < 0.65) workMode = 'Hybrid';

    const cleanLastName = lastName;
    const translitUser = `${firstName.toLowerCase()}.${cleanLastName.toLowerCase()}`
      .replace(/[^a-z.]/g, 'x'); // Simulating simple email creation
    const email = `${translitUser}@enterprise-group.com`;

    employees.push({
      id,
      firstName,
      lastName,
      email,
      department,
      role,
      seniority,
      status,
      workMode
    });
  }

  return employees;
}

/**
 * Calculates a standard deviation-based metric of distribution balance.
 * A lower standard deviation means groups are highly balanced.
 */
export function calculateBalanceIndex(groups: Group[], departments: string[]): {
  averageStDev: number;
  report: Record<string, number[]>;
} {
  const report: Record<string, number[]> = {};
  let totalStDev = 0;

  for (const dept of departments) {
    const countsPerGroup = groups.map(g => g.members.filter(m => m.department === dept).length);
    report[dept] = countsPerGroup;

    // Calculate details for Standard Deviation
    const n = countsPerGroup.length;
    if (n <= 1) continue;
    const avg = countsPerGroup.reduce((sum, val) => sum + val, 0) / n;
    const variance = countsPerGroup.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / n;
    const stDev = Math.sqrt(variance);
    totalStDev += stDev;
  }

  return {
    averageStDev: totalStDev / (departments.length || 1),
    report
  };
}
