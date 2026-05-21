import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, ShieldCheck, Server, AlertTriangle, Database } from 'lucide-react';

interface LogItem {
  id: string;
  time: string;
  type: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

interface Props {
  employeesCount: number;
  groupsCount: number;
}

export default function TeamsSyncConsole({ employeesCount, groupsCount }: Props) {
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [syncedCount, setSyncedCount] = useState(0);
  const [stats, setStats] = useState({
    activeJobs: 0,
    completedJobs: 0,
    failedJobs: 0,
    rateLimitsEncounters: 0,
  });
  const [logs, setLogs] = useState<LogItem[]>([]);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Helper to append telemetry logs
  const addLog = (message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const time = new Date().toISOString().split('T')[1].substring(0, 8);
    setLogs(prev => [
      ...prev.slice(-99), // limit to latest 100 logs
      { id: Math.random().toString(), time, type, message }
    ]);
  };

  // Autoscroll logs
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Simulation steps
  useEffect(() => {
    if (!syncing) return;

    const batchSize = 25;
    const totalUsers = employeesCount;
    const interval = setInterval(() => {
      setSyncedCount(current => {
        if (current >= totalUsers) {
          setSyncing(false);
          setProgress(100);
          addLog('BullMQ Sync Queue completed! All MS Teams loaded and fully synced.', 'success');
          setStats(s => ({ ...s, completedJobs: s.completedJobs + 1, activeJobs: 0 }));
          return totalUsers;
        }

        const nextCount = Math.min(totalUsers, current + batchSize);
        const percent = Math.floor((nextCount / totalUsers) * 100);
        setProgress(percent);

        // Simulation of possible 429 Rate Throttling
        const encounterRateLimit = Math.random() < 0.08; // 8% chance per batch

        if (encounterRateLimit) {
          setStats(s => ({ 
            ...s, 
            rateLimitsEncounters: s.rateLimitsEncounters + 1,
            failedJobs: s.failedJobs + 1 
          }));
          addLog(`[WARNING] MS Graph API returns 429 (Too Many Requests). BullMQ rate limiter triggered. Headers request "Retry-After" 4s.`, 'warn');
          addLog(`Worker backing off exponentially. Rescheduling batch of ${batchSize} members with delay...`, 'info');
          return current;
        }

        addLog(`BullMQ Job #${Math.floor(nextCount / batchSize)}: Batched ${batchSize} users successfully synced metadata via MS Graph POST "/$batch".`, 'success');
        setStats(s => ({ ...s, completedJobs: s.completedJobs + 1 }));
        return nextCount;
      });
    }, 1250);

    return () => clearInterval(interval);
  }, [syncing, employeesCount]);

  const handleStartSync = () => {
    if (syncedCount >= employeesCount) {
      setSyncedCount(0);
      setProgress(0);
    }
    setSyncing(true);
    setStats(s => ({ ...s, activeJobs: 1 }));
    addLog(`Initializing BullMQ worker on queue: 'teams-sync'...`, 'info');
    addLog(`Creating ${groupsCount} Microsoft Teams dynamically in Azure AD Tenant...`, 'info');
    addLog(`Pipelining ${employeesCount} employees into concurrent batches of 25 users.`, 'info');
  };

  const handlePauseSync = () => {
    setSyncing(false);
    addLog('BullMQ Queue consumer paused. Active jobs halted gracefully.', 'warn');
  };

  const handleResetSync = () => {
    setSyncing(false);
    setProgress(0);
    setSyncedCount(0);
    setStats({
      activeJobs: 0,
      completedJobs: 0,
      failedJobs: 0,
      rateLimitsEncounters: 0,
    });
    setLogs([]);
    addLog('Queue metrics cleared. Console reset ready.', 'info');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mt-6" id="teams-sync-simulator">
      
      {/* Upper header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between border-b border-slate-100 pb-5 mb-5 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644]">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-base tracking-tight">
              Симуляция фонового воркера (BullMQ + Redis)
            </h3>
            <p className="text-xs text-slate-500">
              Надежная асинхронная доставка в Microsoft Graph API с обходом лимитов Throttling (429 HTTP) в Teams.
            </p>
          </div>
        </div>

        {/* Console control triggers */}
        <div className="flex items-center gap-2">
          {!syncing ? (
            <button
              onClick={handleStartSync}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#006644] hover:bg-[#005135] text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm shadow-emerald-950/10"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Запустить синхронизацию</span>
            </button>
          ) : (
            <button
              onClick={handlePauseSync}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm shadow-amber-950/10"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Приостановить</span>
            </button>
          )}

          <button
            onClick={handleResetSync}
            className="p-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
            title="Очистить терминал"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grid statistics metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-450 uppercase tracking-wider font-bold">Статус Очереди</span>
          <div className="text-sm font-extrabold mt-1 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${syncing ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span className={syncing ? 'text-[#006644]' : 'text-amber-600'}>
              {syncing ? 'РАБОТАЕТ' : 'ПАУЗА'}
            </span>
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-455 uppercase tracking-wider font-bold">Синхронизировано</span>
          <div className="text-sm font-extrabold text-slate-800 mt-1 font-mono">
            {syncedCount} / {employeesCount} <span className="text-[10px] text-slate-500 font-normal">({progress}%)</span>
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-455 uppercase tracking-wider font-bold">Обработано пачек</span>
          <div className="text-sm font-extrabold text-[#006644] mt-1 font-mono">
            {stats.completedJobs} / {Math.ceil(employeesCount / 25)}
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-rose-600 uppercase tracking-wider font-bold flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Лимитов 429 поймано
          </span>
          <div className="text-sm font-extrabold text-[#a32a2a] mt-1 font-mono">
            {stats.rateLimitsEncounters}
          </div>
        </div>
      </div>

      {/* Progress slider bar */}
      <div className="mb-5 bg-slate-50/70 p-4 rounded-xl border border-slate-150">
        <div className="flex items-center justify-between text-xs text-slate-505 mb-2">
          <span className="font-semibold text-slate-750">Прогресс создания групп в Microsoft Teams</span>
          <span className="font-mono font-bold text-[#006644]">{progress}%</span>
        </div>
        <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
          <div 
            className="bg-[#006644] h-full transition-all duration-300 rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Terminal emulator logs */}
      <div className="bg-slate-900 rounded-xl border border-slate-950 p-4 font-mono text-[11px] leading-relaxed h-[240px] overflow-y-auto flex flex-col shadow-inner text-slate-100">
        <div className="text-slate-450 mb-2.5 border-b border-slate-800/80 pb-2 flex items-center justify-between font-semibold">
          <div className="flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-slate-300">LOG CONSOLE — redis://localhost:6379/1</span>
          </div>
          <span className="text-[10px] text-emerald-400">Max Buffer: 100 entries</span>
        </div>

        {logs.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 h-full">
            <Server className="w-7 h-7 mb-1 text-slate-600" />
            <span className="text-[11.5px]">Очередь BullMQ простаивает. Нажмите запуск для симуляции.</span>
          </div>
        ) : (
          <div className="space-y-1.5 text-left">
            {logs.map((log) => (
              <div key={log.id} className="flex items-start gap-2">
                <span className="text-slate-500 shrink-0 select-none">{log.time}</span>
                <span className={`shrink-0 font-bold ${
                  log.type === 'success' ? 'text-emerald-400' :
                  log.type === 'warn' ? 'text-amber-400' :
                  log.type === 'error' ? 'text-rose-400' : 'text-sky-300'
                }`}>
                  [{log.type.toUpperCase()}]
                </span>
                <span className="text-slate-200 break-all">{log.message}</span>
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 ml-1">
        <ShieldCheck className="w-4 h-4 text-[#006644]" />
        <span>Отказоустойчивость: пакеты с ошибками возвращаются обратно в Redis-очередь с автозадержкой (Safe-Retry).</span>
      </div>

    </div>
  );
}
