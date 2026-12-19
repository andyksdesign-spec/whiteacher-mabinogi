import { useMemo, useState } from 'react';
import { Search, Clock, ArrowRight, Eye, Film } from 'lucide-react';
import { SERVER_STATUS_META, type ServerStatus } from '../config/site';
import { useShowKrUpcoming } from '../lib/preferences';

export interface GuideCardEntry {
  slug: string;
  title: string;
  description: string;
  category: string;
  serverStatus: ServerStatus;
  patchNote?: string;
  updatedAt: string;
  author: string;
  tags: string[];
  readingMinutes: number;
  hasVideos: boolean;
}

interface GuidesIndexAppProps {
  guides: GuideCardEntry[];
}

const CATEGORIES = ['全部分類', '新手入坑', '職業養成', '系統解析', '副本機制', '版本前瞻'];

export default function GuidesIndexApp({ guides }: GuidesIndexAppProps) {
  const [showKr, setShowKr] = useShowKrUpcoming();
  const [category, setCategory] = useState('全部分類');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return guides.filter((g) => {
      if (!showKr && g.serverStatus === 'kr_upcoming') return false;
      if (category !== '全部分類' && g.category !== category) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [guides, showKr, category, query]);

  return (
    <div className="space-y-6">
      <div className="chronicle-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋攻略標題、系統名稱或標籤..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowKr(!showKr)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
              showKr
                ? 'border-[var(--brand-crimson)] bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {showKr ? '含韓服前瞻文' : '顯示韓服前瞻文'}
          </button>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="chronicle-panel p-10 text-center text-sm text-[var(--ink-muted)]">
          目前條件下沒有符合的攻略文章。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((g) => {
            const status = SERVER_STATUS_META[g.serverStatus];
            return (
              <article key={g.slug} className="chronicle-card chronicle-card-interactive flex flex-col p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[var(--brand-emerald)]">{g.category}</span>
                  <span className={`status-badge ${status.badgeClass}`}>{status.shortLabel}</span>
                  {g.hasVideos && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-crimson-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-crimson)]">
                      <Film className="h-3 w-3" /> 附小白老師影片
                    </span>
                  )}
                </div>

                <h2 className="mt-2.5 text-xl font-bold leading-snug text-[var(--ink-primary)]">
                  <a href={`/guides/${g.slug}`} className="hover:text-[var(--brand-emerald)]">
                    {g.title}
                  </a>
                </h2>
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {g.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {g.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-muted)]">
                  <div className="flex items-center gap-3">
                    <span>更新：{g.updatedAt}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {g.readingMinutes} 分鐘
                    </span>
                  </div>
                  <a
                    href={`/guides/${g.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--brand-emerald)] hover:underline"
                  >
                    閱讀全文 <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
