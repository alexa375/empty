import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Track } from '../types';
import { parseVideoId } from '../lib/youtube';
import { useTheme } from '../hooks/useTheme';

type Props = {
  tracks: Track[];
  activeTrackId: string | null;
  onSelect: (trackId: string) => void;
  onAdd: (videoId: string) => void;
  onDelete: (trackId: string) => void;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  searchOpen: boolean;
};

const SunIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

const MoonIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const SkillsIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);

const SearchIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const CharactersIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const MashupIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="12" r="6" />
    <circle cx="15" cy="12" r="6" />
  </svg>
);

const ExpandIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <path d="m14 9 3 3-3 3" />
  </svg>
);

const TRANSITION_MS = 300;

export default function Sidebar({
  tracks,
  activeTrackId,
  onSelect,
  onAdd,
  onDelete,
  onOpenSearch,
  onCloseSearch,
  searchOpen,
}: Props) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [trackMenuOpenId, setTrackMenuOpenId] = useState<string | null>(null);
  const [trackMenuPos, setTrackMenuPos] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const onSkillsRoute = location.pathname.startsWith('/skills');
  const skillsIconActive = onSkillsRoute && !searchOpen;
  const onCharactersRoute = location.pathname.startsWith('/characters');
  const charactersIconActive = onCharactersRoute && !searchOpen;
  const onMashupsRoute = location.pathname.startsWith('/mashups');
  const mashupsIconActive = onMashupsRoute && !searchOpen;
  const onPlayerRoute = location.pathname === '/';

  function closeTrackMenu() {
    setTrackMenuOpenId(null);
    setTrackMenuPos(null);
  }

  useEffect(() => {
    if (!trackMenuOpenId) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-track-menu]')) {
        closeTrackMenu();
      }
    }
    function onScroll() {
      closeTrackMenu();
    }
    document.addEventListener('mousedown', onDocMouseDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [trackMenuOpenId]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const videoId = parseVideoId(url);
    if (!videoId) {
      setError('유효한 YouTube URL이 아닙니다');
      return;
    }
    onAdd(videoId);
    setUrl('');
    setError(null);
  }

  return (
    <aside
      className={`relative shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 h-full overflow-hidden transition-[width] ease-in-out ${
        collapsed ? 'w-14' : 'w-72'
      }`}
      style={{ transitionDuration: `${TRANSITION_MS}ms` }}
    >
      {/* Collapsed layer — fixed-width icon column anchored to the left.
          Always rendered at w-14 so it never reflows during the width
          animation; opacity crossfades with the expanded layer. */}
      <div
        className={`absolute inset-y-0 left-0 w-14 flex flex-col items-center py-3 gap-1 transition-opacity ease-in-out ${
          collapsed ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
        aria-hidden={!collapsed}
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="사이드바 펼치기"
          title="펼치기"
          className="w-12 h-12 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <ExpandIcon size={21} />
        </button>
        <button
          type="button"
          onClick={searchOpen ? onCloseSearch : onOpenSearch}
          aria-label="검색"
          title="검색"
          className={`w-12 h-12 flex items-center justify-center rounded-md transition-colors ${
            searchOpen
              ? 'text-neutral-900 dark:text-white'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <SearchIcon size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            onCloseSearch();
            navigate(skillsIconActive ? '/' : '/skills');
          }}
          aria-label={skillsIconActive ? '메인으로' : 'Skills 페이지'}
          title={skillsIconActive ? '메인으로' : 'Skills'}
          className={`w-12 h-12 flex items-center justify-center rounded-md transition-colors ${
            skillsIconActive
              ? 'text-neutral-900 dark:text-white'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <SkillsIcon size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            onCloseSearch();
            navigate(charactersIconActive ? '/' : '/characters');
          }}
          aria-label={charactersIconActive ? '메인으로' : 'Characters 페이지'}
          title={charactersIconActive ? '메인으로' : 'Characters'}
          className={`w-12 h-12 flex items-center justify-center rounded-md transition-colors ${
            charactersIconActive
              ? 'text-neutral-900 dark:text-white'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <CharactersIcon size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            onCloseSearch();
            navigate(mashupsIconActive ? '/' : '/mashups');
          }}
          aria-label={mashupsIconActive ? '메인으로' : 'Mashup 페이지'}
          title={mashupsIconActive ? '메인으로' : 'Mashup'}
          className={`w-12 h-12 flex items-center justify-center rounded-md transition-colors ${
            mashupsIconActive
              ? 'text-neutral-900 dark:text-white'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <MashupIcon size={20} />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          title={theme === 'dark' ? '라이트' : '다크'}
          className="w-12 h-12 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
        </button>
      </div>

      {/* Expanded layer — fixed at w-72 so the layout never reflows while the
          aside transitions. The aside's overflow-hidden clips it during the
          collapsed state; opacity simply fades it in/out. */}
      <div
        className={`absolute inset-y-0 left-0 w-72 flex flex-col transition-opacity ease-in-out ${
          collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
        aria-hidden={collapsed}
      >
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-2">
          <div className="min-w-0 text-left flex-1">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="사이드바 접기"
              aria-label="사이드바 접기"
              className="inline-block text-2xl font-medium text-neutral-500 dark:text-neutral-400 tracking-tight whitespace-nowrap hover:text-neutral-900 dark:hover:text-white transition-colors"
              style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
            >
              archive
            </button>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={searchOpen ? onCloseSearch : onOpenSearch}
              aria-label="검색"
              title="검색"
              className={`w-9 h-9 flex items-center justify-center rounded-md transition-colors ${
                searchOpen
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <SearchIcon size={20} />
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="w-9 h-9 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
          </div>
        </div>

        <form onSubmit={handleAdd} className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-col gap-2">
          <div className="flex items-center">
            <input
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              placeholder="YouTube URL 붙여넣기"
              className="flex-1 min-w-0 px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400"
            />
            <button
              type="submit"
              disabled={!url.trim()}
              aria-label="추가"
              title="추가 (Enter)"
              className={`shrink-0 h-8 flex items-center justify-center rounded-md overflow-hidden text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-[width,margin-left,opacity] duration-200 ease-out ${
                url.trim()
                  ? 'w-8 ml-1.5 opacity-100'
                  : 'w-0 ml-0 opacity-0 pointer-events-none'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
          {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}
        </form>

        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => {
              onCloseSearch();
              navigate(skillsIconActive ? '/' : '/skills');
            }}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
              skillsIconActive
                ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <SkillsIcon size={18} />
              <span
                className="text-sm font-medium"
                style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
              >
                Skills
              </span>
            </div>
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
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseSearch();
              navigate(charactersIconActive ? '/' : '/characters');
            }}
            className={`mt-1 w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
              charactersIconActive
                ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <CharactersIcon size={18} />
              <span
                className="text-sm font-medium"
                style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
              >
                Characters
              </span>
            </div>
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
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseSearch();
              navigate(mashupsIconActive ? '/' : '/mashups');
            }}
            className={`mt-1 w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
              mashupsIconActive
                ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <MashupIcon size={18} />
              <span
                className="text-sm font-medium"
                style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
              >
                Mashup
              </span>
            </div>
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
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <div
          className="px-5 mt-4 mb-1 text-sm font-bold text-neutral-700 dark:text-neutral-300"
          style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
        >
          Songs
        </div>

        <div className="flex-1 overflow-y-auto">
          {tracks.length === 0 ? (
            <div className="px-5 py-6 text-xs text-neutral-400 dark:text-neutral-500">
              아직 추가된 트랙이 없습니다
            </div>
          ) : (
            <ul className="py-2 px-2">
              {tracks.map((t) => {
                const isActive = onPlayerRoute && t.id === activeTrackId;
                return (
                  <li key={t.id}>
                    <div
                      onClick={() => onSelect(t.id)}
                      className={`group flex items-center justify-between px-4 py-2 rounded-full cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#1F3760] hover:bg-[#1F3760]'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm truncate ${
                            isActive
                              ? 'text-[#D3E3FD] font-medium'
                              : 'text-neutral-800 dark:text-neutral-200'
                          }`}
                        >
                          {t.title}
                        </div>
                        <div
                          className={`text-xs truncate ${
                            isActive
                              ? 'text-slate-400'
                              : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {t.videoId}
                        </div>
                      </div>
                      <div
                        data-track-menu
                        className={`relative shrink-0 ml-2 ${
                          trackMenuOpenId === t.id
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (trackMenuOpenId === t.id) {
                              closeTrackMenu();
                              return;
                            }
                            const rect = e.currentTarget.getBoundingClientRect();
                            setTrackMenuPos({
                              top: rect.bottom + 4,
                              right: window.innerWidth - rect.right,
                            });
                            setTrackMenuOpenId(t.id);
                          }}
                          className={`w-6 h-6 flex items-center justify-center rounded-md transition-colors ${
                            isActive
                              ? 'text-slate-400 hover:text-slate-200 hover:bg-blue-800'
                              : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700'
                          }`}
                          aria-label="메뉴"
                          title="메뉴"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="12" cy="5" r="1.6" />
                            <circle cx="12" cy="12" r="1.6" />
                            <circle cx="12" cy="19" r="1.6" />
                          </svg>
                        </button>
                        {trackMenuOpenId === t.id &&
                          trackMenuPos &&
                          createPortal(
                            <div
                              data-track-menu
                              style={{
                                position: 'fixed',
                                top: trackMenuPos.top,
                                right: trackMenuPos.right,
                              }}
                              className="z-50 min-w-[6rem] py-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-lg dark:shadow-black/40"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  closeTrackMenu();
                                  onDelete(t.id);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-neutral-700 dark:text-neutral-200 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                              >
                                삭제
                              </button>
                            </div>,
                            document.body,
                          )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-400 dark:text-neutral-500 leading-relaxed whitespace-nowrap">
          <div>
            <kbd className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300">Space</kbd>{' '}
            재생/정지
          </div>
          <div>
            <kbd className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300">C</kbd>{' '}
            코멘트
          </div>
          <div>
            <kbd className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300">←</kbd>{' '}
            <kbd className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300">→</kbd>{' '}
            5초 점프 (Shift: 1초)
          </div>
        </div>
      </div>
    </aside>
  );
}
