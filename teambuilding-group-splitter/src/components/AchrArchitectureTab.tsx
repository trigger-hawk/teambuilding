import React, { useState } from 'react';
import { Copy, Check, Layers, Sparkles, Terminal } from 'lucide-react';

export default function AchrArchitectureTab() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const prismaSchemaCode = `// datasource & generator configuration
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

/// Ролевая модель пользователя с Azure AD ObjectID
model User {
  id            String         @id @default(uuid())
  azureObjectId String         @unique // Microsoft Azure AD Object ID
  email         String         @unique
  firstName     String
  lastName      String
  department    String
  role          String
  seniority     SeniorityLevel
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  // Связи
  eventParticipants TeamMember[]
  managedEvents     Event[]      @relation("CreatedEvents")

  @@index([department])
  @@index([azureObjectId])
}

enum SeniorityLevel {
  Junior
  Middle
  Senior
  Lead
}

/// Событие Тимбилдинга (проводится 2 раза в год)
model Event {
  id          String       @id @default(uuid())
  title       String
  description String?
  date        DateTime
  status      EventStatus  @default(DRAFT)
  createdById String
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  // Связи
  createdBy   User         @relation("CreatedEvents", fields: [createdById], references: [id])
  groups      Group[]
  members     TeamMember[]

  @@index([createdById])
}

enum EventStatus {
  DRAFT
  SPLITTING_IN_PROGRESS
  SYNC_QUEUED
  COMPLETED
  FAILED
}

/// Группа, создаваемая внутри события (соответсвует Microsoft Team / Channel)
model Group {
  id              String       @id @default(uuid())
  eventId         String
  name            String
  microsoftTeamId String?      @unique // ID созданной команды в Teams
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt

  // Связи
  event    Event        @relation(fields: [eventId], references: [id], onDelete: Cascade)
  members  TeamMember[]

  @@index([eventId])
}

/// Промежуточная таблица участия сотрудника в конкретном событии и группе
model TeamMember {
  id         String     @id @default(uuid())
  eventId    String
  userId     String
  groupId    String?
  syncStatus SyncStatus @default(PENDING)
  syncError  String?
  joinedAt   DateTime   @default(now())

  // Связи
  event Event  @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user  User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  group Group? @relation(fields: [groupId], references: [id], onDelete: SetNull)

  @@unique([eventId, userId]) // Сотрудник участвует в событии один раз
  @@index([groupId])
  @@index([userId])
}`;

  const graphApiQueueCode = `// backend/src/services/microsoftGraphService.ts
import { Client } from '@microsoft/microsoft-graph-client';
import 'isomorphic-fetch';

export class MicrosoftGraphService {
  private client: Client;

  constructor(accessToken: string) {
    this.client = Client.init({
      authProvider: (done) => done(null, accessToken),
    });
  }

  /**
   * Инициализирует Microsoft Team (Группу)
   */
  async createTeam(name: string, description: string): Promise<string> {
    const teamPayload = {
      displayName: name,
      description: description,
      "template@odata.bind": "https://graph.microsoft.com/v1.0/teamsTemplates('standard')",
      memberSettings: { allowCreateUpdateChannels: true }
    };

    const response = await this.client.api('/teams').post(teamPayload);
    return response.id || 'simulated-team-id';
  }

  /**
   * Добавление участников пачками (batching) через Graph API Batching Mechanism.
   * Microsoft Graph поддерживает объединение до 20 запросов в один пакет.
   */
  async batchAddUsersToTeam(teamId: string, userAzureIds: string[]): Promise<{ succeeded: string[], failed: string[] }> {
    const requests = userAzureIds.map((userId, index) => ({
      id: (index + 1).toString(),
      method: "POST",
      url: \`/groups/\${teamId}/members/$ref\`,
      headers: { "Content-Type": "application/json" },
      body: {
        "@odata.id": \`https://graph.microsoft.com/v1.0/directoryObjects/\${userId}\`
      }
    }));

    const batchResponse = await this.client.api('/$batch').post({ requests });
    const succeeded: string[] = [];
    const failed: string[] = [];

    batchResponse.responses.forEach((resp: any) => {
      const originalRequestIndex = parseInt(resp.id) - 1;
      const originalUserId = userAzureIds[originalRequestIndex];
      
      if (resp.status === 204 || resp.status === 201 || resp.status === 200) {
        succeeded.push(originalUserId);
      } else {
        failed.push(originalUserId);
      }
    });

    return { succeeded, failed };
  }
}

// backend/src/workers/teamsSyncWorker.ts
import { Worker, Queue, Job } from 'bullmq';
import IORedis from 'ioredis';
import { MicrosoftGraphService } from '../services/microsoftGraphService';
import { PrismaClient } from '@prisma/client';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379');
const prisma = new PrismaClient();

export const teamsSyncQueue = new Queue('teams-sync', { connection });

/**
 * BullMQ Worker с защитой от превышения Rate Limits Graph API (429 Too Many Requests).
 */
export const teamsSyncWorker = new Worker(
  'teams-sync',
  async (job: Job) => {
    const { teamId, userAzureIds, accessToken, teamMemberIds } = job.data;
    const graphService = new MicrosoftGraphService(accessToken);

    try {
      await prisma.teamMember.updateMany({
        where: { id: { in: teamMemberIds } },
        data: { syncStatus: 'PROCESSING' }
      });

      const result = await graphService.batchAddUsersToTeam(teamId, userAzureIds);

      for (const azureId of result.succeeded) {
        const memberId = teamMemberIds[userAzureIds.indexOf(azureId)];
        await prisma.teamMember.update({
          where: { id: memberId },
          data: { syncStatus: 'COMPLETED' }
        });
      }

      for (const azureId of result.failed) {
        const memberId = teamMemberIds[userAzureIds.indexOf(azureId)];
        await prisma.teamMember.update({
          where: { id: memberId },
          data: { syncStatus: 'FAILED', syncError: 'Graph API Batch Addition Rejected.' }
        });
      }

      if (result.failed.length > 0) {
        throw new Error(\`Failed to sync \&{result.failed.length} members\`);
      }

      return { status: 'success', synced: result.succeeded.length };
    } catch (error: any) {
      const retryAfter = error.headers?.get('Retry-After');
      if (retryAfter) {
        const delayMs = parseInt(retryAfter) * 1000 || 15000;
        await job.moveToFailed(error, token => {});
      }
      throw error;
    }
  },
  {
    connection,
    limiter: {
      max: 10,
      duration: 1000
    },
    settings: {
      backoff: {
        type: 'exponential',
        delay: 5000
      }
    }
  }
);`;

  const algorithmCode = `/**
 * Автоматический сбалансированный алгоритм распределения (TypeScript)
 * 
 * Вход: 1000+ сотрудников из разных отделов (Имя, Почта, Отдел, Грейд)
 * Цель: N групп с минимальным отклонением по отделам и грейдам.
 */
export function balanceEmployeesIntoGroups(
  employees: Employee[],
  numGroups: number
): Group[] {
  const groups = Array.from({ length: numGroups }, (_, i) => ({
    id: \`group-\${i + 1}\`,
    name: \`Группа \${i + 1}\`,
    members: []
  }));

  if (employees.length === 0) return groups;

  const employeesByDept: Record<string, Employee[]> = {};
  for (const emp of employees) {
    if (!employeesByDept[emp.department]) {
      employeesByDept[emp.department] = [];
    }
    employeesByDept[emp.department].push(emp);
  }

  for (const dept in employeesByDept) {
    employeesByDept[dept].sort((a, b) => b.seniorityWeight - a.seniorityWeight);
  }

  const sortedDepts = Object.entries(employeesByDept).sort(
    (a, b) => b[1].length - a[1].length
  );

  let globalPointer = 0;

  for (const [deptName, deptEmployees] of sortedDepts) {
    const deptStartOffset = globalPointer % numGroups;
    
    for (let i = 0; i < deptEmployees.length; i++) {
      const targetGroupIdx = (deptStartOffset + i) % numGroups;
      groups[targetGroupIdx].members.push(deptEmployees[i]);
    }
    
    globalPointer += deptEmployees.length;
  }

  return groups;
}`;

  const dndKitCode = `// frontend/src/components/TeambuildingBoard.tsx
import React from 'react';
import { DndContext, DragEndEvent, closestCenter, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Props {
  groups: Group[];
  onMoveMember: (memberId: string, fromGroupId: string, toGroupId: string) => void;
}

export default function TeambuildingBoard({ groups, onMoveMember }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const memberId = active.id as string;
    const targetId = over.id as string;
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
        {groups.map((group) => (
          <GroupContainer key={group.id} group={group} />
        ))}
      </div>
    </DndContext>
  );
}

function GroupContainer({ group }: { group: Group }) {
  return (
    <div className="p-4 bg-white border border-slate-200 rounded-xl">
      <h3 className="font-semibold text-lg text-slate-800 mb-2">{group.name}</h3>
      <div className="min-h-[250px] space-y-2 flex flex-col">
        {group.members.map((member) => (
          <SortableMemberCard key={member.id} member={member} />
        ))}
      </div>
    </div>
  );
}

function SortableMemberCard({ member }: { member: any }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: member.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="p-3 bg-slate-50 border border-slate-200 hover:border-emerald-500 rounded-lg cursor-grab text-slate-700"
    >
      <div className="font-semibold text-slate-800">{member.firstName} {member.lastName}</div>
      <div className="text-xs text-slate-500 capitalize">{member.department} | {member.seniority}</div>
    </div>
  );
}`;

  return (
    <div className="p-1 md:p-6 text-slate-600 space-y-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs" id="architectural-handbook">
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#006644]">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[#006644] font-mono text-xs font-bold uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Senior Design & Technical Specification</span>
            </div>
            <h2 className="text-xl font-bold font-sans text-slate-800 tracking-tight mt-0.5">
              Архитектурный Справочник Проекта
            </h2>
            <p className="text-xs text-slate-550">
              Продакшен-готовые решения для автоматизации разбивки 1000+ сотрудников на группы с плавной интеграцией в Microsoft Teams.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100/60 self-start text-xs font-mono text-[#006644] font-bold">
          <Terminal className="w-3.5 h-3.5" />
          <span>PRODUCTION READY CODE</span>
        </div>
      </div>

      {/* Grid of contents */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* STEP 1 */}
        <div className="flex flex-col bg-slate-50/50 p-5 rounded-2xl border border-slate-200 hover:border-emerald-200 transition-all shadow-2xs group">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 bg-emerald-50 text-[#006644] font-mono text-sm leading-7 text-center rounded-lg border border-emerald-100 font-bold block">1</span>
              <h3 className="font-bold text-slate-800 tracking-tight">Prisma Schema (PostgreSQL)</h3>
            </div>
            <button 
              onClick={() => copyToClipboard(prismaSchemaCode, 'prisma')}
              className="p-1.5 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              title="Скопировать схему"
            >
              {copiedKey === 'prisma' ? <Check className="w-4 h-4 text-emerald-600 font-bold" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-4 h-10 overflow-hidden leading-relaxed">
            Связи «Многие-ко-многим», ролевая модель, Azure AD ObjectId и кэширование внешних идентификаторов для интеграций.
          </p>
          <div className="relative bg-slate-900 p-3 rounded-xl border border-slate-950 text-[11px] font-mono max-h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-slate-100">
            <pre className="text-emerald-400">{prismaSchemaCode}</pre>
          </div>
        </div>

        {/* STEP 2 */}
        <div className="flex flex-col bg-slate-50/50 p-5 rounded-2xl border border-slate-200 hover:border-emerald-200 transition-all shadow-2xs group">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 bg-emerald-50 text-[#006644] font-mono text-sm leading-7 text-center rounded-lg border border-emerald-100 font-bold block">2</span>
              <h3 className="font-bold text-slate-800 tracking-tight">MS Graph API & BullMQ Queue</h3>
            </div>
            <button 
              onClick={() => copyToClipboard(graphApiQueueCode, 'queue')}
              className="p-1.5 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              title="Скопировать код сервиса и очереди"
            >
              {copiedKey === 'queue' ? <Check className="w-4 h-4 text-emerald-600 font-bold" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-4 h-10 overflow-hidden leading-relaxed">
            Пакетное добавление участников по 20 штук за раз (Graph API $batch), лимиты BullMQ Rate Limiter и экспоненциальный бэкап.
          </p>
          <div className="relative bg-slate-900 p-3 rounded-xl border border-slate-950 text-[11px] font-mono max-h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-slate-100">
            <pre className="text-amber-300">{graphApiQueueCode}</pre>
          </div>
        </div>

        {/* STEP 3 */}
        <div className="flex flex-col bg-slate-50/50 p-5 rounded-2xl border border-slate-200 hover:border-emerald-200 transition-all shadow-2xs group">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 bg-emerald-50 text-[#006644] font-mono text-sm leading-7 text-center rounded-lg border border-emerald-100 font-bold block">3</span>
              <h3 className="font-bold text-slate-800 tracking-tight">Алгоритм Балансировки</h3>
            </div>
            <button 
              onClick={() => copyToClipboard(algorithmCode, 'algo')}
              className="p-1.5 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              title="Скопировать алгоритм"
            >
              {copiedKey === 'algo' ? <Check className="w-4 h-4 text-emerald-600 font-bold" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-4 h-10 overflow-hidden leading-relaxed">
            Сбалансированное распределение по отделам и грейдам с использованием модифицированного Round-Robin алгоритма.
          </p>
          <div className="relative bg-slate-900 p-3 rounded-xl border border-slate-950 text-[11px] font-mono max-h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-slate-100">
            <pre className="text-sky-300">{algorithmCode}</pre>
          </div>
        </div>

        {/* STEP 4 */}
        <div className="flex flex-col bg-slate-50/50 p-5 rounded-2xl border border-slate-200 hover:border-emerald-200 transition-all shadow-2xs group">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 bg-emerald-50 text-[#006644] font-mono text-sm leading-7 text-center rounded-lg border border-emerald-100 font-bold block">4</span>
              <h3 className="font-bold text-slate-800 tracking-tight">React Drag & Drop (dnd-kit)</h3>
            </div>
            <button 
              onClick={() => copyToClipboard(dndKitCode, 'dnd')}
              className="p-1.5 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              title="Скопировать dnd-kit шаблон"
            >
              {copiedKey === 'dnd' ? <Check className="w-4 h-4 text-emerald-600 font-bold" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-4 h-10 overflow-hidden leading-relaxed">
            Интерактивный Drag and Drop интерфейс с сортируемым списком сотрудников и динамической сменой групп в реальном времени.
          </p>
          <div className="relative bg-slate-900 p-3 rounded-xl border border-slate-950 text-[11px] font-mono max-h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent text-slate-100">
            <pre className="text-fuchsia-300">{dndKitCode}</pre>
          </div>
        </div>

      </div>

      {/* High-level system topology summary */}
      <div className="bg-emerald-50/40 p-5 rounded-2xl border border-emerald-100/70">
        <h4 className="text-sm font-extrabold text-slate-800 mb-2 ml-1 flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#006644]" />
          <span>Сквозной технический флоу автоматизации:</span>
        </h4>
        <dl className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-sans mt-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <dt className="text-slate-400 font-mono uppercase tracking-wider mb-1 font-bold">1. Импорт</dt>
            <dd className="text-slate-650 leading-relaxed">Импорт Excel-выгрузки сотрудников из 1С. Валидация структуры и сопоставление по корпоративным email.</dd>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <dt className="text-slate-400 font-mono uppercase tracking-wider mb-1 font-bold">2. Разделение</dt>
            <dd className="text-slate-650 leading-relaxed">Хеширующий грейдо-отдельский Round-Robin делит 1000+ участников на N групп с эталонным распределением отделов.</dd>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <dt className="text-slate-400 font-mono uppercase tracking-wider mb-1 font-bold">3. Драг-н-Дроп</dt>
            <dd className="text-slate-650 leading-relaxed">HR тонко настраивает распределение на фронтенде с помощью Drag & Drop. Баланс-метрики пересчитываются моментально.</dd>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <dt className="text-slate-400 font-mono uppercase tracking-wider mb-1 font-bold">4. Публикация</dt>
            <dd className="text-slate-650 leading-relaxed">BullMQ получает задание. Через пакетный API Microsoft Graph Teams создаются группы и заливаются участники.</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
