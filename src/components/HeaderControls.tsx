import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  Eye,
  X,
  Menu,
  ArrowRight,
  Film,
  BookOpen,
  Sword,
  Sparkles,
  Music,
} from 'lucide-react';
import { SITE_CONFIG, type ServerStatus } from '../config/site';
import { applyTheme, getInitialTheme, useShowKrUpcoming } from '../lib/preferences';

export interface SearchIndexItem {
  id: string;
  title: string;
  subtitle: string;
  type: 'class' | 'rune' | 'guide' | 'video' | 'mml';
  href: string;
  keywords: string;
  serverStatus?: ServerStatus;
}

interface HeaderControlsProps {
  searchIndex: SearchIndexItem[];
  currentPath: string;
}

const TYPE_META = {
  class: { label: '職業', icon: Sword },
  rune: { label: '符文', icon: Sparkles },
  guide: { label: '攻略', icon: BookOpen },
  video: { label: '影音', icon: Film },
  mml: { label: '樂譜', icon: Music },
} as const;

export default function HeaderControls({ searchIndex, currentPath }: HeaderControlsProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [showKr, setShowKr] = useShowKrUpcoming();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const initial = getInitialTheme();
    setTheme(initial);
    applyTheme(initial);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = searchIndex.filter((item) => {
      if (!showKr && item.serverStatus === 'kr_upcoming') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    });
    return visible.slice(0, q ? 12 : 8);
  }, [searchIndex, query, showKr]);

  return (
    <>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* 全站搜尋按鈕 */}
        <button
          id="global-search-trigger"
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="開啟全站搜尋"
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--brand-emerald)] hover:text-[var(--ink-primary)] sm:px-3"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">搜尋中／韓文</span>
          <kbd className="hidden rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-muted)] xl:inline">
            ⌘K
          </kbd>
        </button>

        {/* 全域韓服未來視切換 */}
        <button
          id="global-kr-toggle"
          type="button"
          onClick={() => setShowKr(!showKr)}
          title="切換是否顯示韓服先行（未來視）資料"
          className={`hidden cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition sm:inline-flex ${
            showKr
              ? 'border-[var(--brand-crimson)] bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{showKr ? '未來視：開' : '台服現況'}</span>
        </button>

        {/* 深淺色切換 */}
        <button
          id="theme-toggle-btn"
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? '切換至愛爾琳暖色模式' : '切換至深夜護眼暗色模式'}
          title={theme === 'dark' ? '切換暖色羊皮紙模式' : '切換深夜護眼暗色模式'}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition hover:border-[var(--brand-gold)] hover:text-[var(--brand-gold)]"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* 手機版選單 */}
        <button
          id="mobile-menu-trigger"
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="展開導覽選單"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] lg:hidden"
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* 手機版導覽抽屜 */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-[68px] z-40 border-b border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-xl lg:hidden">
          <nav className="grid grid-cols-2 gap-2">
            {SITE_CONFIG.nav.map((item) => {
              const active = currentPath.startsWith(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active
                      ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setShowKr(!showKr)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                showKr
                  ? 'bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showKr ? '已開啟韓服未來視' : '目前僅顯示台服現況'}
            </button>
            <a
              href={SITE_CONFIG.creator.youtubeSubscribeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-[var(--brand-crimson)]"
            >
              訂閱小白老師 →
            </a>
          </div>
        </div>
      )}

      {/* 全站中韓快速搜尋彈窗 */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-16 backdrop-blur-xs sm:pt-24"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="chronicle-card w-full max-w-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-5 w-5 text-[var(--brand-emerald)]" />
              <input
                id="global-search-input"
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="輸入繁中或韓文關鍵字（例：暗黑術士、암흑술사、千把劍、深淵、綠袖子）..."
                className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2.5">
              {results.length === 0 ? (
                <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
                  找不到符合「{query}」的項目。{!showKr && '若是韓服先行內容，可嘗試開啟右上角「韓服未來視」。'}
                </div>
              ) : (
                <ul className="space-y-1">
                  {results.map((item) => {
                    const meta = TYPE_META[item.type];
                    const Icon = meta.icon;
                    return (
                      <li key={`${item.type}-${item.id}`}>
                        <a
                          href={item.href}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition hover:bg-[var(--bg-subtle)]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-emerald)]">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-bold text-[var(--ink-primary)]">
                                  {item.title}
                                </span>
                                <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-muted)]">
                                  {meta.label}
                                </span>
                              </div>
                              <p className="truncate text-xs text-[var(--ink-secondary)]">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-[11px] text-[var(--ink-muted)]">
              <span>支援繁體中文與韓文原名即時檢索</span>
              <span>ESC 關閉</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
