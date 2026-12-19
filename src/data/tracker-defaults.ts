export interface TrackerTaskTemplate {
  id: string;
  title: string;
  cycle: 'daily' | 'weekly';
  category: string;
  maxCount: number;
  note: string;
  priority: 'high' | 'medium' | 'low';
}

export const DEFAULT_TRACKER_TASKS: TrackerTaskTemplate[] = [
  // 每日項目（台港澳服每日 UTC+8 06:00 重置）
  {
    id: 'daily-silver-coins',
    title: '消耗銀幣（避免滿 100 溢出）',
    cycle: 'daily',
    category: '核心資源',
    maxCount: 1,
    note: '銀幣達上限即停止恢復，建議每日刷一般／深層地下城消耗並換取素材與裝備。',
    priority: 'high',
  },
  {
    id: 'daily-deep-dungeon',
    title: '深層地下城巡迴',
    cycle: 'daily',
    category: '副本',
    maxCount: 3,
    note: '每日核心裝備、符文碎片與銀幣產出，可依分身戰力選擇對應難度。',
    priority: 'high',
  },
  {
    id: 'daily-tower-of-dead',
    title: '亡靈之塔挑戰次數',
    cycle: 'daily',
    category: '副本',
    maxCount: 1,
    note: '每日 06:00 重置；注意每日上限為「成功＋失敗合計 20 次」，僅限村莊內開啟入口。',
    priority: 'medium',
  },
  {
    id: 'daily-shop-free',
    title: '商城／活動每日免費領取與簽到',
    cycle: 'daily',
    category: '福利領取',
    maxCount: 1,
    note: '包含每日免費禮包、冬季慶典簽到與活動印章確認；注意郵件領出與限時箱子到期日分開計算。',
    priority: 'high',
  },
  {
    id: 'daily-life-cooking',
    title: '生活採集與戰鬥料理補給',
    cycle: 'daily',
    category: '生活技能',
    maxCount: 1,
    note: '進高難本前吃體力料理（最高 +150% 體力）可大幅提高容錯率。',
    priority: 'medium',
  },
  {
    id: 'daily-guild-checkin',
    title: '公會簽到與捐獻',
    cycle: 'daily',
    category: '公會',
    maxCount: 1,
    note: '累積公會幣兌換實用消耗品與強化素材。',
    priority: 'low',
  },

  // 每週項目（台港澳服每週一 UTC+8 06:00 重置）
  {
    id: 'weekly-abyss-ruins',
    title: '深淵：沉沒的遺跡',
    cycle: 'weekly',
    category: '深淵三本',
    maxCount: 1,
    note: '依戰力推進入門／困難／非常困難／地獄層數，必清每週符文與核心獎勵。',
    priority: 'high',
  },
  {
    id: 'weekly-abyss-altar',
    title: '深淵：崩塌的祭壇',
    cycle: 'weekly',
    category: '深淵三本',
    maxCount: 1,
    note: '記得與公會夥伴或固定團預約，避免週日深夜趕尾班車。',
    priority: 'high',
  },
  {
    id: 'weekly-abyss-sanctum',
    title: '深淵：毀滅的殿堂',
    cycle: 'weekly',
    category: '深淵三本',
    maxCount: 1,
    note: '深淵三本皆通關後記得領取每週進度結算獎勵。',
    priority: 'high',
  },
  {
    id: 'weekly-raid-glas',
    title: '8人團隊副本：格里斯貝恩（小格）',
    cycle: 'weekly',
    category: '團隊副本',
    maxCount: 1,
    note: '避坑：入門／困難／非常困難「共用每角色每週 1 次」通關獎勵，想領高難獎勵千萬別先清入門！',
    priority: 'high',
  },
  {
    id: 'weekly-raid-succubus',
    title: '4人團隊副本：白魅魔',
    cycle: 'weekly',
    category: '團隊副本',
    maxCount: 1,
    note: '與格里斯貝恩獎勵分開計算；隊伍復活共 5 次，王房前有人摸營火可補回 5 次！',
    priority: 'high',
  },
  {
    id: 'weekly-molly-rune',
    title: '茉莉商店每週傳說符文兌換',
    cycle: 'weekly',
    category: '每週兌換',
    maxCount: 1,
    note: '每週穩定保底取得傳說品質符文與合成底材，千萬別忘記換！',
    priority: 'high',
  },
  {
    id: 'weekly-blackhole',
    title: '黑洞與每週限次討伐清完',
    cycle: 'weekly',
    category: '每週挑戰',
    maxCount: 3,
    note: '清理當週限定次數的區域討伐與黑洞事件。',
    priority: 'medium',
  },
];
