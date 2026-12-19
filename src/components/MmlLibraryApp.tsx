import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  Check,
  Music,
  Sliders,
  Search,
  Sparkles,
  ExternalLink,
  Users,
  AlertTriangle,
} from 'lucide-react';
import {
  INSTRUMENT_META,
  MmlAudioPlayer,
  analyzeMmlLength,
  formatMmlString,
  splitMmlString,
  type InstrumentType,
  type MmlTracks,
} from '../lib/mml-engine';
import { SITE_CONFIG } from '../config/site';

export interface MmlScoreEntry {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  category: string;
  recommendedInstrument: InstrumentType;
  tempo: number;
  difficulty: string;
  description: string;
  tags: string[];
  tracks: MmlTracks;
}

interface MmlLibraryAppProps {
  scores: MmlScoreEntry[];
}

const CATEGORIES = ['全部', '愛爾琳原創風', '民謠與慶典', '古典名曲', '輕鬆小品'];

const INSTRUMENT_SHOP_TABLE = [
  {
    npc: '提爾克那・麥爾坎',
    item: '魯特琴／曼陀林（普通・2和弦・3和弦）',
    lifePower: '普通無門檻｜2和弦 4,000｜3和弦 3,000～5,000（民族風最高 16,000）',
    tracks: '起奏最多 3 軌',
  },
  {
    npc: '杜巴頓・瓦爾特',
    item: '長笛（普通款／民族風）',
    lifePower: '普通無門檻｜民族風 11,000',
    tracks: '起奏 1 軌（旋律）',
  },
  {
    npc: '杜巴頓・瓦爾特',
    item: '小提琴（普通款／民族風）',
    lifePower: '普通無門檻｜民族風 12,000',
    tracks: '起奏 1 軌（旋律）',
  },
  {
    npc: '庫汗・康納',
    item: '夏盧莫管（普通款／民族風）',
    lifePower: '普通無門檻｜民族風 13,000',
    tracks: '起奏 1 軌（旋律）',
  },
  {
    npc: '庫汗・康納',
    item: '木琴（普通款／民族風）',
    lifePower: '普通無門檻｜民族風 14,000',
    tracks: '起奏 1 軌（旋律）',
  },
];

export default function MmlLibraryApp({ scores }: MmlLibraryAppProps) {
  const playerRef = useRef<MmlAudioPlayer | null>(null);
  const [activeTab, setActiveTab] = useState<'library' | 'sandbox' | 'ensemble'>('library');
  const [category, setCategory] = useState('全部');
  const [query, setQuery] = useState('');
  const [instrument, setInstrument] = useState<InstrumentType>('lute');
  const [speed, setSpeed] = useState(1);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState({ cur: 0, total: 0 });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // MML 沙盒狀態
  const [sandboxRaw, setSandboxRaw] = useState(() =>
    scores[0] ? formatMmlString(scores[0].tracks) : 'MML@t110o5c4d4e4g4,o4c2e2,o3c1;'
  );

  // 6 軌合奏人數計算機狀態
  const [scoreTrackCount, setScoreTrackCount] = useState(6);
  const [leaderCapacity, setLeaderCapacity] = useState<1 | 2 | 3>(3);

  useEffect(() => {
    playerRef.current = new MmlAudioPlayer();
    return () => {
      playerRef.current?.stop();
    };
  }, []);

  const stopAudio = () => {
    playerRef.current?.stop();
    setPlayingId(null);
    setProgress({ cur: 0, total: 0 });
  };

  const playTracks = (id: string, tracks: MmlTracks, overrideInst?: InstrumentType) => {
    if (playingId === id) {
      stopAudio();
      return;
    }
    const inst = overrideInst ?? instrument;
    setPlayingId(id);
    playerRef.current?.play(tracks, inst, speed, {
      onProgress: (cur, total) => setProgress({ cur, total }),
      onEnd: () => setPlayingId(null),
    });
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore if clipboard blocked
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const filteredScores = useMemo(() => {
    return scores.filter((s) => {
      if (category !== '全部' && s.category !== category) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          s.subtitle.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [scores, category, query]);

  const sandboxTrackParts = useMemo(() => {
    const cleaned = sandboxRaw.trim().replace(/^MML@/i, '').replace(/;+\s*$/, '');
    return cleaned.split(',').map((p) => p.trim());
  }, [sandboxRaw]);

  const sandboxNonEmptyTracks = useMemo(
    () => sandboxTrackParts.filter((p) => p.length > 0).length,
    [sandboxTrackParts]
  );

  const sandboxTracks = useMemo(() => splitMmlString(sandboxRaw), [sandboxRaw]);
  const sandboxStats = useMemo(() => analyzeMmlLength(sandboxTracks), [sandboxTracks]);

  const ensembleResult = useMemo(() => {
    const remainingTracks = Math.max(0, scoreTrackCount - leaderCapacity);
    const totalPlayers = 1 + remainingTracks;
    return { remainingTracks, totalPlayers };
  }, [scoreTrackCount, leaderCapacity]);

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    return `${m}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* 頂部切換與樂器音色控制列 */}
      <div className="chronicle-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              id="mml-tab-library"
              type="button"
              onClick={() => setActiveTab('library')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                activeTab === 'library'
                  ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Music className="h-4 w-4" /> 精選三軌樂譜庫 ({scores.length})
            </button>
            <button
              id="mml-tab-sandbox"
              type="button"
              onClick={() => setActiveTab('sandbox')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                activeTab === 'sandbox'
                  ? 'bg-[var(--brand-gold)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Sliders className="h-4 w-4" /> MML 試聽與字數沙盒
            </button>
            <button
              id="mml-tab-ensemble"
              type="button"
              onClick={() => setActiveTab('ensemble')}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                activeTab === 'ensemble'
                  ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Users className="h-4 w-4" /> 6 軌合奏計算機與樂器表
            </button>
          </div>

          {/* 樂器音色與播放速度 */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">試聽音色：</span>
              <div className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
                {(Object.keys(INSTRUMENT_META) as InstrumentType[]).map((inst) => (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => setInstrument(inst)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      instrument === inst
                        ? 'bg-[var(--bg-surface)] text-[var(--brand-emerald)] shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {INSTRUMENT_META[inst].label}
                  </button>
                ))}
              </div>
            </div>

            <select
              aria-label="播放速度"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--ink-primary)]"
            >
              <option value={0.85}>0.85x 慢速</option>
              <option value={1}>1.0x 原速</option>
              <option value={1.15}>1.15x 輕快</option>
            </select>
          </div>
        </div>

        {/* 即時播放進度條 */}
        {playingId && (
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-[var(--brand-emerald-soft)] px-4 py-2.5">
            <button
              type="button"
              onClick={stopAudio}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--brand-emerald)] px-2.5 py-1 text-xs font-bold text-[#fffdf8] dark:text-[#0e1612]"
            >
              <Square className="h-3 w-3 fill-current" /> 停止
            </button>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-full bg-[var(--brand-emerald)] transition-all duration-150"
                style={{
                  width: `${progress.total > 0 ? Math.min(100, (progress.cur / progress.total) * 100) : 0}%`,
                }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-[var(--brand-emerald)]">
              {formatSec(progress.cur)} / {formatSec(progress.total)}
            </span>
          </div>
        )}
      </div>

      {activeTab === 'library' ? (
        <div className="space-y-5">
          {/* 分類與搜尋 */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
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

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋曲名或標籤..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-xs text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
              />
            </div>
          </div>

          {/* 樂譜卡片列表 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredScores.map((score) => {
              const isPlaying = playingId === score.id;
              const fullMml = formatMmlString(score.tracks);
              const lenInfo = analyzeMmlLength(score.tracks);

              return (
                <article key={score.id} className="chronicle-card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--brand-gold)]">
                          {score.category}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                          推薦：{INSTRUMENT_META[score.recommendedInstrument].label}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          BPM {score.tempo}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-xl font-bold text-[var(--ink-primary)]">
                        {score.title}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {score.subtitle} · {score.composer}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => playTracks(score.id, score.tracks)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        isPlaying
                          ? 'bg-[var(--brand-crimson)] text-white'
                          : 'bg-[var(--brand-emerald)] text-[#fffdf8] hover:bg-[var(--brand-emerald-hover)] dark:text-[#0e1612]'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" /> 停止
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" /> 線上試聽
                        </>
                      )}
                    </button>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {score.description}
                  </p>

                  {/* 三軌字數狀態與個別複製 */}
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {(
                      [
                        { label: '主旋律', key: 'melody', text: score.tracks.melody, len: lenInfo.lengths[0] },
                        { label: '和弦 1', key: 'chord1', text: score.tracks.chord1, len: lenInfo.lengths[1] },
                        { label: '和弦 2', key: 'chord2', text: score.tracks.chord2, len: lenInfo.lengths[2] },
                      ] as const
                    ).map((tr) => {
                      const copyId = `${score.id}-${tr.key}`;
                      return (
                        <button
                          key={tr.key}
                          type="button"
                          onClick={() => copyText(copyId, tr.text)}
                          className="flex cursor-pointer flex-col items-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-left transition hover:border-[var(--brand-emerald)]"
                        >
                          <div className="flex w-full items-center justify-between text-[11px] font-semibold text-[var(--ink-primary)]">
                            <span>{tr.label}</span>
                            {copiedKey === copyId ? (
                              <Check className="h-3 w-3 text-[var(--brand-emerald)]" />
                            ) : (
                              <Copy className="h-3 w-3 text-[var(--ink-muted)]" />
                            )}
                          </div>
                          <span className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                            {tr.len} 字元
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 底部操作列 */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      3 軌單人可完整演奏（需 3 和弦琴）· {lenInfo.recommendedRank}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSandboxRaw(fullMml);
                          setActiveTab('sandbox');
                        }}
                        className="cursor-pointer rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        送入沙盒編輯
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`${score.id}-full`, fullMml)}
                        className="btn-primary !px-3.5 !py-1.5 !text-xs"
                      >
                        {copiedKey === `${score.id}-full` ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> 已複製整段 MML
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> 複製完整 MML@
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* 樂譜投稿導流 */}
          <div className="chronicle-panel flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[var(--ink-primary)]">
                <Sparkles className="h-4 w-4 text-[var(--brand-gold)]" />
                想把你編的瑪奇樂譜分享給大家？
              </h3>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                歡迎透過表單投稿原創或無版權改編三軌 MML，經小白老師試聽整理後將收錄進站內樂譜庫並標註原作者！
              </p>
            </div>
            <a
              href={SITE_CONFIG.links.mmlSubmit}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary shrink-0 !text-xs"
            >
              前往投稿樂譜 <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : activeTab === 'sandbox' ? (
        /* MML 試聽與字數檢查沙盒 */
        <div className="chronicle-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                MML 試聽與 6 軌／字數檢查沙盒
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                貼上任何 <code>MML@旋律,和弦1,和弦2...;</code>，立即試聽前 3 軌、檢核各軌字數，並自動提醒是否超出單人 3 軌上限。
              </p>
            </div>
            <div className="flex gap-2">
              <button
                id="sandbox-play-btn"
                type="button"
                onClick={() => playTracks('sandbox', sandboxTracks)}
                className="btn-primary !py-2 !text-xs"
              >
                {playingId === 'sandbox' ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" /> 停止試聽
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" /> 立即試聽
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => copyText('sandbox-full', formatMmlString(sandboxTracks))}
                className="btn-secondary !py-2 !text-xs"
              >
                {copiedKey === 'sandbox-full' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--brand-emerald)]" /> 已格式化複製
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> 格式化複製
                  </>
                )}
              </button>
            </div>
          </div>

          {sandboxNonEmptyTracks > 3 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--brand-gold)]/40 bg-[var(--brand-gold-soft)] p-3.5 text-xs text-[var(--ink-primary)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-gold)]" />
              <p>
                偵測到這份樂譜共有 <strong>{sandboxNonEmptyTracks} 條音軌</strong>！在《瑪奇 Mobile》中單一角色最多只能演奏 3 軌（3 和弦魯特琴／曼陀林起奏），此譜需要至少{' '}
                <strong>{1 + Math.max(0, sandboxNonEmptyTracks - 3)} 人合奏</strong>才能完整呈現全部音軌。
              </p>
            </div>
          )}

          <textarea
            id="mml-sandbox-input"
            value={sandboxRaw}
            onChange={(e) => setSandboxRaw(e.target.value)}
            rows={6}
            spellCheck={false}
            placeholder="MML@t110v12l4o5cdeg,v9o4c2e2,v8o3c1;"
            className="mt-4 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
          />

          {/* 字數統計儀表 */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            {[
              { label: '主旋律 (Track 1)', cur: sandboxStats.lengths[0], max: 1200 },
              { label: '和弦 1 (Track 2)', cur: sandboxStats.lengths[1], max: 800 },
              { label: '和弦 2 (Track 3)', cur: sandboxStats.lengths[2], max: 500 },
            ].map((item) => {
              const over = item.cur > item.max;
              return (
                <div key={item.label} className="chronicle-panel p-3">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    {item.label}
                  </span>
                  <p
                    className={`mt-1 font-mono text-lg font-bold ${
                      over ? 'text-[var(--brand-crimson)]' : 'text-[var(--ink-primary)]'
                    }`}
                  >
                    {item.cur}{' '}
                    <span className="text-xs font-normal text-[var(--ink-muted)]">/ {item.max}</span>
                  </p>
                </div>
              );
            })}
            <div className="chronicle-panel p-3">
              <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                偵測音軌與等級
              </span>
              <p
                className={`mt-1 text-sm font-bold ${
                  sandboxStats.withinRank1
                    ? 'text-[var(--brand-emerald)]'
                    : 'text-[var(--brand-crimson)]'
                }`}
              >
                {sandboxNonEmptyTracks} 軌 · {sandboxStats.recommendedRank}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* === 6 軌合奏人數計算機與樂器生活力表 === */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="chronicle-card p-5 lg:col-span-6">
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                6 軌合奏最少人數計算機
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                瑪奇 M 一份樂譜最多可寫 <strong>6 條音軌</strong>（旋律＋和弦 1～5），但起奏者最多扛 3 軌，且<strong>合奏者永遠只補 1 軌</strong>（不管合奏者拿幾和弦琴）。
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-primary)]">
                    1. 這份樂譜實際用到的音軌數：{scoreTrackCount} 軌
                  </label>
                  <div className="mt-2 grid grid-cols-6 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setScoreTrackCount(n)}
                        className={`cursor-pointer rounded-xl py-2 font-mono text-sm font-bold transition ${
                          scoreTrackCount === n
                            ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {n} 軌
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--ink-primary)]">
                    2. 起奏者（第一個按演奏的人）使用的樂器
                  </label>
                  <div className="mt-2 space-y-2">
                    {[
                      { cap: 3 as const, label: '3 和弦魯特琴／曼陀林（扛 旋律＋和弦1＋和弦2）' },
                      { cap: 2 as const, label: '2 和弦魯特琴／曼陀林（扛 旋律＋和弦1）' },
                      { cap: 1 as const, label: '長笛／小提琴／木琴／夏盧莫管／無標和弦琴（僅扛旋律 1 軌）' },
                    ].map((opt) => (
                      <button
                        key={opt.cap}
                        type="button"
                        onClick={() => setLeaderCapacity(opt.cap)}
                        className={`block w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          leaderCapacity === opt.cap
                            ? 'border-[var(--brand-gold)] bg-[var(--brand-gold-soft)] text-[var(--ink-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="chronicle-card flex flex-col justify-between p-5 lg:col-span-6">
              <div>
                <span className="text-xs font-bold text-[var(--brand-gold)]">合奏編制結果</span>
                <p id="ensemble-players-result" className="mt-2 font-display text-4xl font-black text-[var(--brand-emerald)]">
                  至少需要 {ensembleResult.totalPlayers} 人
                </p>
                <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                  起奏者 1 人（負責前 {Math.min(scoreTrackCount, leaderCapacity)} 軌）＋ 合奏夥伴{' '}
                  <strong>{ensembleResult.remainingTracks} 人</strong>（任意樂器皆可，每人各補 1 軌）。
                </p>

                <div className="mt-5 rounded-xl border border-[var(--brand-crimson)]/30 bg-[var(--brand-crimson-soft)] p-4 text-xs leading-relaxed text-[var(--ink-primary)]">
                  <strong className="text-[var(--brand-crimson)]">合奏最大避坑（起奏者紀律）：</strong>
                  合奏夥伴中途離開時，新加入的人會自動遞補空出的音軌；但<strong>拿 2／3 和弦樂器的起奏者一旦中途退出</strong>，就算再按合奏回來也只剩 1 軌，整首曲子會少 1～2 軌！
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--ink-secondary)]">
                <strong>新手買琴三句話：</strong>
                ① 優先存生活力買「3 和弦魯特琴」最實用；② 民族風／商城花朵等外觀只影響長相、不改變音色；③ 只寫 3 軌以內的譜才是真正的單人獨奏譜。
              </div>
            </section>
          </div>

          {/* 樂器 NPC 與生活力門檻表 */}
          <section className="chronicle-card overflow-x-auto p-5">
            <h3 className="mb-3 text-lg font-bold text-[var(--ink-primary)]">
              樂器購買 NPC 與生活力門檻速查表
            </h3>
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-strong)] text-[var(--ink-muted)]">
                  <th className="py-2.5 pr-4">地點・NPC</th>
                  <th className="px-3 py-2.5">販售樂器</th>
                  <th className="px-3 py-2.5">生活力門檻</th>
                  <th className="py-2.5 pl-3">起奏能扛軌數</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {INSTRUMENT_SHOP_TABLE.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4 font-bold text-[var(--ink-primary)]">{row.npc}</td>
                    <td className="px-3 py-3 text-[var(--ink-secondary)]">{row.item}</td>
                    <td className="px-3 py-3 font-mono text-[var(--ink-secondary)]">{row.lifePower}</td>
                    <td className="py-3 pl-3 font-semibold text-[var(--brand-emerald)]">{row.tracks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
