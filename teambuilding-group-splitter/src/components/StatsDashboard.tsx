import React, { useMemo } from 'react';
import { Group } from '../types';
import { BarChart3, Info } from 'lucide-react';

interface Props {
  groups: Group[];
  departments: string[];
}

export default function StatsDashboard({ groups, departments }: Props) {
  
  // Pivot counts for department vs groups
  const matrix = useMemo(() => {
    return departments.map(dept => {
      const counts = groups.map(g => g.members.filter(m => m.department === dept).length);
      const total = counts.reduce((a, b) => a + b, 0);
      return {
        department: dept,
        counts,
        total,
      };
    });
  }, [groups, departments]);

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs" id="stats-dashboard-matrix">
      
      {/* Header section */}
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644]">
          <BarChart3 className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-slate-800 text-base tracking-tight">
            Балансировочный Матричный Отчет
          </h3>
          <p className="text-xs text-slate-500">
            Инструмент визуального контроля качества распределения по департаментам.
          </p>
        </div>
      </div>

      <div className="h-px bg-slate-100 my-4" />

      {/* Grid view of department balance matrix */}
      <div className="space-y-4">
        {matrix.map((row) => (
          <div key={row.department} className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            
            {/* Dept Label */}
            <div className="lg:w-1/4">
              <div className="text-sm font-bold text-slate-800 tracking-tight">{row.department}</div>
              <div className="text-xs text-slate-500 font-mono mt-1">
                Всего задействовано: <span className="font-bold text-[#006644]">{row.total}</span> чел.
              </div>
            </div>

            {/* Matrix representation column */}
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
              {row.counts.map((count, gIndex) => {
                // Calculate percentage representation
                const percentage = row.total > 0 ? (count / row.total) * 105 : 0;
                
                // Set color theme depending on density score:
                // If it captures too much from one department in a single group (e.g. > 35%), alert us.
                let bgBar = 'bg-white text-slate-700 border-slate-200/90';
                let alertBadge = 'text-slate-400 bg-slate-100';
                
                if (percentage > 35) {
                  bgBar = 'bg-rose-50/70 text-rose-800 border-rose-200';
                  alertBadge = 'text-rose-600 bg-rose-100';
                } else if (percentage > 0) {
                  bgBar = 'bg-emerald-50/40 text-[#004d33] border-emerald-100';
                  alertBadge = 'text-[#006644] bg-emerald-50';
                }

                return (
                  <div 
                    key={gIndex} 
                    className={`p-2 rounded-xl border ${bgBar} flex flex-col justify-between text-left transition-all`}
                  >
                    <span className="text-[10px] uppercase font-bold text-slate-400">Гр. {gIndex + 1}</span>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-sm font-extrabold font-mono">{count}</span>
                      <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${alertBadge}`}>{Math.round(percentage)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 p-4 bg-emerald-50/40 border border-emerald-100/70 rounded-xl flex items-start gap-3 text-xs text-[#004d33]">
        <Info className="w-4 h-4 text-[#006644] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>HR-инсайт:</strong> Оптимальное разделение сохраняет уровень концентрации отдела ниже 25-30% на группу. Это предотвращает возникновение закрытых субкультур — сотрудники эффективно устанавливают горизонтальные связи с коллегами из других подразделений.
        </p>
      </div>

    </div>
  );
}
