import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const serverStatusEnum = z.enum(['tw_live', 'tw_adjusted', 'kr_upcoming']);

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum(['新手入坑', '職業養成', '副本機制', '系統解析', '版本前瞻']),
    serverStatus: serverStatusEnum.default('tw_live'),
    patchNote: z.string().optional(),
    publishedAt: z.string(),
    updatedAt: z.string(),
    author: z.string().default('小白老師'),
    tags: z.array(z.string()).default([]),
    relatedVideoIds: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    readingMinutes: z.number().default(5),
    coverImage: z.string().optional(),
  }),
});

const classes = defineCollection({
  loader: file('./src/data/classes.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    krName: z.string(),
    icon: z.string().optional(),
    lineage: z.enum([
      '戰士系列',
      '弓手系列',
      '魔法師系列',
      '治癒師系列',
      '吟遊詩人系列',
      '盜賊系列',
    ]),
    role: z.string(),
    weapon: z.string(),
    armor: z.string(),
    difficulty: z.number().min(1).max(5),
    serverStatus: serverStatusEnum,
    twReleaseNote: z.string(),
    countsForThousandSwords: z.boolean().default(false),
    summary: z.string(),
    pros: z.array(z.string()),
    cons: z.array(z.string()),
    s1CoreDirection: z.string(),
    recommendedRuneIds: z.array(z.string()),
    playstyleTips: z.array(z.string()),
    relatedVideoIds: z.array(z.string()).default([]),
  }),
});

const runes = defineCollection({
  loader: file('./src/data/runes.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    krName: z.string(),
    icon: z.string().optional(),
    slot: z.enum(['weapon', 'armor', 'accessory', 'emblem']),
    rarity: z.enum(['mythic', 'legendary', 'epic', 'rare']),
    stars: z.number().default(8),
    baseStat: z.string().optional(),
    skillSlot: z.string().optional(),
    serverStatus: serverStatusEnum,
    season: z.enum(['S0', 'S1', 'S2']),
    officialEffect: z.string(),
    transcendNote: z.string().optional(),
    effect: z.string(),
    triggerNote: z.string(),
    recommendedClassIds: z.array(z.string()),
    tags: z.array(z.string()),
    source: z.string(),
  }),
});

const videos = defineCollection({
  loader: file('./src/data/videos.json'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    type: z.enum(['short', 'video', 'stream']),
    category: z.enum(['新手開荒', '深淵與團本', '改版與活動', '職業與強化', '生活與 My Home']),
    publishedAt: z.string(),
    duration: z.string(),
    summary: z.string(),
    tags: z.array(z.string()),
    relatedClassIds: z.array(z.string()).default([]),
    relatedGuideSlugs: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
  }),
});

const mml = defineCollection({
  loader: file('./src/data/mml.json'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    subtitle: z.string(),
    composer: z.string(),
    category: z.enum(['愛爾琳原創風', '古典名曲', '民謠與慶典', '輕鬆小品']),
    recommendedInstrument: z.enum(['lute', 'harp', 'piano', 'flute']),
    tempo: z.number(),
    difficulty: z.enum(['入門', '進階', '合奏推薦']),
    description: z.string(),
    tags: z.array(z.string()),
    tracks: z.object({
      melody: z.string(),
      chord1: z.string(),
      chord2: z.string(),
    }),
  }),
});

export const collections = { guides, classes, runes, videos, mml };
