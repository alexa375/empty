import { useMemo, useState } from 'react';
import type { Comment, Track } from '../types';
import { youtubeThumbnailUrl } from '../lib/storage';
import { formatTime } from '../lib/format';

type Props = {
  track: Track;
  comments: Comment[];
  dotColor?: string;
  commentColor?: (c: Comment) => string;
  isPlaying: boolean;
  onPlay: (trackId: string, startSec: number) => void;
  onStop: () => void;
  onOpenTrack: (trackId: string) => void;
};

function firstLine(text: string, limit = 64): string {
  const idx = text.indexOf('\n');
  const head = idx === -1 ? text : text.slice(0, idx);
  return head.length > limit ? head.slice(0, limit) + '…' : head;
}

export default function CommentTimelineRow({
  track,
  comments,
  dotColor,
  commentColor,
  isPlaying,
  onPlay,
  onStop,
  onOpenTrack,
}: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const duration = useMemo(() => {
    if (track.durationSec && track.durationSec > 0) return track.durationSec;
    if (comments.length === 0) return 60;
    return Math.max(...comments.map((c) => c.timeSec)) * 1.1 || 60;
  }, [track.durationSec, comments]);

  const startSec = comments.length > 0 ? comments[0].timeSec : 0;

  const hovered = hoveredId
    ? comments.find((c) => c.id === hoveredId) ?? null
    : null;
  const hoveredRatio = hovered
    ? Math.min(1, Math.max(0, hovered.timeSec / duration))
    : 0;

  function handleToggle() {
    if (isPlaying) onStop();
    else onPlay(track.id, startSec);
  }

  return (
    <div className="flex items-stretch gap-4 p-4 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg">
      <button
        type="button"
        onClick={() => onOpenTrack(track.id)}
        aria-label={`${track.title} 플레이어 열기`}
        title="플레이어 열기"
        className="shrink-0 group/thumb relative w-20 h-20 rounded overflow-hidden bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
      >
        <img
          src={youtubeThumbnailUrl(track.videoId)}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition-transform group-hover/thumb:scale-105"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
          }}
        />
        <div className="absolute inset-0 bg-black/0 group-hover/thumb:bg-black/30 transition-colors flex items-center justify-center">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-white opacity-0 group-hover/thumb:opacity-100 transition-opacity drop-shadow"
          >
            <path d="M7 17 L17 7" />
            <path d="M9 7 H17 V15" />
          </svg>
        </div>
      </button>

      <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
            {track.title}
          </h3>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
            {comments.length}개 · {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggle}
            aria-label={isPlaying ? '정지' : '재생'}
            title={
              isPlaying
                ? `정지하고 ${formatTime(startSec)}로 복귀`
                : `${formatTime(startSec)}부터 재생`
            }
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-neutral-600 text-white hover:bg-neutral-500 transition-colors"
          >
            {isPlaying ? (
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

          <div className="relative pt-3 pb-2 flex-1 min-w-0">
            {hovered && (
              <div
                className="absolute bottom-full mb-1.5 -translate-x-1/2 z-10 px-2 py-1 rounded-md bg-neutral-900 dark:bg-neutral-700 text-white text-[11px] shadow-lg whitespace-nowrap pointer-events-none max-w-[280px] truncate"
                style={{ left: `${hoveredRatio * 100}%` }}
              >
                <span className="font-mono tabular-nums opacity-70 mr-2">
                  {formatTime(hovered.timeSec)}
                </span>
                {firstLine(hovered.text) || (
                  <em className="opacity-60">(빈 코멘트)</em>
                )}
              </div>
            )}

            <div className="relative h-1 bg-neutral-200 dark:bg-neutral-700 rounded-full">
              <div className="absolute -left-0.5 -top-3 text-[9px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                0:00
              </div>
              <div className="absolute -right-0.5 -top-3 text-[9px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                {formatTime(duration)}
              </div>

              {comments.map((c) => {
                const ratio = Math.min(1, Math.max(0, c.timeSec / duration));
                const isHovered = hoveredId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(c.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => onPlay(track.id, c.timeSec)}
                    aria-label={`${formatTime(c.timeSec)}부터 재생`}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-neutral-900 transition-transform ${
                      isHovered ? 'scale-150 z-10' : 'hover:scale-125'
                    }`}
                    style={{
                      left: `${ratio * 100}%`,
                      width: '10px',
                      height: '10px',
                      backgroundColor:
                        commentColor?.(c) ?? dotColor ?? '#1a73e8',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
