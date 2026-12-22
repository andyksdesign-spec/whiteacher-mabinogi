import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Share2,
  Check,
  RotateCcw,
  Plus,
  X,
  Eye,
  Sparkles,
} from 'lucide-react';
import { SERVER_STATUS_META, type ServerStatus } from '../config/site';
import { useShowKrUpcoming } from '../lib/preferences';
import type { ClassEntry } from './ClassDirectory';
import AssetThumb from './AssetThumb';

export interface RuneEntry {
  id: string;
  name: string;
  krName: string;
  icon?: string;
  slot: 'weapon' | 'armor' | 'accessory' | 'emblem';
  rarity: 'mythic' | 'legendary' | 'epic' | 'rare';
  stars?: number;
  baseStat?: string;
  skillSlot?: string;
  serverStatus: ServerStatus;
  season: 'S0' | 'S1' | 'S2';
  officialEffect?: string;
  transcendNote?: string;
  effect: string;
  triggerNote: string;
  recommendedClassIds: string[];
  tags: string[];
  source: string;
}

interface RuneBuilderAppProps {
  runes: RuneEntry[];
  classes: ClassEntry[];
}

interface LoadoutState {
  classId: string;
  weapon: string;
  armor1: string;
  armor2: string;
  acc1: string;
  acc2: string;
  acc3: string;
  emblem: string;
}

const EMPTY_LOADOUT: LoadoutState = {
  classId: 'dark-mage',
  weapon: '',
  armor1: '',
  armor2: '',
  acc1: '',
  acc2: '',
  acc3: '',
  emblem: '',
};

const SLOT_LABELS: Record<RuneEntry['slot'], string> = {
  weapon: '武器符文',
  armor: '防具符文',
  accessory: '飾品符文',
  emblem: '徽章符文',
};

const RARITY_META: Record<RuneEntry['rarity'], { label: string; colorVar: string }> = {
  mythic: { label: '神話', colorVar: 'var(--rarity-mythic)' },
  legendary: { label: '傳說', colorVar: 'var(--rarity-legendary)' },
  epic: { label: '史詩', colorVar: 'var(--rarity-epic)' },
  rare: { label: '稀有', colorVar: 'var(--rarity-rare)' },
};

export default function RuneBuilderApp({ runes, classes }: RuneBuilderAppProps) {
  const [showKr, setShowKr] = useShowKrUpcoming();
  const [seasonFilter, setSeasonFilter] = useState<'S1' | 'S0' | 'S2' | 'all'>('S1');
  const [slotFilter, setSlotFilter] = useState<'all' | RuneEntry['slot']>('all');
  const [query, setQuery] = useState('');
  const [loadout, setLoadout] = useState<LoadoutState>(EMPTY_LOADOUT);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const runeMap = useMemo(() => {
    const map = new Map<string, RuneEntry>();
    for (const r of runes) map.set(r.id, r);
    return map;
  }, [runes]);

  const classMap = useMemo(() => {
    const map = new Map<string, ClassEntry>();
    for (const c of classes) map.set(c.id, c);
    return map;
  }, [classes]);

  const applyClassPreset = (classId: string) => {
    const cls = classMap.get(classId);
    if (!cls) return;
    const rec = cls.recommendedRuneIds
      .map((id) => runeMap.get(id))
      .filter((r): r is RuneEntry => Boolean(r));

    const weapons = rec.filter((r) => r.slot === 'weapon');
    const armors = rec.filter((r) => r.slot === 'armor');
    const accs = rec.filter((r) => r.slot === 'accessory');
    const emblems = rec.filter((r) => r.slot === 'emblem');

    setLoadout({
      classId,
      weapon: weapons[0]?.id ?? '',
      armor1: armors[0]?.id ?? '',
      armor2: armors[1]?.id ?? '',
      acc1: accs[0]?.id ?? '',
      acc2: accs[1]?.id ?? '',
      acc3: accs[2]?.id ?? '',
      emblem: emblems[0]?.id ?? '',
    });
  };

  // 從 URL 參數自動載入分享配裝或指定職業預設
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramClass = params.get('class');
    const hasExplicitSlots =
      params.has('w') || params.has('a1') || params.has('a2') || params.has('ac1') || params.has('e');

    if (hasExplicitSlots) {
      setLoadout({
        classId: paramClass && classMap.has(paramClass) ? paramClass : 'dark-mage',
        weapon: params.get('w') ?? '',
        armor1: params.get('a1') ?? '',
        armor2: params.get('a2') ?? '',
        acc1: params.get('ac1') ?? '',
        acc2: params.get('ac2') ?? '',
        acc3: params.get('ac3') ?? '',
        emblem: params.get('e') ?? '',
      });
    } else if (paramClass && classMap.has(paramClass)) {
      applyClassPreset(paramClass);
    } else {
      applyClassPreset('dark-mage');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const equipRune = (rune: RuneEntry) => {
    setLoadout((prev) => {
      if (rune.slot === 'weapon') return { ...prev, weapon: rune.id };
      if (rune.slot === 'emblem') return { ...prev, emblem: rune.id };
      if (rune.slot === 'armor') {
        if (!prev.armor1 || prev.armor1 === rune.id) return { ...prev, armor1: rune.id };
        if (!prev.armor2 || prev.armor2 === rune.id) return { ...prev, armor2: rune.id };
        return { ...prev, armor2: rune.id };
      }
      // accessory
      if (!prev.acc1 || prev.acc1 === rune.id) return { ...prev, acc1: rune.id };
      if (!prev.acc2 || prev.acc2 === rune.id) return { ...prev, acc2: rune.id };
      return { ...prev, acc3: rune.id };
    });
  };

  const clearSlot = (field: keyof Omit<LoadoutState, 'classId'>) => {
    setLoadout((prev) => ({ ...prev, [field]: '' }));
  };

  const copyShareUrl = async () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('class', loadout.classId);
    if (loadout.weapon) url.searchParams.set('w', loadout.weapon);
    if (loadout.armor1) url.searchParams.set('a1', loadout.armor1);
    if (loadout.armor2) url.searchParams.set('a2', loadout.armor2);
    if (loadout.acc1) url.searchParams.set('ac1', loadout.acc1);
    if (loadout.acc2) url.searchParams.set('ac2', loadout.acc2);
    if (loadout.acc3) url.searchParams.set('ac3', loadout.acc3);
    if (loadout.emblem) url.searchParams.set('e', loadout.emblem);

    window.history.replaceState({}, '', url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
    } catch {
      // fallback ignore if clipboard blocked
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2400);
  };

  const seasonCounts = useMemo(() => {
    const counts = { S1: 0, S0: 0, S2: 0, all: 0 };
    for (const r of runes) {
      if (!showKr && r.serverStatus === 'kr_upcoming') continue;
      counts[r.season] += 1;
      counts.all += 1;
    }
    return counts;
  }, [runes, showKr]);

  const filteredRunes = useMemo(() => {
    return runes.filter((r) => {
      if (!showKr && r.serverStatus === 'kr_upcoming') return false;
      if (seasonFilter !== 'all' && r.season !== seasonFilter) return false;
      if (slotFilter !== 'all' && r.slot !== slotFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.krName.toLowerCase().includes(q) ||
          (r.officialEffect ?? '').toLowerCase().includes(q) ||
          (r.skillSlot ?? '').toLowerCase().includes(q) ||
          (r.baseStat ?? '').toLowerCase().includes(q) ||
          r.effect.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [runes, showKr, seasonFilter, slotFilter, query]);

  const equippedList = useMemo(() => {
    const ids = [
      loadout.weapon,
      loadout.armor1,
      loadout.armor2,
      loadout.acc1,
      loadout.acc2,
      loadout.acc3,
      loadout.emblem,
    ].filter(Boolean);
    return ids.map((id) => runeMap.get(id)).filter((r): r is RuneEntry => Boolean(r));
  }, [loadout, runeMap]);

  const selectedClass = classMap.get(loadout.classId);

  const slotRows: { key: keyof Omit<LoadoutState, 'classId'>; label: string; slotType: RuneEntry['slot'] }[] = [
    { key: 'weapon', label: '武器槽位', slotType: 'weapon' },
    { key: 'armor1', label: '防具槽位 A', slotType: 'armor' },
    { key: 'armor2', label: '防具槽位 B', slotType: 'armor' },
    { key: 'acc1', label: '飾品槽位 1', slotType: 'accessory' },
    { key: 'acc2', label: '飾品槽位 2', slotType: 'accessory' },
    { key: 'acc3', label: '飾品槽位 3', slotType: 'accessory' },
    { key: 'emblem', label: '徽章槽位', slotType: 'emblem' },
  ];

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* 左側：符文圖鑑檢索 */}
      <div className="space-y-5 lg:col-span-7">
        <div className="chronicle-card p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                id="rune-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋符文名、韓文（如 천 자루 검）、效果或標籤..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-emerald)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !showKr;
                setShowKr(next);
                if (next && seasonFilter === 'S0') setSeasonFilter('all');
                if (!next && seasonFilter === 'S2') setSeasonFilter('S1');
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                showKr
                  ? 'border-[var(--brand-crimson)] bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showKr ? '含韓服 S2 未來視' : '顯示 S2 未來視'}
            </button>
          </div>

          {/* 賽季分流篩選（嚴格區分 S1 現行 ★8 與 S0 經典 ★6） */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">賽季：</span>
              <button
                type="button"
                data-season-filter="S1"
                onClick={() => setSeasonFilter('S1')}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  seasonFilter === 'S1'
                    ? 'bg-[var(--brand-gold)] text-[#fffdf8] dark:text-[#14110b]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                S1 現行 ★8（{seasonCounts.S1}）
              </button>
              <button
                type="button"
                data-season-filter="S0"
                onClick={() => setSeasonFilter('S0')}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  seasonFilter === 'S0'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                S0 經典 ★6（{seasonCounts.S0}）
              </button>
              {showKr && (
                <button
                  type="button"
                  data-season-filter="S2"
                  onClick={() => setSeasonFilter('S2')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    seasonFilter === 'S2'
                      ? 'bg-[var(--brand-crimson)] text-[#fffdf8]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  S2 未來視 ★10（{seasonCounts.S2}）
                </button>
              )}
              <button
                type="button"
                data-season-filter="all"
                onClick={() => setSeasonFilter('all')}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  seasonFilter === 'all'
                    ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                全部賽季（{seasonCounts.all}）
              </button>
            </div>
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              顯示 {filteredRunes.length} / {seasonCounts.all} 枚
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
            {(
              [
                { id: 'all', label: '全部部位' },
                { id: 'weapon', label: '武器' },
                { id: 'armor', label: '防具' },
                { id: 'accessory', label: '飾品' },
                { id: 'emblem', label: '徽章' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSlotFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  slotFilter === tab.id
                    ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 符文清單 */}
        <div className="space-y-3.5">
          {filteredRunes.length === 0 && (
            <div className="chronicle-card p-6 text-center">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                在目前「{seasonFilter === 'all' ? '全部賽季' : `${seasonFilter} 賽季`}」篩選下找不到符合的符文
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                若要尋找 S0 舊版經典符文（如千把劍、驚異+）或 S2 韓服未來視，請切換上方賽季頁籤。
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {seasonFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSeasonFilter('all')}
                    className="cursor-pointer rounded-lg bg-[var(--brand-emerald)] px-3.5 py-1.5 text-xs font-semibold text-[#fffdf8] dark:text-[#0e1612]"
                  >
                    切換至全部賽季（含 S0 ★6 經典）
                  </button>
                )}
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    清除搜尋文字
                  </button>
                )}
              </div>
            </div>
          )}
          {filteredRunes.map((rune) => {
            const status = SERVER_STATUS_META[rune.serverStatus];
            const rarity = RARITY_META[rune.rarity];
            const isEquipped = equippedList.some((e) => e.id === rune.id);

            return (
              <article key={rune.id} className="chronicle-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AssetThumb
                      src={rune.icon}
                      alt={`${rune.name} 符文圖示`}
                      fallbackText={rune.name}
                      accentColor={rarity.colorVar}
                      size="md"
                      zoomable={true}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            color: rarity.colorVar,
                            backgroundColor: 'var(--bg-subtle)',
                          }}
                        >
                          {rarity.label}・{SLOT_LABELS[rune.slot]}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                            rune.season === 'S0'
                              ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                              : rune.season === 'S2'
                                ? 'bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                                : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                          }`}
                        >
                          {rune.season} ★{rune.stars ?? 8}
                        </span>
                        <span className={`status-badge ${status.badgeClass}`}>
                          {status.shortLabel}
                        </span>
                        {rune.skillSlot && (
                          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                            {rune.skillSlot}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 flex flex-wrap items-baseline gap-2 text-lg font-bold text-[var(--ink-primary)]">
                        <span>{rune.name}</span>
                        {rune.krName && (
                          <span className="font-sans text-xs font-normal text-[var(--ink-muted)]">
                            {rune.krName}
                          </span>
                        )}
                        {rune.baseStat && (
                          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--brand-emerald)]">
                            {rune.baseStat}
                          </span>
                        )}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => equipRune(rune)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isEquipped
                        ? 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                        : 'bg-[var(--brand-emerald)] text-[#fffdf8] hover:bg-[var(--brand-emerald-hover)] dark:text-[#0e1612]'
                    }`}
                  >
                    {isEquipped ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {isEquipped ? '已在配裝板' : '加入配裝板'}
                  </button>
                </div>

                {rune.officialEffect && (
                  <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--brand-emerald)]">
                      <span>遊戲內完整效果原文</span>
                      {rune.baseStat && <span className="font-mono">{rune.baseStat}</span>}
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--ink-primary)]">
                      {rune.officialEffect}
                    </p>
                    {rune.transcendNote && (
                      <p className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        超凡階級：{rune.transcendNote}
                      </p>
                    )}
                  </div>
                )}

                <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-primary)]">
                  <span className="font-semibold text-[var(--brand-gold)]">核心解析：</span>
                  {rune.effect}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  實戰備註：{rune.triggerNote}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--ink-muted)]">
                  <span>取得：{rune.source}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {rune.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* 右側：互動配裝板（黏性固定） */}
      <aside className="lg:col-span-5">
        <div className="chronicle-card sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--ink-primary)]">
                <Sparkles className="h-5 w-5 text-[var(--brand-gold)]" />
                互動配裝板
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                自訂各部位符文並透過網址分享給公會討論（免登入）
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLoadout({ ...EMPTY_LOADOUT, classId: loadout.classId })}
              title="清空全部槽位"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 清空
            </button>
          </div>

          {/* 職業預設範本 */}
          <div className="mt-4">
            <label
              htmlFor="preset-class-select"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              選擇職業（可一鍵套用主流流派）
            </label>
            <div className="flex gap-2">
              <select
                id="preset-class-select"
                value={loadout.classId}
                onChange={(e) => applyClassPreset(e.target.value)}
                className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}（{c.lineage}）
                  </option>
                ))}
              </select>
            </div>
            {selectedClass && (
              <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                S1 核心飾品方向：{selectedClass.s1CoreDirection}
              </p>
            )}
          </div>

          {/* 7 格部位槽位 */}
          <div className="mt-4 space-y-2.5">
            {slotRows.map((row) => {
              const runeId = loadout[row.key];
              const rune = runeId ? runeMap.get(runeId) : null;
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {rune && (
                      <AssetThumb
                        src={rune.icon}
                        alt={rune.name}
                        fallbackText={rune.name}
                        accentColor={RARITY_META[rune.rarity].colorVar}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="block text-[11px] font-semibold text-[var(--ink-muted)]">
                        {row.label}
                      </span>
                      {rune ? (
                        <span className="block truncate text-sm font-bold text-[var(--ink-primary)]">
                          {rune.name}
                          {rune.krName && (
                            <>
                              {' '}
                              <span className="font-normal text-xs text-[var(--ink-muted)]">
                                ({rune.krName})
                              </span>
                            </>
                          )}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSlotFilter(row.slotType)}
                          className="cursor-pointer text-xs text-[var(--brand-emerald)] hover:underline"
                        >
                          + 點此篩選{SLOT_LABELS[row.slotType]}
                        </button>
                      )}
                    </div>
                  </div>
                  {rune && (
                    <button
                      type="button"
                      onClick={() => clearSlot(row.key)}
                      aria-label={`移除 ${rune.name}`}
                      className="cursor-pointer rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 效果彙總 */}
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-primary)]">
              <span>已裝備效果摘要</span>
              <span className="font-mono text-[var(--brand-emerald)]">
                {equippedList.length} / 7 槽位
              </span>
            </div>
            {equippedList.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--ink-muted)]">
                請從左側點擊「加入配裝板」或切換上方職業套用推薦配置。
              </p>
            ) : (
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {equippedList.map((r, idx) => (
                  <li key={`${r.id}-${idx}`} className="flex gap-1.5">
                    <span className="shrink-0 font-bold text-[var(--brand-gold)]">•</span>
                    <span>
                      <strong className="text-[var(--ink-primary)]">
                        {r.name}
                        <span className="ml-1 font-mono text-[10px] font-semibold text-[var(--brand-emerald)]">
                          [{r.season} ★{r.stars ?? 8}]
                        </span>
                        ：
                      </strong>
                      {r.officialEffect ?? r.effect}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 分享連結按鈕 */}
          <button
            id="copy-loadout-url"
            type="button"
            onClick={copyShareUrl}
            className="btn-primary mt-4 w-full"
          >
            {copiedUrl ? (
              <>
                <Check className="h-4 w-4" /> 已複製配裝分享連結！
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" /> 產生並複製配裝分享連結
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
