import { useMemo, useState } from 'react';
import { Search, Film, Radio, Smartphone, Tv, ExternalLink } from 'lucide-react';
import YouTubeFacade from './YouTubeFacade';
import { SITE_CONFIG } from '../config/site';

export interface VideoEntry {
  id: string;
  title: string;
  type: 'short' | 'video' | 'stream';
  category: string;
  publishedAt: string;
  duration: string;
  summary: string;
  tags: string[];
  relatedClassIds: string[];
  relatedGuideSlugs: string[];
  featured: boolean;
}

interface VideoHubProps {
  videos: VideoEntry[];
}

const CATEGORIES = ['全部', '新手開荒', '深淵與團本', '改版與活動', '職業與強化', '生活與 My Home'];

export default function VideoHub({ videos }: VideoHubProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'short' | 'video' | 'stream'>('all');
  const [category, setCategory] = useState('全部');
  const [query, setQuery] = useState('');

  const shorts = useMemo(
    () =>
      videos.filter((v) => {
        if (v.type !== 'short') return false;
        if (category !== '全部' && v.category !== category) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            v.title.toLowerCase().includes(q) ||
            v.summary.toLowerCase().includes(q) ||
            v.tags.some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      }),
    [videos, category, query]
  );

  const longVideos = useMemo(
    () =>
      videos.filter((v) => {
        if (v.type === 'short') return false;
        if (typeFilter === 'video' && v.type !== 'video') return false;
        if (typeFilter === 'stream' && v.type !== 'stream') return false;
        if (category !== '全部' && v.category !== category) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            v.title.toLowerCase().includes(q) ||
            v.summary.toLowerCase().includes(q) ||
            v.tags.some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      }),
    [videos, typeFilter, category, query]
  );

  return (
    <div className="space-y-10">
      {/* 篩選列 */}
      <div className="chronicle-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              id="video-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋小白老師影片、Shorts、深淵、白魅魔、My Home..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-emerald)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: '全部形式', icon: Film },
              { id: 'short', label: 'Shorts 豎屏', icon: Smartphone },
              { id: 'video', label: '長影片攻略', icon: Film },
              { id: 'stream', label: '實況直播', icon: Radio },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id as typeof typeFilter)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                category === cat
                  ? 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)] ring-1 ring-[var(--brand-gold)]/40'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Shorts 9:16 豎屏快看牆 */}
      {(typeFilter === 'all' || typeFilter === 'short') && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                Shorts 60 秒快看牆
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                開箱、深淵尾班車、隱藏任務與實用小技巧，豎屏點擊即播
              </p>
            </div>
            <a
              href={SITE_CONFIG.creator.youtubeShortsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-crimson)] hover:underline"
            >
              前往 YouTube 看更多 Shorts <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {shorts.length === 0 ? (
            <div className="chronicle-panel p-6 text-center text-sm text-[var(--ink-muted)]">
              目前篩選條件下沒有符合的 Shorts 影片。
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {shorts.map((v) => (
                <article key={v.id} className="chronicle-card flex flex-col overflow-hidden p-3">
                  <YouTubeFacade
                    videoId={v.id}
                    title={v.title}
                    aspect="short"
                    duration={v.duration}
                    typeLabel="Shorts"
                  />
                  <div className="mt-3 flex flex-1 flex-col">
                    <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                      <span className="font-semibold text-[var(--brand-gold)]">{v.category}</span>
                      <span>{v.publishedAt}</span>
                    </div>
                    <h3 className="mt-1.5 line-clamp-2 font-sans text-sm font-bold leading-snug text-[var(--ink-primary)]">
                      {v.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {v.summary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 長影片與直播存檔 */}
      {typeFilter !== 'short' && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                深度攻略長片與實況存檔
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                團本機制解析、改版實測與開荒紀錄，可於站內直接點擊播放
              </p>
            </div>
            <a
              href={SITE_CONFIG.creator.playlistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-emerald)] hover:underline"
            >
              <Tv className="h-4 w-4" /> 完整瑪奇 Mobile 播放清單
            </a>
          </div>

          {longVideos.length === 0 ? (
            <div className="chronicle-panel p-6 text-center text-sm text-[var(--ink-muted)]">
              目前篩選條件下沒有符合的長影片或直播紀錄。
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {longVideos.map((v) => (
                <article key={v.id} className="chronicle-card chronicle-card-interactive flex flex-col p-4">
                  <YouTubeFacade
                    videoId={v.id}
                    title={v.title}
                    aspect="video"
                    duration={v.duration}
                    typeLabel={v.type === 'stream' ? '實況直播' : '深度攻略'}
                  />
                  <div className="mt-3.5 flex flex-1 flex-col">
                    <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                      <span className="font-semibold text-[var(--brand-emerald)]">{v.category}</span>
                      <span>{v.publishedAt}</span>
                    </div>
                    <h3 className="mt-1.5 line-clamp-2 font-sans text-base font-bold leading-snug text-[var(--ink-primary)]">
                      {v.title}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {v.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                      {v.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
