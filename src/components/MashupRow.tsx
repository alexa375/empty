import { useEffect, useRef, useState } from 'react';
import type { Mashup, Track } from '../types';
import { formatTime } from '../lib/format';
import { youtubeThumbnailUrl } from '../lib/storage';
import type { Side } from './MashupPlayer';

type Props = {
  mashup: Mashup;
  tracks: Track[];
  isPlaying: boolean;
  /** 재생 중인 경우 현재 상태. 정지 또는 다른 mashup이 활성이면 null */
  playState: { activeSide: Side; currentTime: number } | null;
  onTogglePlay: () => void;
  onDelete: () => void;
  onSeek: (side: Side, sec: number) => void;
  /** 트랙 제목 클릭 → 메인 player로 이동해 그 구간 미리보기 */
  onSideClick?: (side: 'left' | 'right') => void;
};

const LEFT_COLOR = '#0ea5e9'; // sky-500
const RIGHT_COLOR = '#8b5cf6'; // violet-500
const DIM_COLOR = '#404040'; // neutral-700

export default function MashupRow({
  mashup,
  tracks,
  isPlaying,
  playState,
  onTogglePlay,
  onDelete,
  onSeek,
  onSideClick,
}: Props) {
  const left = tracks.find((t) => t.id === mashup.leftTrackId);
  const right = tracks.find((t) => t.id === mashup.rightTrackId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !confirmDelete) return;
    function onDocMouseDown(e: MouseEvent) {
      if (rootRef.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
      setConfirmDelete(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [menuOpen, confirmDelete]);

  const leftDur = Math.max(0, mashup.leftEndSec - mashup.leftStartSec);
  const rightDur = Math.max(0, mashup.rightEndSec - mashup.rightStartSec);
  const totalDur = leftDur + rightDur;
  const leftFrac = totalDur > 0 ? leftDur / totalDur : 0.5;

  // 플레이헤드 위치 (0~1 전체 비율) + 현재 섹션 내 진행
  let headFrac = 0;
  let activeSide: Side | null = null;
  let curWithin = 0;
  let curSectionDur = 0;
  if (playState) {
    activeSide = playState.activeSide;
    if (activeSide === 'A') {
      curWithin = Math.max(0, playState.currentTime - mashup.leftStartSec);
      curSectionDur = leftDur;
      headFrac = totalDur > 0 ? curWithin / totalDur : 0;
    } else {
      curWithin = Math.max(0, playState.currentTime - mashup.rightStartSec);
      curSectionDur = rightDur;
      headFrac = totalDur > 0 ? leftFrac + curWithin / totalDur : 1;
    }
  }

  function handleBarClick(e: React.MouseEvent<HTMLDivElement>) {
    if (totalDur <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const frac = x / rect.width;
    if (frac <= leftFrac) {
      const innerFrac = leftFrac > 0 ? frac / leftFrac : 0;
      onSeek('A', mashup.leftStartSec + innerFrac * leftDur);
    } else {
      const innerFrac =
        1 - leftFrac > 0 ? (frac - leftFrac) / (1 - leftFrac) : 0;
      onSeek('B', mashup.rightStartSec + innerFrac * rightDur);
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative flex items-stretch gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800/60"
    >
      {/* Play / Pause */}
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? '정지' : '재생'}
        title={isPlaying ? '정지' : '재생'}
        className="shrink-0 self-center w-10 h-10 flex items-center justify-center rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
      >
        {isPlaying ? (
          <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
            <rect x="2" y="1" width="3.5" height="12" rx="0.5" />
            <rect x="8.5" y="1" width="3.5" height="12" rx="0.5" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
            <path d="M2.5 1.5 L12 7 L2.5 12.5 Z" />
          </svg>
        )}
      </button>

      {/* trackPair + bar은 동일 컬럼, 시간은 우측 컬럼. 시간은 bar와 같은 row에 위치 */}
      <div
        className="flex-1 min-w-0 grid gap-x-3 gap-y-2 items-center"
        style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}
      >
        {/* Track pair — bar와 동일 비율로 split */}
        <div
          className="grid items-center"
          style={{
            gridTemplateColumns: `minmax(0, ${leftFrac}fr) minmax(0, ${1 - leftFrac}fr)`,
          }}
        >
          <TrackHalf
            track={left}
            startSec={mashup.leftStartSec}
            endSec={mashup.leftEndSec}
            color={LEFT_COLOR}
            active={activeSide === 'A'}
            onClick={onSideClick ? () => onSideClick('left') : undefined}
          />
          <TrackHalf
            track={right}
            startSec={mashup.rightStartSec}
            endSec={mashup.rightEndSec}
            color={RIGHT_COLOR}
            active={activeSide === 'B'}
            onClick={onSideClick ? () => onSideClick('right') : undefined}
            align="end"
          />
        </div>
        {/* 상단 우측 셀 (비어 있음, auto 컬럼 폭 확보용) */}
        <div className="min-w-[68px]" />

        {/* Progress bar */}
        <div
          onClick={handleBarClick}
          role="slider"
          aria-label="재생 위치"
          className="relative h-2 cursor-pointer"
        >
          <div
            className="absolute inset-0 rounded-full overflow-hidden flex"
            style={{ backgroundColor: DIM_COLOR }}
          >
            <div
              style={{
                width: `${leftFrac * 100}%`,
                backgroundColor:
                  activeSide === 'A' ? LEFT_COLOR : `${LEFT_COLOR}66`,
              }}
            />
            <div
              style={{
                width: `${(1 - leftFrac) * 100}%`,
                backgroundColor:
                  activeSide === 'B' ? RIGHT_COLOR : `${RIGHT_COLOR}66`,
              }}
            />
          </div>
          <div
            className="absolute top-0 bottom-0 w-px bg-white/60 dark:bg-black/60 rounded-full"
            style={{ left: `${leftFrac * 100}%` }}
          />
          {playState && (
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-md ring-2 ring-neutral-900/20 dark:ring-white/30 pointer-events-none"
              style={{
                left: `${Math.min(100, Math.max(0, headFrac * 100))}%`,
              }}
            />
          )}
        </div>

        {/* 시간 — bar와 같은 row, 세로 가운데 정렬 */}
        <div className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 min-w-[68px] text-right">
          {playState
            ? `${formatTime(curWithin)} / ${formatTime(curSectionDur)}`
            : `${formatTime(leftDur)} + ${formatTime(rightDur)}`}
        </div>
      </div>

      {/* Menu */}
      <div className="relative shrink-0 self-center">
        <button
          type="button"
          onClick={() => {
            setMenuOpen((v) => !v);
            setConfirmDelete(false);
          }}
          aria-label="더보기"
          title="더보기"
          className="w-8 h-8 flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="12" cy="19" r="1.5" />
          </svg>
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-full mt-1 z-20 min-w-[8rem] bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-lg overflow-hidden">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full text-left px-3 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                삭제
              </button>
            ) : (
              <div className="px-3 py-2 flex flex-col gap-2 text-xs">
                <span className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
                  삭제할까요?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete();
                      setMenuOpen(false);
                      setConfirmDelete(false);
                    }}
                    className="px-2 py-1 rounded bg-rose-600 text-white hover:bg-rose-500 transition-colors"
                  >
                    확인
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors"
                  >
                    취소
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TrackHalf({
  track,
  startSec,
  endSec,
  color,
  active,
  onClick,
  align = 'start',
}: {
  track: Track | undefined;
  startSec: number;
  endSec: number;
  color: string;
  active: boolean;
  onClick?: () => void;
  align?: 'start' | 'end';
}) {
  const justify = align === 'end' ? 'justify-end' : 'justify-start';
  if (!track) {
    return (
      <div
        className={`min-w-0 flex items-center gap-2 ${justify} text-neutral-400 dark:text-neutral-500 text-sm`}
      >
        <span className="w-10 h-10 rounded bg-neutral-200 dark:bg-neutral-700 shrink-0" />
        <div className="min-w-0">
          <div className="truncate italic">(삭제된 트랙)</div>
        </div>
      </div>
    );
  }
  const inner = (
    <>
      <div className="relative shrink-0">
        <img
          src={youtubeThumbnailUrl(track.videoId)}
          alt=""
          className="w-10 h-10 rounded object-cover bg-neutral-100 dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
          }}
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-neutral-800"
          style={{ backgroundColor: color }}
        />
      </div>
      <div className="min-w-0 text-left">
        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
          {track.title}
        </div>
        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
          {formatTime(startSec)} – {formatTime(endSec)}
        </div>
      </div>
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`min-w-0 flex items-center gap-2 ${justify} w-full transition-opacity ${
          active ? 'opacity-100' : 'opacity-90'
        } hover:opacity-100 group rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400`}
        title="메인 플레이어에서 보기"
      >
        {inner}
      </button>
    );
  }
  return (
    <div
      className={`min-w-0 flex items-center gap-2 ${justify} w-full transition-opacity ${
        active ? 'opacity-100' : 'opacity-90'
      }`}
    >
      {inner}
    </div>
  );
}