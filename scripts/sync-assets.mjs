#!/usr/bin/env node
/**
 * 小白老師攻略網：一鍵圖片壓縮轉 WebP ＋ JSON 自動綁定腳本
 *
 * 功能亮點：
 *   1. 把符文截圖丟進 public/images/runes/（檔名可用 ID「thousand-swords.png」或直接用中文名「千把劍.png」！）
 *   2. 把職業圖示丟進 public/images/classes/（檔名可用 ID「dark-mage.png」或中文名「暗黑術士.png」！）
 *   3. 把攻略截圖丟進 public/images/guides/<文章名>/（或 VS Code Ctrl+V 直接貼上）
 *   4. 執行 `npm run sync:assets` 即可：
 *      - 自動壓縮轉成輕量 .webp（體積大幅縮減，載入極快）
 *      - 自動配對並寫入 src/data/runes.json 與 src/data/classes.json 的 icon 欄位
 *      - 自動把攻略 Markdown 中的 .png/.jpg 路徑更新為轉好的 .webp
 *
 * 參數：
 *   --keep-originals  保留原始 PNG/JPG 不刪除
 *   --dry-run         僅預覽動作，不修改檔案
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_IMAGES = path.join(ROOT, 'public/images');
const RUNES_DIR = path.join(PUBLIC_IMAGES, 'runes');
const CLASSES_DIR = path.join(PUBLIC_IMAGES, 'classes');
const GUIDES_IMG_DIR = path.join(PUBLIC_IMAGES, 'guides');
const GUIDES_MD_DIR = path.join(ROOT, 'src/content/guides');
const RUNES_JSON = path.join(ROOT, 'src/data/runes.json');
const CLASSES_JSON = path.join(ROOT, 'src/data/classes.json');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const CONVERTIBLE_EXTS = new Set(['.png', '.jpg', '.jpeg']);

const args = new Set(process.argv.slice(2));
const KEEP_ORIGINALS = args.has('--keep-originals');
const DRY_RUN = args.has('--dry-run');

function normalizeKey(str) {
  return str
    .trim()
    .toLowerCase()
    .replace(/（未來視）|\(未來視\)/g, '')
    .replace(/[\s・·_+\-/]/g, '');
}

async function listFilesRecursive(dir) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await listFilesRecursive(full)));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function processCatalogAssets({
  label,
  dir,
  jsonPath,
  urlPrefix,
  maxSize,
}) {
  const records = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
  const lookup = new Map();
  for (const rec of records) {
    lookup.set(normalizeKey(rec.id), rec);
    lookup.set(normalizeKey(rec.name), rec);
    if (rec.krName) lookup.set(normalizeKey(rec.krName), rec);
  }

  let files = [];
  try {
    files = await fs.readdir(dir);
  } catch {
    return { converted: 0, linked: 0, bytesSaved: 0, total: records.length, withIcon: 0 };
  }

  let converted = 0;
  let linked = 0;
  let bytesSaved = 0;

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) continue;

    const baseName = path.basename(file, path.extname(file));
    const matched = lookup.get(normalizeKey(baseName));
    const targetSlug = matched ? matched.id : baseName;
    const srcPath = path.join(dir, file);
    const outPath = path.join(dir, `${targetSlug}.webp`);

    if (CONVERTIBLE_EXTS.has(ext) || srcPath !== outPath) {
      const origStat = await fs.stat(srcPath);
      if (!DRY_RUN) {
        const buf = await sharp(srcPath)
          .resize(maxSize, maxSize, { fit: 'cover', withoutEnlargement: true })
          .webp({ quality: 86 })
          .toBuffer();
        await fs.writeFile(outPath, buf);
        bytesSaved += Math.max(0, origStat.size - buf.length);
        if (!KEEP_ORIGINALS && srcPath !== outPath) {
          await fs.unlink(srcPath);
        }
      }
      converted++;
      console.log(`  [轉換] ${label}: ${file} → ${targetSlug}.webp`);
    }

    if (matched) {
      const publicUrl = `${urlPrefix}/${targetSlug}.webp`;
      if (matched.icon !== publicUrl) {
        matched.icon = publicUrl;
        linked++;
        console.log(`  [綁定] ${label}: ${matched.name} (${matched.id}) → ${publicUrl}`);
      }
    } else {
      console.log(`  [提醒] ${label}: 檔案 "${file}" 找不到對應 ID 或名稱，僅完成轉檔未自動綁定。`);
    }
  }

  // 清除指向已不存在本地檔案的過期 icon
  for (const rec of records) {
    if (rec.icon && rec.icon.startsWith(`${urlPrefix}/`)) {
      const checkPath = path.join(ROOT, 'public', rec.icon);
      try {
        await fs.access(checkPath);
      } catch {
        if (!DRY_RUN) delete rec.icon;
      }
    }
  }

  if (!DRY_RUN && (linked > 0 || converted > 0)) {
    await fs.writeFile(jsonPath, `${JSON.stringify(records, null, 2)}\n`, 'utf8');
  }

  const withIcon = records.filter((r) => Boolean(r.icon)).length;
  return { converted, linked, bytesSaved, total: records.length, withIcon };
}

async function processGuideScreenshots() {
  const files = await listFilesRecursive(GUIDES_IMG_DIR);
  const replacements = [];
  let converted = 0;
  let bytesSaved = 0;

  for (const srcPath of files) {
    const ext = path.extname(srcPath).toLowerCase();
    if (!CONVERTIBLE_EXTS.has(ext)) continue;

    const outPath = srcPath.slice(0, -ext.length) + '.webp';
    const relOld = '/' + path.relative(path.join(ROOT, 'public'), srcPath).replace(/\\/g, '/');
    const relNew = '/' + path.relative(path.join(ROOT, 'public'), outPath).replace(/\\/g, '/');

    const origStat = await fs.stat(srcPath);
    if (!DRY_RUN) {
      const buf = await sharp(srcPath)
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
      await fs.writeFile(outPath, buf);
      bytesSaved += Math.max(0, origStat.size - buf.length);
      if (!KEEP_ORIGINALS) {
        await fs.unlink(srcPath);
      }
    }
    replacements.push([relOld, relNew]);
    converted++;
    console.log(`  [截圖優化] ${relOld} → ${relNew}`);
  }

  // 自動更新攻略 Markdown 裡的舊副檔名連結
  if (replacements.length > 0 && !DRY_RUN) {
    const mdFiles = await listFilesRecursive(GUIDES_MD_DIR);
    for (const mdPath of mdFiles) {
      if (!mdPath.endsWith('.md')) continue;
      let content = await fs.readFile(mdPath, 'utf8');
      let changed = false;
      for (const [oldUrl, newUrl] of replacements) {
        if (content.includes(oldUrl)) {
          content = content.split(oldUrl).join(newUrl);
          changed = true;
        }
      }
      if (changed) {
        await fs.writeFile(mdPath, content, 'utf8');
        console.log(`  [更新文章路徑] ${path.relative(ROOT, mdPath)}`);
      }
    }
  }

  return { converted, bytesSaved };
}

async function main() {
  console.log(`開始掃描與優化圖片素材${DRY_RUN ? '（預覽模式 --dry-run）' : ''}...\n`);

  const runeRes = await processCatalogAssets({
    label: '符文',
    dir: RUNES_DIR,
    jsonPath: RUNES_JSON,
    urlPrefix: '/images/runes',
    maxSize: 192,
  });

  const classRes = await processCatalogAssets({
    label: '職業',
    dir: CLASSES_DIR,
    jsonPath: CLASSES_JSON,
    urlPrefix: '/images/classes',
    maxSize: 256,
  });

  const guideRes = await processGuideScreenshots();

  const totalSavedKB = Math.round((runeRes.bytesSaved + classRes.bytesSaved + guideRes.bytesSaved) / 1024);

  console.log('\n=== 素材同步摘要 ===');
  console.log(`• 符文圖示：已綁定 ${runeRes.withIcon} / ${runeRes.total}（本次轉檔 ${runeRes.converted}、新綁定 ${runeRes.linked}）`);
  console.log(`• 職業圖示：已綁定 ${classRes.withIcon} / ${classRes.total}（本次轉檔 ${classRes.converted}、新綁定 ${classRes.linked}）`);
  console.log(`• 攻略截圖：本次轉檔壓縮 ${guideRes.converted} 張`);
  console.log(`• 總計節省流量體積：約 ${totalSavedKB.toLocaleString('zh-TW')} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
