import type {
  Character,
  Comment,
  Mashup,
  Skill,
  Tag,
  Track,
} from '../types';

export const STORAGE_KEYS = {
  tracks: 'music-explorer:tracks',
  comments: 'music-explorer:comments',
  activeTrackId: 'music-explorer:active-track-id',
  skills: 'music-explorer:skills',
  tags: 'music-explorer:tags',
  characters: 'music-explorer:characters',
  mashups: 'music-explorer:mashups',
  recentSearches: 'music-explorer:recent-searches',
} as const;

export type RecentSearchItem =
  | {
      type: 'track';
      trackId: string;
      label: string;
      subLabel: string;
      ts: number;
    }
  | {
      type: 'comment';
      commentId: string;
      trackId: string;
      timeSec: number;
      label: string;
      subLabel: string;
      ts: number;
    };

const RECENT_MAX = 10;

export function loadRecentSearches(): RecentSearchItem[] {
  return loadJSON<RecentSearchItem[]>(STORAGE_KEYS.recentSearches, []);
}

export function pushRecentSearch(item: RecentSearchItem): RecentSearchItem[] {
  const prev = loadRecentSearches();
  const isSame = (a: RecentSearchItem, b: RecentSearchItem) =>
    a.type === b.type &&
    (a.type === 'track'
      ? b.type === 'track' && a.trackId === b.trackId
      : b.type === 'comment' && a.commentId === b.commentId);
  const filtered = prev.filter((p) => !isSame(p, item));
  const next = [item, ...filtered].slice(0, RECENT_MAX);
  saveJSON(STORAGE_KEYS.recentSearches, next);
  return next;
}

export function removeRecentSearch(item: RecentSearchItem): RecentSearchItem[] {
  const prev = loadRecentSearches();
  const next = prev.filter((p) => {
    if (p.type !== item.type) return true;
    if (p.type === 'track' && item.type === 'track') {
      return p.trackId !== item.trackId;
    }
    if (p.type === 'comment' && item.type === 'comment') {
      return p.commentId !== item.commentId;
    }
    return true;
  });
  saveJSON(STORAGE_KEYS.recentSearches, next);
  return next;
}

export const SKILL_PALETTE = [
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#fb923c', // orange
  '#6366f1', // indigo
];

export function nextSkillColor(existingCount: number): string {
  return SKILL_PALETTE[existingCount % SKILL_PALETTE.length];
}

// Sub-tag 색상용 팔레트. 같은 skill 안에서 tag별로 자동 매핑.
export const TAG_PALETTE = [
  '#38bdf8', // sky-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#fb7185', // rose-400
  '#a78bfa', // violet-400
  '#2dd4bf', // teal-400
  '#fdba74', // orange-300
  '#818cf8', // indigo-400
  '#f472b6', // pink-400
  '#a3e635', // lime-400
];

// 한 skill 안의 tag 배열에서 특정 tagId의 색을 반환.
// 같은 skill 안에서는 인덱스 기반으로 균등 분배.
export function tagColor(tagId: string, tagsInSkill: Tag[]): string {
  const idx = tagsInSkill.findIndex((t) => t.id === tagId);
  if (idx < 0) return '#737373';
  return TAG_PALETTE[idx % TAG_PALETTE.length];
}

export type ColorMode =
  | { type: 'all' }
  | { type: 'skill'; skillId: string }
  | { type: 'tag'; tagId: string; skillId: string };

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or storage unavailable — silently ignore
  }
}

export function loadTracks(): Track[] {
  return loadJSON<Track[]>(STORAGE_KEYS.tracks, []);
}

export function loadComments(): Comment[] {
  return loadJSON<Comment[]>(STORAGE_KEYS.comments, []);
}

export function commentsForVideo(comments: Comment[], videoId: string): Comment[] {
  return comments
    .filter((c) => c.videoId === videoId)
    .sort((a, b) => a.timeSec - b.timeSec);
}

export function genId(): string {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  );
}

export function youtubeThumbnailUrl(
  videoId: string,
  quality: 'mq' | 'hq' | 'maxres' = 'mq',
): string {
  return `https://i.ytimg.com/vi/${videoId}/${quality}default.jpg`;
}

export function findSkillByName(skills: Skill[], name: string): Skill | undefined {
  const norm = name.trim().toLowerCase();
  return skills.find((s) => s.name.trim().toLowerCase() === norm);
}

export function findTagByName(
  tags: Tag[],
  skillId: string,
  name: string,
): Tag | undefined {
  const norm = name.trim().toLowerCase();
  return tags.find(
    (t) => t.skillId === skillId && t.name.trim().toLowerCase() === norm,
  );
}

export type ExportedDataV1 = {
  version: 1;
  exportedAt: string;
  data: {
    tracks: Track[];
    comments: Comment[];
    skills: Skill[];
    tags: Tag[];
    characters?: Character[];
    mashups?: Mashup[];
    activeTrackId: string | null;
  };
};

export function exportAllData(): ExportedDataV1 {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      tracks: loadJSON<Track[]>(STORAGE_KEYS.tracks, []),
      comments: loadJSON<Comment[]>(STORAGE_KEYS.comments, []),
      skills: loadJSON<Skill[]>(STORAGE_KEYS.skills, []),
      tags: loadJSON<Tag[]>(STORAGE_KEYS.tags, []),
      characters: loadJSON<Character[]>(STORAGE_KEYS.characters, []),
      mashups: loadJSON<Mashup[]>(STORAGE_KEYS.mashups, []),
      activeTrackId: loadJSON<string | null>(STORAGE_KEYS.activeTrackId, null),
    },
  };
}

export function parseImportedData(text: string): ExportedDataV1['data'] {
  const parsed = JSON.parse(text) as unknown;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as { version?: unknown }).version !== 1
  ) {
    throw new Error('지원하지 않는 백업 버전입니다');
  }
  const d = (parsed as { data?: unknown }).data as
    | Partial<ExportedDataV1['data']>
    | undefined;
  if (
    !d ||
    !Array.isArray(d.tracks) ||
    !Array.isArray(d.comments) ||
    !Array.isArray(d.skills) ||
    !Array.isArray(d.tags) ||
    !(typeof d.activeTrackId === 'string' || d.activeTrackId === null)
  ) {
    throw new Error('백업 파일 형식이 올바르지 않습니다');
  }
  return d as ExportedDataV1['data'];
}

// ============================================================
// Author 자동 매칭 (Character resolve)
// ============================================================

const TOPIC_SUFFIX = /\s*[-–—]\s*Topic$/i;
const VEVO_SUFFIX = /\s*VEVO$/i;

export function normalizeAuthorName(raw: string): string {
  let s = raw.trim();
  s = s.replace(TOPIC_SUFFIX, '').replace(VEVO_SUFFIX, '');
  return s.trim();
}

function nameKey(s: string): string {
  return s.replace(/\s+/g, '').toLocaleLowerCase();
}

export function findCharacterByNormalizedName(
  name: string,
  chars: Character[],
): Character | null {
  const key = nameKey(name);
  if (!key) return null;
  return chars.find((c) => nameKey(c.name) === key) ?? null;
}

export function findCharacterInTitle(
  title: string,
  chars: Character[],
): Character | null {
  const tKey = nameKey(title);
  if (!tKey) return null;
  // 가장 긴 이름부터 검사 (specificity)
  const sorted = [...chars].sort((a, b) => b.name.length - a.name.length);
  for (const c of sorted) {
    const k = nameKey(c.name);
    if (k.length < 2) continue;
    if (tKey.includes(k)) return c;
  }
  return null;
}

export function resolveCharacterForTrack(
  authorName: string | null,
  title: string | null,
  chars: Character[],
): { match: Character | null; normalizedName: string | null } {
  if (authorName) {
    const normalized = normalizeAuthorName(authorName);
    if (normalized) {
      const direct = findCharacterByNormalizedName(normalized, chars);
      if (direct) return { match: direct, normalizedName: null };
      if (title) {
        const inTitle = findCharacterInTitle(title, chars);
        if (inTitle) return { match: inTitle, normalizedName: null };
      }
      return { match: null, normalizedName: normalized };
    }
  }
  // author 없거나 정규화 후 빈 문자열 → 제목에서만 검색
  if (title) {
    const inTitle = findCharacterInTitle(title, chars);
    if (inTitle) return { match: inTitle, normalizedName: null };
  }
  return { match: null, normalizedName: null };
}
