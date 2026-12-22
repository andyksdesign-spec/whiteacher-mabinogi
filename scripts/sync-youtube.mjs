#!/usr/bin/env node
/**
 * 小白老師 YouTube Shorts 與影片自動匯入腳本
 *
 * 支援模式：
 *   1. 預設模式（直接抓 @little.whiteacher/shorts 最新 Shorts，免帶任何參數）：
 *      npm run sync:youtube
 *
 *   2. 指定頻道 handle 與抓取上限（含 --dry-run 預覽不寫入）：
 *      npm run sync:youtube -- --handle=@little.whiteacher --shorts --max=15 --dry-run
 *
 *   3. 舊有 RSS 模式（相容播放清單與頻道 UC ID）：
 *      npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q
 *      npm run sync:youtube -- --channel-id=UCh0ClrThnhSRd7Mze7PNrVg
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEOS_PATH = path.resolve(__dirname, '../src/data/videos.json');
const DEFAULT_HANDLE = '@little.whiteacher';
const MABI_FILTER = /瑪奇|mabinogi|愛爾琳|杜巴頓|深淵|巴里|艾明瑪夏|聖騎士|符文|暗黑術士|電擊術士|格里斯貝恩|白魅魔|熟練連結|冬日小徑/i;

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
  Cookie: 'SOCS=CAI',
};

const CLASS_KEYWORDS = [
  ['warrior', /戰士(?!.*大劍)/],
  ['greatsword', /大劍戰士|大劍/],
  ['swordmaster', /劍術士|劍術師/],
  ['knight', /騎士(?!之書|神器|覺醒|改版|變身)/],
  ['archer', /弓手(?!.*長弓)/],
  ['crossbow', /弩手/],
  ['longbow', /長弓兵|長弓/],
  ['mage', /魔法師/],
  ['fire-mage', /火焰術士/],
  ['ice-mage', /冰霜術士/],
  ['lightning-mage', /電擊術士|電擊轉職/],
  ['healer', /治癒師/],
  ['priest', /祭司/],
  ['monk', /修道士/],
  ['dark-mage', /暗黑術士/],
  ['bard', /吟遊詩人/],
  ['dancer', /舞者/],
  ['musician', /樂師/],
  ['rogue', /盜賊/],
  ['fighter', /格鬥家/],
  ['dual-blade', /雙刀客/],
];

function parseArgs(argv) {
  const args = {
    dryRun: false,
    playlist: '',
    channelId: '',
    handle: '',
    shorts: false,
    max: 15,
    forceType: '',
    includeAll: false,
  };
  for (const item of argv.slice(2)) {
    if (item === '--dry-run') args.dryRun = true;
    else if (item === '--shorts') args.shorts = true;
    else if (item === '--all') args.includeAll = true;
    else if (item.startsWith('--playlist=')) args.playlist = item.split('=')[1].trim();
    else if (item.startsWith('--channel-id=')) args.channelId = item.split('=')[1].trim();
    else if (item.startsWith('--handle=')) args.handle = item.split('=')[1].trim();
    else if (item.startsWith('--type=')) args.forceType = item.split('=')[1].trim();
    else if (item.startsWith('--max=')) {
      const n = Number.parseInt(item.split('=')[1], 10);
      if (Number.isFinite(n) && n > 0) args.max = n;
    }
  }
  if (!args.playlist && !args.channelId) {
    args.shorts = true;
    if (!args.handle) args.handle = DEFAULT_HANDLE;
  }
  return args;
}

function decodeXml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function decodeJsonString(raw) {
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
}

function formatDuration(seconds) {
  const sec = Number.parseInt(seconds, 10);
  if (!Number.isFinite(sec) || sec <= 0) return '待補';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function cleanDisplayTitle(rawTitle) {
  let title = rawTitle
    .replace(/\s*#[^\s#]+/g, '')
    .replace(/^[【《]瑪奇\s*Mobile[】》]\s*/i, '')
    .replace(/[｜|]\s*瑪奇\s*Mobile(\s*Season\s*\d+)?\s*$/i, '')
    .replace(/[｜|]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return title || rawTitle.trim();
}

function buildSummaryFromDescription(desc, fallbackTitle) {
  if (!desc) return fallbackTitle;
  const cleaned = desc
    .replace(/https?:\/\/\S+/g, '')
    .replace(/#[^\s#]+/g, '')
    .replace(/\r/g, '')
    .trim();

  // 優先抓取【本集重點】底下前 2 點作為摘要
  const bulletSection = cleaned.match(/【本集重點[^】]*】([\s\S]*?)(?:\n\s*【|\n\n|$)/);
  if (bulletSection) {
    const bullets = bulletSection[1]
      .split('\n')
      .map((ln) => ln.replace(/^[・•\-*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 2);
    if (bullets.length > 0) {
      const joined = bullets.join('；');
      return joined.length > 140 ? `${joined.slice(0, 137)}…` : `${joined}。`;
    }
  }

  // 次選抓取「冒險日誌：」之後的開場句
  const journalMatch = cleaned.match(/冒險日誌[：:]\s*([^\n]+)/);
  if (journalMatch && journalMatch[1].trim().length >= 8) {
    return journalMatch[1].trim();
  }

  // 最後抓取第一段非空文字
  const firstLine = cleaned
    .split('\n')
    .map((ln) => ln.trim())
    .find((ln) => ln.length >= 10 && !/^《瑪奇/.test(ln));
  if (firstLine) {
    return firstLine.length > 140 ? `${firstLine.slice(0, 137)}…` : firstLine;
  }
  return fallbackTitle;
}

function inferType(title, forceType) {
  if (forceType === 'short' || forceType === 'video' || forceType === 'stream') {
    return forceType;
  }
  if (/直播|首播|實況|一齊打/i.test(title)) return 'stream';
  if (/#shorts|開箱|尾班車|60秒/i.test(title)) return 'short';
  return 'video';
}

function inferCategory(text) {
  if (/深淵|團本|小格|格里斯貝恩|白魅魔|週任|巴里|混沌神殿|大空洞|維絲琪亞|瑪拉克/i.test(text)) {
    return '深淵與團本';
  }
  if (/改版|更新|活動|聯動|聖騎士覺醒|聖騎士改版|抽|幸運箱|冬日小徑|泰迪熊|禮包|萬聖節/i.test(text)) {
    return '改版與活動';
  }
  if (/My Home|買房|生活|料理|採集|樂譜|重生|外貌|白髮|艾明瑪夏|鋼琴/i.test(text)) {
    return '生活與 My Home';
  }
  if (/強化|副武器|熟練連結|職業|符文|星之子|狼王|劍術士|大劍|暗黑術士|電擊術士/i.test(text)) {
    return '職業與強化';
  }
  return '新手開荒';
}

function inferTags(title, category) {
  const tags = new Set();
  const candidates = [
    ['巴里深淵', /巴里深淵|地下大空洞|混沌神殿/],
    ['深淵', /深淵/],
    ['混沌神殿', /混沌神殿/],
    ['地下大空洞', /大空洞/],
    ['熟練連結', /熟練連結/],
    ['副武器', /副武器/],
    ['8星符文', /八星|8星|★8/],
    ['符文合成', /合符文|符文合成/],
    ['重生教學', /重生/],
    ['My Home', /My Home|買房/i],
    ['聖騎士覺醒', /聖騎士覺醒/],
    ['冬日小徑', /冬日小徑/],
    ['白魅魔', /白魅魔/],
    ['Season1', /Season\s*1|S1/i],
  ];
  for (const [label, regex] of candidates) {
    if (regex.test(title)) tags.add(label);
  }
  if (tags.size < 2) {
    tags.add(category);
    tags.add('瑪奇Mobile');
  }
  return [...tags].slice(0, 4);
}

function inferRelatedClassIds(text) {
  const ids = [];
  for (const [classId, regex] of CLASS_KEYWORDS) {
    if (regex.test(text)) ids.push(classId);
  }
  return [...new Set(ids)];
}

function inferRelatedGuideSlugs(text) {
  const slugs = [];
  if (/深淵|團本|小格|格里斯貝恩|白魅魔|混沌神殿|大空洞|週任/i.test(text)) {
    slugs.push('abyss-and-weekly-raid-guide');
  }
  if (/符文|千把劍|刻印|八星|8星|熟練連結/i.test(text)) {
    slugs.push('rune-engraving-thousand-swords');
  }
  if (/暗黑術士/i.test(text)) {
    slugs.push('dark-mage-s1-build-guide');
  }
  if (/聖騎士覺醒|聖騎士改版|光之神話|S2|韓服/i.test(text)) {
    slugs.push('tw-kr-version-roadmap');
  }
  if (/新手|My Home|重生|副武器/i.test(text)) {
    slugs.push('newbie-day1-roadmap');
  }
  return [...new Set(slugs)];
}

function extractShortsFromInitialData(data, limit) {
  const found = [];
  const seen = new Set();
  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (node.shortsLockupViewModel) {
      const vm = node.shortsLockupViewModel;
      const vid = vm?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
      const title = vm?.overlayMetadata?.primaryText?.content || '';
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        found.push({ id: vid, rawTitle: title });
      }
    }
    if (node.reelItemRenderer) {
      const r = node.reelItemRenderer;
      const vid = r?.videoId;
      const title = r?.headline?.simpleText || '';
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        found.push({ id: vid, rawTitle: title });
      }
    }
    for (const val of Object.values(node)) walk(val);
  }
  walk(data);
  return found.slice(0, limit);
}

async function fetchChannelShorts(handle, limit) {
  const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
  const url = `https://www.youtube.com/${normalizedHandle}/shorts`;
  console.log(`正在抓取頻道 Shorts 清單：${url}`);
  const res = await fetch(url, { headers: REQUEST_HEADERS });
  if (!res.ok) {
    throw new Error(`抓取 Shorts 清單失敗（HTTP ${res.status}）`);
  }
  const html = await res.text();
  const mData =
    html.match(/var ytInitialData = (\{.*?\});<\/script>/) ||
    html.match(/ytInitialData\s*=\s*(\{.*?\});/);
  if (!mData) {
    throw new Error('找不到 ytInitialData，可能暫時被 YouTube 限制或版面已變更。');
  }
  const data = JSON.parse(mData[1]);
  return extractShortsFromInitialData(data, limit);
}

async function fetchShortMetadata(videoId) {
  const url = `https://www.youtube.com/shorts/${videoId}`;
  const res = await fetch(url, { headers: REQUEST_HEADERS });
  if (!res.ok) {
    throw new Error(`抓取影片資訊失敗：${videoId}（HTTP ${res.status}）`);
  }
  const html = await res.text();
  const pubMatch =
    html.match(/"publishDate":"(\d{4}-\d{2}-\d{2})/) ||
    html.match(/"uploadDate":"(\d{4}-\d{2}-\d{2})/);
  const durMatch = html.match(/"lengthSeconds":"(\d+)"/);
  const titleMatch = html.match(/"videoDetails":\{[^}]*?"title":"((?:\\.|[^"\\])*)"/);
  const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);

  return {
    publishedAt: pubMatch ? pubMatch[1] : new Date().toISOString().slice(0, 10),
    duration: durMatch ? formatDuration(durMatch[1]) : '待補',
    rawTitle: titleMatch ? decodeJsonString(titleMatch[1]) : '',
    description: descMatch ? decodeJsonString(descMatch[1]) : '',
  };
}

function parseAtomEntries(xml) {
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([^<]+)<\/title>/);
    const publishedMatch = block.match(/<published>([^<]+)<\/published>/);
    if (!idMatch || !titleMatch) continue;
    entries.push({
      id: idMatch[1].trim(),
      rawTitle: decodeXml(titleMatch[1].trim()),
      publishedAt: publishedMatch
        ? publishedMatch[1].slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    });
  }
  return entries;
}

async function runRssSync(args, existingIds) {
  const feedUrl = args.playlist
    ? `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(args.playlist)}`
    : `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(args.channelId)}`;

  console.log(`正在抓取 YouTube RSS：${feedUrl}`);
  const res = await fetch(feedUrl, { headers: REQUEST_HEADERS });
  if (!res.ok) {
    throw new Error(`抓取失敗（HTTP ${res.status}）。請確認播放清單或頻道 ID 是否正確且為公開。`);
  }
  const xml = await res.text();
  const fetched = parseAtomEntries(xml);

  return fetched
    .filter((entry) => !existingIds.has(entry.id))
    .filter((entry) => args.playlist || args.includeAll || MABI_FILTER.test(entry.rawTitle))
    .map((entry) => {
      const title = cleanDisplayTitle(entry.rawTitle);
      const category = inferCategory(entry.rawTitle);
      return {
        id: entry.id,
        title,
        type: inferType(entry.rawTitle, args.forceType),
        category,
        publishedAt: entry.publishedAt,
        duration: '待補',
        summary: title,
        tags: inferTags(entry.rawTitle, category),
        relatedClassIds: inferRelatedClassIds(entry.rawTitle),
        relatedGuideSlugs: inferRelatedGuideSlugs(entry.rawTitle),
        featured: false,
      };
    });
}

async function runShortsSync(args, existingIds) {
  const shorts = await fetchChannelShorts(args.handle, args.max);
  console.log(`共掃描到最近 ${shorts.length} 支 Shorts。`);

  const candidates = shorts.filter(
    (item) =>
      !existingIds.has(item.id) &&
      (args.includeAll || !item.rawTitle || MABI_FILTER.test(item.rawTitle))
  );

  if (candidates.length === 0) {
    return [];
  }

  const newEntries = [];
  for (const item of candidates) {
    try {
      const meta = await fetchShortMetadata(item.id);
      const rawTitle = meta.rawTitle || item.rawTitle || item.id;
      if (!args.includeAll && !MABI_FILTER.test(`${rawTitle}\n${meta.description}`)) {
        console.log(`  [略過非瑪奇] ${item.id} | ${rawTitle}`);
        continue;
      }
      const cleanTitle = cleanDisplayTitle(rawTitle);
      const combinedText = `${rawTitle}\n${meta.description}`;
      const category = inferCategory(combinedText);
      newEntries.push({
        id: item.id,
        title: cleanTitle,
        type: 'short',
        category,
        publishedAt: meta.publishedAt,
        duration: meta.duration,
        summary: buildSummaryFromDescription(meta.description, cleanTitle),
        tags: inferTags(rawTitle, category),
        relatedClassIds: inferRelatedClassIds(rawTitle),
        relatedGuideSlugs: inferRelatedGuideSlugs(rawTitle),
        featured: false,
      });
    } catch (err) {
      console.warn(`  [警告] 讀取 ${item.id} 失敗：${err.message}`);
    }
  }
  return newEntries;
}

async function main() {
  const args = parseArgs(process.argv);
  const existing = JSON.parse(await fs.readFile(VIDEOS_PATH, 'utf8'));
  const existingIds = new Set(existing.map((v) => v.id));

  const newDrafts = args.shorts
    ? await runShortsSync(args, existingIds)
    : await runRssSync(args, existingIds);

  if (newDrafts.length === 0) {
    console.log('沒有發現尚未收錄的新影片，src/data/videos.json 已是最新狀態！');
    return;
  }

  console.log(`\n找到 ${newDrafts.length} 支新影片：`);
  for (const draft of newDrafts) {
    console.log(
      `  - [${draft.type}] ${draft.publishedAt} (${draft.duration}) | ${draft.id} | ${draft.title}`
    );
  }

  if (args.dryRun) {
    console.log('\n(--dry-run 模式，未寫入檔案)');
    return;
  }

  const merged = [...newDrafts, ...existing].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
  await fs.writeFile(VIDEOS_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  console.log(`\n已成功將 ${newDrafts.length} 支新影片寫入 src/data/videos.json！`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
