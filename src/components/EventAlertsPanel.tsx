import { useEffect, useState } from 'react';
import { Clock, ShieldAlert, ArrowRight, CheckCircle2 } from 'lucide-react';
import { EVIDENCE_LEVEL_META, type EvidenceLevel } from '../config/site';

export interface EventAlertItem {
  id: string;
  title: string;
  category: string;
  evidenceLevel: EvidenceLevel;
  deadlineIso: string; // ISO date or 'weekly_monday_0600'
  deadlineNote: string;
  summary: string;
  href: string;
}

export interface PitfallItem {
  id: string;
  title: string;
  evidenceLevel: EvidenceLevel;
  detail: string;
}

interface EventAlertsPanelProps {
  events: EventAlertItem[];
  pitfalls: PitfallItem[];
}

function getNextMonday0600TwMs(now = new Date()): number {
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const twDate = new Date(utcMs + 8 * 3600_000);
  const nextMon = new Date(twDate);
  nextMon.setHours(6, 0, 0, 0);
  let days = (1 - twDate.getDay() + 7) % 7;
  if (days === 0 && twDate.getTime() >= nextMon.getTime()) days = 7;
  nextMon.setDate(nextMon.getDate() + days);
  return Math.max(0, nextMon.getTime() - twDate.getTime());
}

function formatRemaining(deadlineIso: string, nowMs: number): { text: string; urgent: boolean; ended: boolean } {
  let diffMs = 0;
  if (deadlineIso === 'weekly_monday_0600') {
    diffMs = getNextMonday0600TwMs(new Date(nowMs));
  } else {
    diffMs = new Date(deadlineIso).getTime() - nowMs;
  }
  if (diffMs <= 0) return { text: '已結束', urgent: false, ended: true };

  const totalMin = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hrs = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;

  const text = days > 0 ? `剩 ${days} 天 ${hrs} 小時` : `剩 ${hrs} 小時 ${mins} 分`;
  return { text, urgent: days <= 3, ended: false };
}

export default function EventAlertsPanel({ events, pitfalls }: EventAlertsPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 左側：台服活動與週課倒數 */}
      <div className="space-y-3.5 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
            <Clock className="h-5 w-5 text-[var(--brand-emerald)]" />
            台港澳服活動與重置倒數
          </h2>
          <span className="font-mono text-xs text-[var(--ink-muted)]">台灣時間 UTC+8</span>
        </div>

        <div className="space-y-3">
          {events.map((ev) => {
            const rem = formatRemaining(ev.deadlineIso, nowMs);
            const evMeta = EVIDENCE_LEVEL_META[ev.evidenceLevel];
            return (
              <a
                key={ev.id}
                href={ev.href}
                className="chronicle-card chronicle-card-interactive block p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[var(--brand-emerald)]">
                      {ev.category}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${evMeta.badgeStyle}`}>
                      {evMeta.shortLabel}
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                      rem.ended
                        ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                        : rem.urgent
                          ? 'bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                          : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                    }`}
                  >
                    {rem.text}
                  </span>
                </div>

                <h3 className="mt-2 font-sans text-base font-bold text-[var(--ink-primary)]">
                  {ev.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {ev.summary}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>截止基準：{ev.deadlineNote}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-emerald)]">
                    查看詳情 <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>

      {/* 右側：高頻防損／避坑快訊 + 資料查證分級說明 */}
      <div className="space-y-3.5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
            <ShieldAlert className="h-5 w-5 text-[var(--brand-gold)]" />
            防損與避坑快訊
          </h2>
          <span className="text-xs font-medium text-[var(--ink-muted)]">動不可逆資源前必看</span>
        </div>

        <div className="chronicle-card divide-y divide-[var(--border-subtle)] p-1">
          {pitfalls.map((p) => {
            const evMeta = EVIDENCE_LEVEL_META[p.evidenceLevel];
            return (
              <div key={p.id} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-sans text-sm font-bold text-[var(--ink-primary)]">
                    {p.title}
                  </h3>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${evMeta.badgeStyle}`}>
                    {evMeta.shortLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {p.detail}
                </p>
              </div>
            );
          })}
        </div>

        {/* 資料查證等級說明卡 */}
        <div className="chronicle-panel p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--brand-emerald)]" />
            本站資料查證分級原則
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            每項機制皆區分
            <span className="mx-1 font-semibold text-[var(--brand-emerald)]">官方確認</span>→
            <span className="mx-1 font-semibold text-[var(--brand-gold)]">多人實測</span>→
            <span className="mx-1 font-semibold text-[var(--ink-primary)]">核對中</span>，
            不把韓服舊規則或單一機體個案混當台服保證線。
          </p>
        </div>
      </div>
    </div>
  );
}
