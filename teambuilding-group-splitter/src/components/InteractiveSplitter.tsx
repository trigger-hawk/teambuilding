import React, { useState, useMemo } from 'react';
import { Employee, Group } from '../types';
import { 
  Search, Filter, RefreshCw, Users, UserCheck, AlertCircle, 
  TrendingUp, CheckCircle, ChevronRight, Plus, X, Laptop, Briefcase, 
  MapPin, Check, ArrowRight, UserPlus, Info
} from 'lucide-react';

interface Props {
  employees: Employee[];
  groups: Group[];
  departments: string[];
  onTriggerRebalance: (numGroups: number) => void;
  onMoveEmployee: (empId: string, targetGroupId: string) => void;
  onAddEmployee?: (newEmp: Employee, targetGroupId: string) => void;
}

export default function InteractiveSplitter({
  employees,
  groups,
  departments,
  onTriggerRebalance,
  onMoveEmployee,
  onAddEmployee,
}: Props) {
  // Advanced Filter state managers
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedWorkMode, setSelectedWorkMode] = useState('All');
  const [numGroups, setNumGroups] = useState(4);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string | null>(null);

  // Pagination for Employee list
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8; // adjusted for dense beautiful layout

  // Add Employee Form overlay visibility and values
  const [showAddForm, setShowAddForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [newEmployee, setNewEmployee] = useState({
    firstName: '',
    lastName: '',
    department: 'Engineering',
    role: '',
    seniority: 'Middle' as 'Junior' | 'Middle' | 'Senior' | 'Lead',
    status: 'Active' as 'Active' | 'On Vacation' | 'Sick Leave',
    workMode: 'Office' as 'Office' | 'Remote' | 'Hybrid',
    targetGroupId: '',
  });

  // Keep track of active manual reassignment dropdown for members located INSIDE groups
  const [activeReassignDropdown, setActiveReassignDropdown] = useState<{ memberId: string; groupId: string } | null>(null);

  // Compute stats of current distribution
  const groupStats = useMemo(() => {
    return groups.map(g => {
      const depts: Record<string, number> = {};
      g.members.forEach(m => {
        depts[m.department] = (depts[m.department] || 0) + 1;
      });
      return {
        id: g.id,
        name: g.name,
        count: g.members.length,
        departments: depts
      };
    });
  }, [groups]);

  // Handle rebalance request
  const handleRebalance = () => {
    onTriggerRebalance(numGroups);
    setCurrentPage(1);
  };

  // Advanced filtration logic targeting all requested fields
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const fullname = `${emp.firstName} ${emp.lastName}`.toLowerCase();
      const matchSearch = 
        fullname.includes(search.toLowerCase()) ||
        emp.email.toLowerCase().includes(search.toLowerCase()) ||
        emp.role.toLowerCase().includes(search.toLowerCase()) ||
        emp.id.toLowerCase().includes(search.toLowerCase());
      
      const matchDept = selectedDept === 'All' || emp.department === selectedDept;
      const matchStatus = selectedStatus === 'All' || emp.status === selectedStatus;
      const matchWorkMode = selectedWorkMode === 'All' || emp.workMode === selectedWorkMode;

      return matchSearch && matchDept && matchStatus && matchWorkMode;
    });
  }, [employees, search, selectedDept, selectedStatus, selectedWorkMode]);

  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredEmployees.slice(start, start + itemsPerPage);
  }, [filteredEmployees, currentPage]);

  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage) || 1;

  // Let's analyze how balanced our current distribution is
  const disbalanceReport = useMemo(() => {
    if (groups.length === 0) return { score: 100, label: 'Нет разделений', color: 'text-rose-400 bg-rose-500/10' };
    
    // Standard deviation metric of departments distribution
    let sumStDev = 0;
    departments.forEach(dept => {
      const counts = groups.map(g => g.members.filter(m => m.department === dept).length);
      const avg = counts.reduce((s, v) => s + v, 0) / counts.length;
      const variance = counts.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / counts.length;
      sumStDev += Math.sqrt(variance);
    });

    const score = parseFloat((sumStDev / (departments.length || 1)).toFixed(2));
    
    let label = 'Оптимальный авто-баланс (Heuristic)';
    let color = 'text-emerald-405 bg-emerald-500/10 border-emerald-500/20';
    if (score > 1.2) {
      label = 'Средний дисбаланс (Тонкие правки HR)';
      color = 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    } else if (score > 2.5) {
      label = 'Высокий дисбаланс (Нарушен баланс отделов)';
      color = 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    }

    return { score, label, color };
  }, [groups, departments]);

  // Form submit handler
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newEmployee.firstName.trim() || !newEmployee.lastName.trim()) {
      setFormError('Укажите Имя и Фамилию сотрудника.');
      return;
    }
    if (!newEmployee.role.trim()) {
      setFormError('Укажите должность сотрудника.');
      return;
    }

    const defaultGroupId = newEmployee.targetGroupId || (groups[0]?.id || '');
    if (!defaultGroupId) {
      setFormError('Необходимо наличие активных групп распределения.');
      return;
    }

    // Process & generate unique numeric id
    const newId = `EMP-${100000 + employees.length + Math.floor(Math.random() * 1000)}`;
    const email = `${newEmployee.firstName.toLowerCase()}.${newEmployee.lastName.toLowerCase()}@enterprise-group.com`
      .replace(/[^a-z0-9.]/g, 'x');

    const createdEmp: Employee = {
      id: newId,
      firstName: newEmployee.firstName,
      lastName: newEmployee.lastName,
      email,
      department: newEmployee.department,
      role: newEmployee.role,
      seniority: newEmployee.seniority,
      status: newEmployee.status,
      workMode: newEmployee.workMode,
    };

    if (onAddEmployee) {
      onAddEmployee(createdEmp, defaultGroupId);
      setFormSuccess(`Сотрудник ${createdEmp.firstName} зарегистрирован и назначен в "${groups.find(g => g.id === defaultGroupId)?.name}"!`);
      
      // Reset form options
      setNewEmployee({
        firstName: '',
        lastName: '',
        department: 'Engineering',
        role: '',
        seniority: 'Middle',
        status: 'Active',
        workMode: 'Office',
        targetGroupId: '',
      });

      // Clear success state after delay
      setTimeout(() => setFormSuccess(''), 4000);
    } else {
      setFormError('Системная функция добавления сотрудников не подключена.');
    }
  };

  return (
    <div className="space-y-6" id="interactive-splitter-layout">
      
      {/* Upper Control center / Config bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644] font-bold text-xs select-none">
            1
          </div>
          <label className="text-sm font-bold text-slate-800 font-sans">Количество групп тимбилдинга:</label>
          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
            {[2, 4, 6, 8, 12, 16].map((num) => (
              <button
                key={num}
                onClick={() => setNumGroups(num)}
                className={`px-3 py-1 text-xs font-mono rounded-lg font-semibold transition-all cursor-pointer ${
                  numGroups === num
                    ? 'bg-[#006644] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 rounded-lg text-sm font-semibold transition-all cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4 text-[#006644]" />
            <span>{showAddForm ? 'Скрыть форму' : 'Добавить сотрудника'}</span>
          </button>

          <button
            onClick={handleRebalance}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-[#006644] hover:bg-[#005135] text-white rounded-lg text-sm font-bold shadow-md shadow-emerald-950/10 transition-all font-sans cursor-pointer group"
          >
            <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-all duration-500 text-emerald-100" />
            <span>Пересчитать Алгоритмом Балансировки</span>
          </button>
        </div>
      </div>

      {/* Add Employee Manual Form */}
      {showAddForm && (
        <div className="bg-white border-2 border-emerald-600/20 p-6 rounded-2xl text-left animate-fade-in relative shadow-lg shadow-slate-250/20">
          <button 
            onClick={() => setShowAddForm(false)}
            className="absolute top-4 right-4 p-1 hover:bg-slate-100 rounded text-slate-450 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 mb-4">
            <UserPlus className="w-5 h-5 text-[#006644]" />
            <h4 className="text-slate-900 font-bold text-sm">Форма ручного внесения нового сотрудника</h4>
          </div>

          <form onSubmit={handleFormSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            {/* First Name */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Имя</label>
              <input
                type="text"
                value={newEmployee.firstName}
                onChange={e => setNewEmployee(prev => ({ ...prev, firstName: e.target.value }))}
                placeholder="Иван"
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 placeholder-slate-450 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs"
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Фамилия</label>
              <input
                type="text"
                value={newEmployee.lastName}
                onChange={e => setNewEmployee(prev => ({ ...prev, lastName: e.target.value }))}
                placeholder="Петров"
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 placeholder-slate-450 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs"
              />
            </div>

            {/* Department */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Отдел</label>
              <select
                value={newEmployee.department}
                onChange={e => setNewEmployee(prev => ({ ...prev, department: e.target.value }))}
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs cursor-pointer"
              >
                {departments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            {/* Role / Job Title */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Должность (Ниша)</label>
              <input
                type="text"
                value={newEmployee.role}
                onChange={e => setNewEmployee(prev => ({ ...prev, role: e.target.value }))}
                placeholder="React Developer"
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 placeholder-slate-450 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs"
              />
            </div>

            {/* Seniority */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Грейд (Опыт)</label>
              <select
                value={newEmployee.seniority}
                onChange={e => setNewEmployee(prev => ({ ...prev, seniority: e.target.value as any }))}
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs cursor-pointer"
              >
                <option value="Junior">Junior (Младший)</option>
                <option value="Middle">Middle (Специалист)</option>
                <option value="Senior">Senior (Старший)</option>
                <option value="Lead">Lead (Руководитель)</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Рабочий Статус</label>
              <select
                value={newEmployee.status}
                onChange={e => setNewEmployee(prev => ({ ...prev, status: e.target.value as any }))}
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs cursor-pointer"
              >
                <option value="Active">Active (Работает)</option>
                <option value="On Vacation">On Vacation (Отпуск)</option>
                <option value="Sick Leave">Sick Leave (Больничный)</option>
              </select>
            </div>

            {/* Work Mode */}
            <div>
              <label className="block text-slate-500 mb-1 font-medium">Формат работы</label>
              <select
                value={newEmployee.workMode}
                onChange={e => setNewEmployee(prev => ({ ...prev, workMode: e.target.value as any }))}
                className="w-full bg-slate-50/50 border border-slate-200 rounded-lg p-2 text-slate-800 focus:outline-none focus:border-[#006644] focus:bg-white transition-all text-xs cursor-pointer"
              >
                <option value="Office">Office (Офис)</option>
                <option value="Remote">Remote (Удаленка)</option>
                <option value="Hybrid">Hybrid (Гибрид)</option>
              </select>
            </div>

            {/* Target Team Assignment */}
            <div>
              <label className="block mb-1 font-bold text-emerald-800">Назначить прямо в команду</label>
              <select
                value={newEmployee.targetGroupId}
                onChange={e => setNewEmployee(prev => ({ ...prev, targetGroupId: e.target.value }))}
                className="w-full bg-slate-50/50 border border-emerald-500/30 ring-1 ring-emerald-500/10 focus:border-[#006644] rounded-lg p-2 text-slate-800 focus:outline-none focus:bg-white font-semibold transition-all text-xs cursor-pointer"
              >
                <option value="">-- Выберите группу --</option>
                {groups.map(g => (
                  <option key={g.id} value={g.id}>{g.name} ({g.members.length} участников)</option>
                ))}
              </select>
            </div>

            {/* Operation message and Actions row */}
            <div className="col-span-1 md:col-span-4 flex flex-col md:flex-row items-center justify-between border-t border-slate-100 pt-3 mt-1.5 gap-2">
              <div className="text-xs">
                {formError && <span className="text-rose-600 font-semibold">❌ {formError}</span>}
                {formSuccess && <span className="text-emerald-700 font-semibold">✓ {formSuccess}</span>}
              </div>
              <button
                type="submit"
                className="px-6 py-2 bg-[#006644] hover:bg-[#005135] text-white rounded-lg font-bold shadow-md shadow-emerald-950/10 transition-all self-end cursor-pointer text-xs"
              >
                Сохранить и Распределить
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Disbalance Report card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Total employees statistica */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100/50 flex items-center justify-center text-[#006644]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider font-sans">Всего сотрудников</div>
            <div className="text-2xl font-black font-sans text-slate-900 mt-0.5">{employees.length}</div>
          </div>
        </div>

        {/* Total target groups */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-100/50 flex items-center justify-center text-teal-700">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider font-sans">Групп распределения</div>
            <div className="text-2xl font-black font-sans text-slate-900 mt-0.5">{groups.length}</div>
          </div>
        </div>

        {/* Index of balance reports */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#006644] font-bold text-lg">
            {disbalanceReport.score}
          </div>
          <div>
            <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider font-sans">Индекс Дисбаланса (StDev)</div>
            <div className="text-xs font-bold text-[#006644] mt-0.5">{disbalanceReport.label}</div>
          </div>
        </div>
      </div>

      {/* Workspace Area: Left Database and Right Interactive Group Boxes */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* LEFT COMPONENT: 1000+ EMPLOYEES FILTERING & QUICK MANUAL REASSIGN PIPELINE */}
        <div className="xl:col-span-1 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col h-[700px]">
          
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644] font-bold text-[11px] select-none">
                2
              </div>
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 font-sans text-sm">
                <UserCheck className="w-4 h-4 text-[#006644]" />
                <span>База сотрудников</span>
              </h3>
            </div>
            <span className="text-[10px] font-semibold bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded text-[#006644]" title="Найдено сотрудников при текущей фильтрации">
              {filteredEmployees.length} из {employees.length}
            </span>
          </div>

          {/* Quick Filters Group Panel */}
          <div className="space-y-2 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
            
            {/* Search string matches ID, full name, email, job title */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                placeholder="ФИО, Должность, Почта, ID..."
                className="w-full bg-white border border-slate-205 rounded-lg py-1.5 pl-9 pr-8 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#006644] transition-colors"
              />
              {search && (
                <button 
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Triple filter row for Department, Status and work mode */}
            <div className="grid grid-cols-3 gap-2 text-[10px]">
              {/* Dept filter */}
              <div>
                <label className="text-slate-500 block mb-0.5 font-semibold">Отдел</label>
                <select
                  value={selectedDept}
                  onChange={e => { setSelectedDept(e.target.value); setCurrentPage(1); }}
                  className="w-full bg-white border border-slate-200 rounded py-1 px-1.5 text-slate-700 focus:outline-none focus:border-[#006644] cursor-pointer appearance-none"
                >
                  <option value="All">Все отделы</option>
                  {departments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div>
                <label className="text-slate-500 block mb-0.5 font-semibold">Статус</label>
                <select
                  value={selectedStatus}
                  onChange={e => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
                  className="w-full bg-white border border-slate-200 rounded py-1 px-1.5 text-slate-700 focus:outline-none focus:border-[#006644] cursor-pointer appearance-none"
                >
                  <option value="All">Все статусы</option>
                  <option value="Active">Active (В строю)</option>
                  <option value="On Vacation">On Vacation (Отпуск)</option>
                  <option value="Sick Leave">Sick (Больничный)</option>
                </select>
              </div>

              {/* Work Mode Filter */}
              <div>
                <label className="text-slate-500 block mb-0.5 font-semibold">Формат</label>
                <select
                  value={selectedWorkMode}
                  onChange={e => { setSelectedWorkMode(e.target.value); setCurrentPage(1); }}
                  className="w-full bg-white border border-slate-200 rounded py-1 px-1.5 text-slate-700 focus:outline-none focus:border-[#006644] cursor-pointer appearance-none"
                >
                  <option value="All">Все форматы</option>
                  <option value="Office">Office (Офис)</option>
                  <option value="Remote">Remote (Удалено)</option>
                  <option value="Hybrid">Hybrid (Гибрид)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Paginated Feed list of matched employees */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-slate-250 scrollbar-track-transparent">
            {paginatedEmployees.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-xs">
                <AlertCircle className="w-8 h-8 text-slate-350 mb-2" />
                Сотрудники с заданными фильтрами не обнаружены.
              </div>
            ) : (
              paginatedEmployees.map((emp) => {
                const currentGroup = groups.find(g => g.members.some(m => m.id === emp.id));
                const isSelected = activeEmployeeId === emp.id;

                return (
                  <div
                     key={emp.id}
                     onClick={() => setActiveEmployeeId(isSelected ? null : emp.id)}
                     className={`p-3 rounded-xl border text-left relative transition-all cursor-pointer ${
                       isSelected 
                         ? 'bg-emerald-50/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/10' 
                         : 'bg-slate-50/40 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                     }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{emp.firstName} {emp.lastName}</span>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            emp.status === 'Active' ? 'bg-emerald-500' :
                            emp.status === 'On Vacation' ? 'bg-amber-400' : 'bg-rose-500'
                          }`} title={emp.status} />
                        </div>
                        <div className="text-[10px] text-slate-500 mt-1 font-sans flex items-center gap-1.5">
                          <span className="truncate max-w-[125px] font-semibold text-[#006644]">{emp.department}</span>
                          <span>•</span>
                          <span className="text-slate-500">{emp.role}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 text-[9px] text-slate-500">
                          <span className="bg-white border border-slate-200 px-1 rounded flex items-center gap-0.5 text-slate-600">
                            <Laptop className="w-2.5 h-2.5 text-[#006644]" />
                            {emp.workMode}
                          </span>
                          <span className="font-mono text-slate-400">{emp.id}</span>
                        </div>
                      </div>

                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        emp.seniority === 'Lead' ? 'bg-amber-100 text-amber-800' :
                        emp.seniority === 'Senior' ? 'bg-sky-100 text-sky-800' :
                        emp.seniority === 'Middle' ? 'bg-emerald-100 text-emerald-800' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {emp.seniority}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-[10px]">
                      <span className="text-slate-450 text-[9px] max-w-[140px] truncate">{emp.email}</span>
                      <div className="flex items-center gap-1 text-[10px]">
                        <span className="text-slate-500 font-medium">Группа:</span>
                        <span className="text-[#006644] font-bold">{currentGroup ? currentGroup.name : 'Не назначен'}</span>
                      </div>
                    </div>

                    {/* SENSITIVE MANUAL REASSIGNMENT BOX OVERLAY */}
                    {isSelected && (
                      <div className="absolute inset-0 bg-white/98 rounded-xl border border-emerald-500 p-3.5 flex flex-col justify-between z-10 animate-fade-in text-xs shadow-lg">
                        <div className="text-[11px] text-slate-800">
                          Переместить <strong className="text-slate-900 font-sans">{emp.firstName}</strong> в другую команду:
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 max-h-24 overflow-y-auto pr-1">
                          {groups.map(g => {
                            const isCurrent = currentGroup?.id === g.id;
                            return (
                              <button
                                key={g.id}
                                disabled={isCurrent}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveEmployee(emp.id, g.id);
                                  setActiveEmployeeId(null);
                                }}
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold text-center transition-all cursor-pointer ${
                                  isCurrent
                                    ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-slate-50 hover:bg-[#006644] hover:text-white border border-slate-205 text-slate-700 font-semibold'
                                }`}
                              >
                                {g.name} {isCurrent && '(Тут)'}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between text-[8px] text-slate-405 border-t border-slate-100 pt-1.5 mt-1">
                          <span>Нажмите на карточку повторно для выхода</span>
                          <span className="font-mono">ID: {emp.id}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination bar controls */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
               disabled={currentPage === 1}
               onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
               className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-semibold"
            >
              Назад
            </button>
            <span className="text-slate-500 font-medium">
              Страница {currentPage} из {totalPages}
            </span>
            <button
               disabled={currentPage === totalPages}
               onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
               className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-xs font-semibold"
            >
              Вперед
            </button>
          </div>
        </div>

        {/* RIGHT COMPONENT: HIGH INTERACTIVITY SPLITTER TEAM CARDS */}
        <div className="xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white px-5 py-4 border border-slate-200/80 rounded-2xl gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644] font-bold text-[11px] select-none">
                3
              </div>
              <Users className="w-4.5 h-4.5 text-[#006644]" />
              <span className="font-extrabold text-slate-900 text-sm">Интерактивный раздел Команд (Активные группы: {groups.length})</span>
            </div>
            
            <p className="text-[11px] text-slate-500 font-medium">
              <span className="text-[#006644] font-black">•</span> Нажмите селектор справа от сотрудника для быстрого трансфера.
            </p>
          </div>

          {/* Teams cards grids layout with member tables */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[640px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
            {groups.map((group) => {
              const stats = groupStats.find(s => s.id === group.id);
              
              return (
                <div
                  key={group.id}
                  className="bg-white p-5 rounded-2xl border border-slate-205 hover:border-emerald-500/20 shadow-xs hover:shadow-md transition-all flex flex-col h-[300px]"
                >
                  {/* Group Meta Info */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm tracking-tight">{group.name}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-slate-400 font-medium">Участников:</span>
                        <span className="text-xs text-[#006644] font-bold font-mono">{group.members.length}</span>
                        <span className="text-[10px] text-slate-400">чел.</span>
                      </div>
                    </div>

                    {/* Department mixture ratios badges */}
                    <div className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-150 text-[9px] max-w-[140px] overflow-hidden truncate">
                      {Object.entries(stats?.departments || {}).slice(0, 3).map(([dept, count]) => {
                        const word = dept.split(' ')[0];
                        const countVal = count as number;
                        const countPercent = Math.round((countVal / (group.members.length || 1)) * 100);
                        return (
                          <span
                            key={dept} 
                            className={`px-1 rounded border font-mono text-[8px] font-semibold ${
                              countPercent > 35 
                                ? 'bg-amber-50 text-amber-800 border-amber-200/50' 
                                : 'bg-white text-slate-500 border-slate-150'
                            }`}
                            title={`${dept}: ${count} (${countPercent}%)`}
                          >
                            {word.substring(0,3)}:{count}
                          </span>
                        );
                      })}
                      {(Object.keys(stats?.departments || {}).length > 3) && (
                        <span className="text-[9px] text-slate-400">+</span>
                      )}
                    </div>
                  </div>

                  {/* List of members currently locked within this group */}
                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-thin scrollbar-thumb-slate-150 scrollbar-track-transparent">
                    {group.members.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-xs text-slate-400 gap-1 select-none">
                        <Users className="w-5 h-5 text-slate-300" />
                        <span>Группа пуста.</span>
                        <span className="text-[10px] text-slate-400">Назначьте человека из левого списка.</span>
                      </div>
                    ) : (
                      group.members.map((member) => {
                        const isReassignOpen = activeReassignDropdown?.memberId === member.id && activeReassignDropdown?.groupId === group.id;

                        return (
                          <div
                            key={member.id}
                            className="p-1.5 bg-slate-50 border border-slate-150 rounded-lg hover:bg-slate-100 hover:border-slate-300 transition-all relative text-xs items-center justify-between flex group/member"
                          >
                            <div className="truncate pr-2 text-left">
                              <span className="font-bold text-slate-800 text-[11.5px]">
                                {member.firstName} {member.lastName}
                              </span>
                              <span className="text-[9px] bg-white border border-slate-200 text-[#006644] font-bold px-1 py-0.5 rounded ml-2 uppercase font-mono">
                                {member.department.substring(0, 3)}
                              </span>
                              <span className={`w-1.5 h-1.5 rounded-full inline-block ml-1.5 ${
                                member.status === 'Active' ? 'bg-emerald-500' :
                                member.status === 'On Vacation' ? 'bg-amber-400' : 'bg-rose-500'
                              }`} title={member.status} />
                            </div>

                            {/* Dropdown switch selector or quick Transfer button trigger */}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] font-bold font-mono text-slate-400 uppercase">{member.seniority.substring(0, 3)}</span>
                              
                              <button
                                onClick={() => {
                                  if (isReassignOpen) {
                                    setActiveReassignDropdown(null);
                                  } else {
                                    setActiveReassignDropdown({ memberId: member.id, groupId: group.id });
                                  }
                                }}
                                className="p-1 bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-400 hover:text-[#006644] rounded cursor-pointer transition-all"
                                title="Переназначить сотрудника в другую группу"
                              >
                                <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-200 ${isReassignOpen ? 'rotate-90' : ''}`} />
                              </button>

                              {/* Target select popover dropdown */}
                              {isReassignOpen && (
                                <div className="absolute right-1 top-8 bg-white border border-[#006644]/40 rounded-xl p-3 shadow-xl z-20 w-44 text-left animate-fade-in">
                                  <div className="text-[10px] text-slate-500 font-bold mb-1.5 border-b border-slate-100 pb-1 flex items-center justify-between">
                                    <span>В какую группу?</span>
                                    <button onClick={() => setActiveReassignDropdown(null)} className="p-0.5 hover:bg-slate-100 rounded">
                                      <X className="w-3 h-3 text-slate-400 hover:text-slate-800" />
                                    </button>
                                  </div>
                                  <div className="space-y-1">
                                    {groups.map(targetG => {
                                      const isSelf = targetG.id === group.id;
                                      return (
                                        <button
                                          key={targetG.id}
                                          disabled={isSelf}
                                          onClick={() => {
                                            onMoveEmployee(member.id, targetG.id);
                                            setActiveReassignDropdown(null);
                                          }}
                                          className={`w-full py-1 px-2 rounded-lg text-[10px] font-semibold text-left block transition-colors ${
                                            isSelf
                                              ? 'bg-slate-50 text-slate-350 cursor-not-allowed border border-transparent'
                                              : 'bg-slate-50 hover:bg-[#006644] text-slate-700 hover:text-white cursor-pointer border border-slate-150'
                                          }`}
                                        >
                                          {targetG.name} {isSelf && '(Сюда)'}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
