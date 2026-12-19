/**
 * 瑪奇標準 3 軌 MML 解析器與 Web Audio 即時合成播放引擎
 * 支援指令：a-g (+/#/-), r, o0-8, <, >, l1-64, t32-255, v0-15, n0-96, ., &
 */

export type InstrumentType = 'lute' | 'harp' | 'piano' | 'flute';

export interface MmlNoteEvent {
  freq: number; // Hz, 0 = rest
  startTime: number; // seconds
  duration: number; // seconds
  velocity: number; // 0..1
}

export interface ParsedTrack {
  events: MmlNoteEvent[];
  totalDuration: number;
  noteCount: number;
}

export interface MmlTracks {
  melody: string;
  chord1: string;
  chord2: string;
}

export const INSTRUMENT_META: Record<
  InstrumentType,
  { label: string; description: string }
> = {
  lute: { label: '魯特琴', description: '溫暖撥弦、營火經典音色' },
  harp: { label: '豎琴', description: '清澈悠揚、長延音和聲' },
  piano: { label: '鋼琴', description: '飽滿鍵盤、清晰顆粒感' },
  flute: { label: '長笛', description: '柔和木管、精靈森林韻味' },
};

// 瑪奇樂譜作曲等級各軌字數參考上限（Rank 1 與常見等級）
export const MML_RANK_LIMITS = [
  { rank: 'Rank F（入門）', limits: [400, 200, 100] as const },
  { rank: 'Rank C', limits: [500, 250, 150] as const },
  { rank: 'Rank 9', limits: [650, 350, 200] as const },
  { rank: 'Rank 5', limits: [900, 500, 350] as const },
  { rank: 'Rank 1（大師）', limits: [1200, 800, 500] as const },
];

const NOTE_SEMITONES: Record<string, number> = {
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** 拆解 `MML@track1,track2,track3;` 為三軌純字串 */
export function splitMmlString(raw: string): MmlTracks {
  const cleaned = raw.trim().replace(/^MML@/i, '').replace(/;+\s*$/, '');
  const parts = cleaned.split(',');
  return {
    melody: (parts[0] ?? '').trim(),
    chord1: (parts[1] ?? '').trim(),
    chord2: (parts[2] ?? '').trim(),
  };
}

/** 組合成瑪奇遊戲內可直接貼上的標準格式 */
export function formatMmlString(tracks: MmlTracks): string {
  return `MML@${tracks.melody.trim()},${tracks.chord1.trim()},${tracks.chord2.trim()};`;
}

/** 檢查三軌字數並回傳所需最低作曲等級建議 */
export function analyzeMmlLength(tracks: MmlTracks) {
  const lengths = [
    tracks.melody.replace(/\s+/g, '').length,
    tracks.chord1.replace(/\s+/g, '').length,
    tracks.chord2.replace(/\s+/g, '').length,
  ] as const;

  const matchedRank =
    MML_RANK_LIMITS.find(
      (r) =>
        lengths[0] <= r.limits[0] &&
        lengths[1] <= r.limits[1] &&
        lengths[2] <= r.limits[2]
    ) ?? null;

  return {
    lengths,
    total: lengths[0] + lengths[1] + lengths[2],
    recommendedRank: matchedRank ? matchedRank.rank : '超出單人 Rank 1 上限（建議拆為合奏譜）',
    withinRank1: lengths[0] <= 1200 && lengths[1] <= 800 && lengths[2] <= 500,
  };
}

/** 解析單軌 MML 字串為時間事件列 */
export function parseMmlTrack(mml: string, speedMultiplier = 1): ParsedTrack {
  const src = mml.toLowerCase().replace(/\s+/g, '');
  let i = 0;
  let tempo = 120;
  let octave = 4;
  let defaultLen = 4;
  let volume = 10;
  let currentTime = 0;

  const events: MmlNoteEvent[] = [];
  let noteCount = 0;

  const readNumber = (): number | null => {
    let numStr = '';
    while (i < src.length && src[i] >= '0' && src[i] <= '9') {
      numStr += src[i++];
    }
    return numStr.length > 0 ? parseInt(numStr, 10) : null;
  };

  const readDuration = (): number => {
    const lenNum = readNumber() ?? defaultLen;
    const safeLen = Math.max(1, Math.min(64, lenNum));
    const effectiveTempo = Math.max(32, Math.min(280, tempo * speedMultiplier));
    const wholeNoteSec = (60 / effectiveTempo) * 4;
    let dur = wholeNoteSec / safeLen;

    let dotValue = dur / 2;
    while (i < src.length && src[i] === '.') {
      dur += dotValue;
      dotValue /= 2;
      i++;
    }
    return dur;
  };

  while (i < src.length) {
    const ch = src[i++];

    if (ch === 't') {
      const val = readNumber();
      if (val !== null) tempo = Math.max(32, Math.min(255, val));
    } else if (ch === 'o') {
      const val = readNumber();
      if (val !== null) octave = Math.max(0, Math.min(8, val));
    } else if (ch === '>') {
      octave = Math.min(8, octave + 1);
    } else if (ch === '<') {
      octave = Math.max(0, octave - 1);
    } else if (ch === 'l') {
      const val = readNumber();
      if (val !== null) defaultLen = Math.max(1, Math.min(64, val));
    } else if (ch === 'v') {
      const val = readNumber();
      if (val !== null) volume = Math.max(0, Math.min(15, val));
    } else if (ch === 'r') {
      const dur = readDuration();
      currentTime += dur;
    } else if (ch === 'n') {
      const midi = readNumber();
      const dur = readDuration();
      if (midi !== null && midi > 0) {
        events.push({
          freq: midiToFreq(midi + 12),
          startTime: currentTime,
          duration: dur,
          velocity: volume / 15,
        });
        noteCount++;
      }
      currentTime += dur;
    } else if (ch in NOTE_SEMITONES) {
      let semi = NOTE_SEMITONES[ch];
      if (i < src.length && (src[i] === '+' || src[i] === '#')) {
        semi += 1;
        i++;
      } else if (i < src.length && src[i] === '-') {
        semi -= 1;
        i++;
      }
      let dur = readDuration();

      // 處理連結線（&）延長相同音高
      while (i < src.length && src[i] === '&') {
        i++;
        if (i < src.length && src[i] === ch) {
          i++;
          if (i < src.length && (src[i] === '+' || src[i] === '#' || src[i] === '-')) {
            i++;
          }
          dur += readDuration();
        } else {
          break;
        }
      }

      const midi = (octave + 1) * 12 + semi;
      events.push({
        freq: midiToFreq(midi),
        startTime: currentTime,
        duration: dur,
        velocity: volume / 15,
      });
      noteCount++;
      currentTime += dur;
    }
  }

  return { events, totalDuration: currentTime, noteCount };
}

/** Web Audio 三軌即時播放器 */
export class MmlAudioPlayer {
  private ctx: AudioContext | null = null;
  private activeNodes: AudioNode[] = [];
  private stopTimer: number | null = null;
  private progressRaf: number | null = null;

  public stop(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.progressRaf !== null) {
      window.cancelAnimationFrame(this.progressRaf);
      this.progressRaf = null;
    }
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore already stopped nodes
      }
    }
    this.activeNodes = [];
  }

  public play(
    tracks: MmlTracks,
    instrument: InstrumentType,
    speedMultiplier = 1,
    callbacks?: {
      onProgress?: (currentSec: number, totalSec: number) => void;
      onEnd?: () => void;
    }
  ): number {
    this.stop();

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const parsedTracks = [
      parseMmlTrack(tracks.melody, speedMultiplier),
      parseMmlTrack(tracks.chord1, speedMultiplier),
      parseMmlTrack(tracks.chord2, speedMultiplier),
    ];

    const totalDuration = Math.max(
      ...parsedTracks.map((t) => t.totalDuration),
      0.1
    );

    const masterGain = this.ctx.createGain();
    masterGain.gain.value = 0.28;
    masterGain.connect(this.ctx.destination);
    this.activeNodes.push(masterGain);

    const baseTime = this.ctx.currentTime + 0.08;
    const trackBalances = [1.0, 0.68, 0.62];

    parsedTracks.forEach((track, tIdx) => {
      const balance = trackBalances[tIdx] ?? 0.6;
      for (const ev of track.events) {
        if (ev.freq <= 0 || ev.velocity <= 0) continue;
        this.scheduleVoice(
          this.ctx!,
          masterGain,
          ev.freq,
          baseTime + ev.startTime,
          ev.duration,
          ev.velocity * balance,
          instrument
        );
      }
    });

    const tick = () => {
      if (!this.ctx) return;
      const elapsed = Math.max(0, this.ctx.currentTime - baseTime);
      callbacks?.onProgress?.(Math.min(elapsed, totalDuration), totalDuration);
      if (elapsed < totalDuration) {
        this.progressRaf = window.requestAnimationFrame(tick);
      }
    };
    this.progressRaf = window.requestAnimationFrame(tick);

    this.stopTimer = window.setTimeout(() => {
      this.stop();
      callbacks?.onProgress?.(0, totalDuration);
      callbacks?.onEnd?.();
    }, (totalDuration + 0.35) * 1000);

    return totalDuration;
  }

  private scheduleVoice(
    ctx: AudioContext,
    destination: AudioNode,
    freq: number,
    start: number,
    duration: number,
    gainLevel: number,
    instrument: InstrumentType
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';

    if (instrument === 'lute') {
      osc.type = 'triangle';
      filter.frequency.setValueAtTime(Math.min(3400, freq * 5), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), start + Math.min(duration, 0.55));
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainLevel, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0008, gainLevel * 0.22), start + Math.min(duration * 0.9, 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.08);
    } else if (instrument === 'harp') {
      osc.type = 'sine';
      filter.frequency.setValueAtTime(4800, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainLevel * 0.95, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(duration + 0.35, 0.6));
    } else if (instrument === 'piano') {
      osc.type = 'triangle';
      filter.frequency.setValueAtTime(Math.min(4600, freq * 6.5), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(550, freq * 2), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainLevel * 1.05, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel * 0.35), start + duration * 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.14);
    } else {
      // flute
      osc.type = 'sine';
      filter.frequency.setValueAtTime(2800, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainLevel * 0.85, start + Math.min(0.06, duration * 0.3));
      gain.gain.setValueAtTime(gainLevel * 0.8, start + Math.max(0.06, duration * 0.82));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.06);
    }

    osc.frequency.setValueAtTime(freq, start);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    const stopAt = start + duration + (instrument === 'harp' ? 0.45 : 0.18);
    osc.start(start);
    osc.stop(stopAt);
    this.activeNodes.push(osc, filter, gain);
  }
}
