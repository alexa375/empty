import { useLocation, useNavigate } from 'react-router-dom';
import type { Character, Track } from '../types';
import type { PlayerControls } from '../hooks/useYouTubePlayer';
import { youtubeThumbnailUrl } from '../lib/storage';

type Props = {
  tracks: Track[];
  activeTrack: Track | null;
  characters: Character[];
  player: PlayerControls;
  onSelectTrack: (trackId: string) => void;
  onTogglePlay: () => void;
  searchOpen?: boolean;
  onCloseSearch?: () => void;
};

export default function MiniPlayer({
  tracks,
  activeTrack,
  characters,
  player,
  onSelectTrack,
  onTogglePlay,
  searchOpen,
  onCloseSearch,
}: Props) {
  const location = useLocation();
  const navigate = useNavigate();

  // 검색 모달이 열려있으면 어느 페이지든 미니플레이어를 표시.
  // 그 외에는 큰 플레이어가 있는 메인(/)과 트랙별 재생 버튼이 있는
  // 코멘트 페이지(/tags/)에서 숨김.
  if (!activeTrack) return null;
  if (!searchOpen) {
    if (location.pathname === '/') return null;
    if (location.pathname.includes('/tags/')) return null;
  }

  const idx = tracks.findIndex((t) => t.id === activeTrack.id);
  const prev = idx > 0 ? tracks[idx - 1] : null;
  const next = idx >= 0 && idx < tracks.length - 1 ? tracks[idx + 1] : null;
  const activeCharacter = activeTrack.characterId
    ? characters.find((c) => c.id === activeTrack.characterId) ?? null
    : null;

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(560px,calc(100%-32px))] pointer-events-none origin-bottom scale-[1.2]">
      <div className="pointer-events-auto flex items-center gap-3 pl-2 pr-3 py-2 rounded-full bg-white/95 dark:bg-neutral-800/95 border border-neutral-200 dark:border-neutral-700 shadow-lg dark:shadow-black/40 backdrop-blur">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <img
            src={youtubeThumbnailUrl(activeTrack.videoId)}
            alt=""
            className="w-9 h-9 rounded-full object-cover bg-neutral-100 dark:bg-neutral-700 shrink-0 border border-neutral-200 dark:border-neutral-600"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
            }}
          />
          <div className="min-w-0 text-left">
            <button
              type="button"
              onClick={() => {
                onCloseSearch?.();
                navigate('/');
              }}
              title="플레이어 열기"
              className="inline-block max-w-full text-xs font-medium text-neutral-400 dark:text-neutral-200 truncate hover:text-neutral-900 dark:hover:text-white transition-colors text-left"
            >
              {activeTrack.title}
            </button>
            {activeCharacter && (
              <button
                type="button"
                onClick={() => {
                  onCloseSearch?.();
                  navigate(`/characters/${activeCharacter.id}`, {
                    state: { scrollToVideoId: activeTrack.videoId },
                  });
                }}
                className="block text-[10px] text-neutral-400 dark:text-neutral-300 truncate ml-0.5 hover:text-neutral-900 dark:hover:text-white transition-colors text-left max-w-full"
              >
                {activeCharacter.name}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => prev && onSelectTrack(prev.id)}
            disabled={!prev}
            aria-label="이전 트랙"
            title={prev ? `이전: ${prev.title}` : '이전 트랙 없음'}
            className="w-8 h-8 flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 6h2v12H6zM9.5 12l8.5 6V6z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!player.isReady}
            aria-label={player.isPlaying ? '일시정지' : '재생'}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-neutral-600 text-white hover:bg-neutral-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {player.isPlaying ? (
              <svg width="11" height="11" viewBox="0 0 14 14" fill="currentColor">
                <rect x="2" y="1" width="3.5" height="12" rx="0.5" />
                <rect x="8.5" y="1" width="3.5" height="12" rx="0.5" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 14 14" fill="currentColor">
                <path d="M2.5 1.5 L12 7 L2.5 12.5 Z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={() => next && onSelectTrack(next.id)}
            disabled={!next}
            aria-label="다음 트랙"
            title={next ? `다음: ${next.title}` : '다음 트랙 없음'}
            className="w-8 h-8 flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 6h2v12h-2zM6 6v12l8.5-6z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
