import React, { useState, useMemo } from 'react';
import { generateSimulatedEmployees, balanceEmployeesIntoGroups } from './utils/splittingAlgorithm';
import { Employee, Group } from './types';
import InteractiveSplitter from './components/InteractiveSplitter';
import StatsDashboard from './components/StatsDashboard';
import TeamsSyncConsole from './components/TeamsSyncConsole';
import AchrArchitectureTab from './components/AchrArchitectureTab';
import { LayoutGrid, BarChart3, CloudLightning, FileSpreadsheet, Layers, Download, CheckCircle2, RefreshCw, ArrowLeftRight, User } from 'lucide-react';

const DEPARTMENTS = [
  'Engineering', 'Sales', 'Marketing', 'IT & Security', 
  'Customer Support', 'Finance', 'Human Resources', 'Legal & Compliance'
];

export default function App() {
  // Initialize the list of 1000 employees once to preserve identities during reassignments.
  const sourceEmployees = useMemo(() => generateSimulatedEmployees(1000), []);
  const [employees, setEmployees] = useState<Employee[]>(sourceEmployees);
  
  // Initialize teams with 4 groups
  const [groups, setGroups] = useState<Group[]>(() => 
    balanceEmployeesIntoGroups(sourceEmployees, 4)
  );

  // Active Tab Manager
  const [activeTab, setActiveTab] = useState<'workspace' | 'matrix' | 'sync' | 'architecture'>('workspace');

  // Trigger balanced partition calculation
  const handleTriggerRebalance = (numGroups: number) => {
    const partitioned = balanceEmployeesIntoGroups(employees, numGroups);
    setGroups(partitioned);
  };

  // Re-assign employee between groups
  const handleMoveEmployee = (empId: string, targetGroupId: string) => {
    setGroups(oldGroups => {
      // Find the employee in the current groups
      let foundEmp: Employee | null = null;
      
      // Clear member from previous group
      const cleanedGroups = oldGroups.map(group => {
        const containsEmp = group.members.some(m => m.id === empId);
        if (containsEmp) {
          foundEmp = group.members.find(m => m.id === empId) || null;
        }
        return {
          ...group,
          members: group.members.filter(m => m.id !== empId)
        };
      });

      if (!foundEmp) return oldGroups; // Not found

      // Add to target group
      return cleanedGroups.map(group => {
        if (group.id === targetGroupId) {
          return {
            ...group,
            members: [...group.members, foundEmp!]
          };
        }
        return group;
      });
    });
  };

  // Add a new employee manually and assign to a specific group
  const handleAddEmployee = (newEmp: Employee, targetGroupId: string) => {
    setEmployees(prev => [...prev, newEmp]);
    setGroups(oldGroups => {
      return oldGroups.map(group => {
        if (group.id === targetGroupId) {
          return {
            ...group,
            members: [...group.members, newEmp]
          };
        }
        return group;
      });
    });
  };

  // Raw Export to CSV (Simulated Excel Download)
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "ID Сотрудника,ФИО,Почта,Отдел,Должность,Грейд,Распределенная Группа\n";

    groups.forEach(group => {
      group.members.forEach(member => {
        const row = [
          member.id,
          `${member.firstName} ${member.lastName}`,
          member.email,
          member.department,
          member.role,
          member.seniority,
          group.name
        ].map(val => `"${val.replace(/"/g, '""')}"`).join(",");
        csvContent += row + "\r\n";
      });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    // Dynamic filename based on datetime
    const dateStr = new Date().toISOString().substring(0, 10);
    link.setAttribute("download", `teambuilding_groups_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F4F6FC] text-slate-800 font-sans antialiased selection:bg-emerald-600/20 selection:text-emerald-900" id="main-application-panel">
      
      {/* Top Professional Header Bar matching TeamSync Image */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo element */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
              <ArrowLeftRight className="w-5 h-5 text-[#006644]" />
            </div>
            <span className="text-xl font-bold text-[#006644] tracking-tight font-sans">
              TeamSync
            </span>
          </div>

          {/* User Profile Avatar with custom business styling */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-semibold text-slate-900">Асадбек Иноятов</span>
              <span className="text-[10px] text-slate-500 font-mono">designer</span>
            </div>
            <div className="relative">
              <img 
                src="https://avatars.mds.yandex.net/i?id=904b5c873e8fabaefe0c2ec847b8b38b_sr-11908918-images-thumbs&n=13" 
                alt="User Profile" 
                className="w-10 h-10 rounded-full object-cover border border-slate-200"
                referrerPolicy="no-referrer"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
          </div>

        </div>
      </header>

      {/* Decorative top header area: Title and description matching the exact TeamSync reference page */}
      <div className="bg-white border-b border-slate-200/60 py-8 mb-6 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-[#006644] border border-emerald-100 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Enterprise Grade
              </span>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mt-2">
                Event Group Synchronization
              </h1>
              <p className="text-sm text-slate-500 mt-1.5 max-w-2xl leading-relaxed">
                Configure and distribute your workforce across multi-day events. Maintain optimal ratio balance, avoid siloing, and export output lists safely.
              </p>
            </div>

            {/* Quick Export excel Trigger styled elegantly */}
            <button
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#006644] hover:bg-[#005135] text-white rounded-lg text-xs font-bold shadow-md shadow-emerald-950/10 transition-all cursor-pointer font-sans select-none"
            >
              <Download className="w-4 h-4" />
              <span>Export Teams Schema (.CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main navigation menu tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex items-center border-b border-slate-200 mb-6 overflow-x-auto whitespace-nowrap scrollbar-none gap-2">
          <button
            onClick={() => setActiveTab('workspace')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer font-sans select-none ${
              activeTab === 'workspace'
                ? 'border-[#006644] text-[#006644]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Рабочий Сплиттер</span>
          </button>

          <button
            onClick={() => setActiveTab('matrix')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer font-sans select-none ${
              activeTab === 'matrix'
                ? 'border-[#006644] text-[#006644]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Матрица Баланса</span>
          </button>

          <button
            onClick={() => setActiveTab('sync')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer font-sans select-none ${
              activeTab === 'sync'
                ? 'border-[#006644] text-[#006644]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CloudLightning className="w-4 h-4" />
            <span>Синхронизация в Teams (BullMQ)</span>
          </button>

          <button
            onClick={() => setActiveTab('architecture')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer font-sans select-none ${
              activeTab === 'architecture'
                ? 'border-[#006644] text-[#006644]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Архитектурный проект & Schema</span>
          </button>
        </div>

        {/* Tab layouts contents */}
        <div className="focus:outline-none">
          {activeTab === 'workspace' && (
            <InteractiveSplitter
              employees={employees}
              groups={groups}
              departments={DEPARTMENTS}
              onTriggerRebalance={handleTriggerRebalance}
              onMoveEmployee={handleMoveEmployee}
              onAddEmployee={handleAddEmployee}
            />
          )}

          {activeTab === 'matrix' && (
            <StatsDashboard
              groups={groups}
              departments={DEPARTMENTS}
            />
          )}

          {activeTab === 'sync' && (
            <TeamsSyncConsole
              employeesCount={employees.length}
              groupsCount={groups.length}
            />
          )}

          {activeTab === 'architecture' && (
            <AchrArchitectureTab />
          )}
        </div>
      </div>

      <footer className="border-t border-slate-200 mt-16 py-8 bg-white text-center text-xs text-slate-505">
        <div className="max-w-7xl mx-auto px-4 text-slate-500 font-sans">
          <p>© 2026 TeamSync Enterprise. Разработано Senior System Architect & Developer. Готово к интеграции с MS Graph API.</p>
        </div>
      </footer>
    </div>
  );
}
