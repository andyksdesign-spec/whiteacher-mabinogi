import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Download,
  Upload,
  UserPlus,
  RotateCcw,
  Users,
  Flame,
} from 'lucide-react';
import { DEFAULT_TRACKER_TASKS, type TrackerTaskTemplate } from '../data/tracker-defaults';

interface CharacterProfile {
  id: string;
  name: string;
  job: string;
  progress: Record<string, number>; // taskId -> current count
}

interface StoredTrackerData {
  version: 1;
  dailyPeriodKey: string;
  weeklyPeriodKey: string;
  streakCount?: number;
  lastCheckedDayKey?: string;
  activeCharId: string;
  characters: CharacterProfile[];
  customTasks: TrackerTaskTemplate[];
  hiddenTaskIds: string[];
}

const STORAGE_KEY = 'whiteacher_mabi_tracker_v1';

const JOB_OPTIONS = [
  '暗黑術士',
  '冰霜術士',
  '電擊術士',
  '火焰術士',
  '戰士',
  '大劍戰士',
  '劍術士',
  '弓手',
  '弩手',
  '長弓兵',
  '治癒師',
  '祭司',
  '修道士',
  '吟遊詩人',
  '舞者',
  '樂師',
  '盜賊',
  '格鬥家',
  '雙刀客',
  '魔法師',
];

/** 計算台港澳服（UTC+8，06:00 重置）當前的日／週週期識別碼與剩餘毫秒數 */
function getTaiwanServerResetInfo(now = new Date()) {
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const twMs = utcMs + 8 * 3600_000;
  const twDate = new Date(twMs);

  // 將時間往回平移 6 小時，使 06:00 剛好落在 00:00 換日線
  const shiftedMs = twMs - 6 * 3600_000;
  const shifted = new Date(shiftedMs);

  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, '0');
  const d = String(shifted.getDate()).padStart(2, '0');
  const dailyPeriodKey = `${y}-${m}-${d}`;

  // 週一為一週起點
  const dayOfWeek = shifted.getDay(); // 0=Sun..6=Sat
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const mondayShifted = new Date(shiftedMs - daysSinceMonday * 86400_000);
  const wy = mondayShifted.getFullYear();
  const wm = String(mondayShifted.getMonth() + 1).padStart(2, '0');
  const wd = String(mondayShifted.getDate()).padStart(2, '0');
  const weeklyPeriodKey = `W-${wy}-${wm}-${wd}`;

  // 下一次每日 06:00
  const nextDaily = new Date(twDate);
  nextDaily.setHours(6, 0, 0, 0);
  if (twDate.getTime() >= nextDaily.getTime()) {
    nextDaily.setDate(nextDaily.getDate() + 1);
  }
  const msToDaily = Math.max(0, nextDaily.getTime() - twDate.getTime());

  // 下一次週一 06:00
  const nextWeekly = new Date(twDate);
  nextWeekly.setHours(6, 0, 0, 0);
  const currentDay = twDate.getDay();
  let daysUntilMon = (1 - currentDay + 7) % 7;
  if (daysUntilMon === 0 && twDate.getTime() >= nextWeekly.getTime()) {
    daysUntilMon = 7;
  }
  nextWeekly.setDate(nextWeekly.getDate() + daysUntilMon);
  const msToWeekly = Math.max(0, nextWeekly.getTime() - twDate.getTime());

  return { dailyPeriodKey, weeklyPeriodKey, msToDaily, msToWeekly };
}

function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}天 ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

function createInitialData(): StoredTrackerData {
  const { dailyPeriodKey, weeklyPeriodKey } = getTaiwanServerResetInfo();
  return {
    version: 1,
    dailyPeriodKey,
    weeklyPeriodKey,
    activeCharId: 'char-main',
    characters: [
      { id: 'char-main', name: '本尊角色', job: '暗黑術士', progress: {} },
      { id: 'char-alt-1', name: '分身 1 號', job: '冰霜術士', progress: {} },
    ],
    customTasks: [],
    hiddenTaskIds: [],
  };
}

export default function AltTrackerApp() {
  const [data, setData] = useState<StoredTrackerData>(createInitialData);
  const [hydrated, setHydrated] = useState(false);
  const [clock, setClock] = useState(() => getTaiwanServerResetInfo());
  const [viewMode, setViewMode] = useState<'single' | 'matrix'>('single');

  // 新增角色表單
  const [newCharName, setNewCharName] = useState('');
  const [newCharJob, setNewCharJob] = useState('劍術士');

  // 新增自訂待辦
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCycle, setNewTaskCycle] = useState<'daily' | 'weekly'>('daily');
  const [newTaskMax, setNewTaskMax] = useState(1);

  // 備份碼匯出／匯入
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState('');

  const allTasks = useMemo(
    () =>
      [...DEFAULT_TRACKER_TASKS, ...data.customTasks].filter(
        (t) => !data.hiddenTaskIds.includes(t.id)
      ),
    [data.customTasks, data.hiddenTaskIds]
  );

  // 載入 localStorage 並自動處理跨日／跨週歸零
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const resetInfo = getTaiwanServerResetInfo();
      if (raw) {
        const parsed = JSON.parse(raw) as StoredTrackerData;
        const dailyIds = new Set(
          [...DEFAULT_TRACKER_TASKS, ...(parsed.customTasks ?? [])]
            .filter((t) => t.cycle === 'daily')
            .map((t) => t.id)
        );
        const weeklyIds = new Set(
          [...DEFAULT_TRACKER_TASKS, ...(parsed.customTasks ?? [])]
            .filter((t) => t.cycle === 'weekly')
            .map((t) => t.id)
        );

        const needDailyReset = parsed.dailyPeriodKey !== resetInfo.dailyPeriodKey;
        const needWeeklyReset = parsed.weeklyPeriodKey !== resetInfo.weeklyPeriodKey;

        const updatedChars = (parsed.characters ?? []).map((ch) => {
          const nextProg = { ...ch.progress };
          if (needDailyReset) {
            for (const id of dailyIds) delete nextProg[id];
          }
          if (needWeeklyReset) {
            for (const id of weeklyIds) delete nextProg[id];
          }
          return { ...ch, progress: nextProg };
        });

        setData({
          ...parsed,
          dailyPeriodKey: resetInfo.dailyPeriodKey,
          weeklyPeriodKey: resetInfo.weeklyPeriodKey,
          characters: updatedChars.length > 0 ? updatedChars : createInitialData().characters,
        });
      }
    } catch {
      // fallback to defaults
    }
    setHydrated(true);
  }, []);

  // 寫回 localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota error
    }
  }, [data, hydrated]);

  // 每秒更新重置倒數計時
  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(getTaiwanServerResetInfo());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeChar =
    data.characters.find((c) => c.id === data.activeCharId) ?? data.characters[0];

  const toggleOrStepTask = (charId: string, task: TrackerTaskTemplate) => {
    const todayKey = getTaiwanServerResetInfo().dailyPeriodKey;
    setData((prev) => {
      let nextStreak = prev.streakCount ?? 0;
      let nextLastDay = prev.lastCheckedDayKey;

      if (nextLastDay !== todayKey) {
        if (nextLastDay) {
          const prevDate = new Date(`${nextLastDay}T00:00:00Z`);
          const curDate = new Date(`${todayKey}T00:00:00Z`);
          const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / 86400_000);
          nextStreak = diffDays === 1 ? nextStreak + 1 : 1;
        } else {
          nextStreak = 1;
        }
        nextLastDay = todayKey;
      }

      return {
        ...prev,
        streakCount: nextStreak,
        lastCheckedDayKey: nextLastDay,
        characters: prev.characters.map((ch) => {
          if (ch.id !== charId) return ch;
          const cur = ch.progress[task.id] ?? 0;
          const next = cur >= task.maxCount ? 0 : cur + 1;
          return {
            ...ch,
            progress: { ...ch.progress, [task.id]: next },
          };
        }),
      };
    });
  };

  const addCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCharName.trim();
    if (!trimmed) return;
    const id = `char-${Date.now()}`;
    setData((prev) => ({
      ...prev,
      activeCharId: id,
      characters: [...prev.characters, { id, name: trimmed, job: newCharJob, progress: {} }],
    }));
    setNewCharName('');
  };

  const removeCharacter = (id: string) => {
    if (data.characters.length <= 1) return;
    setData((prev) => {
      const remaining = prev.characters.filter((c) => c.id !== id);
      return {
        ...prev,
        activeCharId: prev.activeCharId === id ? remaining[0].id : prev.activeCharId,
        characters: remaining,
      };
    });
  };

  const addCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const task: TrackerTaskTemplate = {
      id: `custom-${Date.now()}`,
      title,
      cycle: newTaskCycle,
      category: '自訂項目',
      maxCount: Math.max(1, Math.min(10, newTaskMax)),
      note: '站內自訂追蹤項目',
      priority: 'medium',
    };
    setData((prev) => ({
      ...prev,
      customTasks: [...prev.customTasks, task],
    }));
    setNewTaskTitle('');
    setNewTaskMax(1);
  };

  const hideOrRemoveTask = (taskId: string) => {
    setData((prev) => {
      const isCustom = prev.customTasks.some((t) => t.id === taskId);
      if (isCustom) {
        return {
          ...prev,
          customTasks: prev.customTasks.filter((t) => t.id !== taskId),
        };
      }
      return {
        ...prev,
        hiddenTaskIds: [...prev.hiddenTaskIds, taskId],
      };
    });
  };

  const exportBackup = () => {
    const json = JSON.stringify(data);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    setBackupText(encoded);
    setBackupOpen(true);
    setBackupMsg('已產生備份碼！複製後可貼到手機或另一台電腦還原。');
    void navigator.clipboard?.writeText(encoded).catch(() => {});
  };

  const importBackup = () => {
    try {
      const raw = backupText.trim();
      const json = raw.startsWith('{') ? raw : decodeURIComponent(escape(atob(raw)));
      const parsed = JSON.parse(json) as StoredTrackerData;
      if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) {
        throw new Error('格式無效');
      }
      setData(parsed);
      setBackupMsg('已成功還原分身與進度資料！');
    } catch {
      setBackupMsg('備份碼格式不正確，請確認是否完整複製。');
    }
  };

  const dailyTasks = allTasks.filter((t) => t.cycle === 'daily');
  const weeklyTasks = allTasks.filter((t) => t.cycle === 'weekly');

  const getCompletion = (ch: CharacterProfile, tasks: TrackerTaskTemplate[]) => {
    if (tasks.length === 0) return { done: 0, total: 0, pct: 0 };
    const done = tasks.filter((t) => (ch.progress[t.id] ?? 0) >= t.maxCount).length;
    return { done, total: tasks.length, pct: Math.round((done / tasks.length) * 100) };
  };

  const dailyStats = activeChar ? getCompletion(activeChar, dailyTasks) : { done: 0, total: 0, pct: 0 };
  const weeklyStats = activeChar ? getCompletion(activeChar, weeklyTasks) : { done: 0, total: 0, pct: 0 };

  return (
    <div className="space-y-6">
      {/* 重置倒數與連續打卡橫幅 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="chronicle-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <span className="text-xs font-semibold text-[var(--brand-emerald)]">
              每日重置倒數（06:00 UTC+8）
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--ink-primary)]">
              {formatCountdown(clock.msToDaily)}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald)]">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="chronicle-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <span className="text-xs font-semibold text-[var(--brand-gold)]">
              每週重置倒數（週一 06:00）
            </span>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--ink-primary)]">
              {formatCountdown(clock.msToWeekly)}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="chronicle-card flex items-center justify-between p-4 sm:p-5">
          <div>
            <span className="text-xs font-semibold text-[var(--brand-crimson)]">
              連續打卡紀錄（本地累計）
            </span>
            <p id="tracker-streak-count" className="mt-1 font-mono text-2xl font-bold text-[var(--ink-primary)]">
              {data.streakCount ?? 0} 天
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]">
            <Flame className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* 角色切換與檢視模式 */}
      <div className="chronicle-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {data.characters.map((ch) => {
              const active = ch.id === activeChar?.id;
              const wStat = getCompletion(ch, weeklyTasks);
              return (
                <div
                  key={ch.id}
                  className={`inline-flex items-center rounded-xl border transition ${
                    active
                      ? 'border-[var(--brand-emerald)] bg-[var(--brand-emerald-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setData((prev) => ({ ...prev, activeCharId: ch.id }));
                      setViewMode('single');
                    }}
                    className="cursor-pointer px-3.5 py-2 text-left text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    <span>{ch.name}</span>
                    <span className="ml-1.5 text-[var(--ink-muted)]">({ch.job})</span>
                    <span className="ml-2 font-mono text-[11px] text-[var(--brand-emerald)]">
                      週 {wStat.done}/{wStat.total}
                    </span>
                  </button>
                  {data.characters.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCharacter(ch.id)}
                      title={`移除 ${ch.name}`}
                      className="cursor-pointer pr-2.5 text-[var(--ink-muted)] hover:text-[var(--brand-crimson)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'single' ? 'matrix' : 'single')}
              className="btn-secondary !px-3 !py-1.5 !text-xs"
            >
              <Users className="h-3.5 w-3.5" />
              {viewMode === 'single' ? '全分身總覽矩陣' : '返回單一角色模式'}
            </button>
            <button
              type="button"
              onClick={exportBackup}
              className="btn-secondary !px-3 !py-1.5 !text-xs"
            >
              <Download className="h-3.5 w-3.5" /> 備份／還原
            </button>
          </div>
        </div>

        {/* 新增分身列 */}
        <form
          onSubmit={addCharacter}
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3.5"
        >
          <input
            type="text"
            value={newCharName}
            onChange={(e) => setNewCharName(e.target.value)}
            placeholder="新增分身名稱（例如：刷銀幣小號）"
            className="min-w-[180px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
          />
          <select
            value={newCharJob}
            onChange={(e) => setNewCharJob(e.target.value)}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
          >
            {JOB_OPTIONS.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary !px-3.5 !py-2 !text-xs">
            <UserPlus className="h-3.5 w-3.5" /> 新增角色
          </button>
        </form>

        {/* 備份碼面板 */}
        {backupOpen && (
          <div className="mt-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--ink-primary)]">
                跨裝置同步備份碼（免登入本地還原）
              </span>
              <button
                type="button"
                onClick={() => setBackupOpen(false)}
                className="cursor-pointer text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                收合
              </button>
            </div>
            <textarea
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
              rows={3}
              placeholder="在此貼上先前複製的備份碼..."
              className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs text-[var(--ink-primary)]"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--brand-emerald)]">{backupMsg}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={importBackup}
                  className="btn-primary !px-3 !py-1.5 !text-xs"
                >
                  <Upload className="h-3.5 w-3.5" /> 還原此備份碼
                </button>
                {data.hiddenTaskIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setData((prev) => ({ ...prev, hiddenTaskIds: [] }))}
                    className="btn-secondary !px-3 !py-1.5 !text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> 恢復隱藏的預設項目
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 主內容：單角清單 OR 全分身總覽矩陣 */}
      {viewMode === 'matrix' ? (
        <div className="chronicle-card overflow-x-auto p-4 sm:p-5">
          <h2 className="mb-3 text-lg font-bold text-[var(--ink-primary)]">
            全角色進度總覽（點擊格子即可直接勾選／累加）
          </h2>
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-[var(--ink-muted)]">
                <th className="py-2.5 pr-4">項目</th>
                <th className="py-2.5 pr-4">週期</th>
                {data.characters.map((ch) => (
                  <th key={ch.id} className="px-3 py-2.5 text-center text-[var(--ink-primary)]">
                    {ch.name}
                    <div className="font-normal text-[11px] text-[var(--ink-muted)]">{ch.job}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allTasks.map((task) => (
                <tr key={task.id} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2.5 pr-4 font-semibold text-[var(--ink-primary)]">
                    {task.title}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        task.cycle === 'daily'
                          ? 'bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald)]'
                          : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                      }`}
                    >
                      {task.cycle === 'daily' ? '每日' : '每週'}
                    </span>
                  </td>
                  {data.characters.map((ch) => {
                    const count = ch.progress[task.id] ?? 0;
                    const done = count >= task.maxCount;
                    return (
                      <td key={ch.id} className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => toggleOrStepTask(ch.id, task)}
                          className={`inline-flex min-w-[54px] cursor-pointer items-center justify-center rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold transition ${
                            done
                              ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                              : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--border-subtle)]'
                          }`}
                        >
                          {done ? '✓ 完成' : `${count}/${task.maxCount}`}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        activeChar && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 每日清單 */}
            <section className="chronicle-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                    每日必做清單
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    目前角色：{activeChar.name}（{activeChar.job}）
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-[var(--brand-emerald)]">
                  {dailyStats.done} / {dailyStats.total} ({dailyStats.pct}%)
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--brand-emerald)] transition-all duration-300"
                  style={{ width: `${dailyStats.pct}%` }}
                />
              </div>

              <div className="mt-4 space-y-2.5">
                {dailyTasks.map((task) => {
                  const cur = activeChar.progress[task.id] ?? 0;
                  const done = cur >= task.maxCount;
                  return (
                    <div
                      key={task.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                        done
                          ? 'border-[var(--brand-emerald)]/30 bg-[var(--brand-emerald-soft)]/50'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleOrStepTask(activeChar.id, task)}
                        className="flex flex-1 cursor-pointer items-start gap-3 text-left"
                      >
                        {done ? (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-emerald)]" />
                        ) : (
                          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink-muted)]" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-bold ${
                                done
                                  ? 'text-[var(--ink-muted)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {task.title}
                            </span>
                            {task.maxCount > 1 && (
                              <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--brand-emerald)]">
                                {cur}/{task.maxCount}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {task.note}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => hideOrRemoveTask(task.id)}
                        title="隱藏或刪除此項目"
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--brand-crimson)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 每週清單 */}
            <section className="chronicle-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                    每週深淵與團本清單
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    每週一 06:00 自動歸零，不再錯過茉莉符文與尾班車
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-[var(--brand-gold)]">
                  {weeklyStats.done} / {weeklyStats.total} ({weeklyStats.pct}%)
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--brand-gold)] transition-all duration-300"
                  style={{ width: `${weeklyStats.pct}%` }}
                />
              </div>

              <div className="mt-4 space-y-2.5">
                {weeklyTasks.map((task) => {
                  const cur = activeChar.progress[task.id] ?? 0;
                  const done = cur >= task.maxCount;
                  return (
                    <div
                      key={task.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                        done
                          ? 'border-[var(--brand-gold)]/35 bg-[var(--brand-gold-soft)]/50'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleOrStepTask(activeChar.id, task)}
                        className="flex flex-1 cursor-pointer items-start gap-3 text-left"
                      >
                        {done ? (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-gold)]" />
                        ) : (
                          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink-muted)]" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-bold ${
                                done
                                  ? 'text-[var(--ink-muted)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {task.title}
                            </span>
                            {task.maxCount > 1 && (
                              <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--brand-gold)]">
                                {cur}/{task.maxCount}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {task.note}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => hideOrRemoveTask(task.id)}
                        title="隱藏或刪除此項目"
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--brand-crimson)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )
      )}

      {/* 新增自訂追蹤項目 */}
      <form onSubmit={addCustomTask} className="chronicle-card p-4 sm:p-5">
        <h3 className="text-sm font-bold text-[var(--ink-primary)]">
          自訂額外追蹤項目（例：特定活動印章、分身練等目標）
        </h3>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="輸入自訂待辦名稱..."
            className="min-w-[200px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
          />
          <select
            value={newTaskCycle}
            onChange={(e) => setNewTaskCycle(e.target.value as 'daily' | 'weekly')}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
          >
            <option value="daily">每日重置</option>
            <option value="weekly">每週重置</option>
          </select>
          <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
            <span>次數上限</span>
            <input
              type="number"
              min={1}
              max={10}
              value={newTaskMax}
              onChange={(e) => setNewTaskMax(Number(e.target.value) || 1)}
              className="w-16 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-center font-mono text-sm text-[var(--ink-primary)]"
            />
          </div>
          <button type="submit" className="btn-primary !py-2 !text-xs">
            <Plus className="h-4 w-4" /> 加入清單
          </button>
        </div>
      </form>
    </div>
  );
}
