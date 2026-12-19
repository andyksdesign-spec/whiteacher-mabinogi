import { useMemo, useState } from 'react';
import {
  Calculator,
  Gem,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { EVIDENCE_LEVEL_META } from '../config/site';

interface MaterialRow {
  id: string;
  name: string;
  qty: number;
  unitCost: number;
}

/**
 * 計算「9/9 新配方」可合成的星光稜晶數與材料瓶頸
 * 規則（台服 9/9 官方實裝）：
 *   左半擇一：3 種不同色粗糙色石各 1 顆，或 粗糙三重石英 ×1
 *   右半擇一：粗糙黑曜石 ×1 ＋ 粗糙鑽石 ×1，或 粗糙暗光石 ×1
 * 演算法：對 5 色石以最大三色配對貪婪法求「可湊出幾組 3 種不同色石」，再加舊三重石英即為左半組數；
 *         右半組數為 min(黑曜石, 鑽石) + 舊暗光石；可合數 = min(左半組數, 右半組數)。
 */
function maxDistinctTriples(colors: number[]): number {
  const arr = colors.map((n) => Math.max(0, Math.floor(n || 0)));
  let triples = 0;
  while (true) {
    arr.sort((a, b) => b - a);
    if (arr[2] <= 0) break;
    arr[0] -= 1;
    arr[1] -= 1;
    arr[2] -= 1;
    triples += 1;
  }
  return triples;
}

function solveStarlightStage(input: {
  colors: number[];
  triQuartz: number;
  obsidian: number;
  diamond: number;
  darkLight: number;
}) {
  const colorTriples = maxDistinctTriples(input.colors);
  const leftGroups = colorTriples + Math.max(0, Math.floor(input.triQuartz || 0));
  const obDiPairs = Math.min(
    Math.max(0, Math.floor(input.obsidian || 0)),
    Math.max(0, Math.floor(input.diamond || 0))
  );
  const rightGroups = obDiPairs + Math.max(0, Math.floor(input.darkLight || 0));
  const craftable = Math.min(leftGroups, rightGroups);

  let bottleneck = '左右材料均衡，可直接合成！';
  if (craftable === 0 && leftGroups === 0 && rightGroups === 0) {
    bottleneck = '尚未填入足夠材料（需左半三色石／三重石英 ＋ 右半黑曜＋鑽石／暗光石）';
  } else if (leftGroups < rightGroups) {
    const activeColors = input.colors.filter((c) => c > 0).length;
    bottleneck =
      activeColors < 3
        ? `卡在「左半（三色石）」：目前僅有 ${activeColors} 種顏色，至少需 3 種不同色粗糙石`
        : `卡在「左半（三色石組數）」：左半僅能湊 ${leftGroups} 組，右半已有 ${rightGroups} 組`;
  } else if (rightGroups < leftGroups) {
    const ob = Math.max(0, Math.floor(input.obsidian || 0));
    const di = Math.max(0, Math.floor(input.diamond || 0));
    if (ob < di) {
      bottleneck = `卡在「右半（黑曜石不足）」：黑曜石比鑽石少 ${di - ob} 顆`;
    } else if (di < ob) {
      bottleneck = `卡在「右半（鑽石不足）」：鑽石比黑曜石少 ${ob - di} 顆`;
    } else {
      bottleneck = `卡在「右半（黑曜＋鑽石／暗光石）」：右半僅 ${rightGroups} 組，左半已有 ${leftGroups} 組`;
    }
  }

  return { colorTriples, leftGroups, obDiPairs, rightGroups, craftable, bottleneck };
}

export default function ToolsHubApp() {
  const [activeTab, setActiveTab] = useState<'market' | 'gems'>('market');

  // === 交易所實收與製作損益計算器 ===
  const [unitPrice, setUnitPrice] = useState(10000);
  const [quantity, setQuantity] = useState(1);
  const [feeRate, setFeeRate] = useState(15);
  const [deposit, setDeposit] = useState(500);
  const [targetMargin, setTargetMargin] = useState(20);
  const [materials, setMaterials] = useState<MaterialRow[]>([
    { id: 'mat-1', name: '主要製作素材 A', qty: 10, unitCost: 450 },
    { id: 'mat-2', name: '輔助素材 B', qty: 5, unitCost: 300 },
  ]);

  const marketCalc = useMemo(() => {
    const safePrice = Math.max(0, unitPrice || 0);
    const safeQty = Math.max(1, Math.floor(quantity || 1));
    const safeFee = Math.max(0, Math.min(99, feeRate || 0)) / 100;
    const safeDeposit = Math.max(0, deposit || 0);
    const safeMargin = Math.max(0, targetMargin || 0) / 100;

    const grossTotal = safePrice * safeQty;
    const estFee = grossTotal * safeFee;
    const netReceived = grossTotal - estFee;

    const totalMaterialCost = materials.reduce(
      (sum, m) => sum + Math.max(0, m.qty || 0) * Math.max(0, m.unitCost || 0),
      0
    );

    const netProfit = netReceived - totalMaterialCost;
    const profitIfCancelled = -safeDeposit - totalMaterialCost;
    const breakEvenPerUnit =
      totalMaterialCost > 0 ? totalMaterialCost / safeQty / (1 - safeFee) : 0;
    const targetPricePerUnit =
      totalMaterialCost > 0
        ? (totalMaterialCost * (1 + safeMargin)) / safeQty / (1 - safeFee)
        : 0;

    return {
      grossTotal,
      estFee,
      netReceived,
      totalMaterialCost,
      netProfit,
      profitIfCancelled,
      breakEvenPerUnit,
      targetPricePerUnit,
      safeDeposit,
    };
  }, [unitPrice, quantity, feeRate, deposit, targetMargin, materials]);

  const addMaterialRow = () => {
    setMaterials((prev) => [
      ...prev,
      { id: `mat-${Date.now()}`, name: `素材 ${prev.length + 1}`, qty: 1, unitCost: 0 },
    ]);
  };

  // === 寶石鍊金術計算器（9/9 新配方：直接合星光稜晶 / 星光稜晶 S） ===
  const [sColors, setSColors] = useState([6, 5, 4, 2, 1]);
  const [sTriQuartz, setSTriQuartz] = useState(0);
  const [sObsidian, setSObsidian] = useState(4);
  const [sDiamond, setSDiamond] = useState(5);
  const [sDarkLight, setSDarkLight] = useState(1);

  const [bColors, setBColors] = useState([3, 3, 2, 0, 0]);
  const [bTriQuartz, setBTriQuartz] = useState(1);
  const [bObsidian, setBObsidian] = useState(2);
  const [bDiamond, setBDiamond] = useState(2);
  const [bDarkLight, setBDarkLight] = useState(0);

  const starlightS = useMemo(
    () =>
      solveStarlightStage({
        colors: sColors,
        triQuartz: sTriQuartz,
        obsidian: sObsidian,
        diamond: sDiamond,
        darkLight: sDarkLight,
      }),
    [sColors, sTriQuartz, sObsidian, sDiamond, sDarkLight]
  );

  const starlightBase = useMemo(
    () =>
      solveStarlightStage({
        colors: bColors,
        triQuartz: bTriQuartz,
        obsidian: bObsidian,
        diamond: bDiamond,
        darkLight: bDarkLight,
      }),
    [bColors, bTriQuartz, bObsidian, bDiamond, bDarkLight]
  );

  const fmt = (n: number) => Math.round(n).toLocaleString('zh-TW');

  return (
    <div className="space-y-6">
      {/* 工具切換列 */}
      <div className="chronicle-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-2">
          <button
            id="tool-tab-market"
            type="button"
            onClick={() => setActiveTab('market')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'market'
                ? 'bg-[var(--brand-emerald)] text-[#fffdf8] dark:text-[#0e1612]'
                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Calculator className="h-4 w-4" /> 交易所實收與損益計算器
          </button>
          <button
            id="tool-tab-gems"
            type="button"
            onClick={() => setActiveTab('gems')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'gems'
                ? 'bg-[var(--brand-gold)] text-[#fffdf8] dark:text-[#0e1612]'
                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Gem className="h-4 w-4" /> 寶石鍊金術計算器（9/9 星光稜晶新配方）
          </button>
        </div>

        <span className="text-xs text-[var(--ink-muted)]">
          所有計算僅在瀏覽器本地執行，不上傳任何背包資料
        </span>
      </div>

      {activeTab === 'market' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 左側輸入區 */}
          <div className="space-y-5 lg:col-span-7">
            <section className="chronicle-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[var(--ink-primary)]">上架條件設定</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${EVIDENCE_LEVEL_META.checking.badgeStyle}`}>
                  手續費預設 15%（可照遊戲預覽覆蓋）
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="mkt-price" className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    預計每件售價
                  </label>
                  <input
                    id="mkt-price"
                    type="number"
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="mkt-qty" className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    上架數量
                  </label>
                  <input
                    id="mkt-qty"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="mkt-fee" className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    交易所手續費率（%）
                  </label>
                  <input
                    id="mkt-fee"
                    type="number"
                    min={0}
                    max={99}
                    step={0.5}
                    value={feeRate}
                    onChange={(e) => setFeeRate(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="mkt-deposit" className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    登錄保證金／登錄費
                  </label>
                  <input
                    id="mkt-deposit"
                    type="number"
                    min={0}
                    value={deposit}
                    onChange={(e) => setDeposit(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="mkt-margin" className="block text-xs font-semibold text-[var(--ink-secondary)]">
                  目標淨利率（%，以材料成本為基準）
                </label>
                <input
                  id="mkt-margin"
                  type="number"
                  min={0}
                  value={targetMargin}
                  onChange={(e) => setTargetMargin(Number(e.target.value))}
                  className="mt-1.5 w-full max-w-[200px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--brand-emerald)] focus:outline-none"
                />
              </div>
            </section>

            {/* 材料成本清單 */}
            <section className="chronicle-card p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                    整批材料成本明細
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    自採材料建議填入「若直接賣出扣手續費後的實收價」作為機會成本，才不會高估利潤。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addMaterialRow}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> 新增材料
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {materials.map((m) => (
                  <div
                    key={m.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl bg-[var(--bg-subtle)] p-2.5"
                  >
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) =>
                        setMaterials((prev) =>
                          prev.map((row) => (row.id === m.id ? { ...row, name: e.target.value } : row))
                        )
                      }
                      placeholder="材料名稱"
                      className="col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={m.qty}
                      onChange={(e) =>
                        setMaterials((prev) =>
                          prev.map((row) =>
                            row.id === m.id ? { ...row, qty: Number(e.target.value) } : row
                          )
                        )
                      }
                      aria-label="數量"
                      placeholder="數量"
                      className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={m.unitCost}
                      onChange={(e) =>
                        setMaterials((prev) =>
                          prev.map((row) =>
                            row.id === m.id ? { ...row, unitCost: Number(e.target.value) } : row
                          )
                        )
                      }
                      aria-label="單價"
                      placeholder="單價"
                      className="col-span-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right font-mono text-xs text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setMaterials((prev) => prev.filter((row) => row.id !== m.id))}
                      aria-label="移除此材料"
                      className="col-span-1 flex cursor-pointer justify-center text-[var(--ink-muted)] hover:text-[var(--brand-crimson)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 交易防損規則邊界 */}
            <section className="chronicle-panel p-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                <AlertTriangle className="h-4 w-4 text-[var(--brand-gold)]" />
                上架前 3 大防虧檢查（含資料等級邊界）
              </h3>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  • <strong>已鑑定裝備不可交易（韓服官方規則・台服請確認標記）</strong>：未鑑定顯示可交易的裝備，一旦鑑定就會失去交易資格。
                </li>
                <li>
                  • <strong>別為了改價頻繁提前取消上架</strong>：整批售出或到期會退還登錄保證金，但<strong>期限前自行取消不退</strong>；有時等自然到期反而更省。
                </li>
                <li>
                  • <strong>實際扣費以遊戲結算預覽為準</strong>：15% 屬韓服玩家實測參考值，台服小數捨入與最終費率請以遊戲內上架預覽畫面為主。
                </li>
              </ul>
            </section>
          </div>

          {/* 右側即時試算結果 */}
          <aside className="lg:col-span-5">
            <div className="chronicle-card sticky top-20 space-y-4 p-5">
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">即時試算結果</h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="chronicle-panel p-3.5">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">成交總額</span>
                  <p className="mt-1 font-mono text-lg font-bold text-[var(--ink-primary)]">
                    {fmt(marketCalc.grossTotal)}
                  </p>
                </div>
                <div className="chronicle-panel p-3.5">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    預估手續費 ({feeRate}%)
                  </span>
                  <p className="mt-1 font-mono text-lg font-bold text-[var(--brand-crimson)]">
                    -{fmt(marketCalc.estFee)}
                  </p>
                </div>
                <div className="chronicle-panel p-3.5">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    預估實收（不含退還保證金）
                  </span>
                  <p className="mt-1 font-mono text-lg font-bold text-[var(--brand-emerald)]">
                    {fmt(marketCalc.netReceived)}
                  </p>
                </div>
                <div className="chronicle-panel p-3.5">
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    整批材料成本
                  </span>
                  <p className="mt-1 font-mono text-lg font-bold text-[var(--ink-primary)]">
                    {fmt(marketCalc.totalMaterialCost)}
                  </p>
                </div>
              </div>

              {/* 淨利大卡片 */}
              <div
                className={`rounded-xl border p-4 ${
                  marketCalc.netProfit >= 0
                    ? 'border-[var(--brand-emerald)]/35 bg-[var(--brand-emerald-soft)]'
                    : 'border-[var(--brand-crimson)]/35 bg-[var(--brand-crimson-soft)]'
                }`}
              >
                <span className="text-xs font-bold text-[var(--ink-primary)]">
                  預估製作淨損益（全數售出時）
                </span>
                <p
                  className={`mt-1 font-mono text-3xl font-black ${
                    marketCalc.netProfit >= 0
                      ? 'text-[var(--brand-emerald)]'
                      : 'text-[var(--brand-crimson)]'
                  }`}
                >
                  {marketCalc.netProfit >= 0 ? '+' : ''}
                  {fmt(marketCalc.netProfit)}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <div>
                    <span className="block text-[var(--ink-muted)]">每件損益平衡售價</span>
                    <strong className="font-mono text-sm text-[var(--ink-primary)]">
                      {fmt(marketCalc.breakEvenPerUnit)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[var(--ink-muted)]">
                      目標利潤 {targetMargin}% 售價
                    </span>
                    <strong className="font-mono text-sm text-[var(--brand-gold)]">
                      {fmt(marketCalc.targetPricePerUnit)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* 保證金三情境對照 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <h3 className="text-xs font-bold text-[var(--ink-primary)]">
                  同筆上架三種情境（登錄保證金處理）
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs text-[var(--ink-secondary)]">
                  <li className="flex justify-between gap-2">
                    <span>① 整批全數售出（退保證金）</span>
                    <strong className="font-mono text-[var(--brand-emerald)]">
                      {marketCalc.netProfit >= 0 ? '+' : ''}
                      {fmt(marketCalc.netProfit)}
                    </strong>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>② 掛到自然到期（退保證金，留商品）</span>
                    <strong className="font-mono text-[var(--ink-primary)]">保證金 0 損失</strong>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>③ 期限前自行取消（沒收保證金）</span>
                    <strong className="font-mono text-[var(--brand-crimson)]">
                      -{fmt(marketCalc.safeDeposit)} 保證金
                    </strong>
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* === 寶石鍊金術計算器（9/9 新配方：直接合星光稜晶） === */
        <div className="space-y-6">
          <div className="chronicle-panel flex flex-col gap-2 p-4 text-xs leading-relaxed text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-emerald)]" />
              <p>
                <strong className="text-[var(--ink-primary)]">台服 9/9 官方新配方已校正：</strong>
                不必再先合三重石英或暗光石！現在只要「左半：3 種不同色粗糙石（或舊三重石英）」＋「右半：黑曜石＋鑽石各 1（或舊暗光石）」即可直合<strong>粗糙的星光稜晶／星光稜晶 S</strong>。
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${EVIDENCE_LEVEL_META.official.badgeStyle}`}>
              台服官方 9/9 確認
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 粗糙 S 階（現行主路徑） */}
            <section className="chronicle-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[var(--brand-gold)]">現行主流路徑</span>
                  <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                    粗糙的星光稜晶 S 計算
                  </h2>
                </div>
                <div className="rounded-xl bg-[var(--brand-gold-soft)] px-4 py-2 text-right">
                  <span className="block text-[10px] font-bold text-[var(--brand-gold)]">可合成數量</span>
                  <span id="gem-s-craftable" className="font-mono text-2xl font-black text-[var(--brand-gold)]">
                    {starlightS.craftable} 顆
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-bold text-[var(--ink-secondary)]">
                  左半材料：五色粗糙色石 S（每 3 種不同色湊 1 組）＋舊三重石英 S
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {sColors.map((val, idx) => (
                    <label key={idx} className="block text-[11px] text-[var(--ink-muted)]">
                      色石 S #{idx + 1}
                      <input
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) => {
                          const next = [...sColors];
                          next[idx] = Math.max(0, Number(e.target.value) || 0);
                          setSColors(next);
                        }}
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                      />
                    </label>
                  ))}
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    舊三重 S
                    <input
                      type="number"
                      min={0}
                      value={sTriQuartz}
                      onChange={(e) => setSTriQuartz(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-bold text-[var(--ink-secondary)]">
                  右半材料：粗糙黑曜石 S ＋ 粗糙鑽石 S（或舊暗光石 S）
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2.5">
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    粗糙黑曜石 S
                    <input
                      type="number"
                      min={0}
                      value={sObsidian}
                      onChange={(e) => setSObsidian(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    粗糙鑽石 S
                    <input
                      type="number"
                      min={0}
                      value={sDiamond}
                      onChange={(e) => setSDiamond(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    舊暗光石 S
                    <input
                      type="number"
                      min={0}
                      value={sDarkLight}
                      onChange={(e) => setSDarkLight(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3.5 text-xs">
                <div className="flex justify-between font-mono text-[var(--ink-secondary)]">
                  <span>左半可湊組數：{starlightS.leftGroups} 組</span>
                  <span>右半可湊組數：{starlightS.rightGroups} 組</span>
                </div>
                <p className="mt-2 font-semibold text-[var(--ink-primary)]">
                  瓶頸診斷：{starlightS.bottleneck}
                </p>
              </div>
            </section>

            {/* 粗糙階（舊庫存消化） */}
            <section className="chronicle-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[var(--brand-emerald)]">一般粗糙階</span>
                  <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                    粗糙的星光稜晶 計算
                  </h2>
                </div>
                <div className="rounded-xl bg-[var(--brand-emerald-soft)] px-4 py-2 text-right">
                  <span className="block text-[10px] font-bold text-[var(--brand-emerald)]">可合成數量</span>
                  <span className="font-mono text-2xl font-black text-[var(--brand-emerald)]">
                    {starlightBase.craftable} 顆
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-bold text-[var(--ink-secondary)]">
                  左半材料：五色粗糙色石 ＋ 舊粗糙三重石英
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {bColors.map((val, idx) => (
                    <label key={idx} className="block text-[11px] text-[var(--ink-muted)]">
                      色石 #{idx + 1}
                      <input
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) => {
                          const next = [...bColors];
                          next[idx] = Math.max(0, Number(e.target.value) || 0);
                          setBColors(next);
                        }}
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                      />
                    </label>
                  ))}
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    舊三重
                    <input
                      type="number"
                      min={0}
                      value={bTriQuartz}
                      onChange={(e) => setBTriQuartz(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-xs font-bold text-[var(--ink-secondary)]">
                  右半材料：粗糙黑曜石 ＋ 粗糙鑽石（或舊粗糙暗光石）
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2.5">
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    粗糙黑曜石
                    <input
                      type="number"
                      min={0}
                      value={bObsidian}
                      onChange={(e) => setBObsidian(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    粗糙鑽石
                    <input
                      type="number"
                      min={0}
                      value={bDiamond}
                      onChange={(e) => setBDiamond(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--ink-muted)]">
                    舊暗光石
                    <input
                      type="number"
                      min={0}
                      value={bDarkLight}
                      onChange={(e) => setBDarkLight(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-center font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3.5 text-xs">
                <div className="flex justify-between font-mono text-[var(--ink-secondary)]">
                  <span>左半可湊組數：{starlightBase.leftGroups} 組</span>
                  <span>右半可湊組數：{starlightBase.rightGroups} 組</span>
                </div>
                <p className="mt-2 font-semibold text-[var(--ink-primary)]">
                  瓶頸診斷：{starlightBase.bottleneck}
                </p>
              </div>
            </section>
          </div>

          {/* 3 洞裝備與轉換防損提醒 */}
          <div className="chronicle-card p-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--brand-emerald)]" />
              3 洞裝備性能改善與舊石轉換防損檢查
            </h3>
            <ul className="mt-2.5 space-y-1.5">
              <li>
                • <strong>舊有菁英以上非星光寶石</strong>：9/9 後不能選作鍊金材料，請使用道具卡「轉換」或背包詳細整理批次換回粗糙／粗糙 S 與金幣。
              </li>
              <li>
                • <strong>3 洞裝備性能改善安全步驟</strong>：先截圖原裝備 → 打開結果預覽 → 逐項核對洞數、強化值、交易與綁定狀態，預覽有任何疑問立刻按取消，切勿直接拿高強化主裝當測試品。
              </li>
              <li>
                • <strong>資料邊界</strong>：本計算器只計算新配方最低材料量與瓶頸，不臆測未公開的標籤機率。
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
