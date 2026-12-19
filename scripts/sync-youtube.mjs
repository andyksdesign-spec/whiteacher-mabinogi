#!/usr/bin/env node
/**
 * 小白老師 YouTube 影片批次匯入腳本（支援頻道 RSS 與播放清單 RSS）
 *
 * 使用方式：
 *   1. 從播放清單匯入：
 *      npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q
 *
 *   2. 從頻道 ID 匯入（可在頻道頁原始碼找到 UC 開頭的 channel_id）：
 *      npm run sync:youtube -- --channel-id=UCxxxxxxxxxxxxxxxxxxxxxx
 *
 *   3. 加上 --dry-run 只預覽不寫入檔案：
 *      npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q --dry-run
 *
 *   4. 若想標記為 Shorts，可加上 --type=short（預設會依標題關鍵字自動推測）
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIDEOS_PATH = path.resolve(__dirname, '../src/data/videos.json');

function parseArgs(argv) {
  const args = { dryRun: false, playlist: '', channelId: '', forceType: '' };
  for (const item of argv.slice(2)) {
    if (item === '--dry-run') args.dryRun = true;
    else if (item.startsWith('--playlist=')) args.playlist = item.split('=')[1].trim();
    else if (item.startsWith('--channel-id=')) args.channelId = item.split('=')[1].trim();
    else if (item.startsWith('--type=')) args.forceType = item.split('=')[1].trim();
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

function inferType(title, forceType) {
  if (forceType === 'short' || forceType === 'video' || forceType === 'stream') {
    return forceType;
  }
  if (/直播|首播|實況|一齊打/i.test(title)) return 'stream';
  if (/#shorts|開箱|尾班車|60秒/i.test(title)) return 'short';
  return 'video';
}

function inferCategory(title) {
  if (/深淵|團本|小格|格里斯貝恩|白魅魔|週任/i.test(title)) return '深淵與團本';
  if (/改版|更新|活動|聯動|聖騎士|暗黑術士|電擊/i.test(title)) return '改版與活動';
  if (/My Home|買房|生活|料理|採集|樂譜/i.test(title)) return '生活與 My Home';
  if (/強化|職業|符文|星之子|狼王|劍術士|大劍/i.test(title)) return '職業與強化';
  return '新手開荒';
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
      title: decodeXml(titleMatch[1].trim()),
      publishedAt: publishedMatch ? publishedMatch[1].slice(0, 10) : new Date().toISOString().slice(0, 10),
    });
  }
  return entries;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.playlist && !args.channelId) {
    console.log('請指定 --playlist=<播放清單ID> 或 --channel-id=<UC頻道ID>');
    console.log('範例：npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q --dry-run');
    process.exit(1);
  }

  const feedUrl = args.playlist
    ? `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(args.playlist)}`
    : `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(args.channelId)}`;

  console.log(`正在抓取 YouTube RSS：${feedUrl}`);
  const res = await fetch(feedUrl);
  if (!res.ok) {
    console.error(`抓取失敗（HTTP ${res.status}）。請確認播放清單或頻道 ID 是否正確且為公開。`);
    process.exit(1);
  }

  const xml = await res.text();
  const fetched = parseAtomEntries(xml);
  const existing = JSON.parse(await fs.readFile(VIDEOS_PATH, 'utf8'));
  const existingIds = new Set(existing.map((v) => v.id));

  // 只篩選標題含瑪奇或全部納入（播放清單通常本身就是瑪奇清單）
  const newDrafts = fetched
    .filter((entry) => !existingIds.has(entry.id))
    .filter((entry) => args.playlist || /瑪奇|mabinogi|愛爾琳|杜巴頓|深淵/i.test(entry.title))
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      type: inferType(entry.title, args.forceType),
      category: inferCategory(entry.title),
      publishedAt: entry.publishedAt,
      duration: '待補',
      summary: '【自動匯入草稿】請補充 1～2 句重點整理，並視需要補上 relatedClassIds 與 relatedGuideSlugs。',
      tags: ['瑪奇Mobile', '小白老師'],
      relatedClassIds: [],
      relatedGuideSlugs: [],
      featured: false,
    }));

  if (newDrafts.length === 0) {
    console.log('沒有發現尚未收錄的新影片，src/data/videos.json 已是最新狀態！');
    return;
  }

  console.log(`找到 ${newDrafts.length} 支新影片草稿：`);
  for (const draft of newDrafts) {
    console.log(`  - [${draft.type}] ${draft.publishedAt} | ${draft.id} | ${draft.title}`);
  }

  if (args.dryRun) {
    console.log('\n(--dry-run 模式，未寫入檔案)');
    return;
  }

  const merged = [...newDrafts, ...existing];
  await fs.writeFile(VIDEOS_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  console.log(`\n已成功將 ${newDrafts.length} 支新影片草稿寫入 src/data/videos.json！`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
