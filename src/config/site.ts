export const SITE_CONFIG = {
  // 基本站點設定（可隨時修改）
  name: '小白老師｜瑪奇 Mobile 攻略網',
  shortName: '小白老師 瑪奇M攻略',
  tagline: '遊戲，我們的第二人生',
  description:
    'NEXON 官方合作夥伴「小白老師」打造的《瑪奇 Mobile》（瑪奇M）繁體中文綜合攻略站：涵蓋台港澳服職業比較與圖鑑、符文配裝模擬、交易所與寶石計算器、圖文與影音 Shorts 攻略、每日每週分身追蹤器與 MML 六軌合奏／三軌試聽庫。',
  url: 'https://whiteacher-mabinogi.andyks-design.workers.dev',
  /** 若日後改用 Cloudflare R2／獨立圖床，在此填入網域前綴（如 https://cdn.example.com），留空即讀取站內 public/ */
  assetBaseUrl: '',
  locale: 'zh-TW',

  // 創作者與官方合作夥伴資訊
  creator: {
    name: '小白老師',
    handle: '@little.whiteacher',
    partnerBadge: 'NEXON 官方合作夥伴',
    partnerSubtitle: '《瑪奇 Mobile》台港澳服官方認證創作者',
    bio: '「遊戲，我們的第二人生。」我是小白老師，致力於把《瑪奇 Mobile》複雜的職業轉職、符文刻印、深淵與團本機制，拆解成好懂、馬上能用的圖文與影音攻略。無論你是剛踏入愛爾琳的新米列希安，還是每週趕深淵尾班車的老手，這裡都是你的冒險手札。',
    avatar: '/images/whiteacher-emblem.jpg',
    youtubeUrl: 'https://www.youtube.com/@little.whiteacher',
    youtubeSubscribeUrl: 'https://www.youtube.com/@little.whiteacher?sub_confirmation=1',
    youtubeShortsUrl: 'https://www.youtube.com/@little.whiteacher/shorts',
    youtubeStreamsUrl: 'https://www.youtube.com/@little.whiteacher/streams',
    playlistUrl: 'https://www.youtube.com/playlist?list=PLBObnJ3kJD9Q',
  },

  // 外部社群與投稿連結（集中於此處一鍵更新）
  links: {
    discord: 'https://discord.com/invite/JZgRvyDYbS',
    errorReport: 'https://forms.gle/your-error-report-form',
    mmlSubmit: 'https://forms.gle/your-mml-submit-form',
    officialSite: 'https://tw.nexon.com/mabinogimobile/home/',
  },

  // 伺服器重置基準（台港澳服 UTC+8，每日上午 06:00 重置，每週一上午 06:00 重置）
  server: {
    timezoneOffsetHours: 8,
    dailyResetHour: 6,
    weeklyResetDay: 1, // 0=週日, 1=週一
    weeklyResetHour: 6,
    currentTwPatch: '2026/12/16 改版｜S1 光之神話・暗黑術士實裝',
    currentKrPatch: '韓服 S2 進度同步追蹤中',
  },

  // 主導覽列（涵蓋影音、圖鑑、符文、計算器、分身日課、MML 與圖文攻略）
  nav: [
    { label: '影音攻略', href: '/videos' },
    { label: '職業圖鑑', href: '/classes' },
    { label: '符文配裝', href: '/runes' },
    { label: '實用計算器', href: '/tools' },
    { label: '分身日課', href: '/tracker' },
    { label: 'MML 樂譜', href: '/mml' },
    { label: '攻略文章', href: '/guides' },
  ],
} as const;

export type ServerStatus = 'tw_live' | 'tw_adjusted' | 'kr_upcoming';

export const SERVER_STATUS_META: Record<
  ServerStatus,
  { label: string; shortLabel: string; badgeClass: string; description: string }
> = {
  tw_live: {
    label: '台港澳服已實裝',
    shortLabel: '台服實裝',
    badgeClass: 'status-tw-live',
    description: '已於台港澳服正式上線之內容',
  },
  tw_adjusted: {
    label: '台服混合調整',
    shortLabel: '台服調整',
    badgeClass: 'status-tw-adjusted',
    description: '與韓服原版數值或節奏有所調整的台服現況',
  },
  kr_upcoming: {
    label: '韓服未來視',
    shortLabel: '韓服未來視',
    badgeClass: 'status-kr-upcoming',
    description: '目前僅於韓服實裝，供台港澳服預先規劃參考',
  },
};

export type EvidenceLevel = 'official' | 'verified' | 'checking';

export const EVIDENCE_LEVEL_META: Record<
  EvidenceLevel,
  { label: string; shortLabel: string; description: string; badgeStyle: string }
> = {
  official: {
    label: '官方公告確認',
    shortLabel: '官方確認',
    description: '來源為台港澳服官方公告、遊戲內說明面板或官方更新日誌',
    badgeStyle: 'bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald)]',
  },
  verified: {
    label: '多人實測交叉',
    shortLabel: '多人實測',
    description: '經小白老師實戰與多位台服玩家交叉重現一致的結論',
    badgeStyle: 'bg-[var(--brand-gold-soft)] text-[var(--brand-gold)]',
  },
  checking: {
    label: '版本核對中',
    shortLabel: '核對中',
    description: '僅有單一機體樣本、韓服先行資料或台服仍待更多實測複核',
    badgeStyle: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
  },
};

export function resolveAssetUrl(assetPath?: string): string | undefined {
  if (!assetPath) return undefined;
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const base = SITE_CONFIG.assetBaseUrl.replace(/\/+$/, '');
  if (!base) return assetPath;
  return `${base}${assetPath.startsWith('/') ? '' : '/'}${assetPath}`;
}

