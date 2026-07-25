import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Character, Comment, Track } from '../types';
import { formatTime } from '../lib/format';
import {
  loadRecentSearches,
  pushRecentSearch,
  removeRecentSearch,
  youtubeThumbnailUrl,
  type RecentSearchItem,
} from '../lib/storage';

type Props = {
  open: boolean;
  onClose: () => void;
  tracks: Track[];
  comments: Comment[];
  characters: Character[];
  onSelectTrack: (trackId: string) => void;
  onPlayComment: (trackId: string, timeSec: number) => void;
};

const TRACK_RESULT_LIMIT = 5;
const COMMENT_RESULT_LIMIT = 10;

function normalize(s: string): string {
  return s.normalize('NFC').toLocaleLowerCase();
}

export default function SearchModal({
  open,
  onClose,
  tracks,
  comments,
  characters,
  onSelectTrack,
  onPlayComment,
}: Props) {
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<RecentSearchItem[]>([]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(
    null,
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  function closeMenu() {
    setMenuOpenId(null);
    setMenuPos(null);
  }

  useEffect(() => {
    if (!menuOpenId) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-recent-menu]')) {
        closeMenu();
      }
    }
    function onScroll() {
      closeMenu();
    }
    document.addEventListener('mousedown', onDocMouseDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menuOpenId]);

  function handleDeleteRecent(item: RecentSearchItem) {
    setRecents(removeRecentSearch(item));
  }

  useEffect(() => {
    if (open) {
      setQuery('');
      setRecents(loadRecentSearches());
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const trackById = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of tracks) map.set(t.id, t);
    return map;
  }, [tracks]);

  const trackByVideoId = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of tracks) map.set(t.videoId, t);
    return map;
  }, [tracks]);

  const commentById = useMemo(() => {
    const map = new Map<string, Comment>();
    for (const c of comments) map.set(c.id, c);
    return map;
  }, [comments]);

  // character name으로도 검색 — name에 query 매치되는 character들의 트랙도 결과에 포함
  const characterById = useMemo(() => {
    const m = new Map<string, Character>();
    for (const c of characters) m.set(c.id, c);
    return m;
  }, [characters]);

  const trackResults = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return tracks
      .filter((t) => {
        if (normalize(t.title).includes(q)) return true;
        if (normalize(t.videoId).includes(q)) return true;
        if (t.characterId) {
          const ch = characterById.get(t.characterId);
          if (ch && normalize(ch.name).includes(q)) return true;
        }
        return false;
      })
      .slice(0, TRACK_RESULT_LIMIT);
  }, [query, tracks, characterById]);

  const commentResults = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return comments
      .filter((c) => normalize(c.text).includes(q))
      .slice(0, COMMENT_RESULT_LIMIT);
  }, [query, comments]);

  // 최근 항목 중 현재 트랙·코멘트에 존재하는 것만 표시
  const visibleRecents = useMemo(() => {
    return recents.filter((r) => {
      if (r.type === 'track') return trackById.has(r.trackId);
      return commentById.has(r.commentId);
    });
  }, [recents, trackById, commentById]);

  function handleSelectTrack(track: Track) {
    setRecents(
      pushRecentSearch({
        type: 'track',
        trackId: track.id,
        label: track.title,
        subLabel: track.videoId,
        ts: Date.now(),
      }),
    );
    onSelectTrack(track.id);
    onClose();
  }

  function handleSelectComment(comment: Comment) {
    const track = trackByVideoId.get(comment.videoId);
    if (!track) return;
    setRecents(
      pushRecentSearch({
        type: 'comment',
        commentId: comment.id,
        trackId: track.id,
        timeSec: comment.timeSec,
        label: comment.text,
        subLabel: `${track.title} · ${formatTime(comment.timeSec)}`,
        ts: Date.now(),
      }),
    );
    onPlayComment(track.id, comment.timeSec);
    onClose();
  }

  function handleSelectRecent(item: RecentSearchItem) {
    if (item.type === 'track') {
      const t = trackById.get(item.trackId);
      if (t) handleSelectTrack(t);
    } else {
      const c = commentById.get(item.commentId);
      if (c) handleSelectComment(c);
    }
  }

  if (!open) return null;

  const showRecents = query.trim() === '';
  const hasResults = trackResults.length > 0 || commentResults.length > 0;

  return (
    <div className="absolute inset-0 z-40 bg-neutral-50/95 dark:bg-neutral-950/95 backdrop-blur-sm overflow-y-auto">
      <div className="max-w-2xl mx-auto px-8 pt-16 pb-12">
        <h1
          className="text-3xl font-medium text-neutral-900 dark:text-neutral-100 mb-6"
          style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
        >
          검색
        </h1>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 pointer-events-none">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="트랙·코멘트 검색"
            className="w-full pl-11 pr-4 py-3 text-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-full text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-400 dark:focus:border-neutral-500 transition-colors"
          />
        </div>

        <div className="mt-6">
          {showRecents ? (
            visibleRecents.length > 0 ? (
              <>
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2 px-2">
                  최근
                </div>
                <ul className="flex flex-col">
                  {visibleRecents.map((r) => {
                    const key = `${r.type}:${r.type === 'track' ? r.trackId : r.commentId}`;
                    return (
                      <li
                        key={key}
                        className="group flex items-center gap-2 pr-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectRecent(r)}
                          className="flex items-center gap-3 flex-1 min-w-0 px-2 py-2 text-left"
                        >
                          <RecentRowIcon type={r.type} />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-neutral-900 dark:text-neutral-100 truncate">
                              {r.label}
                            </div>
                            <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                              {r.subLabel}
                            </div>
                          </div>
                        </button>
                        <div
                          data-recent-menu
                          className={`relative shrink-0 ${
                            menuOpenId === key
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (menuOpenId === key) {
                                closeMenu();
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              setMenuPos({
                                top: rect.bottom + 4,
                                right: window.innerWidth - rect.right,
                              });
                              setMenuOpenId(key);
                            }}
                            aria-label="메뉴"
                            title="메뉴"
                            className="w-7 h-7 flex items-center justify-center rounded-md text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <circle cx="12" cy="5" r="1.6" />
                              <circle cx="12" cy="12" r="1.6" />
                              <circle cx="12" cy="19" r="1.6" />
                            </svg>
                          </button>
                          {menuOpenId === key &&
                            menuPos &&
                            createPortal(
                              <div
                                data-recent-menu
                                style={{
                                  position: 'fixed',
                                  top: menuPos.top,
                                  right: menuPos.right,
                                }}
                                className="z-50 inline-flex flex-col overflow-hidden bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-lg dark:shadow-black/40"
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    closeMenu();
                                    handleDeleteRecent(r);
                                  }}
                                  className="px-5 py-2 text-left text-xs whitespace-nowrap text-neutral-700 dark:text-neutral-200 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                                >
                                  삭제
                                </button>
                              </div>,
                              document.body,
                            )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <div className="text-center text-sm text-neutral-400 dark:text-neutral-500 py-12">
                검색어를 입력해 트랙·코멘트를 찾아보세요
              </div>
            )
          ) : !hasResults ? (
            <div className="text-center text-sm text-neutral-400 dark:text-neutral-500 py-12">
              일치하는 결과가 없어요
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {trackResults.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2 px-2">
                    트랙
                  </div>
                  <ul className="flex flex-col">
                    {trackResults.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectTrack(t)}
                          className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-left"
                        >
                          <img
                            src={youtubeThumbnailUrl(t.videoId)}
                            alt=""
                            loading="lazy"
                            className="w-10 h-10 rounded-md object-cover bg-neutral-100 dark:bg-neutral-800 shrink-0 border border-neutral-200 dark:border-neutral-700"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.visibility =
                                'hidden';
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-neutral-900 dark:text-neutral-100 truncate">
                              {t.title}
                            </div>
                            <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                              {t.videoId}
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {commentResults.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2 px-2">
                    코멘트
                  </div>
                  <ul className="flex flex-col">
                    {commentResults.map((c) => {
                      const parent = trackByVideoId.get(c.videoId);
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectComment(c)}
                            className="w-full flex items-start gap-3 px-2 py-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors text-left"
                          >
                            <span className="shrink-0 text-xs font-mono tabular-nums text-neutral-900 dark:text-white pt-0.5">
                              {formatTime(c.timeSec)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm text-neutral-900 dark:text-neutral-100 line-clamp-2">
                                {c.text}
                              </div>
                              {parent && (
                                <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                  {parent.title}
                                </div>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RecentRowIcon({ type }: { type: 'track' | 'comment' }) {
  return (
    <span className="w-10 h-10 shrink-0 flex items-center justify-center rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
      {type === 'track' ? (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )}
    </span>
  );
}
