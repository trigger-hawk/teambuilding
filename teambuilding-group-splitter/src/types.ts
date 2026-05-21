export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  role: string;
  seniority: 'Junior' | 'Middle' | 'Senior' | 'Lead';
  status: 'Active' | 'On Vacation' | 'Sick Leave';
  workMode: 'Office' | 'Remote' | 'Hybrid';
}

export interface Group {
  id: string;
  name: string;
  members: Employee[];
}

export interface SyncJob {
  id: string;
  userId: string;
  userEmail: string;
  groupId: string;
  groupName: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  error?: string;
}

export interface DepartmentBalance {
  department: string;
  count: number;
  expectedPerGroup: number[];
  actualPerGroup: number[];
}
