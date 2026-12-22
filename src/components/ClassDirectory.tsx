import { useMemo, useState } from 'react';
import {
  Search,
  Sword,
  Sparkles,
  ArrowRight,
  Eye,
  Shield,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import {
  EVIDENCE_LEVEL_META,
  SERVER_STATUS_META,
  type EvidenceLevel,
  type ServerStatus,
} from '../config/site';
import { useShowKrUpcoming } from '../lib/preferences';
import AssetThumb from './AssetThumb';

export interface ClassEntry {
  id: string;
  name: string;
  krName: string;
  icon?: string;
  lineage: string;
  role: string;
  weapon: string;
  armor: string;
  difficulty: number;
  serverStatus: ServerStatus;
  twReleaseNote: string;
  countsForThousandSwords: boolean;
  summary: string;
  pros: string[];
  cons: string[];
  s1CoreDirection: string;
  recommendedRuneIds: string[];
  playstyleTips: string[];
  relatedVideoIds: string[];
}

interface ClassDirectoryProps {
  classes: ClassEntry[];
}

const LINEAGES = [
  '全部系列',
  '戰士系列',
  '弓手系列',
  '魔法師系列',
  '治癒師系列',
  '吟遊詩人系列',
  '盜賊系列',
];

function getOperationMeta(cls: ClassEntry): {
  label: string;
  evidence: EvidenceLevel;
} {
  const evidence: EvidenceLevel =
    cls.serverStatus === 'kr_upcoming'
      ? 'checking'
      : cls.id === 'monk' || cls.id === 'ice-mage' || cls.id === 'healer' || cls.id === 'greatsword'
        ? 'verified'
        : cls.serverStatus === 'tw_adjusted' || cls.id === 'dark-mage' || cls.id === 'lightning-mage'
          ? 'official'
          : 'verified';

  if (cls.difficulty <= 2) return { label: '自動友善', evidence };
  if (cls.difficulty === 3) return { label: '半自動建議', evidence };
  return { label: '建議手動', evidence };
}

export default function ClassDirectory({ classes }: ClassDirectoryProps) {
  const [showKr, setShowKr] = useShowKrUpcoming();
  const [lineage, setLineage] = useState('全部系列');
  const [onlySwordSix, setOnlySwordSix] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return classes.filter((c) => {
      if (!showKr && c.serverStatus === 'kr_upcoming') return false;
      if (lineage !== '全部系列' && c.lineage !== lineage) return false;
      if (onlySwordSix && !c.countsForThousandSwords) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.krName.toLowerCase().includes(q) ||
          c.role.toLowerCase().includes(q) ||
          c.weapon.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [classes, showKr, lineage, onlySwordSix, query]);

  const hiddenKrCount = useMemo(
    () => classes.filter((c) => c.serverStatus === 'kr_upcoming').length,
    [classes]
  );

  return (
    <div className="space-y-6">
      {/* 篩選控制列 */}
      <div className="chronicle-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              id="class-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋職業名稱、韓文原名（如 암흑술사）、武器或定位..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-emerald)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 視角切換：卡片 vs 橫向比較表 */}
            <div className="inline-flex rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5">
              <button
                id="class-view-cards"
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'cards'
                    ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> 卡片
              </button>
              <button
                id="class-view-table"
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> 橫向比較表
              </button>
            </div>

            <button
              id="filter-thousand-swords"
              type="button"
              onClick={() => setOnlySwordSix((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                onlySwordSix
                  ? 'border-[var(--brand-gold)] bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Sword className="h-3.5 w-3.5" />
              只看「千把劍 6 職」
            </button>

            <button
              type="button"
              onClick={() => setShowKr(!showKr)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                showKr
                  ? 'border-[var(--brand-crimson)] bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showKr ? '已顯示韓服未來視' : `顯示韓服未來視 (+${hiddenKrCount})`}
            </button>
          </div>
        </div>

        {/* 六大系列分頁 */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          {LINEAGES.map((item) => {
            const active = lineage === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setLineage(item)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 結果計數 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--ink-secondary)]">
        <p>
          共顯示 <strong className="text-[var(--ink-primary)]">{filtered.length}</strong> 個職業
          {onlySwordSix && '（同一角色練滿 Lv.40 可吃滿千把劍 +24% 攻擊力，含冰霜術士！）'}
        </p>
        <a
          href="#class-faq"
          className="text-xs font-semibold text-[var(--brand-emerald)] hover:underline"
        >
          查看「精靈的痕跡／千把劍 vs 帳號 675」避坑 FAQ ↓
        </a>
      </div>

      {/* 職業清單：卡片模式 OR 橫向比較表 */}
      {filtered.length === 0 ? (
        <div className="chronicle-panel p-10 text-center text-sm text-[var(--ink-muted)]">
          找不到符合條件的職業，請嘗試清除關鍵字或切換系列篩選。
        </div>
      ) : viewMode === 'table' ? (
        <div className="chronicle-card overflow-x-auto p-3 sm:p-5">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-[var(--ink-muted)]">
                <th className="py-2.5 pr-4">職業（韓文原名）</th>
                <th className="px-3 py-2.5">定位・武器／防具</th>
                <th className="px-3 py-2.5">操作適性</th>
                <th className="px-3 py-2.5">S1 核心飾品方向</th>
                <th className="px-3 py-2.5">資料狀態</th>
                <th className="py-2.5 pl-3 text-right">快速入口</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((cls) => {
                const status = SERVER_STATUS_META[cls.serverStatus];
                const op = getOperationMeta(cls);
                const ev = EVIDENCE_LEVEL_META[op.evidence];
                return (
                  <tr key={cls.id} className="hover:bg-[var(--bg-subtle)]/55">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <AssetThumb
                          src={cls.icon}
                          alt={cls.name}
                          fallbackText={cls.name}
                          size="sm"
                          shape="circle"
                        />
                        <div>
                          <a
                            href={`/classes/${cls.id}`}
                            className="font-bold text-sm text-[var(--ink-primary)] hover:text-[var(--brand-emerald)]"
                          >
                            {cls.name}
                          </a>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                            <span>{cls.krName}</span>
                            <span>·</span>
                            <span>{cls.lineage}</span>
                            {cls.countsForThousandSwords && (
                              <span className="rounded bg-[var(--brand-gold-soft)] px-1.5 py-0.2 font-bold text-[var(--brand-gold)]">
                                千劍職
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[var(--ink-secondary)]">
                      <div className="font-semibold text-[var(--ink-primary)]">{cls.role}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {cls.weapon} · {cls.armor}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)]">
                        {op.label}
                      </span>
                    </td>
                    <td className="max-w-[230px] px-3 py-3 text-[var(--ink-secondary)]">
                      {cls.s1CoreDirection}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <span className={`status-badge ${status.badgeClass}`}>
                          {status.shortLabel}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ev.badgeStyle}`}>
                          {ev.shortLabel}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="flex justify-end gap-2">
                        <a
                          href={`/runes?class=${cls.id}`}
                          className="rounded-lg bg-[var(--brand-gold-soft)] px-2.5 py-1.5 font-semibold text-[var(--brand-gold)] hover:brightness-95"
                        >
                          配裝
                        </a>
                        <a
                          href={`/classes/${cls.id}`}
                          className="rounded-lg bg-[var(--brand-emerald-soft)] px-2.5 py-1.5 font-semibold text-[var(--brand-emerald)] hover:brightness-95"
                        >
                          詳情
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((cls) => {
            const status = SERVER_STATUS_META[cls.serverStatus];
            const op = getOperationMeta(cls);
            const ev = EVIDENCE_LEVEL_META[op.evidence];
            return (
              <article
                key={cls.id}
                className="chronicle-card chronicle-card-interactive flex flex-col p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AssetThumb
                      src={cls.icon}
                      alt={`${cls.name} 職業圖示`}
                      fallbackText={cls.name}
                      size="md"
                      shape="circle"
                      zoomable={true}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[var(--brand-emerald)]">
                          {cls.lineage}
                        </span>
                        <span className={`status-badge ${status.badgeClass}`}>
                          {status.shortLabel}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ev.badgeStyle}`}>
                          {ev.shortLabel}
                        </span>
                      </div>
                      <h2 className="mt-1 flex items-baseline gap-2 text-xl font-bold text-[var(--ink-primary)]">
                        <a href={`/classes/${cls.id}`} className="hover:text-[var(--brand-emerald)]">
                          {cls.name}
                        </a>
                        <span className="font-sans text-xs font-normal text-[var(--ink-muted)]">
                          {cls.krName}
                        </span>
                      </h2>
                    </div>
                  </div>

                  {cls.countsForThousandSwords && (
                    <span
                      title="計入千把劍武器符文 6 職名單"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--brand-gold-soft)] px-2 py-1 text-[11px] font-bold text-[var(--brand-gold)]"
                    >
                      <Sword className="h-3 w-3" /> 千劍職
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-[var(--ink-secondary)]">
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
                    {op.label}
                  </span>
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
                    {cls.weapon}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
                    <Shield className="h-3 w-3" /> {cls.armor}
                  </span>
                </div>

                <p className="mt-3.5 flex-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {cls.summary}
                </p>

                <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">S1 核心飾品方向：</span>
                  <span className="text-[var(--ink-secondary)]">{cls.s1CoreDirection}</span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                  <a
                    href={`/runes?class=${cls.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-gold)] hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> 載入符文配裝
                  </a>
                  <a
                    href={`/classes/${cls.id}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-emerald)] hover:underline"
                  >
                    完整養成頁 <ArrowRight className="h-4 w-4" />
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
