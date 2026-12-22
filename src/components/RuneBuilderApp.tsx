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
  LayoutGrid,
  List,
  BookOpen,
  SlidersHorizontal,
  Star,
  FilterX,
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

type ViewMode = 'codex' | 'builder';
type CodexLayout = 'grid' | 'cards';
type ClassScope = 'compatible' | 'exclusive' | 'recommended';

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

const SLOT_SHORT_LABELS: Record<RuneEntry['slot'], string> = {
  weapon: '武器',
  armor: '防具',
  accessory: '飾品',
  emblem: '徽章',
};

const RARITY_META: Record<RuneEntry['rarity'], { label: string; colorVar: string }> = {
  mythic: { label: '神話', colorVar: 'var(--rarity-mythic)' },
  legendary: { label: '傳說', colorVar: 'var(--rarity-legendary)' },
  epic: { label: '史詩', colorVar: 'var(--rarity-epic)' },
  rare: { label: '稀有', colorVar: 'var(--rarity-rare)' },
};

const LINEAGE_ORDER = [
  '戰士系列',
  '弓手系列',
  '魔法師系列',
  '治癒師系列',
  '吟遊詩人系列',
  '盜賊系列',
];

const VALID_SLOTS = new Set<RuneEntry['slot']>(['weapon', 'armor', 'accessory', 'emblem']);

export default function RuneBuilderApp({ runes, classes }: RuneBuilderAppProps) {
  const [showKr, setShowKr] = useShowKrUpcoming();
  const [mode, setMode] = useState<ViewMode>('codex');
  const [codexLayout, setCodexLayout] = useState<CodexLayout>('grid');
  const [seasonFilter, setSeasonFilter] = useState<'S1' | 'S0' | 'S2' | 'all'>('S1');
  const [slotFilter, setSlotFilter] = useState<'all' | RuneEntry['slot']>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [classScope, setClassScope] = useState<ClassScope>('compatible');
  const [query, setQuery] = useState('');
  const [loadout, setLoadout] = useState<LoadoutState>(EMPTY_LOADOUT);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [selectedRune, setSelectedRune] = useState<RuneEntry | null>(null);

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

  const visibleClasses = useMemo(
    () => classes.filter((c) => showKr || c.serverStatus !== 'kr_upcoming'),
    [classes, showKr]
  );

  const classesByLineage = useMemo(() => {
    const groups = new Map<string, ClassEntry[]>();
    for (const lineage of LINEAGE_ORDER) groups.set(lineage, []);
    for (const cls of visibleClasses) {
      const list = groups.get(cls.lineage) ?? [];
      list.push(cls);
      groups.set(cls.lineage, list);
    }
    return LINEAGES_TO_ARRAY(groups);
  }, [visibleClasses]);

  function LINEAGES_TO_ARRAY(groups: Map<string, ClassEntry[]>) {
    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }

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

  // 從 URL 參數自動載入分享配裝、職業篩選或部位篩選
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramClass = params.get('class');
    const paramSlot = params.get('slot');
    const hasExplicitSlots =
      params.has('w') || params.has('a1') || params.has('a2') || params.has('ac1') || params.has('e');

    if (paramSlot && VALID_SLOTS.has(paramSlot as RuneEntry['slot'])) {
      setSlotFilter(paramSlot as RuneEntry['slot']);
    }

    if (hasExplicitSlots) {
      setMode('builder');
      const targetClass = paramClass && classMap.has(paramClass) ? paramClass : 'dark-mage';
      setLoadout({
        classId: targetClass,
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
      setClassFilter(paramClass);
      if (classMap.get(paramClass)?.serverStatus === 'kr_upcoming') {
        setShowKr(true);
      }
    } else {
      applyClassPreset('dark-mage');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 關閉詳細視窗：支援 Escape 鍵
  useEffect(() => {
    if (!selectedRune) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRune(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRune]);

  // 若關閉韓服未來視而目前正選取韓服限定職業（如騎士），自動重設
  useEffect(() => {
    if (!showKr && classFilter !== 'all') {
      const cls = classMap.get(classFilter);
      if (cls?.serverStatus === 'kr_upcoming') {
        setClassFilter('all');
      }
    }
  }, [showKr, classFilter, classMap]);

  const equipRune = (rune: RuneEntry) => {
    setLoadout((prev) => {
      if (rune.slot === 'weapon') return { ...prev, weapon: rune.id };
      if (rune.slot === 'emblem') return { ...prev, emblem: rune.id };
      if (rune.slot === 'armor') {
        if (!prev.armor1 || prev.armor1 === rune.id) return { ...prev, armor1: rune.id };
        if (!prev.armor2 || prev.armor2 === rune.id) return { ...prev, armor2: rune.id };
        return { ...prev, armor2: rune.id };
      }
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

  const selectedFilterClass = classFilter !== 'all' ? classMap.get(classFilter) : undefined;
  const recommendedIdSet = useMemo(
    () => new Set(selectedFilterClass?.recommendedRuneIds ?? []),
    [selectedFilterClass]
  );

  const matchesClassFilter = (r: RuneEntry) => {
    if (classFilter === 'all') return true;
    if (classScope === 'recommended') return recommendedIdSet.has(r.id);
    if (classScope === 'exclusive') {
      return r.slot === 'accessory' && r.recommendedClassIds.includes(classFilter);
    }
    // compatible
    return r.recommendedClassIds.includes(classFilter) || recommendedIdSet.has(r.id);
  };

  const matchesSearch = (r: RuneEntry) => {
    if (!query.trim()) return true;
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
  };

  // 賽季計數（隨韓服開關與職業篩選動態更新）
  const seasonCounts = useMemo(() => {
    const counts = { S1: 0, S0: 0, S2: 0, all: 0 };
    for (const r of runes) {
      if (!showKr && r.serverStatus === 'kr_upcoming') continue;
      if (!matchesClassFilter(r)) continue;
      counts[r.season] += 1;
      counts.all += 1;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runes, showKr, classFilter, classScope, recommendedIdSet]);

  // 部位計數（隨韓服開關、賽季與職業篩選動態更新）
  const slotCounts = useMemo(() => {
    const counts = { all: 0, weapon: 0, armor: 0, accessory: 0, emblem: 0 };
    for (const r of runes) {
      if (!showKr && r.serverStatus === 'kr_upcoming') continue;
      if (seasonFilter !== 'all' && r.season !== seasonFilter) continue;
      if (!matchesClassFilter(r)) continue;
      counts.all += 1;
      counts[r.slot] += 1;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runes, showKr, seasonFilter, classFilter, classScope, recommendedIdSet]);

  // 最終篩選結果（有選職業時，自動將「推薦符文」與「專屬飾品」排在前面）
  const filteredRunes = useMemo(() => {
    const list = runes.filter((r) => {
      if (!showKr && r.serverStatus === 'kr_upcoming') return false;
      if (seasonFilter !== 'all' && r.season !== seasonFilter) return false;
      if (slotFilter !== 'all' && r.slot !== slotFilter) return false;
      if (!matchesClassFilter(r)) return false;
      if (!matchesSearch(r)) return false;
      return true;
    });

    if (classFilter === 'all') return list;

    const slotOrder: Record<RuneEntry['slot'], number> = {
      accessory: 0,
      weapon: 1,
      armor: 2,
      emblem: 3,
    };

    return [...list].sort((a, b) => {
      const aRec = recommendedIdSet.has(a.id) ? 0 : 1;
      const bRec = recommendedIdSet.has(b.id) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      const aEx = a.slot === 'accessory' && a.recommendedClassIds.length === 1 ? 0 : 1;
      const bEx = b.slot === 'accessory' && b.recommendedClassIds.length === 1 ? 0 : 1;
      if (aEx !== bEx) return aEx - bEx;
      if (slotOrder[a.slot] !== slotOrder[b.slot]) return slotOrder[a.slot] - slotOrder[b.slot];
      return 0;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runes, showKr, seasonFilter, slotFilter, classFilter, classScope, query, recommendedIdSet]);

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

  const equippedIdSet = useMemo(() => new Set(equippedList.map((e) => e.id)), [equippedList]);
  const selectedBuilderClass = classMap.get(loadout.classId);

  const slotRows: {
    key: keyof Omit<LoadoutState, 'classId'>;
    label: string;
    slotType: RuneEntry['slot'];
  }[] = [
    { key: 'weapon', label: '武器槽位', slotType: 'weapon' },
    { key: 'armor1', label: '防具槽位 A', slotType: 'armor' },
    { key: 'armor2', label: '防具槽位 B', slotType: 'armor' },
    { key: 'acc1', label: '飾品槽位 1', slotType: 'accessory' },
    { key: 'acc2', label: '飾品槽位 2', slotType: 'accessory' },
    { key: 'acc3', label: '飾品槽位 3', slotType: 'accessory' },
    { key: 'emblem', label: '徽章槽位', slotType: 'emblem' },
  ];

  const hasActiveFilters =
    seasonFilter !== 'S1' || slotFilter !== 'all' || classFilter !== 'all' || query.trim() !== '';

  const resetAllFilters = () => {
    setSeasonFilter('S1');
    setSlotFilter('all');
    setClassFilter('all');
    setClassScope('compatible');
    setQuery('');
  };

  const handleSelectClassFilter = (cid: string) => {
    if (cid === classFilter) {
      setClassFilter('all');
      setClassScope('compatible');
      return;
    }
    setClassFilter(cid);
    if (cid === 'all') {
      setClassScope('compatible');
    } else if (classScope === 'recommended') {
      setClassScope('compatible');
    }
  };

  // 篩選面板（圖鑑與配裝板共用）
  const filterPanel = (
    <div className="chronicle-card p-4 sm:p-5 space-y-4">
      {/* 第一列：搜尋框 + 韓服未來視 + 重設 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            id="rune-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋符文名、韓文（如 천 자루 검）、技能名稱、效果或標籤..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-emerald)] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !showKr;
              setShowKr(next);
              if (next && seasonFilter === 'S0') setSeasonFilter('all');
              if (!next && seasonFilter === 'S2') setSeasonFilter('S1');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
              showKr
                ? 'border-[var(--brand-crimson)] bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {showKr ? '含韓服 S2 未來視' : '顯示 S2 未來視'}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs font-semibold text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
            >
              <FilterX className="h-3.5 w-3.5" />
              重設篩選
            </button>
          )}
        </div>
      </div>

      {/* 第二列：按職業篩選（依 6 大系列分組） */}
      <div className="border-t border-[var(--border-subtle)] pt-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--ink-primary)]">按職業篩選</span>
            <button
              type="button"
              data-class-filter="all"
              onClick={() => {
                setClassFilter('all');
                setClassScope('compatible');
              }}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                classFilter === 'all'
                  ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              全部職業
            </button>
          </div>
          {selectedFilterClass && (
            <button
              type="button"
              onClick={() => {
                applyClassPreset(selectedFilterClass.id);
                setMode('builder');
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--brand-gold-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-gold)] transition hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              用「{selectedFilterClass.name}」打開配裝板 →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {classesByLineage.map(([lineage, list]) => (
            <div
              key={lineage}
              className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2.5 py-2"
            >
              <span className="mr-0.5 shrink-0 text-[11px] font-semibold text-[var(--ink-muted)]">
                {lineage.replace('系列', '')}
              </span>
              {list.map((cls) => {
                const active = classFilter === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-class-filter={cls.id}
                    onClick={() => handleSelectClassFilter(cls.id)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-[var(--brand-emerald)] text-[#fffdf8] shadow-xs dark:text-[#0e1612]'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {cls.name.replace('（未來視）', '')}
                    {cls.serverStatus === 'kr_upcoming' && (
                      <span className="ml-0.5 text-[10px] opacity-80">韓</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* 選定職業後的子範圍與核心方向提示 */}
        {selectedFilterClass && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--brand-emerald)]/30 bg-[var(--brand-emerald-soft)]/50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[var(--brand-emerald)]">
                  目前篩選：{selectedFilterClass.name}
                </span>
                <span className="text-[var(--ink-muted)]">
                  {selectedFilterClass.weapon}・{selectedFilterClass.armor}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)] truncate sm:whitespace-normal">
                S1 核心飾品方向：{selectedFilterClass.s1CoreDirection}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {(
                [
                  { id: 'compatible', label: '適用全部' },
                  { id: 'exclusive', label: '僅看專屬飾品' },
                  { id: 'recommended', label: '僅看主流推薦' },
                ] as const
              ).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  data-class-scope={sc.id}
                  onClick={() => setClassScope(sc.id)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    classScope === sc.id
                      ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 第三列：賽季篩選 + 部位篩選 + 結果計數 */}
      <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3.5 lg:flex-row lg:items-center lg:justify-between">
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
            全部（{seasonCounts.all}）
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-muted)]">部位：</span>
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'weapon', label: '武器' },
              { id: 'armor', label: '防具' },
              { id: 'accessory', label: '飾品' },
              { id: 'emblem', label: '徽章' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-slot-filter={tab.id}
              onClick={() => setSlotFilter(tab.id)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                slotFilter === tab.id
                  ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}（{slotCounts[tab.id]}）
            </button>
          ))}
        </div>
      </div>

      {/* 統計列 + 圖鑑視圖切換 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="font-mono text-xs text-[var(--ink-muted)]">
          符合條件：{filteredRunes.length} 枚符文
          {selectedFilterClass && classScope === 'compatible' && '（已將推薦與專屬飾品置頂）'}
        </span>
        {mode === 'codex' && (
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5">
            <button
              type="button"
              data-codex-view="grid"
              onClick={() => setCodexLayout('grid')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                codexLayout === 'grid'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              圖鑑磚牆
            </button>
            <button
              type="button"
              data-codex-view="cards"
              onClick={() => setCodexLayout('cards')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                codexLayout === 'cards'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              詳細卡片
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // 空結果提示
  const emptyState = (
    <div className="chronicle-card p-8 text-center">
      <p className="text-sm font-semibold text-[var(--ink-primary)]">
        在目前的篩選條件下找不到符合的符文
      </p>
      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
        可試著切換職業範圍、放寬賽季至「全部」，或清除搜尋關鍵字。
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {classFilter !== 'all' && classScope !== 'compatible' && (
          <button
            type="button"
            onClick={() => setClassScope('compatible')}
            className="cursor-pointer rounded-lg bg-[var(--brand-emerald)] px-3.5 py-1.5 text-xs font-semibold text-[#fffdf8] dark:text-[#0e1612]"
          >
            切換至「適用全部」
          </button>
        )}
        {classFilter !== 'all' && (
          <button
            type="button"
            onClick={() => {
              setClassFilter('all');
              setClassScope('compatible');
            }}
            className="cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            清除職業篩選
          </button>
        )}
        {seasonFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setSeasonFilter('all')}
            className="cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            切換至全部賽季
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
  );

  // 詳細符文卡片（整頁詳細模式與配裝板左側共用）
  const renderDetailCard = (rune: RuneEntry) => {
    const status = SERVER_STATUS_META[rune.serverStatus];
    const rarity = RARITY_META[rune.rarity];
    const isEquipped = equippedIdSet.has(rune.id);
    const isRecommended = classFilter !== 'all' && recommendedIdSet.has(rune.id);

    return (
      <article
        key={rune.id}
        className={`chronicle-card p-4 sm:p-5 flex flex-col ${
          isRecommended ? 'ring-1 ring-[var(--brand-gold)]/50' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AssetThumb
              src={rune.icon}
              alt={`${rune.name} 符文圖示`}
              fallbackText={rune.name}
              accentColor={rarity.colorVar}
              size="md"
              zoomable={true}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    color: rarity.colorVar,
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  {rarity.label}・{SLOT_SHORT_LABELS[rune.slot]}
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
                <span className={`status-badge ${status.badgeClass}`}>{status.shortLabel}</span>
                {isRecommended && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--brand-gold-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-gold)]">
                    <Star className="h-3 w-3 fill-current" /> 推薦
                  </span>
                )}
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
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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

        <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
          <span className="truncate">{rune.source}</span>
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
  };

  return (
    <div className="space-y-6">
      {/* 頂部主模式切換列：整頁符文圖鑑 / 互動配裝板 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-full sm:w-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xs">
          <button
            type="button"
            data-mode-tab="codex"
            onClick={() => setMode('codex')}
            className={`inline-flex flex-1 sm:flex-initial cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              mode === 'codex'
                ? 'bg-[var(--brand-emerald)] text-[#fffdf8] shadow-xs dark:text-[#0e1612]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            整頁符文圖鑑
          </button>
          <button
            type="button"
            data-mode-tab="builder"
            onClick={() => setMode('builder')}
            className={`inline-flex flex-1 sm:flex-initial cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              mode === 'builder'
                ? 'bg-[var(--brand-emerald)] text-[#fffdf8] shadow-xs dark:text-[#0e1612]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            互動配裝板
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                mode === 'builder'
                  ? 'bg-white/25 text-inherit'
                  : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
              }`}
            >
              {equippedList.length}/7
            </span>
          </button>
        </div>

        {mode === 'codex' && equippedList.length > 0 && (
          <button
            type="button"
            onClick={() => setMode('builder')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--brand-gold)]/40 bg-[var(--brand-gold-soft)] px-3.5 py-2 text-xs font-bold text-[var(--brand-gold)] transition hover:opacity-90"
          >
            <Sparkles className="h-3.5 w-3.5" />
            查看已配裝 {equippedList.length} / 7 槽位 →
          </button>
        )}
      </div>

      {/* 模式一：整頁符文圖鑑（全寬） */}
      {mode === 'codex' ? (
        <div className="space-y-5">
          {filterPanel}

          {filteredRunes.length === 0 ? (
            emptyState
          ) : codexLayout === 'grid' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {filteredRunes.map((rune) => {
                const rarity = RARITY_META[rune.rarity];
                const isEquipped = equippedIdSet.has(rune.id);
                const isRecommended = classFilter !== 'all' && recommendedIdSet.has(rune.id);
                return (
                  <button
                    key={rune.id}
                    type="button"
                    data-rune-tile={rune.id}
                    onClick={() => setSelectedRune(rune)}
                    className={`chronicle-card group relative flex cursor-pointer flex-col items-center p-3 text-center transition hover:-translate-y-0.5 hover:border-[var(--brand-emerald)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-emerald)] ${
                      isRecommended ? 'ring-1 ring-[var(--brand-gold)]/60' : ''
                    }`}
                  >
                    {/* 頂部角標 */}
                    <div className="flex w-full items-center justify-between gap-1 text-[10px] font-bold">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono ${
                          rune.season === 'S0'
                            ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                            : rune.season === 'S2'
                              ? 'bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                              : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                        }`}
                      >
                        {rune.season} ★{rune.stars ?? 8}
                      </span>
                      <span style={{ color: rarity.colorVar }}>
                        {SLOT_SHORT_LABELS[rune.slot]}
                      </span>
                    </div>

                    {/* 置中圖示 */}
                    <div className="relative my-2.5">
                      <AssetThumb
                        src={rune.icon}
                        alt={`${rune.name} 符文圖示`}
                        fallbackText={rune.name}
                        accentColor={rarity.colorVar}
                        size="lg"
                        zoomable={false}
                      />
                      {isRecommended && (
                        <span
                          title="此職業主流推薦"
                          className="absolute -top-1.5 -right-1.5 inline-flex items-center gap-0.5 rounded-full bg-[var(--brand-gold)] px-1.5 py-0.5 text-[9px] font-bold text-[#fffdf8] shadow-xs dark:text-[#14110b]"
                        >
                          <Star className="h-2.5 w-2.5 fill-current" />
                        </span>
                      )}
                      {isEquipped && (
                        <span
                          title="已在配裝板"
                          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-[var(--brand-emerald)] px-2 py-0.5 text-[9px] font-bold text-[#fffdf8] shadow-xs whitespace-nowrap dark:text-[#0e1612]"
                        >
                          已配裝
                        </span>
                      )}
                    </div>

                    {/* 名稱與數值 */}
                    <h3 className="line-clamp-2 text-xs font-bold leading-snug text-[var(--ink-primary)] group-hover:text-[var(--brand-emerald)]">
                      {rune.name}
                    </h3>
                    {rune.krName && (
                      <span className="mt-0.5 truncate max-w-full text-[10px] text-[var(--ink-muted)]">
                        {rune.krName}
                      </span>
                    )}
                    {rune.skillSlot ? (
                      <span className="mt-1.5 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                        {rune.skillSlot.replace('主動技能：', '技 ').replace('被動技能：', '被動 ')}
                      </span>
                    ) : rune.baseStat ? (
                      <span className="mt-1.5 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--brand-emerald)]">
                        {rune.baseStat}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredRunes.map((rune) => renderDetailCard(rune))}
            </div>
          )}
        </div>
      ) : (
        /* 模式二：互動配裝板（左清單＋右 7 格配裝板） */
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {filterPanel}
            <div className="space-y-3.5">
              {filteredRunes.length === 0
                ? emptyState
                : filteredRunes.map((rune) => renderDetailCard(rune))}
            </div>
          </div>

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
                {selectedBuilderClass && (
                  <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                    S1 核心飾品方向：{selectedBuilderClass.s1CoreDirection}
                  </p>
                )}
              </div>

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
      )}

      {/* 圖鑑磚牆點擊後開啟：符文詳情彈窗 */}
      {selectedRune && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedRune.name}
          onClick={() => setSelectedRune(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="chronicle-card relative max-h-[88vh] w-full max-w-xl overflow-y-auto p-5 sm:p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setSelectedRune(null)}
              aria-label="關閉符文詳情"
              className="absolute top-4 right-4 cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-start gap-4 pr-8">
              <AssetThumb
                src={selectedRune.icon}
                alt={`${selectedRune.name} 符文圖示`}
                fallbackText={selectedRune.name}
                accentColor={RARITY_META[selectedRune.rarity].colorVar}
                size="lg"
                zoomable={false}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      color: RARITY_META[selectedRune.rarity].colorVar,
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    {RARITY_META[selectedRune.rarity].label}・{SLOT_LABELS[selectedRune.slot]}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      selectedRune.season === 'S0'
                        ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                        : selectedRune.season === 'S2'
                          ? 'bg-[var(--brand-crimson-soft)] text-[var(--brand-crimson)]'
                          : 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]'
                    }`}
                  >
                    {selectedRune.season} ★{selectedRune.stars ?? 8}
                  </span>
                  <span
                    className={`status-badge ${SERVER_STATUS_META[selectedRune.serverStatus].badgeClass}`}
                  >
                    {SERVER_STATUS_META[selectedRune.serverStatus].shortLabel}
                  </span>
                </div>
                <h2 className="mt-2 flex flex-wrap items-baseline gap-2 text-xl font-black text-[var(--ink-primary)]">
                  <span>{selectedRune.name}</span>
                  {selectedRune.krName && (
                    <span className="font-sans text-xs font-normal text-[var(--ink-muted)]">
                      {selectedRune.krName}
                    </span>
                  )}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {selectedRune.baseStat && (
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-semibold text-[var(--brand-emerald)]">
                      {selectedRune.baseStat}
                    </span>
                  )}
                  {selectedRune.skillSlot && (
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold text-[var(--ink-secondary)]">
                      {selectedRune.skillSlot}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {selectedRune.officialEffect && (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 px-4 py-3">
                <div className="mb-1 text-[11px] font-semibold text-[var(--brand-emerald)]">
                  遊戲內完整效果原文
                </div>
                <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                  {selectedRune.officialEffect}
                </p>
                {selectedRune.transcendNote && (
                  <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                    超凡階級：{selectedRune.transcendNote}
                  </p>
                )}
              </div>
            )}

            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-primary)]">
              <span className="font-semibold text-[var(--brand-gold)]">核心解析：</span>
              {selectedRune.effect}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              實戰備註：{selectedRune.triggerNote}
            </p>

            {selectedRune.recommendedClassIds.length > 0 && (
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">適用／推薦職業：</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedRune.recommendedClassIds.length >= 20 ? (
                    <span className="rounded-full bg-[var(--brand-emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-emerald)]">
                      全職業通用
                    </span>
                  ) : (
                    selectedRune.recommendedClassIds.map((cid) => {
                      const cls = classMap.get(cid);
                      if (!cls) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => {
                            setClassFilter(cid);
                            setSelectedRune(null);
                          }}
                          className="cursor-pointer rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--brand-emerald-soft)] hover:text-[var(--brand-emerald)]"
                        >
                          {cls.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
              <span>取得：{selectedRune.source}</span>
              <div className="flex flex-wrap gap-1.5">
                {selectedRune.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => equipRune(selectedRune)}
                className="btn-primary flex-1"
              >
                {equippedIdSet.has(selectedRune.id) ? (
                  <>
                    <Check className="h-4 w-4" /> 已在配裝板
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> 加入互動配裝板
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  equipRune(selectedRune);
                  setSelectedRune(null);
                  setMode('builder');
                }}
                className="btn-secondary"
              >
                前往配裝板 →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
